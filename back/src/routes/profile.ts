import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getFourPillars, BirthInput } from '../fortune/pillars';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('pillars, calculation_version, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: '조회 실패' });
    return;
  }
  if (!data) {
    res.status(404).json({ error: '프로필 없음' });
    return;
  }
  res.json(data);
});

router.put('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const { year, month, day, hour, minute } = req.body as Partial<BirthInput>;

  if (
    typeof year !== 'number' || typeof month !== 'number' ||
    typeof day !== 'number' || typeof hour !== 'number' || typeof minute !== 'number'
  ) {
    res.status(422).json({ error: '생년월일시 값이 올바르지 않습니다' });
    return;
  }

  // 범위 검증
  const now = new Date();
  const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  if (
    year < 1900 || year > kstNow.getUTCFullYear() ||
    month < 1 || month > 12 ||
    day < 1 || day > 31 ||
    hour < 0 || hour > 23 ||
    minute < 0 || minute > 59
  ) {
    res.status(422).json({ error: '날짜 또는 시간 범위가 올바르지 않습니다' });
    return;
  }

  // 미래 시각 거부
  const inputKst = new Date(Date.UTC(year, month - 1, day, hour - 9, minute));
  if (inputKst > now) {
    res.status(422).json({ error: '미래 시각은 입력할 수 없습니다' });
    return;
  }

  let pillars;
  try {
    pillars = getFourPillars({ year, month, day, hour, minute });
  } catch (err) {
    res.status(422).json({ error: '사주 계산에 실패했습니다' });
    return;
  }

  // 원본 생년월일시는 저장하지 않음 — 네 기둥과 버전만 저장
  const { error } = await supabaseAdmin
    .from('profiles')
    .upsert({ id: userId, pillars, calculation_version: 'v1', updated_at: new Date().toISOString() });

  if (error) {
    res.status(500).json({ error: '저장 실패' });
    return;
  }

  res.json({ pillars, calculation_version: 'v1' });
});

export default router;
