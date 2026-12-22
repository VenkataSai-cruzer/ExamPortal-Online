import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import JoinExam from './pages/JoinExam';
import ExamDemo from './pages/ExamDemo';
import StudentExam from './pages/StudentExam';
import NotFound from './pages/NotFound';
import ThankYou from './pages/ThankYou';
import Contact from './pages/Contact';
import { Subjects, Sections } from './pages/faculty/Manage';
import Questions from './pages/faculty/Questions';
import Exams from './pages/faculty/Exams';
import ExamDetail from './pages/faculty/ExamDetail';
import Results from './pages/faculty/Results';
import Live from './pages/faculty/Live';
import { Privacy, Terms, Cookies, Licence, AcceptableUse, DataRetention } from './pages/Legal';
import CookieConsent from './components/CookieConsent';
import Analytics from './components/Analytics';
import StickyMobileCta from './components/StickyMobileCta';
import { usePageMeta, DEFAULT_META, type PageMeta } from './lib/usePageMeta';

const ROUTE_META: Array<[RegExp, PageMeta]> = [
  [/^\/$/, DEFAULT_META],
  [/^\/login/, { title: 'Faculty Sign In', description: 'Faculty sign in to ExamPortal with Gmail to create and run online exams.', noindex: true }],
  [/^\/contact/, { title: 'Contact', description: 'Contact the ExamPortal team about lab or online exams for your college.' }],
  [/^\/thank-you/, { title: 'Thank You', description: 'Thank you — your message or exam submission was received.', noindex: true }],
  [/^\/privacy/, { title: 'Privacy Policy', description: 'How ExamPortal handles faculty, student, webcam and exam data.' }],
  [/^\/terms/, { title: 'Terms of Service', description: 'Terms for using ExamPortal LAN and online exam services.' }],
  [/^\/cookies/, { title: 'Cookie Policy', description: 'ExamPortal uses only essential cookies and local storage. No tracking or advertising cookies.' }],
  [/^\/license/, { title: 'Licence', description: 'ExamPortal software licence and third-party licence attributions.' }],
  [/^\/acceptable-use/, { title: 'Acceptable Use', description: 'Acceptable use rules for ExamPortal faculty, students and institutions.' }],
  [/^\/data-retention/, { title: 'Data Retention', description: 'How long ExamPortal keeps results, webcam snapshots, flags and logs.' }],
  [/^\/join/, { title: 'Join Exam', description: 'Join your online exam in Safe Exam Browser with your name and registration number.', noindex: true }],
  [/^\/exam/, { title: 'Exam in Progress', description: 'Your ExamPortal exam session.', noindex: true }],
  [/^\/(dashboard|faculty)/, { title: 'Faculty Workspace', description: 'Your ExamPortal faculty workspace — subjects, questions, exams and results.', noindex: true }],
];

function RouteMeta() {
  const { pathname } = useLocation();
  const meta = ROUTE_META.find(([re]) => re.test(pathname))?.[1]
    ?? { title: 'Page Not Found', description: 'This ExamPortal page does not exist.', noindex: true };
  usePageMeta(meta);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteMeta />
      <Analytics />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/join" element={<JoinExam />} />
        <Route path="/join/:token" element={<JoinExam />} />
        <Route path="/exam-demo" element={<ExamDemo />} />
        <Route path="/exam/:attemptId" element={<StudentExam />} />
        <Route path="/faculty/subjects" element={<Subjects />} />
        <Route path="/faculty/sections" element={<Sections />} />
        <Route path="/faculty/questions" element={<Questions />} />
        <Route path="/faculty/exams" element={<Exams />} />
        <Route path="/faculty/exams/:examId" element={<ExamDetail />} />
        <Route path="/faculty/exams/:examId/results" element={<Results />} />
        <Route path="/faculty/exams/:examId/live" element={<Live />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/cookies" element={<Cookies />} />
        <Route path="/license" element={<Licence />} />
        <Route path="/acceptable-use" element={<AcceptableUse />} />
        <Route path="/data-retention" element={<DataRetention />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/thank-you" element={<ThankYou />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <StickyMobileCta />
      <CookieConsent />
    </BrowserRouter>
  );
}
