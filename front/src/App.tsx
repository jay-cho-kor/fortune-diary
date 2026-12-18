import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import TodayPage from './pages/TodayPage';
import HistoryPage from './pages/HistoryPage';
import AuthPage from './pages/AuthPage';
import BottomNav from './components/BottomNav';
import ProtectedRoute from './components/ProtectedRoute';
import './App.css';

export default function App() {
  const { session, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="app">
        <div className="page-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span>로딩 중…</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/auth" replace />} />
      </Routes>
    );
  }

  return (
    <div className="app">
      <div className="page-content">
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/auth" element={<Navigate to="/today" replace />} />
          <Route
            path="/today"
            element={
              <ProtectedRoute>
                <TodayPage onSignOut={signOut} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <HistoryPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </div>
      <BottomNav />
    </div>
  );
}
