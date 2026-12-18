import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useState, useEffect } from 'react';
import TodayPage from './pages/TodayPage';
import HistoryPage from './pages/HistoryPage';
import AuthPage from './pages/AuthPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import BottomNav from './components/BottomNav';
import ProtectedRoute from './components/ProtectedRoute';
import { api } from './lib/api';
import './App.css';

export default function App() {
  const { session, loading, signOut } = useAuth();
  const [profileChecked, setProfileChecked] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    if (!session) {
      setProfileChecked(false);
      setHasProfile(false);
      return;
    }
    setProfileChecked(false);
    api.getProfile()
      .then(() => setHasProfile(true))
      .catch((err: unknown) => {
        const status = (err as { status?: number }).status;
        setHasProfile(status !== 404);
      })
      .finally(() => setProfileChecked(true));
  }, [session]);

  if (loading || (session && !profileChecked)) {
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

  if (!hasProfile) {
    return (
      <div className="app">
        <div className="page-content">
          <ProfileSetupPage onComplete={() => setHasProfile(true)} />
        </div>
      </div>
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
