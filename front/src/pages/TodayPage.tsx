import './TodayPage.css';

const today = new Date().toLocaleDateString('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
});

interface Props {
  onSignOut?: () => Promise<void>;
}

export default function TodayPage({ onSignOut }: Props) {
  return (
    <main className="today-page">
      <header className="today-header">
        <h1 className="app-title">운의 기록</h1>
        <div className="header-row">
          <p className="today-date">{today}</p>
          {onSignOut && (
            <button className="signout-btn" type="button" onClick={onSignOut}>
              로그아웃
            </button>
          )}
        </div>
      </header>

      <section className="today-card example-card" aria-label="오늘의 운세 (예시)">
        <div className="example-badge">예시</div>
        <div className="card-topic">표현</div>
        <p className="card-text">
          마음에 두던 생각을 글이나 말로 꺼내기 좋은 날이에요.
        </p>
        <div className="card-divider" />
        <p className="card-question">꺼내 보니 달라진 생각이 있었나요?</p>
        <details className="card-reason">
          <summary>왜 이 주제인가요?</summary>
          <p>출생 일간(예시)과 오늘 일간의 오행 관계를 적용했어요. 사주를 등록하면 실제로 확인하세요.</p>
        </details>
      </section>

      <section className="record-section">
        <button className="record-btn" type="button">
          오늘 기록하기
        </button>
      </section>
    </main>
  );
}
