import { describe, it, expect } from 'vitest';
import { getElement, getContent, dateSeed, type FiveElement, type Topic } from '../content';

/** 모든 천간 오행 배정 확인 */
describe('천간 오행 배정', () => {
  const cases: [string, FiveElement][] = [
    ['갑', '목'], ['을', '목'],
    ['병', '화'], ['정', '화'],
    ['무', '토'], ['기', '토'],
    ['경', '금'], ['신', '금'],
    ['임', '수'], ['계', '수'],
  ];
  for (const [stem, expected] of cases) {
    it(`${stem} → ${expected}`, () => {
      expect(getElement(stem)).toBe(expected);
    });
  }
});

/** 25가지 오행 조합 각각 하나의 주제에만 속하는지 */
describe('25가지 오행 조합 주제 유일성', () => {
  const elements: FiveElement[] = ['목', '화', '토', '금', '수'];
  // 오행→대표 천간 (테스트용)
  const stemFor: Record<FiveElement, string> = { 목: '갑', 화: '병', 토: '무', 금: '경', 수: '임' };

  // 같은 오행: 관계, 생: 표현, 극(내가): 일상 정리, 극(나를): 집중, 생(나를): 배움
  const GENERATES: Record<FiveElement, FiveElement> = { 목: '화', 화: '토', 토: '금', 금: '수', 수: '목' };
  const CONQUERS: Record<FiveElement, FiveElement> = { 목: '토', 토: '수', 수: '화', 화: '금', 금: '목' };

  function expectedTopic(birthEl: FiveElement, todayEl: FiveElement): Topic {
    if (birthEl === todayEl) return '관계';
    if (GENERATES[birthEl] === todayEl) return '표현';
    if (CONQUERS[birthEl] === todayEl) return '일상 정리';
    if (CONQUERS[todayEl] === birthEl) return '집중';
    if (GENERATES[todayEl] === birthEl) return '배움';
    throw new Error('미분류');
  }

  for (const birthEl of elements) {
    for (const todayEl of elements) {
      const expected = expectedTopic(birthEl, todayEl);
      it(`출생=${birthEl} 오늘=${todayEl} → ${expected}`, () => {
        const result = getContent({
          birthDayStem: stemFor[birthEl],
          todayDayStem: stemFor[todayEl],
          seed: 0,
        });
        expect(result.topic).toBe(expected);
      });
    }
  }
});

/** 재현성: 같은 입력 → 같은 풀이 */
describe('재현성: 같은 입력에 같은 풀이', () => {
  it('동일 파라미터 두 번 호출 결과 일치', () => {
    const params = { birthDayStem: '갑', todayDayStem: '병', seed: 20261218 };
    const r1 = getContent(params);
    const r2 = getContent(params);
    expect(r1.text).toBe(r2.text);
    expect(r1.question).toBe(r2.question);
    expect(r1.topic).toBe(r2.topic);
  });

  it('다른 seed → 다른 문구 (같은 쌍이 아닐 수 있음)', () => {
    const r1 = getContent({ birthDayStem: '갑', todayDayStem: '갑', seed: 0 });
    const r2 = getContent({ birthDayStem: '갑', todayDayStem: '갑', seed: 1 });
    // seed가 달라도 같은 주제
    expect(r1.topic).toBe(r2.topic);
  });
});

/** 직전 카드 반복 방지 */
describe('직전 카드 반복 방지', () => {
  it('prevText와 같은 문구면 다음 쌍 반환', () => {
    // seed=0으로 첫 번째 쌍을 구한 뒤 prevText로 전달
    const first = getContent({ birthDayStem: '갑', todayDayStem: '갑', seed: 0 });
    const second = getContent({ birthDayStem: '갑', todayDayStem: '갑', seed: 0, prevText: first.text });
    expect(second.text).not.toBe(first.text);
    expect(second.topic).toBe(first.topic);
  });
});

/** dateSeed */
describe('dateSeed', () => {
  it('2026-12-18 → 20261218', () => {
    expect(dateSeed('2026-12-18')).toBe(20261218);
  });
});

/** 콘텐츠 버전 기록 */
describe('ContentResult 필드', () => {
  it('reason에 두 일간과 주제가 포함됨', () => {
    const r = getContent({ birthDayStem: '갑', todayDayStem: '병', seed: 0 });
    expect(r.reason).toContain('갑');
    expect(r.reason).toContain('병');
    expect(r.reason).toContain('표현');
    expect(r.version).toBe('v1');
  });
});
