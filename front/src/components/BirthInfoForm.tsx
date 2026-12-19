import { useState, FormEvent } from 'react';
import { userMessage } from '../lib/api';
import '../pages/ProfileSetupPage.css';

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

interface Props {
  /** 저장 요청. 실패하면 throw — 폼이 문구를 보여 주고 입력값은 그대로 둔다. */
  onSubmit: (input: BirthInput) => Promise<void>;
  submitLabel: string;
  /** 있으면 저장 전에 이 문구로 한 번 더 확인한다. */
  confirmText?: string;
  onCancel?: () => void;
}

/** 출생 정보 입력 폼 — 최초 입력과 수정에서 함께 쓴다. 값은 항상 빈 칸에서 시작한다. */
export default function BirthInfoForm({ onSubmit, submitLabel, confirmText, onCancel }: Props) {
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [hour, setHour] = useState('');
  const [minute, setMinute] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  // 입력을 바꾸면 확인 단계를 처음부터 다시 거친다
  function edit(setter: (v: string) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setter(e.target.value);
      setConfirming(false);
    };
  }

  function parse(): BirthInput | null {
    const y = parseInt(year), mo = parseInt(month), d = parseInt(day), h = parseInt(hour), mi = parseInt(minute);
    if ([y, mo, d, h, mi].some(isNaN)) return null;
    return { year: y, month: mo, day: d, hour: h, minute: mi };
  }

  async function save(input: BirthInput) {
    setLoading(true);
    setError('');
    try {
      await onSubmit(input);
    } catch (err: unknown) {
      setConfirming(false);
      setError(userMessage(err, '저장하지 못했어요. 입력한 내용은 그대로 있으니 잠시 후 다시 시도해 주세요.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const input = parse();
    if (!input) {
      setError('모든 항목을 숫자로 입력해 주세요.');
      return;
    }
    if (confirmText && !confirming) {
      setConfirming(true);
      return;
    }
    await save(input);
  }

  return (
    <form className="setup-form" onSubmit={handleSubmit} noValidate>
      <div className="field-row">
        <label>
          <span>년</span>
          <input
            type="number" inputMode="numeric" placeholder="예) 1990"
            value={year} onChange={edit(setYear)}
            min={1900} max={2026} required
          />
        </label>
        <label>
          <span>월</span>
          <input
            type="number" inputMode="numeric" placeholder="1~12"
            value={month} onChange={edit(setMonth)}
            min={1} max={12} required
          />
        </label>
        <label>
          <span>일</span>
          <input
            type="number" inputMode="numeric" placeholder="1~31"
            value={day} onChange={edit(setDay)}
            min={1} max={31} required
          />
        </label>
      </div>

      <div className="field-row">
        <label>
          <span>시</span>
          <input
            type="number" inputMode="numeric" placeholder="0~23"
            value={hour} onChange={edit(setHour)}
            min={0} max={23} required
          />
        </label>
        <label>
          <span>분</span>
          <input
            type="number" inputMode="numeric" placeholder="0~59"
            value={minute} onChange={edit(setMinute)}
            min={0} max={59} required
          />
        </label>
      </div>

      {error && <p className="setup-error" role="alert">{error}</p>}

      {confirming && confirmText && (
        <div className="setup-confirm" role="status">
          <p className="setup-confirm-text">{confirmText}</p>
          <p className="setup-confirm-ask">이대로 저장할까요?</p>
        </div>
      )}

      <button className="setup-submit" type="submit" disabled={loading}>
        {loading ? '저장 중…' : confirming ? '네, 저장할게요' : submitLabel}
      </button>
      {confirming && !loading && (
        <button className="setup-cancel" type="button" onClick={() => setConfirming(false)}>
          다시 확인할게요
        </button>
      )}
      {!confirming && onCancel && (
        <button className="setup-cancel" type="button" onClick={onCancel} disabled={loading}>
          취소
        </button>
      )}
    </form>
  );
}
