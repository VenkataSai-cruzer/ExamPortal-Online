import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <main className="container">
      <h1>ExamPortal Online</h1>
      <p className="muted">
        Faculty create exams and share one secret link. Students write from any
        laptop — no lab, no installation. Live monitoring, results and
        certificates included.
      </p>
      <div className="card">
        <h2>Faculty</h2>
        <p>Your own isolated workspace: subjects, sections, students, questions,
          exams and file storage — visible only to you.</p>
        <Link className="btn" to="/login">Faculty sign in</Link>
      </div>
      <p className="muted">Students: open the exam link your faculty shared with you.</p>
    </main>
  );
}
