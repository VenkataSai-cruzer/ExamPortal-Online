import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import FacultyLayout, { Empty, StatusBadge } from '../../components/FacultyLayout';
import { supabase } from '../../lib/supabase';
import { errMsg, useFacultyId } from '../../lib/faculty';
import type { Attempt, Exam, ExamEvent } from '../../types';

export default function Live() {
  const { examId } = useParams();
  const { facultyId } = useFacultyId();
  const [exam, setExam] = useState<Exam | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [answered, setAnswered] = useState<Record<string, number>>({});
  const [events, setEvents] = useState<ExamEvent[]>([]);
  const [message, setMessage] = useState('');
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const load = useCallback(async () => {
    if (!facultyId || !examId) return;
    const [ex, at, ev] = await Promise.all([
      supabase.from('exams').select('*').eq('id', examId).eq('faculty_id', facultyId).maybeSingle(),
      supabase.from('attempts').select('*').eq('exam_id', examId)
        .eq('faculty_id', facultyId).order('started_at'),
      supabase.from('exam_events').select('*').eq('exam_id', examId)
        .eq('faculty_id', facultyId).order('created_at', { ascending: false }).limit(100),
    ]);
    if (ex.error) setMessage(errMsg(ex.error));
    setExam((ex.data as Exam | null) ?? null);
    const atts = (at.data ?? []) as Attempt[]; setAttempts(atts);
    setEvents((ev.data ?? []) as ExamEvent[]);
    if (atts.length) {
      const { data } = await supabase.from('answers').select('attempt_id,selected_option')
        .eq('faculty_id', facultyId).in('attempt_id', atts.map((a) => a.id));
      const counts: Record<string, number> = {};
      for (const row of (data ?? []) as Array<{ attempt_id: string; selected_option: string | null }>) {
        if (row.selected_option) counts[row.attempt_id] = (counts[row.attempt_id] ?? 0) + 1;
      }
      setAnswered(counts);
    }
    setLastRefresh(new Date());
  }, [facultyId, examId]);

  useEffect(() => {
    void load();
    // Poll every 5s; Realtime subscription below refreshes instantly when
    // the project has Realtime enabled for these tables.
    const timer = window.setInterval(() => void load(), 5000);
    let channel: ReturnType<typeof supabase.channel> | null = null;
    if (facultyId && examId) {
      channel = supabase.channel(`live-${examId}`)
        .on('postgres_changes',
          { event: '*', schema: 'public', table: 'attempts', filter: `exam_id=eq.${examId}` },
          () => void load())
        .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'exam_events', filter: `exam_id=eq.${examId}` },
          () => void load())
        .subscribe();
    }
    return () => {
      window.clearInterval(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [load, facultyId, examId]);

  const writing = attempts.filter((a) => a.status === 'in_progress').length;
  const submitted = attempts.filter((a) => a.status !== 'in_progress').length;
  const flagsFor = (id: string) => events.filter((e) => e.attempt_id === id).length;
  const nameFor = (id: string | null) => {
    const a = attempts.find((x) => x.id === id);
    return a ? `${a.student_name ?? ''} (${a.registration_number ?? ''})` : '—';
  };
  const remaining = (a: Attempt) => {
    const s = Math.max(0, Math.floor((new Date(a.expires_at).getTime() - Date.now()) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <FacultyLayout title={exam ? `Live — ${exam.title}` : 'Live monitoring'}>
      <div className="row-actions" style={{ marginBottom: 16 }}>
        <Link to={`/faculty/exams/${examId}`}>Manage exam</Link>
        <Link to={`/faculty/exams/${examId}/results`}>Results</Link>
        <span className="muted">Writing {writing} · Submitted {submitted} · Total {attempts.length}
          {lastRefresh ? ` · refreshed ${lastRefresh.toLocaleTimeString()}` : ''}</span>
      </div>
      {message && <p className="form-message" role="status">{message}</p>}
      {attempts.length === 0
        ? <Empty text="No students yet. Publish the exam and share the join link / SEB config." />
        : <div className="live-grid">
            {attempts.map((a) => (
              <div className="card" key={a.id}>
                <strong>{a.student_name ?? 'Student'}</strong>
                <div className="muted">{a.registration_number ?? ''}</div>
                <p><StatusBadge status={a.status} /></p>
                <p className="muted" style={{ margin: 0 }}>
                  Answered {answered[a.id] ?? 0} · Flags {flagsFor(a.id)}
                  {a.status === 'in_progress' ? ` · Time left ${remaining(a)}` : ''}
                </p>
              </div>))}
          </div>}

      <h2 style={{ marginTop: 32 }}>Flags feed</h2>
      {events.length === 0
        ? <Empty text="No flags recorded. Tab switches, copy attempts, fullscreen exits and webcam events appear here." />
        : <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table"><thead><tr><th>Time</th><th>Student</th><th>Event</th></tr></thead>
              <tbody>{events.map((e) => (
                <tr key={e.id}>
                  <td>{new Date(e.created_at).toLocaleTimeString()}</td>
                  <td>{nameFor(e.attempt_id)}</td>
                  <td>{e.event_type.replace(/_/g, ' ')}</td>
                </tr>))}</tbody></table>
          </div>}
      <p className="muted">Flags are evidence for faculty review, not proof of cheating.</p>
    </FacultyLayout>
  );
}
