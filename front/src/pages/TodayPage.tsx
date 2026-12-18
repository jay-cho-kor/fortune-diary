import './TodayPage.css';

const today = new Date().toLocaleDateString('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
});

export default function TodayPage() {
  return (
    <main className="today-page">
      <header className="today-header">
        <h1 className="app-title">운의 기록</h1>
        <p className="today-date">{today}</p>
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
          <p>출생 일간(예시)과 오늘 일간의 오행 관계를 적용했어요. 로그인 후 본인의 사주로 확인하세요.</p>
        </details>
      </section>

      <section className="record-section">
        <button className="record-btn" type="button">
          오늘 기록하기
        </button>
        <p className="record-hint">로그인하면 실제 사주로 확인하고 기록할 수 있어요.</p>
      </section>
    </main>
  );
}
