import { FormEvent, useCallback, useEffect, useState } from 'react';
import FacultyLayout, { Empty } from '../../components/FacultyLayout';
import { supabase } from '../../lib/supabase';
import { errMsg, useFacultyId } from '../../lib/faculty';

// Generic name-list CRUD used for Subjects and Sections. Every query is
// scoped faculty_id = auth.uid(); RLS enforces the same server-side.
function NameCrud({ table, title, placeholder, hint }: {
  table: 'subjects' | 'sections'; title: string; placeholder: string; hint: string;
}) {
  const { facultyId, ready } = useFacultyId();
  const [rows, setRows] = useState<Array<{ id: string; name: string }>>([]);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!facultyId) return;
    const { data, error } = await supabase.from(table)
      .select('id,name').eq('faculty_id', facultyId).order('name');
    if (error) setMessage(errMsg(error)); else setRows(data ?? []);
  }, [facultyId, table]);
  useEffect(() => { void load(); }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault(); if (!facultyId || !name.trim()) return;
    const { error } = await supabase.from(table)
      .insert({ faculty_id: facultyId, name: name.trim() });
    setMessage(error ? errMsg(error) : `Added ${name.trim()}.`);
    if (!error) { setName(''); void load(); }
  }
  async function saveEdit() {
    if (!facultyId || !editing?.name.trim()) return;
    const { error } = await supabase.from(table)
      .update({ name: editing.name.trim() })
      .eq('id', editing.id).eq('faculty_id', facultyId);
    setMessage(error ? errMsg(error) : 'Saved.');
    if (!error) { setEditing(null); void load(); }
  }
  async function remove(id: string) {
    if (!facultyId || !window.confirm('Delete this entry? Linked exams/questions keep existing with this cleared.')) return;
    const { error } = await supabase.from(table).delete()
      .eq('id', id).eq('faculty_id', facultyId);
    setMessage(error ? errMsg(error) : 'Deleted.');
    void load();
  }

  return (
    <FacultyLayout title={title}>
      <p className="muted">{hint}</p>
      <form className="card" onSubmit={add}>
        <label>New {title.slice(0, -1).toLowerCase()}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} /></label>
        <button className="btn" disabled={!facultyId}>Add</button>
        {message && <p className="form-message" role="status">{message}</p>}
      </form>
      <div style={{ height: 16 }} />
      {ready && facultyId && rows.length === 0
        ? <Empty text={`No ${title.toLowerCase()} yet. Add your first one above.`} />
        : rows.length > 0 && (
          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table"><thead><tr><th>Name</th><th>Actions</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}>
                  <td>{editing?.id === r.id
                    ? <input value={editing.name} style={{ margin: 0 }}
                        onChange={(e) => setEditing({ id: r.id, name: e.target.value })} />
                    : r.name}</td>
                  <td><div className="row-actions">
                    {editing?.id === r.id
                      ? <><button className="btn small" onClick={saveEdit}>Save</button>
                          <button className="btn small secondary" onClick={() => setEditing(null)}>Cancel</button></>
                      : <button className="btn small secondary" onClick={() => setEditing(r)}>Rename</button>}
                    <button className="btn small danger" onClick={() => remove(r.id)}>Delete</button>
                  </div></td>
                </tr>))}
              </tbody></table>
          </div>)}
    </FacultyLayout>
  );
}

export function Subjects() {
  return <NameCrud table="subjects" title="Subjects" placeholder="e.g. Data Structures"
    hint="Your subjects only — other faculty cannot see or use them." />;
}
export function Sections() {
  return <NameCrud table="sections" title="Sections" placeholder="e.g. III CSE-A"
    hint="Class sections you teach, e.g. III CSE-A. Exams can target one section." />;
}
