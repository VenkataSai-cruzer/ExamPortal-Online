import { useEffect, useRef, useState } from 'react';
import { ExamSecurity, type Violation } from '../lib/examSecurity';
import { buildSebConfig, downloadSebConfig, isSebUserAgent } from '../lib/seb';
import SebInstructions from '../components/SebInstructions';

// Security test page: works without Supabase so SEB detection + fullscreen
// + webcam + violation flags can be verified locally. In a normal browser
// the checklist shows SEB missing (with install guidance) and the demo can
// still run to test flags/webcam — a real exam would refuse to start.
// Real exam page reuses ExamSecurity the same way, forwarding
// violations/snapshots to the server instead of a log.
export default function ExamDemo() {
  const [sebUa] = useState(() => isSebUserAgent());
  const [fullscreen, setFullscreen] = useState(false);
  const [webcam, setWebcam] = useState<'off' | 'on' | 'denied'>('off');
  const [running, setRunning] = useState(false);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [snapshots, setSnapshots] = useState(0);
  const securityRef = useRef<ExamSecurity | null>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  async function onDownloadConfig() {
    const xml = await buildSebConfig({
      startUrl: window.location.href,
      allowedUrlPatterns: ['*.supabase.co/*'],
    });
    downloadSebConfig(xml, 'examportal-demo.seb');
  }

  async function start() {
    const security = new ExamSecurity({
      onViolation: (v) => setViolations((prev) => [v, ...prev].slice(0, 100)),
      onSnapshot: () => setSnapshots((n) => n + 1), // upload stub: count only
      snapshotIntervalMs: 30000,
    });
    securityRef.current = security;
    security.startMonitoring();
    // Inside SEB the window is already kiosk-fullscreen; in a normal
    // browser request fullscreen so exit-flagging can be tested.
    if (!sebUa) await security.requestFullscreen();
    const camOk = await security.startWebcam();
    setWebcam(camOk ? 'on' : 'denied');
    if (camOk && previewRef.current && security.webcamStream) {
      previewRef.current.srcObject = security.webcamStream;
      void previewRef.current.play();
    }
    setRunning(true);
  }

  function stop() {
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
        Test page for Safe Exam Browser + fullscreen + webcam. Try switching
        apps, copying text, right-clicking, PrintScreen, or pressing Esc —
        violations appear below. A real exam refuses to start without SEB;
        this demo lets you test the flags in a normal browser too.
      </p>
      <div className="card">
        <h2>Security checklist</h2>
        <ul>
          {row('Safe Exam Browser', sebUa,
            sebUa ? 'detected (user agent)' : 'not detected — normal browser; a real exam would not start')}
          {row('Fullscreen', sebUa || fullscreen,
            sebUa ? 'SEB kiosk mode' : fullscreen ? 'active' : 'starts with the demo; Esc exit is flagged')}
          {row('Webcam', webcam === 'on' ? true : webcam === 'denied' ? false : null,
            webcam === 'on' ? `snapshots taken: ${snapshots}` : webcam === 'denied' ? 'permission denied' : 'starts with the demo')}
        </ul>
        {!running
          ? <button className="btn" onClick={start}>Start demo exam</button>
          : <button className="btn" onClick={stop}>End demo exam</button>}
        {webcam === 'on' && (
          <div style={{ marginTop: 16 }}>
            <video ref={previewRef} muted playsInline width={240} style={{ borderRadius: 8 }} aria-label="Your webcam preview" />
          </div>
        )}
      </div>
      {!sebUa && (
        <div className="card" style={{ marginTop: 16 }}>
          <SebInstructions />
          <button className="btn" onClick={onDownloadConfig}>
            Download SEB config for this demo
          </button>
          <p className="muted">
            Then open the downloaded .seb file — SEB relaunches this page
            locked, and the checklist above should show SEB detected.
          </p>
        </div>
      )}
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
