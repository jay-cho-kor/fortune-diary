import { calculateFourPillars } from 'manseryeok';

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export interface Pillar {
  heavenlyStem: string;
  earthlyBranch: string;
}

export interface FourPillars {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

/**
 * 양력 생년월일시 → 네 기둥
 * 옵션: 한국 표준시 자정 기준, 진태양시 보정 끔, 자시 관법 midnight
 */
export function getFourPillars(birth: BirthInput): FourPillars {
  const result = calculateFourPillars({
    year: birth.year,
    month: birth.month,
    day: birth.day,
    hour: birth.hour,
    minute: birth.minute,
    isLunar: false,
    useTrueSolarTime: false,
    midnightBirthMethod: 'midnight',
  });

  return {
    year: { heavenlyStem: result.year.heavenlyStem, earthlyBranch: result.year.earthlyBranch },
    month: { heavenlyStem: result.month.heavenlyStem, earthlyBranch: result.month.earthlyBranch },
    day: { heavenlyStem: result.day.heavenlyStem, earthlyBranch: result.day.earthlyBranch },
    hour: { heavenlyStem: result.hour.heavenlyStem, earthlyBranch: result.hour.earthlyBranch },
  };
}

/** 출생 일간: 네 기둥 중 일주의 천간 */
export function getDayMaster(pillars: FourPillars): string {
  return pillars.day.heavenlyStem;
}

/**
 * KST 날짜 문자열(YYYY-MM-DD)로 그날의 일주 반환
 * 서버가 UTC여도 KST 자정 기준이 되도록 시각을 12:00 KST로 고정
 */
export function getDayPillarByKstDate(kstDateStr: string): Pillar {
  const [y, m, d] = kstDateStr.split('-').map(Number);
  const result = calculateFourPillars({
    year: y,
    month: m,
    day: d,
    hour: 12,
    minute: 0,
    isLunar: false,
    useTrueSolarTime: false,
    midnightBirthMethod: 'midnight',
  });
  return { heavenlyStem: result.day.heavenlyStem, earthlyBranch: result.day.earthlyBranch };
}
