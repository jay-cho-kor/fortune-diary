import { describe, it, expect } from 'vitest';
import { getFourPillars, getDayPillarByKstDate } from '../pillars';

describe('getFourPillars - 일주 검증 (한국천문연구원 2026년 12월 일진 기준)', () => {
  it('2026-12-17 12:00 → 일주 을축', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 17, hour: 12, minute: 0 });
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('을축');
  });

  it('2026-12-18 12:00 → 일주 병인', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 18, hour: 12, minute: 0 });
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('병인');
  });

  it('2026-12-19 12:00 → 일주 정묘', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 19, hour: 12, minute: 0 });
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('정묘');
  });
});

describe('자정 경계: 일주 변화', () => {
  it('2026-12-18 23:59 → 일주 병인', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 18, hour: 23, minute: 59 });
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('병인');
  });

  it('2026-12-19 00:00 → 일주 정묘 (자정에 바뀜)', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 19, hour: 0, minute: 0 });
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('정묘');
  });
});

describe('시지 경계: 자→축', () => {
  it('2026-12-18 00:59 → 시주 자시, 일주 병인 그대로', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 18, hour: 0, minute: 59 });
    expect(p.hour.earthlyBranch).toBe('자');
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('병인');
  });

  it('2026-12-18 01:00 → 시주 축시, 일주 병인 그대로', () => {
    const p = getFourPillars({ year: 2026, month: 12, day: 18, hour: 1, minute: 0 });
    expect(p.hour.earthlyBranch).toBe('축');
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('병인');
  });
});

describe('패키지 회귀 테스트 (기준: manseryeok 2.0.0)', () => {
  it('2024-03-10 23:30 → 일주 계유, 시주 임자', () => {
    const p = getFourPillars({ year: 2024, month: 3, day: 10, hour: 23, minute: 30 });
    expect(p.day.heavenlyStem + p.day.earthlyBranch).toBe('계유');
    expect(p.hour.heavenlyStem + p.hour.earthlyBranch).toBe('임자');
  });
});

describe('getDayPillarByKstDate - KST 날짜 문자열 → 일주', () => {
  it('2026-12-18 → 병인', () => {
    const pillar = getDayPillarByKstDate('2026-12-18');
    expect(pillar.heavenlyStem + pillar.earthlyBranch).toBe('병인');
  });
});
