import { useState, useEffect } from 'react';
import { api, DayItem, HistoryData, userMessage } from '../lib/api';
import ErrorPanel from '../components/ErrorPanel';
import './HistoryPage.css';

const SCORE_LABEL: Record<number, string> = {
  1: '전혀 달랐어요',
  2: '조금 달랐어요',
  3: '반반이에요',
  4: '비슷했어요',
  5: '정말 비슷했어요',
};

const STATUS_LABEL: Record<DayItem['status'], string> = {
  not_opened: '열어보지 않음',
  reading_viewed: '풀이만 확인',
  record_complete: '기록 완료',
};

function formatDateLabel(dateStr: string): string {
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = days[date.getDay()];
  const kstToday = new Date(Date.now() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  if (dateStr === kstToday) return `오늘 (${dow})`;
  return `${m}월 ${d}일 (${dow})`;
}

export default function HistoryPage() {
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<string | null>(null);

  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getHistory()
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => {
        if (!cancelled) setError(userMessage(e, '기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [loadAttempt]);

  function toggleExpand(date: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  async function handleDelete(date: string) {
    if (!window.confirm('이 날의 기록을 삭제할까요?\n운세 카드는 유지됩니다.')) return;
    setDeleting(date);
    try {
      await api.deleteReflection(date);
      setData((prev) => {
        if (!prev) return prev;
        const days = prev.days.map((d) => {
          if (d.date !== date) return d;
          return { ...d, status: 'reading_viewed' as const, reflection: null };
        });
        const recordedDays = days.filter((d) => d.reflection !== null);
        const recordCount = recordedDays.length;
        const averageScore =
          recordCount > 0
            ? Math.round(
                (recordedDays.reduce((s, d) => s + d.reflection!.feelingScore, 0) /
                  recordCount) *
                  10
              ) / 10
            : null;
        return { days, summary: { recordCount, averageScore } };
      });
    } catch (e: unknown) {
      alert(userMessage(e, '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <main className="history-page">
        <header className="history-header">
          <h1 className="page-title">최근 기록</h1>
        </header>
        <p className="history-loading">불러오는 중…</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="history-page">
        <header className="history-header">
          <h1 className="page-title">최근 기록</h1>
        </header>
        <ErrorPanel message={error} onRetry={() => setLoadAttempt((n) => n + 1)} />
      </main>
    );
  }

  const { days, summary } = data!;
  const hasAnyRecord = summary.recordCount > 0;

  return (
    <main className="history-page">
      <header className="history-header">
        <h1 className="page-title">최근 기록</h1>
      </header>

      <section className="history-summary" aria-label="7일 요약">
        {hasAnyRecord ? (
          <>
            <div className="summary-item">
              <span className="summary-value">{summary.recordCount}일</span>
              <span className="summary-label">기록한 날</span>
            </div>
            <div className="summary-divider" />
            <div className="summary-item">
              <span className="summary-value">{summary.averageScore}점</span>
              <span className="summary-label">평균 체감</span>
            </div>
          </>
        ) : (
          <p className="history-empty">기록을 남기면 여기에 보여요</p>
        )}
      </section>

      <ul className="history-list" aria-label="날짜별 기록">
        {days.map((item) => {
          const isExpanded = expanded.has(item.date);
          return (
            <li key={item.date} className={`day-card day-card--${item.status}`}>
              <button
                className="day-card-header"
                onClick={() => toggleExpand(item.date)}
                aria-expanded={isExpanded}
              >
                <div className="day-card-left">
                  <span className="day-date">{formatDateLabel(item.date)}</span>
                  <span className={`day-status day-status--${item.status}`}>
                    {STATUS_LABEL[item.status]}
                  </span>
                </div>
                <span className="day-expand-icon" aria-hidden="true">
                  {isExpanded ? '▲' : '▼'}
                </span>
              </button>

              {isExpanded && (
                <div className="day-card-body">
                  {item.reading ? (
                    <div className="reading-section">
                      <span className="reading-topic">{item.reading.topic}</span>
                      <p className="reading-content">{item.reading.content}</p>
                      <p className="reading-question">💭 {item.reading.question}</p>
                    </div>
                  ) : (
                    <p className="no-reading">카드를 열지 않은 날이에요.</p>
                  )}

                  {item.reflection ? (
                    <div className="reflection-section">
                      <div className="reflection-score">
                        <span className="score-dots" aria-label={`체감 ${item.reflection.feelingScore}점`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span
                              key={n}
                              className={`dot${n <= item.reflection!.feelingScore ? ' filled' : ''}`}
                            />
                          ))}
                        </span>
                        <span className="score-text">
                          {SCORE_LABEL[item.reflection.feelingScore]}
                        </span>
                      </div>
                      {item.reflection.mood && (
                        <div className="reflection-mood">기분: {item.reflection.mood}</div>
                      )}
                      {item.reflection.memo && (
                        <p className="reflection-memo">{item.reflection.memo}</p>
                      )}
                      <button
                        className="delete-btn"
                        onClick={() => handleDelete(item.date)}
                        disabled={deleting === item.date}
                      >
                        {deleting === item.date ? '삭제 중…' : '기록 삭제'}
                      </button>
                    </div>
                  ) : (
                    item.reading && (
                      <p className="no-reflection">이날은 기록을 남기지 않았어요.</p>
                    )
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
