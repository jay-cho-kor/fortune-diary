import './HistoryPage.css';

const EXAMPLE_HISTORY = [
  { date: '12월 17일 (수)', topic: '집중', score: 4, mood: '좋음', memo: '오늘 집중이 잘 됐어요.' },
  { date: '12월 16일 (화)', topic: '관계', score: 3, mood: '보통', memo: '' },
  { date: '12월 15일 (월)', topic: '표현', score: 5, mood: '좋음', memo: '말로 꺼내니 훨씬 나았어요.' },
];

const SCORE_LABEL: Record<number, string> = {
  1: '전혀 달랐어요',
  2: '조금 달랐어요',
  3: '반반이에요',
  4: '비슷했어요',
  5: '정말 비슷했어요',
};

export default function HistoryPage() {
  const recordCount = EXAMPLE_HISTORY.length;
  const avg = (EXAMPLE_HISTORY.reduce((s, r) => s + r.score, 0) / recordCount).toFixed(1);

  return (
    <main className="history-page">
      <header className="history-header">
        <h1 className="page-title">최근 기록</h1>
        <div className="example-notice">예시 데이터</div>
      </header>

      <section className="history-summary" aria-label="7일 요약">
        <div className="summary-item">
          <span className="summary-value">{recordCount}일</span>
          <span className="summary-label">기록한 날</span>
        </div>
        <div className="summary-divider" />
        <div className="summary-item">
          <span className="summary-value">{avg}점</span>
          <span className="summary-label">평균 체감</span>
        </div>
      </section>

      <ul className="history-list" aria-label="날짜별 기록">
        {EXAMPLE_HISTORY.map((item) => (
          <li key={item.date} className="history-item">
            <div className="history-item-top">
              <span className="history-date">{item.date}</span>
              <span className="history-topic">{item.topic}</span>
            </div>
            <div className="history-score">
              <span className="score-dots" aria-label={`체감 ${item.score}점`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={`dot${n <= item.score ? ' filled' : ''}`} />
                ))}
              </span>
              <span className="score-text">{SCORE_LABEL[item.score]}</span>
            </div>
            {item.mood && (
              <div className="history-mood">기분: {item.mood}</div>
            )}
            {item.memo && (
              <p className="history-memo">{item.memo}</p>
            )}
          </li>
        ))}
      </ul>

      <p className="history-hint">로그인하면 실제 기록이 여기에 표시돼요.</p>
    </main>
  );
}
