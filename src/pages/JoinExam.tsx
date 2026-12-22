import { FormEvent, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function JoinExam() {
  const { token } = useParams();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage('');
    // Student flow goes through the Edge Function; students have no table access.
    const { data, error } = await supabase.functions.invoke('student-join', {
      body: { token, rollNumber, password },
    });
    setBusy(false);
    setMessage(error ? `Could not join: ${error.message}`
      : `Joined: ${JSON.stringify(data)}`);
    // TODO: render exam UI (fullscreen, one-by-one questions, autosave,
    // tab/blur/copy flags via student-submit events).
  }

  return (
    <main className="container">
      <h1>Join exam</h1>
      <p className="muted">Enter your roll number and password. The exam opens
        in fullscreen; leaving the tab is recorded for your faculty.</p>
      <form className="card" onSubmit={onSubmit}>
        <label>Roll number<input required value={rollNumber}
          onChange={(e) => setRollNumber(e.target.value)} /></label>
        <label>Password<input type="password" required value={password}
          onChange={(e) => setPassword(e.target.value)} /></label>
        {message && <p role="status">{message}</p>}
        <button className="btn" disabled={busy} type="submit">
          {busy ? 'Joining…' : 'Join exam'}</button>
      </form>
    </main>
  );
}
