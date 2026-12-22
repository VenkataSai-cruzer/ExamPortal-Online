import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { buildSebConfig, downloadSebConfig, isSebUserAgent } from '../lib/seb';
import { checkSebWithServer, type SebCheckResult } from '../lib/sebCheck';
import SebInstructions from '../components/SebInstructions';
import { FieldError } from '../components/Loading';

// Student join. The exam requires Safe Exam Browser: opened in a normal
// browser this page only offers the .seb config download + instructions;
// opened inside SEB it verifies with the server (seb-check) and enables
// login. No browser extension is required.
export default function JoinExam() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [examCode, setExamCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string,string>>({});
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
    const errs: Record<string,string> = {};
    if (fullName.trim().length < 3) errs.fullName = 'Enter your full name as on your college ID.';
    if (!/^[A-Za-z0-9-]{4,20}$/.test(registrationNumber.trim())) errs.registrationNumber = 'Enter a valid registration number (letters/numbers, 4–20 characters).';
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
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
      body: { token, fullName: fullName.trim(), registrationNumber: registrationNumber.trim().toUpperCase() },
    });
    setBusy(false);
    if (error || !data?.attemptId) {
      setMessage(`Could not join: ${error?.message ?? 'unexpected server response'}`);
      return;
    }
    sessionStorage.setItem(`attempt-payload-${data.attemptId}`, JSON.stringify(data));
    if (data.attemptToken) {
      sessionStorage.setItem(`attempt-token-${data.attemptId}`, data.attemptToken);
    }
    navigate(`/exam/${data.attemptId}`);
  }

  const row = (label: string, ok: boolean | null, note: string) => (
    <li>
      {ok === null ? '…' : ok ? '✅' : '❌'} <strong>{label}</strong> — <span className="muted">{note}</span>
    </li>
  );

  if (!token) {
    return (
      <main className="container">
        <h1>Join exam</h1>
        <form className="card" onSubmit={(e) => { e.preventDefault(); navigate(`/join/${examCode.trim()}`); }}>
          <p className="muted">Paste the exam code from the link your faculty shared.
            You will then open the exam in Safe Exam Browser and enter your name
            and registration number — no account or password needed.</p>
          <label>Exam code<input required value={examCode}
            onChange={(e) => setExamCode(e.target.value)} placeholder="e.g. a1b2c3d4e5f6" /></label>
          <button className="btn" type="submit">Continue</button>
        </form>
      </main>
    );
  }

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
        <form className="card" style={{ marginTop: 16 }} onSubmit={onSubmit} noValidate>
          <p className="muted">Enter your name and registration number exactly as
            on your college ID. No account or password needed. The exam runs
            locked in Safe Exam Browser; webcam snapshots and leaving the exam
            window are recorded for your faculty.</p>
          <label>Full name<input required autoComplete="name" value={fullName}
            aria-invalid={!!fieldErrors.fullName} aria-describedby={fieldErrors.fullName ? 'join-name-error' : undefined}
            onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Ananya Sharma" /></label>
          <FieldError id="join-name-error" message={fieldErrors.fullName} />
          <label>Registration number<input required value={registrationNumber}
            aria-invalid={!!fieldErrors.registrationNumber} aria-describedby={fieldErrors.registrationNumber ? 'join-reg-error' : undefined}
            onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="e.g. 22B91A0501" /></label>
          <FieldError id="join-reg-error" message={fieldErrors.registrationNumber} />
          {message && <p className="field-error" role="alert">{message}</p>}
          <button className="btn" disabled={busy || !sebVerified} type="submit">
            {busy ? 'Joining…' : sebVerified ? 'Join exam' : 'Waiting for SEB verification…'}</button>
        </form>
      )}
    </main>
  );
}
