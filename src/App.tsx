import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import JoinExam from './pages/JoinExam';
import ExamDemo from './pages/ExamDemo';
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
