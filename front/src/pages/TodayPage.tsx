import { useState, useEffect } from 'react';
import { api, ReadingData } from '../lib/api';
import './TodayPage.css';

const todayLabel = new Date().toLocaleDateString('ko-KR', {
  year: 'numeric', month: 'long', day: 'numeric', weekday: 'short',
});

interface Props {
  onSignOut?: () => Promise<void>;
}

export default function TodayPage({ onSignOut }: Props) {
  const [reading, setReading] = useState<ReadingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.getTodayReading()
      .then(data => { if (!cancelled) setReading(data); })
      .catch((err: unknown) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : '카드를 불러오지 못했습니다';
          setError(msg);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="today-page">
      <header className="today-header">
        <h1 className="app-title">운의 기록</h1>
        <div className="header-row">
          <p className="today-date">{todayLabel}</p>
          {onSignOut && (
            <button className="signout-btn" type="button" onClick={onSignOut}>로그아웃</button>
          )}
        </div>
      </header>

      {loading && (
        <div className="card-loading">카드를 불러오는 중…</div>
      )}

      {!loading && error && (
        <div className="card-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && reading && (
        <section className="today-card" aria-label="오늘의 운세">
          <div className="card-topic">{reading.topic}</div>
          <p className="card-text">{reading.content}</p>
          <div className="card-divider" />
          <p className="card-question">{reading.question}</p>
          <details className="card-reason">
            <summary>왜 이 주제인가요?</summary>
            <p>{reading.rationale}</p>
          </details>
        </section>
      )}

      {!loading && !error && reading && (
        <section className="record-section">
          <button className="record-btn" type="button">오늘 기록하기</button>
        </section>
      )}
    </main>
  );
}
