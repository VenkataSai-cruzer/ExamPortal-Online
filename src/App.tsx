import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import JoinExam from './pages/JoinExam';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/join/:token" element={<JoinExam />} />
        <Route path="*" element={<main className="container"><h1>Not found</h1></main>} />
      </Routes>
    </BrowserRouter>
  );
}
