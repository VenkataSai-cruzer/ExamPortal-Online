import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { FieldError } from '../components/Loading';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string,string>>({});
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
    const errs: Record<string,string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Enter a valid email address.';
    if (!password) errs.password = 'Enter your password.';
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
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
      <form className="card" onSubmit={onSubmit} noValidate>
        <label>Email<input type="email" required value={email} autoComplete="email"
          aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
          onChange={(e) => setEmail(e.target.value)} /></label>
        <FieldError id="login-email-error" message={fieldErrors.email} />
        <label>Password<input type="password" required value={password} autoComplete="current-password"
          aria-invalid={!!fieldErrors.password} aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
          onChange={(e) => setPassword(e.target.value)} /></label>
        <FieldError id="login-password-error" message={fieldErrors.password} />
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn" disabled={busy} type="submit">
          {busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
