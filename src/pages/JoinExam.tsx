import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { buildSebConfig, downloadSebConfig, isSebUserAgent } from '../lib/seb';
import { checkSebWithServer, type SebCheckResult } from '../lib/sebCheck';
import SebInstructions from '../components/SebInstructions';

// Student join. The exam requires Safe Exam Browser: opened in a normal
// browser this page only offers the .seb config download + instructions;
// opened inside SEB it verifies with the server (seb-check) and enables
// login. No browser extension is required.
export default function JoinExam() {
  const { token } = useParams();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sebUa] = useState(() => isSebUserAgent());
  const [sebCheck, setSebCheck] = useState<SebCheckResult | null>(null);
  const [webcam, setWebcam] = useState<'untested' | 'ok' | 'denied'>('untested');

  useEffect(() => {
    if (sebUa) void checkSebWithServer().then(setSebCheck);
  }, [sebUa]);

  const sebVerified = sebUa && sebCheck?.seb === true;

  async function onDownloadConfig() {
    const xml = await buildSebConfig({
      startUrl: window.location.href,
      allowedUrlPatterns: ['*.supabase.co/*'],
    });
    downloadSebConfig(xml, 'examportal-exam.seb');
  }

  async function onTestWebcam() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.getTracks().forEach((t) => t.stop());
      setWebcam('ok');
    } catch {
      setWebcam('denied');
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage('');
    // Re-verify SEB with the server immediately before starting; the
    // student-join function will repeat this check server-side.
    const check = await checkSebWithServer();
    setSebCheck(check);
    if (!sebUa || !check.seb) {
      setBusy(false);
      setMessage('Safe Exam Browser verification failed. Open the exam config in SEB and try again.');
      return;
    }
    // Student flow goes through the Edge Function; students have no table access.
    const { data, error } = await supabase.functions.invoke('student-join', {
      body: { token, rollNumber, password },
    });
    setBusy(false);
    setMessage(error ? `Could not join: ${error.message}`
      : `Joined: ${JSON.stringify(data)}`);
    // TODO: render exam UI (SEB kiosk fullscreen, one-by-one questions,
    // autosave, webcam snapshots + tab/blur/copy flags via examSecurity).
  }

  const row = (label: string, ok: boolean | null, note: string) => (
    <li>
      {ok === null ? '…' : ok ? '✅' : '❌'} <strong>{label}</strong> — <span className="muted">{note}</span>
    </li>
  );

  return (
    <main className="container">
      <h1>Join exam</h1>
      <div className="card">
        <h2>Security checklist</h2>
        <ul>
          {row('Safe Exam Browser', sebUa,
            sebUa ? 'detected' : 'not detected — this looks like a normal browser')}
          {row('SEB server verification', sebUa ? (sebCheck ? sebCheck.seb : null) : false,
            sebVerified ? 'Browser Exam Key hash verified'
              : sebCheck?.configured === false ? 'server SEB key not configured yet'
              : sebUa ? 'checking…' : 'open the exam config in SEB first')}
          {row('Fullscreen lockdown', sebUa,
            sebUa ? 'SEB kiosk mode' : 'provided by SEB once the exam opens in it')}
          {row('Webcam', webcam === 'ok' ? true : webcam === 'denied' ? false : null,
            webcam === 'ok' ? 'working — snapshots are taken during the exam'
              : webcam === 'denied' ? 'permission denied — allow webcam access'
              : 'test it before starting')}
        </ul>
        <button className="btn" onClick={onTestWebcam}>Test webcam</button>
      </div>

      {!sebUa ? (
        <div className="card" style={{ marginTop: 16 }}>
          <SebInstructions />
          <button className="btn" onClick={onDownloadConfig}>
            Download SEB config for this exam
          </button>
        </div>
      ) : (
        <form className="card" style={{ marginTop: 16 }} onSubmit={onSubmit}>
          <p className="muted">Enter your roll number and password. The exam runs
            locked in Safe Exam Browser; webcam snapshots and leaving the exam
            window are recorded for your faculty.</p>
          <label>Roll number<input required value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)} /></label>
          <label>Password<input type="password" required value={password}
            onChange={(e) => setPassword(e.target.value)} /></label>
          {message && <p role="status">{message}</p>}
          <button className="btn" disabled={busy || !sebVerified} type="submit">
            {busy ? 'Joining…' : sebVerified ? 'Join exam' : 'Waiting for SEB verification…'}</button>
        </form>
      )}
    </main>
  );
}
