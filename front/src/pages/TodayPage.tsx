import { useState, useEffect, useCallback } from 'react';
import { api, ReadingData, ReflectionData, userMessage } from '../lib/api';
import ErrorPanel from '../components/ErrorPanel';
import './TodayPage.css';

const SCORE_LABELS: Record<number, string> = {
  1: '전혀 달랐어요',
  2: '달랐어요',
  3: '반반이에요',
  4: '비슷했어요',
  5: '정말 비슷했어요',
};

const MOODS = ['좋음', '보통', '아쉬움'] as const;

function getKstDateStr(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function formatKstLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('ko-KR', {
    year: 'numeric', month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC',
  });
}

interface Props {
  onSignOut?: () => Promise<void>;
}

export default function TodayPage({ onSignOut }: Props) {
  const [reading, setReading] = useState<ReadingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // 다시 시도할 때마다 올려서 카드·기록을 다시 불러온다
  const [loadAttempt, setLoadAttempt] = useState(0);

  // 화면에 표시한 날짜 (자정 감지용)
  const [displayedDate, setDisplayedDate] = useState('');

  // 기존 기록
  const [reflection, setReflection] = useState<ReflectionData | null>(null);

  // 편집 모드 여부
  const [editing, setEditing] = useState(false);

  // 폼 상태
  const [feelingScore, setFeelingScore] = useState<number | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [dateWarning, setDateWarning] = useState('');

  const enterEditMode = useCallback((existing: ReflectionData | null) => {
    if (existing) {
      setFeelingScore(existing.feelingScore);
      setMood(existing.mood);
      setMemo(existing.memo ?? '');
    } else {
      setFeelingScore(null);
      setMood(null);
      setMemo('');
    }
    setSubmitError('');
    setDateWarning('');
    setEditing(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const dateStr = getKstDateStr();
    setDisplayedDate(dateStr);
    setLoading(true);
    setError('');

    api.getTodayReading()
      .then(async (data) => {
        if (cancelled) return;
        setReading(data);
        // 오늘 기록 조회 (없으면 404 → null)
        try {
          const r = await api.getTodayReflection();
          if (!cancelled) {
            setReflection(r);
            setEditing(false);
          }
        } catch (e: unknown) {
          if (!cancelled) {
            const status = (e as { status?: number }).status;
            if (status === 404) {
              setReflection(null);
              enterEditMode(null);
            } else {
              // 기록 조회 실패를 '기록 없음'으로 넘기지 않는다(기존 기록을 덮어쓰는 입력 방지)
              setError(userMessage(e, '오늘 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'));
            }
          }
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(userMessage(err, '카드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'));
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [enterEditMode, loadAttempt]);

  const memoCodePoints = [...memo].length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // 자정 넘김 감지
    const currentDate = getKstDateStr();
    if (currentDate !== displayedDate) {
      setDateWarning('날짜가 바뀌었습니다. 새로고침 후 다시 시도해 주세요.');
      return;
    }

    if (!feelingScore) {
      setSubmitError('체감 점수를 선택해 주세요.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    setDateWarning('');

    try {
      const saved = await api.putTodayReflection({
        displayedDate,
        feelingScore,
        mood,
        memo,
      });
      setReflection(saved);
      setEditing(false);
    } catch (err: unknown) {
      // 네트워크 오류 시 입력 유지
      setSubmitError(
        userMessage(err, '저장하지 못했어요. 입력한 내용은 그대로 있으니 잠시 후 다시 저장해 주세요.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="today-page">
      <header className="today-header">
        <h1 className="app-title">운의 기록</h1>
        <div className="header-row">
          <p className="today-date">{displayedDate ? formatKstLabel(displayedDate) : ''}</p>
          {onSignOut && (
            <button className="signout-btn" type="button" onClick={onSignOut}>로그아웃</button>
          )}
        </div>
      </header>

      {loading && (
        <div className="card-loading">카드를 불러오는 중…</div>
      )}

      {!loading && error && (
        <ErrorPanel message={error} onRetry={() => setLoadAttempt((n) => n + 1)} />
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

      {/* 저장된 기록 보기 */}
      {!loading && !error && reading && !editing && reflection && (
        <section className="reflection-view" aria-label="내 기록">
          <div className="reflection-view-header">
            <h2 className="reflection-view-title">내 기록</h2>
            <button
              className="edit-btn"
              type="button"
              onClick={() => enterEditMode(reflection)}
            >
              수정
            </button>
          </div>
          <div className="reflection-score-display">
            <span className="score-number">{reflection.feelingScore}점</span>
            <span className="score-label-text">{SCORE_LABELS[reflection.feelingScore]}</span>
          </div>
          {reflection.mood && (
            <div className="reflection-mood-display">기분: {reflection.mood}</div>
          )}
          {reflection.memo && (
            <p className="reflection-memo-display">{reflection.memo}</p>
          )}
        </section>
      )}

      {/* 기록 폼 */}
      {!loading && !error && reading && editing && (
        <section className="reflection-form-section" aria-label="오늘 기록">
          <h2 className="reflection-form-title">
            {reflection ? '기록 수정' : '오늘 기록하기'}
          </h2>
          <form onSubmit={handleSubmit} noValidate>

            <fieldset className="score-fieldset">
              <legend className="field-label">체감 점수 <span className="required">*</span></legend>
              <div className="score-buttons" role="radiogroup" aria-label="체감 점수">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={feelingScore === s}
                    className={`score-btn${feelingScore === s ? ' selected' : ''}`}
                    onClick={() => setFeelingScore(s)}
                    disabled={submitting}
                  >
                    <span className="score-num">{s}</span>
                    <span className="score-btn-label">{SCORE_LABELS[s]}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mood-fieldset">
              <legend className="field-label">기분</legend>
              <div className="mood-buttons">
                {MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`mood-btn${mood === m ? ' selected' : ''}`}
                    onClick={() => setMood(mood === m ? null : m)}
                    disabled={submitting}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="memo-field">
              <label className="field-label" htmlFor="memo-input">메모</label>
              <textarea
                id="memo-input"
                className="memo-area"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="오늘의 기록을 남겨보세요"
                rows={4}
                disabled={submitting}
                maxLength={600}
              />
              <p className={`char-count${memoCodePoints > 200 ? ' over' : ''}`}>
                {memoCodePoints} / 200
              </p>
            </div>

            {dateWarning && (
              <p className="date-warning" role="alert">{dateWarning}</p>
            )}
            {submitError && (
              <p className="submit-error" role="alert">{submitError}</p>
            )}

            <div className="form-actions">
              {reflection && (
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => { setEditing(false); setSubmitError(''); setDateWarning(''); }}
                  disabled={submitting}
                >
                  취소
                </button>
              )}
              <button
                type="submit"
                className="save-btn"
                disabled={submitting || !feelingScore || memoCodePoints > 200}
              >
                {submitting ? '저장 중…' : '저장'}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}
