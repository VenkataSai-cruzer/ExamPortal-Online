import LegalLayout, { CONTACT_EMAIL, OWNER_NAME } from '../components/LegalLayout';

export function Privacy() {
  return (
    <LegalLayout title="Privacy Policy">
      <h2>Who we are</h2>
      <p>ExamPortal is operated by {OWNER_NAME} (“we”, “us”). It provides (a) downloadable
        software for offline examinations on a college lab network (LAN version), and
        (b) an online examination service where faculty create exams and students write
        them in Safe Exam Browser. Contact for privacy matters: {CONTACT_EMAIL}.</p>

      <h2>What data we collect</h2>
      <h3>Faculty accounts</h3>
      <p>When faculty sign in with Google, we receive their name, email address and profile
        picture from Google, plus a unique account identifier. We also store the content
        faculty create: subjects, sections, student lists they add, questions, exams and
        uploaded files, inside their isolated workspace.</p>
      <h3>Students</h3>
      <p>Students do not create accounts. For each exam attempt we collect the student’s
        name and registration number as entered, their answers, scores, start/submit
        times, and exam-integrity signals described below.</p>
      <h3>Webcam snapshots and integrity flags</h3>
      <p>During an online exam, with the student’s browser permission, the exam page takes
        periodic webcam snapshots (and a snapshot when an integrity event occurs) so the
        faculty who set the exam can verify the person writing it. We also record integrity
        events such as leaving fullscreen, switching tabs/windows, copy attempts, and
        Safe Exam Browser verification results. Snapshots and flags are visible only to the
        faculty who own that exam (and administrators they authorise). They are evidence for
        human review, not automatic proof of misconduct.</p>
      <h3>Technical data</h3>
      <p>Our hosting and database providers process standard technical data such as IP
        address, browser type and request timestamps for security and reliability.</p>

      <h2>Why we use it</h2>
      <ul>
        <li>To run exams: deliver questions, save answers, score attempts, publish results.</li>
        <li>To protect exam integrity and let faculty review flagged attempts.</li>
        <li>To operate accounts, prevent abuse, and keep the service secure.</li>
      </ul>
      <p>We do not sell personal data. We do not use personal data for advertising, and the
        service contains no advertising or third-party tracking cookies.</p>

      <h2>Cookies and local storage</h2>
      <p>We use only essential cookies/local storage: faculty sign-in session, interface
        preferences, and remembering your cookie-notice choice. See the{' '}
        <a href="/cookies">Cookie Policy</a> for the full table.</p>

      <h2>Service providers (processors)</h2>
      <ul>
        <li><strong>Supabase</strong> — database, authentication, file storage and server
          functions for the online service.</li>
        <li><strong>Cloudflare</strong> — website hosting and content delivery.</li>
        <li><strong>GitHub</strong> — source code, release downloads and auto-update delivery
          for the LAN software.</li>
        <li><strong>Google</strong> — faculty sign-in (Google account authentication).</li>
      </ul>
      <p>Each provider processes data under its own privacy terms. Data for the online
        service is stored in the region selected for the database project
        ([DATABASE REGION — owner to confirm, e.g. Mumbai, India]). The LAN version runs
        entirely on the college’s own network; exam data from LAN use does not leave the
        college unless the college chooses to share it.</p>

      <h2>Retention</h2>
      <p>How long each kind of data is kept is described in the{' '}
        <a href="/data-retention">Data Retention Policy</a>. Webcam snapshots are kept for a
        short period (30 days by default, configurable by faculty) and then deleted.</p>

      <h2>Your rights</h2>
      <p>Consistent with India’s Digital Personal Data Protection Act, 2023, you may request
        access to your personal data, correction of inaccurate data, export of your data,
        and deletion of your data, and you may withdraw consent where processing is based on
        consent. Faculty can export and delete their workspace content from their account.
        Students should normally contact the faculty/institution that ran their exam, who
        control that exam’s data; you may also contact us at {CONTACT_EMAIL} and we will
        route or act on the request as appropriate. Some records may need to be retained
        where an institution has a legal or academic-record obligation.</p>

      <h2>Students and minors</h2>
      <p>ExamPortal is provided to colleges and faculty for their students. The institution
        is responsible for having a lawful basis (including any required consent) to run
        exams and any webcam/integrity monitoring for its students, and for informing
        students before the exam. Where students are minors, the institution is responsible
        for obtaining guardian consent as required by applicable law.</p>

      <h2>Security</h2>
      <p>Faculty workspaces are isolated from each other at the database level. Student exam
        traffic requires Safe Exam Browser verification, answer keys are never sent to
        student devices, and scoring happens on the server. No system is perfectly secure;
        report security concerns to {CONTACT_EMAIL}.</p>

      <h2>Changes</h2>
      <p>We will update this policy when the service changes, and revise the version and date
        at the top of this page. Material changes will be announced on this website.</p>
    </LegalLayout>
  );
}

