import { useEffect } from 'react';

export interface PageMeta { title: string; description: string; image?: string; noindex?: boolean }

const SITE = 'ExamPortal';
export const DEFAULT_META: PageMeta = {
  title: 'ExamPortal — Lab & Online Exams for Colleges',
  description: 'Offline LAN exams for college labs and online exams in Safe Exam Browser. Faculty sign in with Gmail; students join with name and registration number.',
  image: '/og-image.png',
};

function setMeta(selector: string, attr: string, key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', value);
}

/** Sets document title + meta description + Open Graph/Twitter tags per page. */
export function usePageMeta(meta: PageMeta) {
  const { title, description, image = '/og-image.png', noindex } = meta;
  useEffect(() => {
    document.title = title.includes(SITE) ? title : `${title} · ${SITE}`;
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', document.title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
    setMeta('meta[property="og:image"]', 'property', 'og:image', new URL(image, window.location.origin).href);
    setMeta('meta[property="og:url"]', 'property', 'og:url', window.location.href);
    setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', document.title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', new URL(image, window.location.origin).href);
    setMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
  }, [title, description, image, noindex]);
}
