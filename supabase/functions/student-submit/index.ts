// Edge Function: student-submit (also autosave + event flags)
// Server-side scoring only: correct_option is read here, never sent to client.
// Deploy: supabase functions deploy student-submit
import { createClient } from 'jsr:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const { action, attemptId, answers, event } = await req.json().catch(() => ({}));
  // TODO: authenticate attempt ownership via signed attempt token issued by
  // student-join (HMAC with a function secret); reject expired attempts
  // except final submit within grace window.
  switch (action) {
    case 'get':
      // TODO: return StudentExamPayload (questions without correct_option,
      // saved answers, expiresAt) for resume after crash/reconnect.
      break;
    case 'snapshot':
      // TODO: store webcam JPEG (imageBase64) under faculty-files/<faculty_id>/
      // snapshots/<attempt_id>/, quota-checked; record exam_events row.
      break;
    case 'autosave':
      // TODO: upsert answers rows for attempt; validate option in A-D.
      break;
    case 'event':
      // TODO: insert exam_events row (tab_switch, blur, copy, ...).
      break;
    case 'submit': {
      // TODO: load exam_questions + correct_option + marks, score answers,
      // update attempts (status, score, max_score, submitted_at), return
      // receipt only (score shown only if exam.results_published).
      break;
    }
    default:
      return Response.json({ error: 'Unknown action' }, { status: 400 });
  }
  void supabase; void attemptId; void answers; void event;
  return Response.json({ error: 'Not implemented yet — skeleton stub' }, { status: 501 });
});
