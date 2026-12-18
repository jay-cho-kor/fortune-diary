/**
 * 출생 일간 × 오늘 일간 오행 관계 → 주제 선택 → 풀이·질문 반환
 * 콘텐츠 버전: v1
 * 규칙 출처: docs/2_TECH_SPEC.md 4절
 */

export type FiveElement = '목' | '화' | '토' | '금' | '수';
export type Topic = '관계' | '표현' | '일상 정리' | '집중' | '배움';

export interface ContentPair {
  text: string;
  question: string;
}

export interface ContentResult {
  topic: Topic;
  text: string;
  question: string;
  reason: string;
  version: string;
}

/** 천간 → 오행 (국립민속박물관 천간점 자료 기준) */
const STEM_TO_ELEMENT: Record<string, FiveElement> = {
  갑: '목', 을: '목',
  병: '화', 정: '화',
  무: '토', 기: '토',
  경: '금', 신: '금',
  임: '수', 계: '수',
};

/** 오행 → 생하는 오행 (목→화→토→금→수→목) */
const GENERATES: Record<FiveElement, FiveElement> = {
  목: '화', 화: '토', 토: '금', 금: '수', 수: '목',
};

/** 오행 → 극하는 오행 (목→토→수→화→금→목) */
const CONQUERS: Record<FiveElement, FiveElement> = {
  목: '토', 토: '수', 수: '화', 화: '금', 금: '목',
};

/** 주제별 풀이·질문 쌍 (각 3쌍 이상) */
const PAIRS: Record<Topic, ContentPair[]> = {
  관계: [
    { text: '먼저 안부를 건넨 사람이 반가운 이야기를 들려줄 수 있어요.', question: '오늘 기억에 남은 대화는 무엇이었나요?' },
    { text: '오랫동안 연락하지 못한 사람에게 짧은 메시지를 보내기 좋은 날이에요.', question: '오늘 떠올린 사람은 누구인가요?' },
    { text: '가까운 사람의 말 한마디가 평소보다 더 크게 들릴 수 있어요.', question: '오늘 들었던 말 중 마음에 남는 것이 있었나요?' },
  ],
  표현: [
    { text: '마음에 두던 생각을 글이나 말로 꺼내기 좋은 날이에요.', question: '꺼내 보니 달라진 생각이 있었나요?' },
    { text: '오랫동안 미뤄 뒀던 의견을 조용히 꺼내 볼 기회가 생길 수 있어요.', question: '오늘 표현하고 싶었던 것은 무엇인가요?' },
    { text: '글이든 말이든 조금씩 꺼내는 것만으로 가벼워질 수 있어요.', question: '오늘 무언가를 표현하고 나서 어땠나요?' },
  ],
  '일상 정리': [
    { text: '미뤄 둔 일 하나를 정리하면 작게나마 여유가 생길 수 있어요.', question: '오늘 덜어 낸 일은 무엇인가요?' },
    { text: '오래된 물건이나 파일을 하나씩 정리하면 새 공간이 보일 거예요.', question: '오늘 비워 낸 것이 있었나요?' },
    { text: '완전히 끝내지 않아도 괜찮아요. 하나씩 줄여 나가는 것으로 충분해요.', question: '오늘 조금이라도 정리한 것이 있었나요?' },
  ],
  집중: [
    { text: '일정이 겹칠 때 한 가지를 먼저 고르는 순간이 중요할 수 있어요.', question: '무엇부터 하기로 정했나요?' },
    { text: '여러 일이 한꺼번에 보이더라도 지금 당장 할 수 있는 것부터 시작해 보세요.', question: '오늘 집중하기로 고른 한 가지는 무엇인가요?' },
    { text: '산만함을 느낄 때 잠깐 멈추고 가장 중요한 것 하나만 떠올려 보세요.', question: '오늘 멈추고 고른 것은 무엇인가요?' },
  ],
  배움: [
    { text: '다른 사람의 조언에서 막힌 일을 풀 단서를 얻을 수 있어요.', question: '어디에서 힌트를 얻었나요?' },
    { text: '새로운 방식을 시도해 보기 좋은 날이에요. 작은 실험도 괜찮아요.', question: '오늘 처음 해 본 것이 있었나요?' },
    { text: '익숙하지 않은 것에 조금 더 시간을 써 보세요. 뜻밖의 발견이 있을 수 있어요.', question: '오늘 새롭게 알게 된 것은 무엇인가요?' },
  ],
};

export function getElement(stem: string): FiveElement {
  const el = STEM_TO_ELEMENT[stem];
  if (!el) throw new Error(`알 수 없는 천간: ${stem}`);
  return el;
}

function getTopic(birthStem: string, todayStem: string): Topic {
  const birthEl = getElement(birthStem);
  const todayEl = getElement(todayStem);

  if (birthEl === todayEl) return '관계';
  if (GENERATES[birthEl] === todayEl) return '표현';
  if (CONQUERS[birthEl] === todayEl) return '일상 정리';
  if (CONQUERS[todayEl] === birthEl) return '집중';
  if (GENERATES[todayEl] === birthEl) return '배움';

  throw new Error(`오행 관계 판정 오류: 출생=${birthEl}, 오늘=${todayEl}`);
}

/**
 * 같은 입력에 같은 쌍 반환 (재현성)
 * 직전 카드 문구 반복 방지를 위해 prevText 전달 가능
 */
function pickPair(topic: Topic, seed: number, prevText?: string): ContentPair {
  const pool = PAIRS[topic];
  const idx = seed % pool.length;
  const pair = pool[idx];
  if (prevText && pair.text === prevText && pool.length > 1) {
    return pool[(idx + 1) % pool.length];
  }
  return pair;
}

/**
 * seed: 재현 가능한 정수 (예: 날짜 기반 숫자)
 * contentVersion: 콘텐츠 규칙 버전 (기본 'v1')
 */
export function getContent(params: {
  birthDayStem: string;
  todayDayStem: string;
  seed: number;
  prevText?: string;
  contentVersion?: string;
}): ContentResult {
  const { birthDayStem, todayDayStem, seed, prevText, contentVersion = 'v1' } = params;
  const topic = getTopic(birthDayStem, todayDayStem);
  const pair = pickPair(topic, seed, prevText);
  const birthEl = getElement(birthDayStem);
  const todayEl = getElement(todayDayStem);

  return {
    topic,
    text: pair.text,
    question: pair.question,
    reason: `출생 일간 ${birthDayStem}(${birthEl}) · 오늘 일간 ${todayDayStem}(${todayEl}) → ${topic}`,
    version: contentVersion,
  };
}

/** 오늘 KST 날짜 문자열(YYYY-MM-DD)에서 seed 생성 */
export function dateSeed(kstDateStr: string): number {
  return parseInt(kstDateStr.replace(/-/g, ''), 10);
}
