import { useEffect, useRef, useState } from 'react';
import {
  ExamSecurity,
  activateExtension,
  deactivateExtension,
  detectExtension,
  type Violation,
} from '../lib/examSecurity';

// Security test page: works without Supabase so Guard + fullscreen + webcam
// can be verified locally. Real exam page will reuse ExamSecurity the same
// way, forwarding violations/snapshots to the server instead of a log.
export default function ExamDemo() {
  const [extension, setExtension] = useState<'checking' | 'yes' | 'no'>('checking');
  const [extVersion, setExtVersion] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [webcam, setWebcam] = useState<'off' | 'on' | 'denied'>('off');
  const [running, setRunning] = useState(false);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [snapshots, setSnapshots] = useState(0);
  const securityRef = useRef<ExamSecurity | null>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    detectExtension().then((r) => {
      setExtension(r.installed ? 'yes' : 'no');
      setExtVersion(r.version || '');
    });
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  async function start() {
    const security = new ExamSecurity({
      onViolation: (v) => setViolations((prev) => [v, ...prev].slice(0, 100)),
      onSnapshot: () => setSnapshots((n) => n + 1), // upload stub: count only
      snapshotIntervalMs: 30000,
    });
    securityRef.current = security;
    security.startMonitoring();
    await security.requestFullscreen();
    const camOk = await security.startWebcam();
    setWebcam(camOk ? 'on' : 'denied');
    if (camOk && previewRef.current && security.webcamStream) {
      previewRef.current.srcObject = security.webcamStream;
      void previewRef.current.play();
    }
    if (extension === 'yes') {
      // Demo token; real flow uses the server-issued attempt session token.
      await activateExtension('demo-session-token-0123456789', 'Security Demo Exam');
    }
    setRunning(true);
  }

  function stop() {
    deactivateExtension();
    securityRef.current?.stop();
    securityRef.current = null;
    setRunning(false);
    setWebcam('off');
  }

  const row = (label: string, ok: boolean | null, note: string) => (
    <li>
      {ok === null ? '…' : ok ? '✅' : '❌'} <strong>{label}</strong> — <span className="muted">{note}</span>
    </li>
  );

  return (
    <main className="container">
      <h1>Exam security demo</h1>
      <p className="muted">
        Test page for ExamPortal Guard + fullscreen + webcam. Try switching
        tabs, opening a new tab, copying text, right-clicking, PrintScreen,
        or pressing Esc — violations appear below.
      </p>
      <div className="card">
        <h2>Security checklist</h2>
        <ul>
          {row('Guard extension', extension === 'checking' ? null : extension === 'yes',
            extension === 'yes' ? `installed, v${extVersion}` : 'not detected — load extension/ unpacked, then reload')}
          {row('Fullscreen', fullscreen, fullscreen ? 'active' : 'starts with the demo; Esc exit is flagged')}
          {row('Webcam', webcam === 'on' ? true : webcam === 'denied' ? false : null,
            webcam === 'on' ? `snapshots taken: ${snapshots}` : webcam === 'denied' ? 'permission denied' : 'starts with the demo')}
        </ul>
        {!running
          ? <button className="btn" onClick={start}>Start demo exam</button>
          : <button className="btn" onClick={stop}>End demo exam</button>}
        {webcam === 'on' && (
          <div style={{ marginTop: 16 }}>
            <video ref={previewRef} muted playsInline width={240} style={{ borderRadius: 8 }} />
          </div>
        )}
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h2>Violation log ({violations.length})</h2>
        {violations.length === 0
          ? <p className="muted">No violations yet.</p>
          : (
            <ul>
              {violations.map((v, i) => (
                <li key={i}>
                  <code>{v.type}</code> {v.detail && `(${v.detail})`}{' '}
                  <span className="muted">{v.source} · {new Date(v.at).toLocaleTimeString()}</span>
                </li>
              ))}
            </ul>
          )}
      </div>
    </main>
  );
}
