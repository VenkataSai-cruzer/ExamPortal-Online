import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Privacy-friendly analytics, OFF by default. Set VITE_ANALYTICS_SRC (and
// optionally VITE_ANALYTICS_DOMAIN) to a Plausible/Umami-style script URL to
// enable. Never loads on exam/join/faculty pages, so no student or faculty
// activity is tracked. See docs/ANALYTICS.md and the Privacy/Cookie pages.
const SRC = import.meta.env.VITE_ANALYTICS_SRC as string | undefined;
const DOMAIN = import.meta.env.VITE_ANALYTICS_DOMAIN as string | undefined;
const PRIVATE_PREFIXES = ['/exam', '/join', '/faculty', '/dashboard', '/login'];

export default function Analytics() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!SRC || PRIVATE_PREFIXES.some((p) => pathname.startsWith(p))) return;
    if (document.querySelector('script[data-examportal-analytics]')) return;
    const s = document.createElement('script');
    s.src = SRC; s.defer = true; s.dataset.examportalAnalytics = 'true';
    if (DOMAIN) s.dataset.domain = DOMAIN;
    document.head.appendChild(s);
  }, [pathname]);
  return null;
}
