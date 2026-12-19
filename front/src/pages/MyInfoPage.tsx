import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, ACCOUNT_DELETE_CONFIRM, ProfileData, userMessage } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ACCOUNT_DELETED_KEY } from '../lib/accountNotice';
import { pillarLabels } from '../lib/pillars';
import { BIRTH_INFO_EDIT_ENABLED } from '../lib/features';
import ErrorPanel from '../components/ErrorPanel';
import './MyInfoPage.css';

interface Props {
  onSignOut: () => Promise<void>;
}

/**
 * 내 정보 — 섹션별로 나눈다.
 * 1) 내 사주(네 기둥, 출생 정보 수정)  2) 계정(로그아웃)  3) 계정 삭제
 */
export default function MyInfoPage({ onSignOut }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  // 저장 직후 한 번만 안내한다 — 새로고침하면 다시 보이지 않도록 기록의 state를 비운다
  const [saved] = useState(
    () => (location.state as { birthInfoSaved?: boolean } | null)?.birthInfoSaved === true
  );
  useEffect(() => {
    if (saved) navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const { user } = useAuth();
  const providers = (user?.app_metadata?.providers as string[] | undefined) ?? [];
  const isGoogle = providers.includes('google') || user?.app_metadata?.provider === 'google';
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const canDelete = confirmText.trim() === ACCOUNT_DELETE_CONFIRM && !deleting;

  async function handleDelete(e: FormEvent) {
    e.preventDefault();
    if (!canDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteAccount(ACCOUNT_DELETE_CONFIRM);
    } catch (err: unknown) {
      setDeleteError(userMessage(err, '계정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setDeleting(false);
      return;
    }
    // 서버에서 계정이 지워졌다 — 이 브라우저의 세션만 정리한다(서버 로그아웃 요청은 보내지 않음).
    sessionStorage.setItem(ACCOUNT_DELETED_KEY, '1');
    await supabase.auth.signOut({ scope: 'local' });
    navigate('/auth', { replace: true });
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.getProfile()
      .then((p) => { if (!cancelled) setProfile(p); })
      .catch((err: unknown) => {
        if (!cancelled) setError(userMessage(err, '내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  return (
    <main className="my-info-page">
      <header className="my-info-header">
        <h1 className="page-title">내 정보</h1>
      </header>

      <section className="my-info-section" aria-labelledby="my-saju-title">
        <h2 id="my-saju-title" className="my-info-section-title">내 사주</h2>

        {saved && (
          <p className="my-info-saved" role="status">
            출생 정보를 바꿨어요. 오늘 이미 받은 카드는 그대로이고, 다음 카드부터 바뀐 정보로 계산돼요.
          </p>
        )}

        {loading && <p className="my-info-muted">불러오는 중…</p>}

        {!loading && error && (
          <ErrorPanel message={error} onRetry={() => setAttempt((n) => n + 1)} />
        )}

        {!loading && !error && profile && (
          <ol className="pillar-grid" aria-label="네 기둥 (연·월·일·시)">
            {pillarLabels(profile.pillars).map((p) => (
              <li key={p.key} className="pillar-cell">
                <span className="pillar-name">{p.name}</span>
                <span className="pillar-korean">{p.korean}</span>
                <span className="pillar-hanja" lang="zh-Hant">{p.hanja}</span>
              </li>
            ))}
          </ol>
        )}

        <p className="my-info-muted">
          양력·한국 표준시 기준으로 계산했어요. 입력하신 생년월일시는 저장하지 않고 네 기둥만 보관해요.
        </p>

        {BIRTH_INFO_EDIT_ENABLED && (
          <Link to="/me/birth" className="my-info-button">출생 정보 수정</Link>
        )}
      </section>

      <section className="my-info-section" aria-labelledby="my-account-title">
        <h2 id="my-account-title" className="my-info-section-title">계정</h2>
        <button type="button" className="my-info-button secondary" onClick={() => { void onSignOut(); }}>
          로그아웃
        </button>
      </section>

      <section className="my-info-section danger" aria-labelledby="my-delete-title">
        <h2 id="my-delete-title" className="my-info-section-title">계정 삭제</h2>
        <p className="my-info-muted">
          계정을 삭제하면 출생 정보로 계산한 네 기둥, 지금까지 받은 모든 카드, 모든 기록, 로그인 계정이 함께 지워져요.
          <strong className="my-info-warning"> 삭제한 뒤에는 되돌릴 수 없어요.</strong>
        </p>
        {isGoogle && (
          <p className="my-info-muted">
            Google로 다시 로그인하면 기록이 없는 새 계정으로 시작해요.
          </p>
        )}
        <form className="my-info-delete-form" onSubmit={(e) => { void handleDelete(e); }}>
          <label htmlFor="delete-confirm" className="my-info-label">
            계속하려면 아래 칸에 <strong>{ACCOUNT_DELETE_CONFIRM}</strong>를 입력해 주세요.
          </label>
          <input
            id="delete-confirm"
            className="my-info-input"
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={ACCOUNT_DELETE_CONFIRM}
            autoComplete="off"
            disabled={deleting}
          />
          {deleteError && <ErrorPanel message={deleteError} />}
          <button type="submit" className="my-info-button danger" disabled={!canDelete}>
            {deleting ? '삭제하는 중…' : '계정 삭제'}
          </button>
        </form>
      </section>
    </main>
  );
}
