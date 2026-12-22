import { Link, useLocation } from 'react-router-dom';

// Sticky bottom CTA on mobile, landing page only — never on exam/join pages.
export default function StickyMobileCta() {
  const { pathname } = useLocation();
  if (pathname !== '/') return null;
  return (
    <nav className="sticky-mobile-cta" aria-label="Quick actions">
      <a className="btn" href="#download">Download for lab</a>
      <Link className="btn secondary" to="/login">Faculty login</Link>
    </nav>
  );
}