export function Terms() {
  return (
    <LegalLayout title="Terms of Service">
      <h2>The service</h2>
      <p>ExamPortal, operated by {OWNER_NAME}, provides downloadable software for offline
        lab examinations (LAN version) and an online examination service (faculty sign in,
        create exams; students write them in Safe Exam Browser). By using the service you
        agree to these terms.</p>

      <h2>Faculty responsibilities</h2>
      <ul>
        <li>Keep your account credentials secure; you are responsible for activity in your workspace.</li>
        <li>Only upload questions, student lists and other content you have the right to use.</li>
        <li>Inform students before an exam about monitoring (webcam snapshots, integrity flags)
          and obtain any consent your institution requires.</li>
        <li>Review flagged attempts fairly; integrity flags are evidence for human judgement,
          and the institution — not ExamPortal — decides any academic-integrity outcome.</li>
        <li>Export or back up records you must keep; free-tier limits below apply.</li>
      </ul>

      <h2>Student conduct</h2>
      <p>Students must write exams honestly, as themselves, without unauthorised help,
        materials, devices or software, and must follow their institution’s exam rules.
        Attempting to bypass Safe Exam Browser, impersonate another student, or access
        other students’ data is prohibited (see <a href="/acceptable-use">Acceptable Use</a>).</p>

      <h2>Availability and free-tier limits</h2>
      <p>The online service runs on free-tier infrastructure and is provided for small-scale
        educational use. Storage, database and bandwidth limits apply, the service may pause
        or be rate-limited, and features may change. We do not guarantee uninterrupted or
        error-free operation, and exams should be planned with a fallback.</p>

      <h2>No warranty; liability</h2>
      <p>The service and software are provided “as is”, without warranties of any kind. To the
        maximum extent permitted by law, {OWNER_NAME} is not liable for indirect or
        consequential loss, lost data, or exam outcomes arising from use of the service.
        Nothing in these terms limits liability that cannot be limited by law.</p>

      <h2>Accounts and termination</h2>
      <p>We may suspend or terminate accounts that violate these terms or the Acceptable Use
        Policy, or that put the service or other users at risk. Faculty may stop using the
        service and request deletion of their workspace at any time.</p>

      <h2>Changes to these terms</h2>
      <p>We may update these terms; the version and date at the top of this page will change,
        and material changes will be announced on this website. Continuing to use the service
        after changes take effect means you accept the updated terms.</p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India. Disputes are subject to the courts of
        [CITY / STATE — owner to set], India.</p>
    </LegalLayout>
  );
}

export function Cookies() {
  return (
    <LegalLayout title="Cookie Policy">
      <p>ExamPortal uses only essential cookies and browser local storage. There are no
        advertising or third-party tracking cookies. Optional privacy-friendly,
        cookieless analytics (e.g. Plausible/Umami) may be enabled by the operator on
        public pages only — never on exam, join, login or faculty pages — and only if
        configured; it is disabled by default. If enabled, this page and the Privacy
        Policy must name the provider before launch.</p>
      <table className="legal-table">
        <thead>
          <tr><th>Name / key</th><th>Type</th><th>Purpose</th><th>Duration</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Supabase auth session (local storage)</td><td>Essential</td>
            <td>Keeps faculty signed in securely</td><td>Until sign-out / expiry</td>
          </tr>
          <tr>
            <td>examportal-cookie-consent</td><td>Essential</td>
            <td>Remembers that you accepted this notice</td><td>Until cleared</td>
          </tr>
          <tr>
            <td>Interface preferences (local storage)</td><td>Essential</td>
            <td>Remembers display preferences</td><td>Until cleared</td>
          </tr>
          <tr>
            <td>Exam session state (local storage / session storage)</td><td>Essential</td>
            <td>Resumes an in-progress exam attempt after a disconnect</td><td>Exam session</td>
          </tr>
        </tbody>
      </table>
      <h2>Managing cookies</h2>
      <p>You can clear cookies and site data at any time in your browser settings; doing so
        signs faculty out and resets preferences. Because every item above is essential,
        there is no optional-cookie toggle: if you do not accept essential storage, please do
        not use the online service. Safe Exam Browser manages its own storage separately.</p>
    </LegalLayout>
  );
}

