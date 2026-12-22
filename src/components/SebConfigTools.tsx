import { useState } from 'react';
import { buildSebConfig, downloadSebConfig, sebLaunchUrl } from '../lib/seb';

// Faculty stub: generate the .seb config for an exam join link, and build a
// seb:// launch link for a hosted config file. Real exam pages will pass
// the exam's join URL automatically; here faculty paste it to try the flow.
export default function SebConfigTools() {
  const [joinUrl, setJoinUrl] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [quitPassword, setQuitPassword] = useState('');
  const [configUrl, setConfigUrl] = useState('');
  const [message, setMessage] = useState('');

  async function onDownload() {
    setMessage('');
    try {
      const xml = await buildSebConfig({
        startUrl: joinUrl.trim(),
        quitPassword: quitPassword || undefined,
        // Students' SEB must also reach Supabase for API/realtime calls.
        allowedUrlPatterns: ['*.supabase.co/*'],
      });
      const slug = (examTitle.trim() || 'examportal-exam')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      downloadSebConfig(xml, `${slug}.seb`);
      setMessage('Config downloaded. Share this .seb file with students, or host it and share the seb:// link below.');
    } catch {
      setMessage('Enter a valid exam join URL first (https://…/join/<token>).');
    }
  }

  async function onCopySebLink() {
    if (!configUrl.trim()) {
      setMessage('Paste the hosted config file URL first.');
      return;
    }
    const link = sebLaunchUrl(configUrl.trim());
    try {
      await navigator.clipboard.writeText(link);
      setMessage(`Copied: ${link}`);
    } catch {
      setMessage(link);
    }
  }

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>Safe Exam Browser config</h2>
      <p className="muted">
        Online exams run locked inside Safe Exam Browser (free for students).
        Generate the config for an exam join link and share it with the class;
        opening it launches SEB straight into the exam. Set a quit password so
        students cannot leave SEB mid-exam without you. See docs/SEB.md for
        the Browser Exam Key check that proves a student is really in SEB.
      </p>
      <label>Exam title (for the file name)
        <input value={examTitle} onChange={(e) => setExamTitle(e.target.value)}
          placeholder="DSA Mid-1 — III CSE" /></label>
      <label>Exam join URL
        <input value={joinUrl} onChange={(e) => setJoinUrl(e.target.value)}
          placeholder="https://your-site.pages.dev/join/<token>" /></label>
      <label>Quit password (optional, faculty only)
        <input type="password" value={quitPassword}
          onChange={(e) => setQuitPassword(e.target.value)} /></label>
      <button className="btn" onClick={onDownload}>Download SEB config</button>
      <hr />
      <label>Hosted config URL (for a seb:// link)
        <input value={configUrl} onChange={(e) => setConfigUrl(e.target.value)}
          placeholder="https://…/dsa-mid-1.seb" /></label>
      <button className="btn" onClick={onCopySebLink}>Copy seb:// link</button>
      <p className="muted">
        Students install SEB from safeexambrowser.org, then open the .seb file
        or tap the seb:// link — the exam opens locked. No browser extension
        is needed.
      </p>
      {message && <p className="form-message" role="status">{message}</p>}
    </div>
  );
}
