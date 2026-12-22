import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import JoinExam from './pages/JoinExam';
import ExamDemo from './pages/ExamDemo';
import StudentExam from './pages/StudentExam';
import { Subjects, Sections } from './pages/faculty/Manage';
import Questions from './pages/faculty/Questions';
import Exams from './pages/faculty/Exams';
import ExamDetail from './pages/faculty/ExamDetail';
import Results from './pages/faculty/Results';
import Live from './pages/faculty/Live';
import { Privacy, Terms, Cookies, Licence, AcceptableUse, DataRetention } from './pages/Legal';
import CookieConsent from './components/CookieConsent';

export default function App() {
  return (
    <BrowserRouter>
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
        <Route path="*" element={<main className="container"><h1>Not found</h1></main>} />
      </Routes>
      <CookieConsent />
    </BrowserRouter>
  );
}
