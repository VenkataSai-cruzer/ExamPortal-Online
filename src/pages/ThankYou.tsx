import { Link, useSearchParams } from 'react-router-dom';
import { SiteFooter } from '../components/LegalLayout';

// Generic thank-you page: post-contact-form and post-exam-submit landing.
export default function ThankYou() {
  const [params] = useSearchParams();
  const exam = params.get('for') === 'exam';
  return (
    <main className="container">
      <p className="eyebrow">Thank you</p>
      <h1>{exam ? 'Your exam has been submitted' : 'Message received'}</h1>
      <p className="muted lead">{exam
        ? 'Your answers are saved on the server. Results are published by your faculty — check with them for when and where.'
        : 'Thanks for reaching out. We will reply to the email you gave us.'}</p>
      <div className="hero-actions">
        <Link className="btn" to="/">Back to ExamPortal home</Link>
        <Link className="btn secondary" to="/contact">Contact</Link>
      </div>
      <SiteFooter />
    </main>
  );
}
