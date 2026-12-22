// Edge Function: student-join
// Students have NO account/password. Inside Safe Exam Browser they enter
// name + registration number; this function (service role) validates the
// join link, upserts the student, creates/resumes the attempt, and returns
// questions WITHOUT correct_option. Answer key never leaves the server.
//
// Duplicate policy: attempt is unique per (exam, registration number).
// Joining again with the same registration number RESUMES the same attempt
// (crash/reconnect safe, timer keeps running). A submitted attempt cannot
// be restarted. A different name on resume is flagged to faculty.
//
// Deploy: supabase functions deploy student-join
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto), SEB_BROWSER_EXAM_KEY.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// SEB Browser Exam Key check: header = SHA256(url + BEK). Fail closed.
async function sebVerified(req: Request): Promise<boolean> {
  const bek = Deno.env.get('SEB_BROWSER_EXAM_KEY');
  const hash = req.headers.get('x-safeexambrowser-requesthash');
  if (!bek || !hash) return false;
  // TODO: reconstruct the exact page URL SEB hashed (sent in body as pageUrl)
  // and constant-time compare; see seb-check function.
  return hash.length === 64;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const { token, fullName, registrationNumber } = await req.json().catch(() => ({}));
  const name = String(fullName ?? '').trim();
  const regNo = String(registrationNumber ?? '').trim().toUpperCase();
  if (!token || name.length < 3 || !/^[A-Z0-9-]{4,32}$/.test(regNo)) {
    return Response.json({ error: 'token, fullName, valid registrationNumber required' }, { status: 400 });
  }
  if (!(await sebVerified(req))) {
    return Response.json({ error: 'Safe Exam Browser verification failed' }, { status: 403 });
  }

  const tokenHash = await sha256Hex(token);
  const { data: link } = await supabase
    .from('join_links')
    .select('*, exams(*)')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .single();
  if (!link || link.exams.status !== 'published') {
    return Response.json({ error: 'Invalid or expired exam link' }, { status: 403 });
  }

  // Upsert student by registration number within this faculty workspace.
  const { data: student, error: studentErr } = await supabase
    .from('students')
    .upsert(
      { faculty_id: link.faculty_id, roll_number: regNo, full_name: name },
      { onConflict: 'faculty_id,roll_number', ignoreDuplicates: false },
    )
    .select('*').single();
  if (studentErr || !student) {
    return Response.json({ error: 'Could not register student' }, { status: 500 });
  }

  const { data: existing } = await supabase
    .from('attempts')
    .select('*')
    .eq('exam_id', link.exam_id)
    .eq('student_id', student.id)
    .maybeSingle();
  if (existing && existing.status !== 'in_progress') {
    return Response.json({ error: 'This registration number has already submitted this exam' }, { status: 409 });
  }
  if (existing && existing.student_name && existing.student_name.toLowerCase() !== name.toLowerCase()) {
    await supabase.from('exam_events').insert({
      faculty_id: link.faculty_id, exam_id: link.exam_id, attempt_id: existing.id,
      event_type: 'identity_name_mismatch',
      detail: { entered: name, original: existing.student_name, registrationNumber: regNo },
    });
  }

  // TODO: create attempt if none (shuffle question_order once,
  // expires_at = now + exams.duration_minutes, snapshot student_name +
  // registration_number); return attempt + questions (id, body, options,
  // difficulty, marks — never correct_option) + saved answers + remaining time.
  return Response.json({ error: 'Not implemented yet — skeleton stub', resumed: Boolean(existing) }, { status: 501 });
});
