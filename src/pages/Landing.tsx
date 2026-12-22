import { Link } from 'react-router-dom';
import Downloads from '../components/Downloads';

// One front door: (1) college labs (LAN) downloads + auto-updates,
// (2) online exams — faculty Gmail sign-in, students in Safe Exam Browser.
export default function Landing() {
  return (
    <main className="container wide">
      <header className="hero">
        <p className="eyebrow">ExamPortal</p>
        <h1>Exams for your lab.<br />Exams from anywhere.</h1>
        <p className="muted lead">
          One system, two ways to run an exam. In the college lab, locked kiosk
          PCs on your own network — no internet needed. Online, students write
          from any laptop, locked inside Safe Exam Browser.
        </p>
        <div className="hero-actions">
          <a className="btn" href="#download">Download for your lab</a>
          <Link className="btn secondary" to="/login">Faculty sign in with Gmail</Link>
        </div>
      </header>

      <section className="grid2" aria-label="Two ways to run exams">
        <article className="card" id="download">
          <p className="eyebrow">For college labs · LAN</p>
          <h2>Offline lab exams</h2>
          <p className="muted">
            Install the server on the teacher PC and the kiosk on student PCs.
            Publish an exam and kiosk mode opens full-screen on every system.
            Works with zero internet; data never leaves the college.
          </p>
          <Downloads />
        </article>

        <article className="card" id="online">
          <p className="eyebrow">Online · any laptop</p>
          <h2>Online exams</h2>
          <p className="muted">
            Faculty sign in with Gmail, create an exam, and share one link.
            Students open it in Safe Exam Browser (free), enter their name and
            registration number, and write locked-in — webcam snapshots,
            tab/copy/fullscreen-exit flags, live monitoring for faculty.
          </p>
          <div className="hero-actions">
            <Link className="btn" to="/login">Create an online exam</Link>
            <Link className="btn secondary" to="/join">I have an exam link</Link>
          </div>
          <p className="muted">Students need Safe Exam Browser (free, Windows/macOS/iOS)
            from <a href="https://safeexambrowser.org" target="_blank" rel="noreferrer">safeexambrowser.org</a>.</p>
        </article>
      </section>

      <section aria-label="Features">
        <h2>Built like a real exam system</h2>
        <div className="grid3">
          {[
            ['Locked student screen', 'Fullscreen kiosk in the lab, Safe Exam Browser online. No tab switching, no copy, no other apps.'],
            ['Live monitoring', 'Faculty watch every student live — progress, time left, flags — with warn, extra-time and force-submit controls.'],
            ['Answer key stays secret', 'Questions served one by one; scoring on the server. The key never reaches a student device.'],
            ['Faculty workspaces', 'Each faculty signs in with Gmail and gets an isolated workspace — own subjects, questions, exams and storage.'],
            ['Results & certificates', 'Publish results when ready, item analysis per question, signed certificates anyone can verify by QR.'],
            ['Auto-updates', 'Installed LAN apps check for new releases and update themselves. Download once, stay current.'],
          ].map(([title, body]) => (
            <article className="card" key={title}><h3>{title}</h3><p className="muted">{body}</p></article>
          ))}
        </div>
      </section>

      <section className="grid2" aria-label="How it works">
        <article className="card">
          <h2>Faculty — how it works</h2>
          <ol className="steps">
            <li>Sign in with Gmail (online) or install the LAN server in your lab.</li>
            <li>Add your subject, sections and questions — or import them.</li>
            <li>Create the exam and publish. Lab kiosks open automatically; online, share the exam link + SEB config.</li>
            <li>Watch live, then publish results and certificates.</li>
          </ol>
        </article>
        <article className="card">
          <h2>Students — how it works</h2>
          <ol className="steps">
            <li>In the lab: sit at your PC — the exam opens full-screen when faculty publish.</li>
            <li>Online: install Safe Exam Browser, open the config/link faculty shared.</li>
            <li>Enter your name and registration number. No account, no password.</li>
            <li>Write the exam locked-in; answers save automatically as you go.</li>
          </ol>
        </article>
      </section>

      <footer className="footer muted">
        <p>ExamPortal — offline LAN exams for college labs, and online exams in
          Safe Exam Browser. Free for colleges; open source on{' '}
          <a href="https://github.com/VenkataSai-cruzer/ExamPortal" target="_blank" rel="noreferrer">GitHub</a>.</p>
      </footer>
    </main>
  );
}
