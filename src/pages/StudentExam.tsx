import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { ExamSecurity, type Violation } from '../lib/examSecurity';
import type { OptionKey, StudentExamPayload } from '../types';

// Student exam. Questions come from Edge Functions WITHOUT the answer key;
// autosave / flags / submit go back through student-submit. When Supabase
// is not configured (or attemptId is "demo") sample questions run locally
// so the UI, timer, flags and webcam can be tested end to end.
const DEMO: StudentExamPayload = {
  attemptId: 'demo',
  exam: { title: 'Demo — Data Structures', durationMinutes: 10, webcamRequired: false },
  expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  answers: {},
  questions: [
    { id: 'd1', body: 'Which data structure follows FIFO?', difficulty: 'easy', marks: 1,
      options: { A: 'Stack', B: 'Queue', C: 'Tree', D: 'Graph' } },
    { id: 'd2', body: 'Worst-case time of binary search on a sorted array?', difficulty: 'medium', marks: 1,
      options: { A: 'O(n)', B: 'O(log n)', C: 'O(n log n)', D: 'O(1)' } },
    { id: 'd3', body: 'Inorder traversal of a BST gives keys in…', difficulty: 'medium', marks: 1,
      options: { A: 'Random order', B: 'Descending order', C: 'Ascending order', D: 'Level order' } },
    { id: 'd4', body: 'Which sort is stable and O(n log n) worst case?', difficulty: 'hard', marks: 1,
      options: { A: 'Quick sort', B: 'Heap sort', C: 'Merge sort', D: 'Selection sort' } },
  ],
};

