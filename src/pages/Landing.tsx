import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <main className="container">
      <h1>ExamPortal Online</h1>
      <p className="muted">
        Faculty create exams and share one secret link. Students write from any
        laptop, locked inside Safe Exam Browser (free) — no lab needed.
        Live monitoring, results and certificates included.
      </p>
      <div className="card">
        <h2>Faculty</h2>
        <p>Your own isolated workspace: subjects, sections, students, questions,
          exams and file storage — visible only to you.</p>
        <Link className="btn" to="/login">Faculty sign in</Link>
      </div>
      <p className="muted">Students: install Safe Exam Browser (free, safeexambrowser.org), then open the exam config/link your faculty shared with you.</p>
    </main>
  );
}
