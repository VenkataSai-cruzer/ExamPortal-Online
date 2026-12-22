import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FacultyLayout, { Empty, StatusBadge } from '../../components/FacultyLayout';
import { supabase } from '../../lib/supabase';
import { errMsg, useFacultyId } from '../../lib/faculty';
import type { Exam, ResultsVisibility, Section, Subject } from '../../types';

export default function Exams() {
  const { facultyId } = useFacultyId();
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    title: '', subject_id: '', section_id: '', duration_minutes: 60,
    total_questions: 20, shuffle_questions: true, negative_marking: 0,
    results_visibility: 'manual' as ResultsVisibility,
    webcam_required: true, seb_required: true, is_practice: false,
  });

  const load = useCallback(async () => {
    if (!facultyId) return;
    const [ex, su, se] = await Promise.all([
      supabase.from('exams').select('*').eq('faculty_id', facultyId)
        .order('created_at', { ascending: false }),
      supabase.from('subjects').select('*').eq('faculty_id', facultyId).order('name'),
      supabase.from('sections').select('*').eq('faculty_id', facultyId).order('name'),
    ]);
    if (ex.error) setMessage(errMsg(ex.error)); else setExams((ex.data ?? []) as Exam[]);
    setSubjects((su.data ?? []) as Subject[]); setSections((se.data ?? []) as Section[]);
  }, [facultyId]);
  useEffect(() => { void load(); }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault(); if (!facultyId) return;
    const { data, error } = await supabase.from('exams').insert({
      faculty_id: facultyId, title: form.title.trim(),
      subject_id: form.subject_id || null, section_id: form.section_id || null,
      duration_minutes: Number(form.duration_minutes) || 60,
      total_questions: Number(form.total_questions) || 0,
      shuffle_questions: form.shuffle_questions,
      negative_marking: Number(form.negative_marking) || 0,
      results_visibility: form.results_visibility,
      webcam_required: form.webcam_required, seb_required: form.seb_required,
      is_practice: form.is_practice, status: 'draft',
    }).select('*').single();
    if (error) { setMessage(errMsg(error)); return; }
    navigate(`/faculty/exams/${(data as Exam).id}`);
  }

  const nameOf = (list: Array<{ id: string; name: string }>, id: string | null) =>
    list.find((x) => x.id === id)?.name ?? '—';

  return (
    <FacultyLayout title="Exams">
      <form className="card" onSubmit={create}>
        <h2>Create exam</h2>
        <label>Title<input required value={form.title} placeholder="e.g. DSA Mid-1 — III CSE"
          onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        <div className="form-grid">
          <label>Subject<select value={form.subject_id}
            onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            <option value="">No subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Section<select value={form.section_id}
            onChange={(e) => setForm({ ...form, section_id: e.target.value })}>
            <option value="">Any section</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Duration (minutes)<input type="number" min={1} value={form.duration_minutes}
            onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} /></label>
          <label>Total questions<input type="number" min={0} value={form.total_questions}
            onChange={(e) => setForm({ ...form, total_questions: Number(e.target.value) })} /></label>
          <label>Negative marking (per wrong)<input type="number" min={0} step={0.25}
            value={form.negative_marking}
            onChange={(e) => setForm({ ...form, negative_marking: Number(e.target.value) })} /></label>
          <label>Results visibility<select value={form.results_visibility}
            onChange={(e) => setForm({ ...form, results_visibility: e.target.value as ResultsVisibility })}>
            <option value="manual">Manual — I publish later</option>
            <option value="immediate">Immediate after submit</option>
            <option value="hidden">Hidden from students</option></select></label>
        </div>
        <div className="row-actions" style={{ gap: 24 }}>
          {([['shuffle_questions', 'Shuffle questions per student'],
             ['webcam_required', 'Webcam required'],
             ['seb_required', 'Safe Exam Browser required'],
             ['is_practice', 'Practice exam']] as const).map(([key, label]) => (
            <label key={key}><input type="checkbox" checked={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />{label}</label>
          ))}
        </div>
        <p style={{ marginTop: 16 }}>
          <button className="btn" disabled={!facultyId}>Create draft exam</button></p>
        {message && <p className="form-message" role="status">{message}</p>}
      </form>

      <div style={{ height: 16 }} />
      {exams.length === 0
        ? <Empty text="No exams yet. Create a draft above, then add questions and publish." />
        : <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table"><thead><tr>
              <th>Exam</th><th>Subject</th><th>Section</th><th>Duration</th><th>Status</th><th>Open</th>
            </tr></thead><tbody>
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td><strong>{ex.title}</strong>{ex.is_practice ? ' (practice)' : ''}</td>
                  <td>{nameOf(subjects, ex.subject_id)}</td>
                  <td>{nameOf(sections, ex.section_id)}</td>
                  <td>{ex.duration_minutes} min</td>
                  <td><StatusBadge status={ex.status} /></td>
                  <td><div className="row-actions">
                    <Link to={`/faculty/exams/${ex.id}`}>Manage</Link>
                    <Link to={`/faculty/exams/${ex.id}/live`}>Live</Link>
                    <Link to={`/faculty/exams/${ex.id}/results`}>Results</Link>
                  </div></td>
                </tr>))}
            </tbody></table>
          </div>}
    </FacultyLayout>
  );
}
