import { Routes, Route, Navigate } from 'react-router-dom';
import TodayPage from './pages/TodayPage';
import HistoryPage from './pages/HistoryPage';
import BottomNav from './components/BottomNav';
import './App.css';

export default function App() {
  return (
    <div className="app">
      <div className="page-content">
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/history" element={<HistoryPage />} />
        </Routes>
      </div>
      <BottomNav />
    </div>
  );
}