export default function StudentExam() {
  const { attemptId } = useParams();
  const demo = !supabaseConfigured || attemptId === 'demo';
  const [payload, setPayload] = useState<StudentExamPayload | null>(demo ? DEMO : null);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [snapshots, setSnapshots] = useState(0);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const securityRef = useRef<ExamSecurity | null>(null);
  const submittedRef = useRef(false);

  const attemptToken = sessionStorage.getItem(`attempt-token-${attemptId}`) ?? undefined;

  const callFn = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke('student-submit', {
      body: { attemptId, attemptToken, ...body },
    });
    if (error) throw error;
    return data;
  }, [attemptId, attemptToken]);

  // Load payload: join response cached by JoinExam, else Edge Function get.
  useEffect(() => {
    if (demo) return;
    const cached = sessionStorage.getItem(`attempt-payload-${attemptId}`);
    if (cached) {
      try {
        const p = JSON.parse(cached) as StudentExamPayload;
        setPayload(p); setAnswers(p.answers ?? {}); return;
      } catch { /* fall through to fetch */ }
    }
    callFn({ action: 'get' }).then((data) => {
      const p = data as StudentExamPayload;
      setPayload(p); setAnswers(p.answers ?? {});
    }).catch((e) => setMessage(`Could not load exam: ${e.message ?? e}`));
  }, [demo, attemptId, callFn]);

  const submit = useCallback(async (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    securityRef.current?.stop();
    if (demo) {
      setSubmitted(true);
      setMessage(auto ? 'Time up — demo exam auto-submitted.'
        : 'Demo exam submitted. Connect Supabase for server-side scoring.');
      return;
    }
    try {
      const data = await callFn({ action: 'submit', answers });
      setSubmitted(true);
      setMessage(data?.score !== undefined
        ? `Submitted. Score ${data.score} / ${data.maxScore}.`
        : 'Submitted. Results will be published by your faculty.');
    } catch (e) {
      submittedRef.current = false;
      setMessage(`Submit failed, answers are autosaved — retry. ${(e as Error).message ?? ''}`);
    }
  }, [demo, answers, callFn]);

  // Timer from server expiry.
  useEffect(() => {
    if (!payload) return;
    const tick = () => {
      const s = Math.max(0, Math.floor((new Date(payload.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(s);
      if (s === 0) void submit(true);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [payload, submit]);

  // Security: flags + webcam snapshots (upload via Edge Function when live).
  useEffect(() => {
    if (!payload || submitted) return;
    const security = new ExamSecurity({
      onViolation: (v) => {
        setViolations((prev) => [v, ...prev].slice(0, 50));
        if (!demo) void callFn({ action: 'event', event: v }).catch(() => {});
      },
      onSnapshot: (blob, reason) => {
        setSnapshots((n) => n + 1);
        if (!demo) {
          void blob.arrayBuffer().then((buf) => {
            const bytes = new Uint8Array(buf); let bin = '';
            for (let i = 0; i < bytes.length; i += 32768) {
              bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
            }
            return callFn({ action: 'snapshot', reason, imageBase64: btoa(bin) });
          }).catch(() => {});
        }
      },
    });
    securityRef.current = security;
    security.startMonitoring();
    void security.requestFullscreen();
    if (payload.exam.webcamRequired) void security.startWebcam();
    return () => security.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(payload), demo]);

  function choose(qid: string, option: OptionKey) {
    const next = { ...answers, [qid]: option };
    setAnswers(next);
    if (!demo) void callFn({ action: 'autosave', answers: { [qid]: option } })
      .catch(() => setMessage('Autosave failed — check connection, answer kept on screen.'));
  }

  if (!payload) return <main className="container"><h1>Exam</h1>
    <p className="muted">{message || 'Loading your exam…'}</p></main>;

  const q = payload.questions[index];
  const answeredCount = Object.keys(answers).length;
  const mmss = secondsLeft === null ? '—'
    : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <main className="container">
      <p className="eyebrow">{demo ? 'Demo mode — sample questions' : 'Online exam'}</p>
      <h1>{payload.exam.title}</h1>
      <p className="muted">Time left <strong>{mmss}</strong> · Answered {answeredCount}/
        {payload.questions.length} · Flags {violations.length} · Webcam snapshots {snapshots}</p>

      {submitted ? (
        <div className="card">
          <h2>Exam submitted</h2>
          <p>{message}</p>
          <p className="muted">You may now quit Safe Exam Browser
            (faculty quit password if one was set).</p>
          <Link to="/">Back to website</Link>
        </div>
      ) : q ? (
        <div className="card">
          <p className="muted">Question {index + 1} of {payload.questions.length} ·{' '}
            {q.difficulty} · {q.marks} mark(s)</p>
          <h2>{q.body}</h2>
          {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => (
            <button key={k} className={`option${answers[q.id] === k ? ' selected' : ''}`}
              onClick={() => choose(q.id, k)}>
              <strong>{k}.</strong> {q.options[k]}
            </button>
          ))}
          <div className="palette">
            {payload.questions.map((qq, i) => (
              <button key={qq.id} onClick={() => setIndex(i)}
                className={`${answers[qq.id] ? 'answered' : ''}${i === index ? ' current' : ''}`}>
                {i + 1}
              </button>
            ))}
          </div>
          <div className="row-actions">
            <button className="btn secondary" disabled={index === 0}
              onClick={() => setIndex(index - 1)}>Previous</button>
            <button className="btn secondary" disabled={index >= payload.questions.length - 1}
              onClick={() => setIndex(index + 1)}>Next</button>
            <span style={{ flex: 1 }} />
            <button className="btn" onClick={() => {
              if (window.confirm(`Submit exam? ${answeredCount}/${payload.questions.length} answered.`)) {
                void submit();
              }
            }}>Submit exam</button>
          </div>
          {message && <p role="status">{message}</p>}
          {violations.length > 0 && (
            <p className="muted">Latest flag: {violations[0].type.replace(/_/g, ' ')} — recorded
              for faculty review.</p>
          )}
        </div>
      ) : <div className="card"><p>No questions in this exam yet.</p></div>}
    </main>
  );
}
