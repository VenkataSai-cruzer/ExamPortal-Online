import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import SebConfigTools from '../components/SebConfigTools';
import { SkeletonRows } from '../components/Loading';

interface Profile { full_name: string; institution: string; storage_quota_bytes: number }

export default function Dashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate('/login'); return; }
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      setProfile(data as Profile | null);
      // RLS returns only this faculty's rows.
      for (const table of ['subjects', 'sections', 'students', 'questions', 'exams']) {
        const { count } = await supabase.from(table).select('*', { count: 'exact', head: true });
        setCounts((c) => ({ ...c, [table]: count ?? 0 }));
      }
      setLoading(false);
    })();
  }, [navigate]);

  return (
    <main className="container">
      <h1>Faculty dashboard</h1>
      <p className="muted">{profile?.full_name || 'Faculty'}
        {profile?.institution ? ` · ${profile.institution}` : ''} · storage quota{' '}
        {profile ? `${Math.round(profile.storage_quota_bytes / 1048576)} MB` : '—'}</p>
      {loading && <SkeletonRows rows={3} label="Loading your workspace…" />}
      <div className="card">
        <p>Subjects: {counts.subjects ?? '…'} · Sections: {counts.sections ?? '…'} ·
          Students: {counts.students ?? '…'} · Questions: {counts.questions ?? '…'} ·
          Exams: {counts.exams ?? '…'}</p>
        <p className="row-actions">
          <Link className="btn" to="/faculty/exams">My exams</Link>
          <Link className="btn secondary" to="/faculty/questions">Question bank</Link>
          <Link className="btn secondary" to="/faculty/subjects">Subjects</Link>
          <Link className="btn secondary" to="/faculty/sections">Sections</Link>
        </p>
        <button className="btn" onClick={async () => {
          await supabase.auth.signOut(); navigate('/');
        }}>Sign out</button>{' '}
        <Link to="/">Home</Link>
      </div>
      <SebConfigTools />
    </main>
  );
}
