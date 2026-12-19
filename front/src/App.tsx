import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useState, useEffect } from 'react';
import TodayPage from './pages/TodayPage';
import HistoryPage from './pages/HistoryPage';
import AuthPage from './pages/AuthPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import MyInfoPage from './pages/MyInfoPage';
import BirthInfoEditPage from './pages/BirthInfoEditPage';
import { BIRTH_INFO_EDIT_ENABLED } from './lib/features';
import BottomNav from './components/BottomNav';
import ProtectedRoute from './components/ProtectedRoute';
import { api, userMessage } from './lib/api';
import ErrorPanel from './components/ErrorPanel';
import './App.css';

export default function App() {
  const { session, loading, signOut } = useAuth();
  // 프로필 확인 결과: 404만 '없음'(입력 화면), 그 밖의 실패는 '오류'(입력 화면으로 넘기지 않음)
  const [profileState, setProfileState] = useState<'checking' | 'exists' | 'missing' | 'error'>('checking');
  const [profileError, setProfileError] = useState('');
  const [profileAttempt, setProfileAttempt] = useState(0);

  useEffect(() => {
    if (!session) {
      setProfileState('checking');
      setProfileError('');
      return;
    }
    let cancelled = false;
    setProfileState('checking');
    api.getProfile()
      .then(() => { if (!cancelled) setProfileState('exists'); })
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = (err as { status?: number }).status;
        if (status === 404) {
          setProfileState('missing');
        } else {
          setProfileError(userMessage(err, '내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'));
          setProfileState('error');
        }
      });
    return () => { cancelled = true; };
  }, [session, profileAttempt]);

  if (loading || (session && profileState === 'checking')) {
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

  if (profileState === 'error') {
    return (
      <div className="app">
        <div className="page-content app-error-page">
          <h1 className="app-title">운의 기록</h1>
          <ErrorPanel
            title="잠시 문제가 생겼어요"
            message={profileError}
            onRetry={() => setProfileAttempt((n) => n + 1)}
            onSignOut={() => { void signOut(); }}
          />
        </div>
      </div>
    );
  }

  if (profileState === 'missing') {
    return (
      <div className="app">
        <div className="page-content">
          <ProfileSetupPage onComplete={() => setProfileState('exists')} />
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
                <TodayPage />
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
          <Route
            path="/me"
            element={
              <ProtectedRoute>
                <MyInfoPage onSignOut={signOut} />
              </ProtectedRoute>
            }
          />
          {BIRTH_INFO_EDIT_ENABLED && (
            <Route
              path="/me/birth"
              element={
                <ProtectedRoute>
                  <BirthInfoEditPage />
                </ProtectedRoute>
              }
            />
          )}
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </div>
      <BottomNav />
    </div>
  );
}
