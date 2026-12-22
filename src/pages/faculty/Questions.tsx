import { FormEvent, useCallback, useEffect, useState } from 'react';
import FacultyLayout, { Empty } from '../../components/FacultyLayout';
import { supabase } from '../../lib/supabase';
import { downloadText, errMsg, parseCsv, toCsv, useFacultyId } from '../../lib/faculty';
import type { Difficulty, OptionKey, Question, Subject } from '../../types';

const KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const blank = () => ({
  body: '', subject_id: '', difficulty: 'medium' as Difficulty, marks: 1,
  correct_option: 'A' as OptionKey, options: { A: '', B: '', C: '', D: '' },
});

export default function Questions() {
  const { facultyId } = useFacultyId();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [rows, setRows] = useState<Question[]>([]);
  const [form, setForm] = useState(blank());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterSubject, setFilterSubject] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!facultyId) return;
    const [{ data: subs }, { data: qs, error }] = await Promise.all([
      supabase.from('subjects').select('*').eq('faculty_id', facultyId).order('name'),
      supabase.from('questions').select('*').eq('faculty_id', facultyId)
        .order('created_at', { ascending: false }),
    ]);
    setSubjects((subs ?? []) as Subject[]);
    if (error) setMessage(errMsg(error)); else setRows((qs ?? []) as Question[]);
  }, [facultyId]);
  useEffect(() => { void load(); }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault(); if (!facultyId) return;
    if (KEYS.some((k) => !form.options[k].trim())) { setMessage('All four options are required.'); return; }
    const payload = {
      faculty_id: facultyId, body: form.body.trim(),
      subject_id: form.subject_id || null, difficulty: form.difficulty,
      marks: Number(form.marks) || 1, correct_option: form.correct_option, options: form.options,
    };
    const { error } = editingId
      ? await supabase.from('questions').update(payload)
          .eq('id', editingId).eq('faculty_id', facultyId)
      : await supabase.from('questions').insert(payload);
    setMessage(error ? errMsg(error) : editingId ? 'Question updated.' : 'Question added.');
    if (!error) { setForm(blank()); setEditingId(null); void load(); }
  }

  async function importCsv(file: File) {
    if (!facultyId) return;
    const parsed = parseCsv(await file.text());
    // Header: question,A,B,C,D,correct,difficulty,marks,subject(optional name)
    const body = parsed.length && /question/i.test(parsed[0][0]) ? parsed.slice(1) : parsed;
    const inserts = [];
    let skipped = 0;
    for (const r of body) {
      const [q, a, b, c, d, correct, difficulty, marks, subjectName] = r.map((x) => (x ?? '').trim());
      const key = (correct || 'A').toUpperCase() as OptionKey;
      if (!q || !a || !b || !c || !d || !KEYS.includes(key)) { skipped++; continue; }
      inserts.push({
        faculty_id: facultyId, body: q, options: { A: a, B: b, C: c, D: d },
        correct_option: key,
        difficulty: (['easy', 'medium', 'hard'].includes((difficulty || '').toLowerCase())
          ? difficulty.toLowerCase() : 'medium') as Difficulty,
        marks: Number(marks) || 1,
        subject_id: subjects.find((s) => s.name.toLowerCase() === (subjectName || '').toLowerCase())?.id
          ?? (form.subject_id || null),
      });
    }
    if (!inserts.length) { setMessage('No valid rows found in that CSV.'); return; }
    const { error } = await supabase.from('questions').insert(inserts);
    setMessage(error ? errMsg(error)
      : `Imported ${inserts.length} questions${skipped ? `, skipped ${skipped} invalid rows` : ''}.`);
    void load();
  }

  const visible = rows.filter((q) => !filterSubject || q.subject_id === filterSubject);
  const subjectName = (id: string | null) => subjects.find((s) => s.id === id)?.name ?? '—';

  return (
    <FacultyLayout title="Question bank">
      <form className="card" onSubmit={save}>
        <h2>{editingId ? 'Edit question' : 'Add question'}</h2>
        <label>Question<textarea required rows={3} value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
        <div className="form-grid">
          {KEYS.map((k) => (
            <label key={k}>Option {k}<input required value={form.options[k]}
              onChange={(e) => setForm({ ...form, options: { ...form.options, [k]: e.target.value } })} /></label>
          ))}
          <label>Correct option<select value={form.correct_option}
            onChange={(e) => setForm({ ...form, correct_option: e.target.value as OptionKey })}>
            {KEYS.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label>Difficulty<select value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}>
            <option>easy</option><option>medium</option><option>hard</option></select></label>
          <label>Marks<input type="number" min={0.25} step={0.25} value={form.marks}
            onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })} /></label>
          <label>Subject<select value={form.subject_id}
            onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">No subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></label>
        </div>
        <div className="row-actions">
          <button className="btn" disabled={!facultyId}>{editingId ? 'Save changes' : 'Add question'}</button>
          {editingId && <button type="button" className="btn secondary"
            onClick={() => { setEditingId(null); setForm(blank()); }}>Cancel edit</button>}
        </div>
        {message && <p className="form-message" role="status">{message}</p>}
      </form>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Import from CSV</h2>
        <p className="muted">Columns: <code>question,A,B,C,D,correct,difficulty,marks,subject</code>.
          Correct is A–D; difficulty easy/medium/hard; subject name optional.</p>
        <div className="row-actions">
          <input type="file" accept=".csv,text/csv" style={{ width: 'auto' }} disabled={!facultyId}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importCsv(f); e.target.value = ''; }} />
          <button className="btn secondary" onClick={() => downloadText('questions-template.csv',
            toCsv([['question', 'A', 'B', 'C', 'D', 'correct', 'difficulty', 'marks', 'subject'],
              ['Which structure is FIFO?', 'Stack', 'Queue', 'Tree', 'Graph', 'B', 'easy', 1, 'Data Structures']]))}>
            Download template</button>
        </div>
      </div>

      <div style={{ height: 16 }} />
      <label>Filter by subject<select value={filterSubject}
        onChange={(e) => setFilterSubject(e.target.value)} style={{ maxWidth: 320 }}>
        <option value="">All subjects</option>
        {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select></label>
      {visible.length === 0
        ? <Empty text="No questions yet. Add one above or import a CSV." />
        : <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table"><thead><tr>
              <th>Question</th><th>Subject</th><th>Level</th><th>Marks</th><th>Key</th><th>Actions</th>
            </tr></thead><tbody>
              {visible.map((q) => (
                <tr key={q.id}>
                  <td>{q.body}<div className="muted">{KEYS.map((k) => `${k}. ${q.options[k]}`).join(' · ')}</div></td>
                  <td>{subjectName(q.subject_id)}</td><td>{q.difficulty}</td>
                  <td>{q.marks}</td><td><strong>{q.correct_option}</strong></td>
                  <td><div className="row-actions">
                    <button className="btn small secondary" onClick={() => {
                      setEditingId(q.id);
                      setForm({ body: q.body, subject_id: q.subject_id ?? '', difficulty: q.difficulty,
                        marks: q.marks, correct_option: q.correct_option, options: q.options });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}>Edit</button>
                    <button className="btn small danger" onClick={async () => {
                      if (!facultyId || !window.confirm('Delete this question?')) return;
                      const { error } = await supabase.from('questions').delete()
                        .eq('id', q.id).eq('faculty_id', facultyId);
                      setMessage(error ? errMsg(error) : 'Deleted.'); void load();
                    }}>Delete</button>
                  </div></td>
                </tr>))}
            </tbody></table>
          </div>}
    </FacultyLayout>
  );
}
