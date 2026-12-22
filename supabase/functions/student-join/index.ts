// Edge Function: student-join
// Students have no table access. This function (service role) validates the
// join link + roll number + password, creates/resumes the attempt, and
// returns questions WITHOUT correct_option. Answer key never leaves server.
// Deploy: supabase functions deploy student-join
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto-provided by Supabase).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const { token, rollNumber, password } = await req.json().catch(() => ({}));
  if (!token || !rollNumber || !password) {
    return Response.json({ error: 'token, rollNumber, password required' }, { status: 400 });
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

  const { data: student } = await supabase
    .from('students')
    .select('*')
    .eq('faculty_id', link.faculty_id)
    .eq('roll_number', rollNumber)
    .single();
  // TODO: verify bcrypt password_hash; check section matches exam.section_id;
  // handle must_change_password flow.
  if (!student) return Response.json({ error: 'Student not found' }, { status: 403 });

  // TODO: create or resume attempt (unique exam+student), shuffle question
  // order once, set expires_at = now + duration, return attempt + questions
  // (id, body, options, difficulty, marks — never correct_option) + saved answers.
  return Response.json({ error: 'Not implemented yet — skeleton stub' }, { status: 501 });
});
