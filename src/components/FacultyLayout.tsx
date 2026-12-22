import { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { supabaseConfigured } from '../lib/supabase';

export function NotConfigured() {
  return (
    <div className="card legal-note">
      <strong>Supabase is not connected yet.</strong>
      <p className="muted" style={{ margin: '6px 0 0' }}>
        This page is built and ready — create the free Supabase project, run
        <code> supabase/schema.sql</code>, and set <code>VITE_SUPABASE_URL</code> /
        <code> VITE_SUPABASE_ANON_KEY</code> (see README). Your data will appear here,
        scoped to your faculty account by Row Level Security.
      </p>
    </div>
  );
}

export default function FacultyLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="container wide">
      <nav className="faculty-nav">
        <Link to="/dashboard" className="brand">ExamPortal Online</Link>
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/faculty/subjects">Subjects</NavLink>
        <NavLink to="/faculty/sections">Sections</NavLink>
        <NavLink to="/faculty/questions">Questions</NavLink>
        <NavLink to="/faculty/exams">Exams</NavLink>
        <span style={{ flex: 1 }} />
        <Link to="/">Website</Link>
      </nav>
      <h1>{title}</h1>
      {!supabaseConfigured && <NotConfigured />}
      {children}
    </main>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="card"><p className="muted" style={{ margin: 0 }}>{text}</p></div>;
}
export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge badge-${status}`}>{status.replace(/_/g, ' ')}</span>;
}
