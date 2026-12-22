import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import FacultyLayout, { Empty, StatusBadge } from '../../components/FacultyLayout';
import { supabase } from '../../lib/supabase';
import { downloadText, errMsg, toCsv, useFacultyId } from '../../lib/faculty';
import type { Answer, Attempt, Exam, ExamEvent, Question } from '../../types';

export default function Results() {
  const { examId } = useParams();
  const { facultyId } = useFacultyId();
  const [exam, setExam] = useState<Exam | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [events, setEvents] = useState<ExamEvent[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!facultyId || !examId) return;
    const [ex, at, ev, eq] = await Promise.all([
      supabase.from('exams').select('*').eq('id', examId).eq('faculty_id', facultyId).maybeSingle(),
      supabase.from('attempts').select('*').eq('exam_id', examId)
        .eq('faculty_id', facultyId).order('started_at'),
      supabase.from('exam_events').select('*').eq('exam_id', examId).eq('faculty_id', facultyId),
      supabase.from('exam_questions').select('question_id').eq('exam_id', examId).eq('faculty_id', facultyId),
    ]);
    if (ex.error) setMessage(errMsg(ex.error));
    setExam((ex.data as Exam | null) ?? null);
    const atts = (at.data ?? []) as Attempt[]; setAttempts(atts);
    setEvents((ev.data ?? []) as ExamEvent[]);
    const qids = ((eq.data ?? []) as Array<{ question_id: string }>).map((r) => r.question_id);
    if (qids.length) {
      const { data } = await supabase.from('questions').select('*')
        .eq('faculty_id', facultyId).in('id', qids);
      setQuestions((data ?? []) as Question[]);
    }
    if (atts.length) {
      const { data } = await supabase.from('answers').select('*')
        .eq('faculty_id', facultyId).in('attempt_id', atts.map((a) => a.id));
      setAnswers((data ?? []) as Answer[]);
    }
  }, [facultyId, examId]);
  useEffect(() => { void load(); }, [load]);

  const flagsFor = (attemptId: string) =>
    events.filter((e) => e.attempt_id === attemptId).length;
  const pct = (a: Attempt) =>
    a.score !== null && a.max_score ? Math.round((a.score / a.max_score) * 1000) / 10 : null;

  const itemAnalysis = useMemo(() => questions.map((q) => {
    const served = answers.filter((a) => a.question_id === q.id);
    const answered = served.filter((a) => a.selected_option);
    const correct = answered.filter((a) => a.selected_option === q.correct_option).length;
    const facility = answered.length ? Math.round((correct / answered.length) * 100) : null;
    return { q, served: served.length, answered: answered.length, correct, facility,
      flag: facility !== null && answered.length >= 5 && facility < 20
        ? 'Very hard or wrong key?' : facility !== null && answered.length >= 5 && facility > 95
        ? 'Very easy' : '' };
  }), [questions, answers]);

  function exportCsv() {
    if (!exam) return;
    downloadText(`${exam.title.replace(/[^a-z0-9]+/gi, '-')}-results.csv`, toCsv([
      ['Name', 'Registration number', 'Score', 'Max score', 'Percent', 'Status', 'Flags', 'Submitted at'],
      ...attempts.map((a) => [a.student_name, a.registration_number, a.score, a.max_score,
        pct(a), a.status, flagsFor(a.id), a.submitted_at]),
    ]));
  }

  async function toggleResultsPublished() {
    if (!facultyId || !exam) return;
    const { error } = await supabase.from('exams')
      .update({ results_published: !exam.results_published })
      .eq('id', exam.id).eq('faculty_id', facultyId);
    setMessage(error ? errMsg(error)
      : exam.results_published ? 'Results hidden from students.' : 'Results published to students.');
    void load();
  }

  return (
    <FacultyLayout title={exam ? `Results — ${exam.title}` : 'Results'}>
      <div className="row-actions" style={{ marginBottom: 16 }}>
        <Link to={`/faculty/exams/${examId}`}>Manage exam</Link>
        <Link to={`/faculty/exams/${examId}/live`}>Live monitoring</Link>
        <button className="btn secondary" onClick={exportCsv} disabled={!attempts.length}>
          Export CSV</button>
        {exam && <button className="btn secondary" onClick={toggleResultsPublished}>
          {exam.results_published ? 'Hide results from students' : 'Publish results to students'}</button>}
        <button className="btn secondary" onClick={load}>Refresh</button>
      </div>
      {message && <p className="form-message" role="status">{message}</p>}
      {attempts.length === 0
        ? <Empty text="No attempts yet. Students appear here once they join via the exam link in SEB." />
        : <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table"><thead><tr>
              <th>Name</th><th>Registration no.</th><th>Score</th><th>%</th>
              <th>Status</th><th>Flags</th><th>Submitted</th></tr></thead>
              <tbody>{attempts.map((a) => (
                <tr key={a.id}>
                  <td>{a.student_name ?? '—'}</td><td>{a.registration_number ?? '—'}</td>
                  <td>{a.score ?? '—'}{a.max_score ? ` / ${a.max_score}` : ''}</td>
                  <td>{pct(a) ?? '—'}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>{flagsFor(a.id)}</td>
                  <td>{a.submitted_at ? new Date(a.submitted_at).toLocaleString() : '—'}</td>
                </tr>))}</tbody></table>
          </div>}

      <h2 style={{ marginTop: 32 }}>Item analysis</h2>
      {itemAnalysis.length === 0
        ? <Empty text="Add questions to the exam to see per-question analysis." />
        : <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table"><thead><tr>
              <th>Question</th><th>Level</th><th>Answered</th><th>Correct</th>
              <th>Facility %</th><th>Note</th></tr></thead>
              <tbody>{itemAnalysis.map(({ q, answered, correct, facility, flag }) => (
                <tr key={q.id}><td>{q.body}</td><td>{q.difficulty}</td>
                  <td>{answered}</td><td>{correct}</td>
                  <td>{facility ?? '—'}</td><td>{flag}</td></tr>))}</tbody></table>
          </div>}
      <p className="muted">Flags are evidence for faculty review, not proof of cheating.</p>
    </FacultyLayout>
  );
}
