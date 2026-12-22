// Edge Function: student-join
// Students have NO account/password. Inside Safe Exam Browser they enter
// name + registration number; this function (service role) validates the
// join link, upserts the student, creates/resumes the attempt, and returns
// questions WITHOUT correct_option. Answer key never leaves the server.
//
// Duplicate policy: attempt is unique per (exam, registration number).
// Joining again with the same registration number RESUMES the same attempt
// (crash/reconnect safe, timer keeps running). A submitted attempt cannot
// be restarted (409). A different name on resume is flagged to faculty.
//
// POST {token, fullName, registrationNumber, requestUrl?}
//   -> StudentExamPayload + attemptToken + remainingSeconds (src/types.ts)
// Deploy: supabase functions deploy student-join
// Secrets: ATTEMPT_TOKEN_SECRET, SEB_BROWSER_EXAM_KEY, ALLOWED_ORIGINS.
//          SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are auto-injected.
import {
  adminClient, buildPayload, examQuestionIds, finalizeAttempt, json,
  preflight, sha256Hex, shuffle, signAttemptToken, verifySeb,
} from '../_shared/mod.ts';

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  try {
    const db = adminClient();
    const body = await req.json().catch(() => ({}));
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const name = String(body?.fullName ?? '').trim().replace(/\s+/g, ' ');
    const regNo = String(body?.registrationNumber ?? '').trim().toUpperCase();
    if (!token || token.length < 16 || name.length < 3 || name.length > 100
      || !/^[A-Z0-9-]{4,32}$/.test(regNo)) {
      return json(req, { error: 'token, fullName and valid registrationNumber required' }, 400);
    }

    const tokenHash = await sha256Hex(token);
    const { data: link, error: linkErr } = await db.from('join_links')
      .select('id, faculty_id, exam_id, expires_at, revoked_at, exams(*)')
      .eq('token_hash', tokenHash).maybeSingle();
    if (linkErr) throw linkErr;
    // One generic error: do not reveal whether token/expiry/revoke failed.
    if (!link || link.revoked_at || new Date(link.expires_at) <= new Date()
      || link.exams?.status !== 'published') {
      return json(req, { error: 'Invalid or expired exam link' }, 403);
    }
    const exam = link.exams;

    if (exam.seb_required) {
      const seb = await verifySeb(req, 'student-join', body?.requestUrl);
      if (!seb.seb) {
        return json(req, {
          error: seb.configured
            ? 'Safe Exam Browser verification failed'
            : 'SEB verification is not configured on the server',
        }, seb.configured ? 403 : 503);
      }
    }

    const questionIds = await examQuestionIds(db, exam.id);
    if (questionIds.length === 0) {
      return json(req, { error: 'This exam has no questions yet' }, 409);
    }

    // Upsert student by registration number in this faculty workspace.
    // Existing student's stored name is NOT overwritten (identity snapshot
    // lives on the attempt; mismatch is flagged below).
    let { data: student } = await db.from('students').select('*')
      .eq('faculty_id', link.faculty_id).eq('roll_number', regNo).maybeSingle();
    if (!student) {
      const { data, error } = await db.from('students').insert({
        faculty_id: link.faculty_id, section_id: exam.section_id,
        roll_number: regNo, full_name: name,
      }).select('*').single();
      if (error) {
        // Concurrent join race: fetch the row the other request created.
        ({ data: student } = await db.from('students').select('*')
          .eq('faculty_id', link.faculty_id).eq('roll_number', regNo).maybeSingle());
        if (!student) throw error;
      } else student = data;
    }

    let { data: attempt } = await db.from('attempts').select('*')
      .eq('exam_id', exam.id).eq('student_id', student.id).maybeSingle();
    const resumed = Boolean(attempt);

    if (attempt && attempt.status !== 'in_progress') {
      return json(req, { error: 'This registration number has already submitted this exam' }, 409);
    }
    if (attempt && new Date(attempt.expires_at) <= new Date()) {
      await finalizeAttempt(db, attempt, true);
      return json(req, { error: 'Exam time is over; your attempt was auto-submitted' }, 409);
    }

    if (!attempt) {
      const order = exam.shuffle_questions ? shuffle(questionIds) : questionIds;
      const expiresAt = new Date(Date.now() + exam.duration_minutes * 60_000).toISOString();
      const { data, error } = await db.from('attempts').insert({
        faculty_id: link.faculty_id, exam_id: exam.id, student_id: student.id,
        student_name: name, registration_number: regNo,
        question_order: order, expires_at: expiresAt,
      }).select('*').single();
      if (error) {
        ({ data: attempt } = await db.from('attempts').select('*')
          .eq('exam_id', exam.id).eq('student_id', student.id).maybeSingle());
        if (!attempt || attempt.status !== 'in_progress') throw error;
      } else attempt = data;
    } else if (attempt.student_name
      && attempt.student_name.toLowerCase() !== name.toLowerCase()) {
      await db.from('exam_events').insert({
        faculty_id: link.faculty_id, exam_id: exam.id, attempt_id: attempt.id,
        event_type: 'identity_name_mismatch',
        detail: { entered: name, original: attempt.student_name, registrationNumber: regNo },
      });
    }

    await db.from('exam_events').insert({
      faculty_id: link.faculty_id, exam_id: exam.id, attempt_id: attempt.id,
      event_type: resumed ? 'exam_resumed' : 'exam_started',
      detail: { registrationNumber: regNo },
    });

    const attemptToken = await signAttemptToken({
      attemptId: attempt.id, examId: exam.id, facultyId: link.faculty_id,
      // Valid through expiry + 1h grace so final submit always authenticates.
      exp: Math.floor(new Date(attempt.expires_at).getTime() / 1000) + 3600,
    });
    const payload = await buildPayload(db, attempt, resumed);
    return json(req, { ...payload, attemptToken });
  } catch (e) {
    console.error('student-join', e);
    return json(req, { error: 'Could not join exam. Please retry.' }, 500);
  }
});
