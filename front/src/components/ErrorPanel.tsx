import './ErrorPanel.css';

interface Props {
  title?: string;
  message: string;
  onRetry?: () => void;
  onSignOut?: () => void;
  retrying?: boolean;
}

/** 불러오기 실패 안내 — 문구, 다시 시도, (선택) 로그아웃 */
export default function ErrorPanel({ title, message, onRetry, onSignOut, retrying }: Props) {
  return (
    <div className="error-panel" role="alert">
      {title && <p className="error-panel-title">{title}</p>}
      <p className="error-panel-message">{message}</p>
      <div className="error-panel-actions">
        {onRetry && (
          <button type="button" className="error-panel-retry" onClick={onRetry} disabled={retrying}>
            {retrying ? '다시 시도하는 중…' : '다시 시도'}
          </button>
        )}
        {onSignOut && (
          <button type="button" className="error-panel-signout" onClick={onSignOut}>
            로그아웃
          </button>
        )}
      </div>
    </div>
  );
}
