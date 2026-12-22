import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import FacultyLayout, { Empty, StatusBadge } from '../../components/FacultyLayout';
import { supabase } from '../../lib/supabase';
import { copyText, errMsg, hashToken, newJoinToken, useFacultyId } from '../../lib/faculty';
import { buildSebConfig, downloadSebConfig, sebLaunchUrl } from '../../lib/seb';
import type { Difficulty, Exam, JoinLink, Question } from '../../types';

export default function ExamDetail() {
  const { examId } = useParams();
  const { facultyId } = useFacultyId();
  const [exam, setExam] = useState<Exam | null>(null);
  const [bank, setBank] = useState<Question[]>([]);
  const [selected, setSelected] = useState<string[]>([]); // question ids in exam, ordered
  const [links, setLinks] = useState<JoinLink[]>([]);
  const [freshLink, setFreshLink] = useState(''); // raw token shown once
  const [expiryHours, setExpiryHours] = useState(24);
  const [quitPassword, setQuitPassword] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!facultyId || !examId) return;
    const [ex, qs, eq, jl] = await Promise.all([
      supabase.from('exams').select('*').eq('id', examId).eq('faculty_id', facultyId).maybeSingle(),
      supabase.from('questions').select('*').eq('faculty_id', facultyId).order('created_at'),
      supabase.from('exam_questions').select('*').eq('exam_id', examId)
        .eq('faculty_id', facultyId).order('position'),
      supabase.from('join_links').select('*').eq('exam_id', examId)
        .eq('faculty_id', facultyId).order('created_at', { ascending: false }),
    ]);
    if (ex.error) setMessage(errMsg(ex.error));
    setExam((ex.data as Exam | null) ?? null);
    setBank((qs.data ?? []) as Question[]);
    setSelected(((eq.data ?? []) as Array<{ question_id: string }>).map((r) => r.question_id));
    setLinks((jl.data ?? []) as JoinLink[]);
  }, [facultyId, examId]);
  useEffect(() => { void load(); }, [load]);

  async function saveSelection(ids: string[]) {
    if (!facultyId || !examId) return;
    setSelected(ids);
    await supabase.from('exam_questions').delete()
      .eq('exam_id', examId).eq('faculty_id', facultyId);
    if (ids.length) {
      const { error } = await supabase.from('exam_questions').insert(
        ids.map((question_id, position) => ({ exam_id: examId, question_id, faculty_id: facultyId, position })));
      if (error) { setMessage(errMsg(error)); void load(); return; }
    }
    setMessage(`${ids.length} question(s) in this exam.`);
  }
  const toggle = (id: string) =>
    void saveSelection(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  function autoPick() {
    if (!exam) return;
    const pool = bank.filter((q) => !exam.subject_id || q.subject_id === exam.subject_id);
    const want = exam.total_questions > 0 ? exam.total_questions : 20;
    // Balanced difficulty mix: ~40% easy, 40% medium, 20% hard, shuffled.
    const byLevel = (d: Difficulty) => pool.filter((q) => q.difficulty === d)
      .sort(() => Math.random() - 0.5);
    const picked: string[] = [];
    const take = (d: Difficulty, n: number) => {
      for (const q of byLevel(d)) { if (picked.length >= want || n-- <= 0) break; picked.push(q.id); }
    };
    take('easy', Math.round(want * 0.4)); take('medium', Math.round(want * 0.4));
    take('hard', want); // fill remainder from hard, then any level
    for (const q of [...pool].sort(() => Math.random() - 0.5)) {
      if (picked.length >= want) break;
      if (!picked.includes(q.id)) picked.push(q.id);
    }
    if (!picked.length) { setMessage('Question bank is empty for this subject.'); return; }
    void saveSelection(picked);
  }

  async function setStatus(status: Exam['status']) {
    if (!facultyId || !exam) return;
    if (status === 'published' && selected.length === 0) {
      setMessage('Add at least one question before publishing.'); return;
    }
    const { error } = await supabase.from('exams').update({ status })
      .eq('id', exam.id).eq('faculty_id', facultyId);
    setMessage(error ? errMsg(error) : `Exam ${status}.`);
    void load();
  }

  async function generateLink() {
    if (!facultyId || !exam) return;
    const token = newJoinToken();
    const { error } = await supabase.from('join_links').insert({
      faculty_id: facultyId, exam_id: exam.id, token_hash: await hashToken(token),
      expires_at: new Date(Date.now() + expiryHours * 3600_000).toISOString(),
    });
    if (error) { setMessage(errMsg(error)); return; }
    setFreshLink(`${window.location.origin}/join/${token}`);
    setMessage('Join link created. Copy it now — the raw token is shown only once; only its hash is stored.');
    void load();
  }
  async function revoke(id: string) {
    if (!facultyId) return;
    const { error } = await supabase.from('join_links')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id).eq('faculty_id', facultyId);
    setMessage(error ? errMsg(error) : 'Link revoked.');
    void load();
  }

  async function downloadSeb() {
    if (!exam || !freshLink) { setMessage('Generate a join link first — the SEB config opens that link.'); return; }
    const xml = await buildSebConfig({
      startUrl: freshLink, quitPassword: quitPassword || undefined,
      allowedUrlPatterns: ['*.supabase.co/*'],
    });
    const slug = exam.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    downloadSebConfig(xml, `${slug}.seb`);
    setMessage('SEB config downloaded. Share the .seb file with students.');
  }

  if (!exam) return <FacultyLayout title="Exam">
    <Empty text={facultyId ? 'Loading exam…' : 'Connect Supabase and sign in to manage this exam.'} />
  </FacultyLayout>;

  return (
    <FacultyLayout title={exam.title}>
      <p className="muted">
        <StatusBadge status={exam.status} /> · {exam.duration_minutes} min ·{' '}
        {selected.length}/{exam.total_questions || '—'} questions · negative {exam.negative_marking} ·{' '}
        results {exam.results_visibility} · webcam {exam.webcam_required ? 'required' : 'optional'} ·{' '}
        SEB {exam.seb_required ? 'required' : 'optional'}
      </p>
      <div className="row-actions" style={{ marginBottom: 16 }}>
        {exam.status !== 'published'
          ? <button className="btn" onClick={() => setStatus('published')}>Publish exam</button>
          : <button className="btn secondary" onClick={() => setStatus('draft')}>Unpublish</button>}
        {exam.status !== 'closed' &&
          <button className="btn secondary" onClick={() => setStatus('closed')}>Close exam</button>}
        <Link className="btn secondary" to={`/faculty/exams/${exam.id}/live`}>Live monitoring</Link>
        <Link className="btn secondary" to={`/faculty/exams/${exam.id}/results`}>Results</Link>
      </div>
      {message && <p className="form-message" role="status">{message}</p>}

      <div className="card">
        <h2>Questions in this exam ({selected.length})</h2>
        <div className="row-actions" style={{ marginBottom: 12 }}>
          <button className="btn secondary" onClick={autoPick}>
            Auto-pick {exam.total_questions || 20} by difficulty mix</button>
          <button className="btn secondary" onClick={() => saveSelection([])}>Clear all</button>
          <Link to="/faculty/questions">Open question bank</Link>
        </div>
        {bank.length === 0
          ? <Empty text="Question bank is empty. Add questions first." />
          : <table className="table"><thead><tr>
              <th>In exam</th><th>Question</th><th>Level</th><th>Marks</th></tr></thead>
            <tbody>{bank.map((q) => (
              <tr key={q.id}>
                <td><input type="checkbox" checked={selected.includes(q.id)}
                  onChange={() => toggle(q.id)} /></td>
                <td>{q.body}</td><td>{q.difficulty}</td><td>{q.marks}</td>
              </tr>))}</tbody></table>}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Student join link</h2>
        <p className="muted">Students open the link in Safe Exam Browser and enter name +
          registration number. The raw token is shown once; only its SHA-256 hash is stored.</p>
        <div className="row-actions">
          <label>Expires in (hours)<input type="number" min={1} max={720} value={expiryHours}
            style={{ width: 120 }} onChange={(e) => setExpiryHours(Number(e.target.value))} /></label>
          <button className="btn" onClick={generateLink}>Generate join link</button>
        </div>
        {freshLink && (
          <div>
            <label>Join link (copy now)<input readOnly value={freshLink} /></label>
            <div className="row-actions">
              <button className="btn secondary" onClick={async () =>
                setMessage(await copyText(freshLink) ? 'Join link copied.' : freshLink)}>
                Copy join link</button>
              <button className="btn secondary" onClick={async () => {
                // seb:// needs a hosted config URL; until hosting exists, share the .seb file.
                const link = sebLaunchUrl(freshLink);
                setMessage(await copyText(link)
                  ? 'seb:// link copied (works when the config is hosted at that URL).'
                  : link);
              }}>Copy seb:// link</button>
            </div>
            <label>SEB quit password (optional, faculty only)<input type="password"
              value={quitPassword} onChange={(e) => setQuitPassword(e.target.value)} /></label>
            <button className="btn" onClick={downloadSeb}>Download SEB config for this exam</button>
          </div>
        )}
        {links.length > 0 && (
          <table className="table" style={{ marginTop: 16 }}><thead><tr>
            <th>Created</th><th>Expires</th><th>State</th><th>Action</th></tr></thead>
            <tbody>{links.map((l) => {
              const state = l.revoked_at ? 'revoked'
                : new Date(l.expires_at) < new Date() ? 'expired' : 'active';
              return <tr key={l.id}>
                <td>{new Date(l.created_at).toLocaleString()}</td>
                <td>{new Date(l.expires_at).toLocaleString()}</td>
                <td><StatusBadge status={state} /></td>
                <td>{state === 'active' &&
                  <button className="btn small danger" onClick={() => revoke(l.id)}>Revoke</button>}</td>
              </tr>;
            })}</tbody></table>
        )}
      </div>
    </FacultyLayout>
  );
}
