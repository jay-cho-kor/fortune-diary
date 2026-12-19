import type { ProfileData } from './api';

const STEM_HANJA: Record<string, string> = {
  갑: '甲', 을: '乙', 병: '丙', 정: '丁', 무: '戊',
  기: '己', 경: '庚', 신: '辛', 임: '壬', 계: '癸',
};

const BRANCH_HANJA: Record<string, string> = {
  자: '子', 축: '丑', 인: '寅', 묘: '卯', 진: '辰', 사: '巳',
  오: '午', 미: '未', 신: '申', 유: '酉', 술: '戌', 해: '亥',
};

export interface PillarLabel {
  key: 'year' | 'month' | 'day' | 'hour';
  name: string;
  korean: string;
  hanja: string;
}

const ORDER: { key: PillarLabel['key']; name: string }[] = [
  { key: 'year', name: '연주' },
  { key: 'month', name: '월주' },
  { key: 'day', name: '일주' },
  { key: 'hour', name: '시주' },
];

/** 네 기둥을 연·월·일·시 순서의 한국어 독음과 한자로 바꾼다. 모르는 글자는 '?'로 둔다. */
export function pillarLabels(pillars: ProfileData['pillars']): PillarLabel[] {
  return ORDER.map(({ key, name }) => {
    const p = pillars?.[key];
    const stem = p?.heavenlyStem ?? '';
    const branch = p?.earthlyBranch ?? '';
    return {
      key,
      name,
      korean: stem && branch ? stem + branch : '?',
      hanja: (STEM_HANJA[stem] ?? '?') + (BRANCH_HANJA[branch] ?? '?'),
    };
  });
}
