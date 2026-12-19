import { useState, FormEvent } from 'react';
import { api, userMessage } from '../lib/api';
import './ProfileSetupPage.css';

interface Props {
  onComplete: () => void;
}

export default function ProfileSetupPage({ onComplete }: Props) {
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [hour, setHour] = useState('');
  const [minute, setMinute] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const y = parseInt(year), mo = parseInt(month), d = parseInt(day), h = parseInt(hour), mi = parseInt(minute);
    if ([y, mo, d, h, mi].some(isNaN)) {
      setError('모든 항목을 숫자로 입력해 주세요.');
      return;
    }
    setLoading(true);
    try {
      await api.putProfile({ year: y, month: mo, day: d, hour: h, minute: mi });
      onComplete();
    } catch (err: unknown) {
      const msg = userMessage(err, '저장하지 못했어요. 입력한 내용은 그대로 있으니 잠시 후 다시 시도해 주세요.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="profile-setup-page">
      <h1 className="app-title">운의 기록</h1>
      <h2 className="setup-title">출생 정보 입력</h2>

      <p className="setup-notice">
        양력·한국 표준시 기준입니다.<br />
        출생 시각을 모르면 현재 버전에서는 계산할 수 없어요.
      </p>

      <form className="setup-form" onSubmit={handleSubmit} noValidate>
        <div className="field-row">
          <label>
            <span>년</span>
            <input
              type="number" inputMode="numeric" placeholder="예) 1990"
              value={year} onChange={e => setYear(e.target.value)}
              min={1900} max={2026} required
            />
          </label>
          <label>
            <span>월</span>
            <input
              type="number" inputMode="numeric" placeholder="1~12"
              value={month} onChange={e => setMonth(e.target.value)}
              min={1} max={12} required
            />
          </label>
          <label>
            <span>일</span>
            <input
              type="number" inputMode="numeric" placeholder="1~31"
              value={day} onChange={e => setDay(e.target.value)}
              min={1} max={31} required
            />
          </label>
        </div>

        <div className="field-row">
          <label>
            <span>시</span>
            <input
              type="number" inputMode="numeric" placeholder="0~23"
              value={hour} onChange={e => setHour(e.target.value)}
              min={0} max={23} required
            />
          </label>
          <label>
            <span>분</span>
            <input
              type="number" inputMode="numeric" placeholder="0~59"
              value={minute} onChange={e => setMinute(e.target.value)}
              min={0} max={59} required
            />
          </label>
        </div>

        {error && <p className="setup-error" role="alert">{error}</p>}

        <button className="setup-submit" type="submit" disabled={loading}>
          {loading ? '저장 중…' : '사주 등록하기'}
        </button>
      </form>
    </main>
  );
}
