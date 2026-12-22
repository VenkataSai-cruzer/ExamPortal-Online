// Shared helpers for student Edge Functions.
// Service-role only: students have no table access. Fail closed on missing
// secrets. CORS: set ALLOWED_ORIGINS=https://your-site.pages.dev (comma
// separated) in production; unset allows any origin for local dev only —
// security does not rely on CORS (join token + attempt token + SEB BEK do).
import { createClient } from 'jsr:@supabase/supabase-js@2';

// deno-lint-ignore no-explicit-any
export type DB = any;

export function adminClient(): DB {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set');
  return createClient(url, key, { auth: { persistSession: false } });
}

export function corsHeaders(req: Request): Record<string, string> {
  const allowed = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin') ?? '';
  const allowOrigin = allowed.length === 0 ? '*'
    : allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-safeexambrowser-requesthash',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders(req) });
}

export function preflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  return null;
}

export async function sha256Hex(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** SEB check: X-SafeExamBrowser-RequestHash = SHA256(requestURL + BEK).
 *  The hashed URL is the exact URL SEB requested. Client may pass it as
 *  body.requestUrl (supabase-js hides it); we require it to end with this
 *  function's name so a hash captured for another URL cannot be replayed. */
export async function verifySeb(
  req: Request, functionName: string, claimedUrl?: unknown,
): Promise<{ seb: boolean; configured: boolean; sebUserAgent: boolean }> {
  const sebUserAgent = /\bSEB\b|SafeExamBrowser/i.test(req.headers.get('user-agent') ?? '');
  const bek = Deno.env.get('SEB_BROWSER_EXAM_KEY');
  if (!bek) return { seb: false, configured: false, sebUserAgent };
  const hash = req.headers.get('x-safeexambrowser-requesthash');
  if (!hash) return { seb: false, configured: true, sebUserAgent };
  let url = req.url.split('#')[0];
  if (typeof claimedUrl === 'string' && claimedUrl) {
    try {
      const parsed = new URL(claimedUrl);
      if (!parsed.pathname.endsWith(`/${functionName}`)) {
        return { seb: false, configured: true, sebUserAgent };
      }
      url = claimedUrl.split('#')[0];
    } catch { return { seb: false, configured: true, sebUserAgent }; }
  }
  const expected = await sha256Hex(url + bek);
  return {
    seb: sebUserAgent && timingSafeEqual(expected, hash.trim().toLowerCase()),
    configured: true, sebUserAgent,
  };
}

// ---------- Attempt token (HMAC-SHA256, secret env) ----------
const enc = new TextEncoder();
function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return new Uint8Array([...bin].map((c) => c.charCodeAt(0)));
}
async function hmacKey(): Promise<CryptoKey> {
  const secret = Deno.env.get('ATTEMPT_TOKEN_SECRET');
  if (!secret || secret.length < 32) {
    throw new Error('ATTEMPT_TOKEN_SECRET not set (min 32 chars)');
  }
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export interface AttemptClaims { attemptId: string; examId: string; facultyId: string; exp: number }

export async function signAttemptToken(c: AttemptClaims): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify(c)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(), enc.encode(payload)));
  return `${payload}.${b64url(sig)}`;
}

export async function verifyAttemptToken(token: unknown): Promise<AttemptClaims | null> {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.', 2);
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(), b64urlDecode(sig), enc.encode(payload));
    if (!ok) return null;
    const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(payload))) as AttemptClaims;
    if (!claims.attemptId || !claims.examId || claims.exp * 1000 < Date.now()) return null;
    return claims;
  } catch { return null; }
}

// ---------- Exam payload (never correct_option) ----------
export async function examQuestionIds(db: DB, examId: string): Promise<string[]> {
  const { data, error } = await db.from('exam_questions')
    .select('question_id, position').eq('exam_id', examId).order('position');
  if (error) throw error;
  return (data ?? []).map((r: { question_id: string }) => r.question_id);
}

export async function buildPayload(db: DB, attempt: DB, resumed: boolean) {
  const { data: exam, error } = await db.from('exams')
    .select('id, title, duration_minutes, webcam_required, seb_required, status')
    .eq('id', attempt.exam_id).single();
  if (error || !exam) throw new Error('Exam not found');
  const order: string[] = attempt.question_order?.length
    ? attempt.question_order : await examQuestionIds(db, attempt.exam_id);
  const { data: qs, error: qErr } = await db.from('questions')
    .select('id, body, options, difficulty, marks').in('id', order);
  if (qErr) throw qErr;
  const byId = new Map((qs ?? []).map((q: DB) => [q.id, q]));
  const questions = order.filter((id) => byId.has(id)).map((id) => byId.get(id));
  const { data: ans } = await db.from('answers')
    .select('question_id, selected_option').eq('attempt_id', attempt.id)
    .not('selected_option', 'is', null);
  const answers: Record<string, string> = {};
  for (const a of ans ?? []) answers[a.question_id] = a.selected_option;
  const remainingSeconds = Math.max(0,
    Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000));
  return {
    attemptId: attempt.id, resumed, status: attempt.status,
    exam: {
      title: exam.title, durationMinutes: exam.duration_minutes,
      webcamRequired: exam.webcam_required, sebRequired: exam.seb_required,
    },
    questions, answers, expiresAt: attempt.expires_at, remainingSeconds,
  };
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const OPTION_KEYS = ['A', 'B', 'C', 'D'];

