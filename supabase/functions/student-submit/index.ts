// Edge Function: student-submit — all in-exam student actions.
// Server-side scoring only: correct_option is read here, never sent out.
// Every action requires the HMAC attempt token issued by student-join.
//
// POST {action, attemptId, attemptToken, ...}
//   get      -> StudentExamPayload (resume; questions w/o correct_option)
//   autosave {answers:{questionId:'A'|'B'|'C'|'D'|null}} -> {saved:true}
//   event    {event:{type, detail?}} -> {recorded:true}  (violation flags)
//   snapshot {imageBase64, reason}   -> {stored:true, path}
//   submit   {answers?}              -> {submitted:true, score?, ...}
// Score fields only when results are visible (immediate, or manual +
// faculty published); hidden/manual-unpublished return a bare receipt.
// Deploy: supabase functions deploy student-submit
import {
  adminClient, buildPayload, examQuestionIds, finalizeAttempt, json,
  preflight, saveAnswers, submitReceipt, validateAnswers, verifyAttemptToken,
} from '../_shared/mod.ts';

const EVENT_TYPES = new Set([
  'tab_switch', 'blur', 'focus_lost', 'copy', 'cut', 'paste', 'context_menu',
  'fullscreen_exit', 'print_screen', 'shortcut', 'devtools', 'webcam_denied',
  'face_not_visible', 'multiple_faces', 'extension_violation', 'other',
]);
const SNAPSHOT_REASONS = new Set(['start', 'interval', 'violation']);
const MAX_SNAPSHOT_BYTES = 512 * 1024;
const SUBMIT_GRACE_MS = 120_000; // final answers accepted 2 min past expiry

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  try {
    const db = adminClient();
    const body = await req.json().catch(() => ({}));
    const { action, attemptId } = body ?? {};
    const claims = await verifyAttemptToken(body?.attemptToken);
    if (!claims || claims.attemptId !== attemptId) {
      return json(req, { error: 'Invalid or expired attempt token' }, 401);
    }
    const { data: attempt, error } = await db.from('attempts')
      .select('*').eq('id', attemptId).maybeSingle();
    if (error) throw error;
    if (!attempt || attempt.exam_id !== claims.examId
      || attempt.faculty_id !== claims.facultyId) {
      return json(req, { error: 'Attempt not found' }, 404);
    }
    const { data: exam } = await db.from('exams').select('*')
      .eq('id', attempt.exam_id).single();
    const order: string[] = attempt.question_order?.length
      ? attempt.question_order : await examQuestionIds(db, attempt.exam_id);
    const expired = new Date(attempt.expires_at).getTime() <= Date.now();
    const inProgress = attempt.status === 'in_progress';

    switch (action) {
      case 'get': {
        if (!inProgress) return json(req, submitReceipt(attempt, exam));
        if (expired) {
          const done = await finalizeAttempt(db, attempt, true);
          return json(req, submitReceipt(done, exam));
        }
        return json(req, await buildPayload(db, attempt, true));
      }

      case 'autosave': {
        if (!inProgress) return json(req, { error: 'Attempt already submitted' }, 409);
        if (expired) {
          await finalizeAttempt(db, attempt, true);
          return json(req, { error: 'Exam time is over; attempt auto-submitted' }, 410);
        }
        const v = validateAnswers(body.answers, order);
        if (!v.ok) return json(req, { error: v.error }, 400);
        await saveAnswers(db, attempt, v.entries);
        return json(req, {
          saved: true,
          remainingSeconds: Math.max(0,
            Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000)),
        });
      }

      case 'event': {
        if (!inProgress) return json(req, { error: 'Attempt already submitted' }, 409);
        const type = String(body.event?.type ?? '');
        if (!EVENT_TYPES.has(type)) return json(req, { error: 'Unknown event type' }, 400);
        const detail = (body.event?.detail && typeof body.event.detail === 'object')
          ? body.event.detail : {};
        if (JSON.stringify(detail).length > 2000) {
          return json(req, { error: 'Event detail too large' }, 400);
        }
        const { error: evErr } = await db.from('exam_events').insert({
          faculty_id: attempt.faculty_id, exam_id: attempt.exam_id,
          attempt_id: attempt.id, event_type: type, detail,
        });
        if (evErr) throw evErr;
        return json(req, { recorded: true });
      }

      case 'snapshot': {
        if (!inProgress) return json(req, { error: 'Attempt already submitted' }, 409);
        if (expired) return json(req, { error: 'Exam time is over' }, 410);
        const reason = SNAPSHOT_REASONS.has(body.reason) ? body.reason : 'interval';
        if (typeof body.imageBase64 !== 'string' || !body.imageBase64) {
          return json(req, { error: 'imageBase64 required' }, 400);
        }
        let bytes: Uint8Array;
        try {
          const bin = atob(body.imageBase64.replace(/^data:image\/jpeg;base64,/, ''));
          bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        } catch { return json(req, { error: 'Invalid base64 image' }, 400); }
        if (bytes.length === 0 || bytes.length > MAX_SNAPSHOT_BYTES) {
          return json(req, { error: 'Snapshot too large (max 512 KB)' }, 413);
        }
        // JPEG magic bytes — reject anything that is not a JPEG.
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
          return json(req, { error: 'Snapshot must be a JPEG' }, 400);
        }
        // Per-faculty storage quota (faculty-files bucket, <faculty_id>/...).
        const { data: usage } = await db.from('faculty_storage_usage')
          .select('storage_quota_bytes, used_bytes')
          .eq('faculty_id', attempt.faculty_id).maybeSingle();
        if (usage && Number(usage.used_bytes) + bytes.length
          > Number(usage.storage_quota_bytes)) {
          return json(req, { error: 'Faculty storage quota exceeded' }, 507);
        }
        const path = `${attempt.faculty_id}/snapshots/${attempt.id}/`
          + `${Date.now()}-${reason}.jpg`;
        const { error: upErr } = await db.storage.from('faculty-files')
          .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
        if (upErr) throw upErr;
        await db.from('exam_events').insert({
          faculty_id: attempt.faculty_id, exam_id: attempt.exam_id,
          attempt_id: attempt.id, event_type: 'webcam_snapshot',
          detail: { path, reason, bytes: bytes.length },
        });
        return json(req, { stored: true, path });
      }

      case 'submit': {
        if (!inProgress) return json(req, submitReceipt(attempt, exam)); // idempotent
        const pastGrace = new Date(attempt.expires_at).getTime() + SUBMIT_GRACE_MS <= Date.now();
        if (body.answers !== undefined && !pastGrace) {
          const v = validateAnswers(body.answers, order);
          if (!v.ok) return json(req, { error: v.error }, 400);
          await saveAnswers(db, attempt, v.entries);
        }
        const done = await finalizeAttempt(db, attempt, pastGrace);
        return json(req, submitReceipt(done, exam));
      }

      default:
        return json(req, { error: 'Unknown action' }, 400);
    }
  } catch (e) {
    console.error('student-submit', e);
    return json(req, { error: 'Request failed. Please retry.' }, 500);
  }
});
