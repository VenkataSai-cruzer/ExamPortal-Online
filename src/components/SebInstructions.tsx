// Student-facing Safe Exam Browser instructions, shown on the join page
// (and demo) when the exam is opened in a normal browser instead of SEB.
export default function SebInstructions() {
  return (
    <div>
      <h2>Safe Exam Browser required</h2>
      <ol>
        <li>
          Install <strong>Safe Exam Browser</strong> (free, Windows / Mac / iPad)
          from{' '}
          <a href="https://safeexambrowser.org" target="_blank" rel="noreferrer">
            safeexambrowser.org
          </a>
          .
        </li>
        <li>Download the exam config (.seb file) using the button on this page,
          or open the <code>seb://</code> link your faculty shared.</li>
        <li>Open the config file — SEB launches locked, straight into this exam.
          Other apps, tabs and shortcuts stay blocked until you submit.</li>
        <li>Allow webcam access when asked; snapshots are taken during the exam
          for faculty review.</li>
      </ol>
      <p className="muted">
        The exam cannot start in a normal browser. If SEB is already installed,
        just open the config file — do not copy this page's link into Chrome.
      </p>
    </div>
  );
}
