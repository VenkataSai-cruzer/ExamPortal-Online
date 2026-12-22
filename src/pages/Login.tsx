import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, supabaseConfigured } from '../lib/supabase';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onGoogle() {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (err) setError(err.message);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) setError(err.message); else navigate('/dashboard');
  }

  return (
    <main className="container">
      <h1>Faculty sign in</h1>
      {!supabaseConfigured && (
        <p className="card">Supabase is not configured yet. Copy <code>.env.example</code> to
          <code> .env</code> and add your project URL and anon key.</p>
      )}
      <div className="card">
        <button className="btn google" type="button" onClick={onGoogle}>
          Continue with Gmail (Google)
        </button>
        <p className="muted">Faculty workspace is created automatically on first
          Gmail sign-in. Your subjects, exams and storage stay visible only to you.</p>
        <div className="divider">or email</div>
      </div>
      <form className="card" onSubmit={onSubmit}>
        <label>Email<input type="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" required value={password}
          onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="btn" disabled={busy} type="submit">
          {busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