export function Licence() {
  return (
    <LegalLayout title="Software Licence">
      <h2>ExamPortal software</h2>
      <p>ExamPortal is intended to be released as open source so colleges can use it freely.
        The final open-source licence is <strong>to be chosen by the owner</strong> — the MIT
        Licence is recommended — and until a licence file is published in the repository,{' '}
        <strong>no open-source licence is granted</strong> and all rights are reserved by{' '}
        {OWNER_NAME}. Downloading the LAN software for evaluation by your college is permitted;
        redistribution terms will follow the licence once chosen.</p>
      <p>[OWNER ACTION: add the chosen licence (e.g. MIT) as a LICENSE file in the GitHub
        repository and update this page with its full text or a link.]</p>

      <h2>Third-party software</h2>
      <p>ExamPortal builds on open-source components, each under its own licence, including:</p>
      <table className="legal-table">
        <thead><tr><th>Component</th><th>Used for</th><th>Licence</th></tr></thead>
        <tbody>
          <tr><td>React, React Router, Vite</td><td>Web interface</td><td>MIT</td></tr>
          <tr><td>Supabase client libraries</td><td>Online database/auth/storage</td><td>MIT / Apache-2.0 (per package)</td></tr>
          <tr><td>Electron</td><td>LAN server and student kiosk apps</td><td>MIT</td></tr>
          <tr><td>Node.js</td><td>LAN server runtime</td><td>MIT</td></tr>
          <tr><td>Safe Exam Browser (SEB)</td><td>Locked exam browser on student laptops</td><td>Mozilla Public License 2.0</td></tr>
          <tr><td>Frigate (optional, LAN CCTV)</td><td>Camera person/phone detection</td><td>MIT</td></tr>
        </tbody>
      </table>
      <p>Safe Exam Browser is a separate application by the SEB Consortium / ETH Zürich,
        downloaded from safeexambrowser.org; ExamPortal generates configuration files for it
        and verifies its Browser Exam Key. SEB is not bundled with or endorsed by ExamPortal.
        Full licence texts for bundled components are included with the software distributions
        and in the source repositories.</p>
    </LegalLayout>
  );
}

export function AcceptableUse() {
  return (
    <LegalLayout title="Acceptable Use Policy">
      <p>You must not use ExamPortal to:</p>
      <ul>
        <li>Cheat, help others cheat, impersonate a student or faculty member, or submit
          work that is not your own.</li>
        <li>Use or distribute tools to bypass Safe Exam Browser, the LAN kiosk, webcam
          checks or integrity monitoring, or to extract questions or answer keys.</li>
        <li>Access, or attempt to access, another faculty workspace, another student’s
          attempt, or any data you are not authorised for.</li>
        <li>Upload unlawful, infringing, or harmful content, or personal data you have no
          right to process.</li>
        <li>Overload, probe or disrupt the service (including free-tier resources), send
          spam, or use the service for unrelated commercial purposes.</li>
        <li>Reverse-engineer the online service to evade its security controls. (Studying
          the open-source LAN software under its licence is fine.)</li>
      </ul>
      <h2>Enforcement</h2>
      <p>Violations may lead to exam invalidation by the institution, account suspension or
        termination, and referral to the institution. Integrity flags are reviewed by humans;
        the institution decides outcomes.</p>
      <h2>Security research</h2>
      <p>Good-faith security research is welcome. If you find a vulnerability, please report
        it privately to {CONTACT_EMAIL} with steps to reproduce, give us reasonable time to
        fix it before public disclosure, and do not access or modify other users’ data while
        testing. We will not pursue researchers who follow this policy.</p>
    </LegalLayout>
  );
}

export function DataRetention() {
  return (
    <LegalLayout title="Data Retention Policy">
      <table className="legal-table">
        <thead><tr><th>Data</th><th>Kept for</th><th>Notes</th></tr></thead>
        <tbody>
          <tr>
            <td>Exam attempts, answers, results</td>
            <td>Until faculty delete them</td>
            <td>Faculty control retention for their exams; export before deleting.</td>
          </tr>
          <tr>
            <td>Webcam snapshots</td>
            <td>30 days by default</td>
            <td>Faculty-configurable per exam; auto-deleted after the period. Shorter is
              recommended once results are final.</td>
          </tr>
          <tr>
            <td>Integrity flags / exam events</td>
            <td>With the attempt</td>
            <td>Deleted when the attempt/exam is deleted.</td>
          </tr>
          <tr>
            <td>Faculty account and workspace content</td>
            <td>Until account deletion</td>
            <td>Deleting the account deletes the workspace (subject to backup cycle below).</td>
          </tr>
          <tr>
            <td>Server / security logs</td>
            <td>Up to 90 days</td>
            <td>Provider logs may have shorter retention on free tiers.</td>
          </tr>
          <tr>
            <td>Backups</td>
            <td>Rolling, up to 30 days</td>
            <td>Deleted data may persist in backups until they rotate out; backups are not
              used for any other purpose.</td>
          </tr>
          <tr>
            <td>LAN version data</td>
            <td>On college systems</td>
            <td>Stored only on the college’s lab server; retention is the college’s policy.</td>
          </tr>
        </tbody>
      </table>
      <h2>Deletion process</h2>
      <p>Faculty can delete exams, attempts and snapshots from their workspace, or request
        full account deletion via {CONTACT_EMAIL}. Students should ask the faculty/institution
        that ran their exam to delete their attempt data; requests sent to us are routed to
        that institution or actioned directly where appropriate. Deletions are completed
        within 30 days, including backup rotation, unless a legal or academic-record
        obligation requires longer retention.</p>
    </LegalLayout>
  );
}