/** Validate an answers map against the attempt's question order. */
export function validateAnswers(
  input: unknown, order: string[],
): { ok: true; entries: Array<[string, string | null]> } | { ok: false; error: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'answers object required' };
  }
  const entries = Object.entries(input as Record<string, unknown>);
  if (entries.length > 500) return { ok: false, error: 'Too many answers' };
  const allowed = new Set(order);
  const out: Array<[string, string | null]> = [];
  for (const [qid, opt] of entries) {
    if (!allowed.has(qid)) return { ok: false, error: 'Answer for question not in this exam' };
    if (opt !== null && opt !== '' && !OPTION_KEYS.includes(opt as string)) {
      return { ok: false, error: 'selected option must be A, B, C, D or null' };
    }
    out.push([qid, opt ? (opt as string) : null]);
  }
  return { ok: true, entries: out };
}

export async function saveAnswers(db: DB, attempt: DB, entries: Array<[string, string | null]>) {
  const rows = entries.filter(([, o]) => o !== null).map(([question_id, selected_option]) => ({
    faculty_id: attempt.faculty_id, attempt_id: attempt.id, question_id,
    selected_option, updated_at: new Date().toISOString(),
  }));
  if (rows.length) {
    const { error } = await db.from('answers')
      .upsert(rows, { onConflict: 'attempt_id,question_id' });
    if (error) throw error;
  }
  const cleared = entries.filter(([, o]) => o === null).map(([q]) => q);
  if (cleared.length) {
    const { error } = await db.from('answers').delete()
      .eq('attempt_id', attempt.id).in('question_id', cleared);
    if (error) throw error;
  }
}

/** Server-side scoring. Correct = +marks, wrong = -negative_marking
 *  (marks deducted per wrong answer), skipped = 0, total floored at 0.
 *  Pass threshold PASS_PERCENT env, default 40. Idempotent. */
export async function finalizeAttempt(db: DB, attempt: DB, auto: boolean) {
  if (attempt.status === 'submitted' || attempt.status === 'auto_submitted') return attempt;
  const { data: exam } = await db.from('exams')
    .select('negative_marking').eq('id', attempt.exam_id).single();
  const order: string[] = attempt.question_order?.length
    ? attempt.question_order : await examQuestionIds(db, attempt.exam_id);
  const { data: qs, error } = await db.from('questions')
    .select('id, correct_option, marks').in('id', order);
  if (error) throw error;
  const { data: ans } = await db.from('answers')
    .select('question_id, selected_option').eq('attempt_id', attempt.id);
  const chosen = new Map((ans ?? []).map((a: DB) => [a.question_id, a.selected_option]));
  const negative = Number(exam?.negative_marking ?? 0);
  let score = 0, maxScore = 0;
  for (const q of qs ?? []) {
    maxScore += Number(q.marks);
    const sel = chosen.get(q.id);
    if (sel === q.correct_option) score += Number(q.marks);
    else if (sel) score -= negative;
  }
  score = Math.max(0, Math.round(score * 100) / 100);
  maxScore = Math.round(maxScore * 100) / 100;
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 10000) / 100 : 0;
  const passPercent = Number(Deno.env.get('PASS_PERCENT') ?? '40');
  const passed = percentage >= (Number.isFinite(passPercent) ? passPercent : 40);
  const { data: updated, error: upErr } = await db.from('attempts').update({
    status: auto ? 'auto_submitted' : 'submitted',
    submitted_at: new Date().toISOString(),
    score, max_score: maxScore, percentage, passed,
  }).eq('id', attempt.id).eq('status', 'in_progress').select('*').maybeSingle();
  if (upErr) throw upErr;
  if (updated) {
    await db.from('exam_events').insert({
      faculty_id: attempt.faculty_id, exam_id: attempt.exam_id, attempt_id: attempt.id,
      event_type: auto ? 'exam_auto_submitted' : 'exam_submitted',
      detail: { answered: chosen.size },
    });
    return updated;
  }
  // Lost a race with a concurrent submit: return the stored attempt.
  const { data: fresh } = await db.from('attempts').select('*').eq('id', attempt.id).single();
  return fresh ?? attempt;
}

export function scoreVisible(exam: DB): boolean {
  return exam.results_visibility === 'immediate'
    || (exam.results_visibility === 'manual' && exam.results_published === true);
}

export function submitReceipt(attempt: DB, exam: DB) {
  const base: Record<string, unknown> = {
    submitted: true, status: attempt.status, submittedAt: attempt.submitted_at,
  };
  if (scoreVisible(exam)) {
    base.score = attempt.score === null ? null : Number(attempt.score);
    base.maxScore = attempt.max_score === null ? null : Number(attempt.max_score);
    base.percentage = attempt.percentage === null || attempt.percentage === undefined
      ? null : Number(attempt.percentage);
    base.passed = attempt.passed ?? null;
  }
  return base;
}
