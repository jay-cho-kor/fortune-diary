import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

function getKstDateStr(offsetDays = 0): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000 - offsetDays * 24 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

// GET /api/history — 오늘 포함 최근 7일의 날짜별 카드·기록과 집계
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    dates.push(getKstDateStr(i));
  }

  const [readingsResult, reflectionsResult] = await Promise.all([
    supabaseAdmin
      .from('daily_readings')
      .select('date, topic, content, question')
      .eq('user_id', userId)
      .in('date', dates),
    supabaseAdmin
      .from('reflections')
      .select('date, feeling_score, mood, memo, updated_at')
      .eq('user_id', userId)
      .in('date', dates),
  ]);

  if (readingsResult.error || reflectionsResult.error) {
    res.status(500).json({ error: '조회 실패' });
    return;
  }

  const readingMap = new Map(
    (readingsResult.data ?? []).map((r) => [r.date as string, r])
  );
  const reflectionMap = new Map(
    (reflectionsResult.data ?? []).map((r) => [r.date as string, r])
  );

  const days = dates.map((date) => {
    const reading = readingMap.get(date) ?? null;
    const reflection = reflectionMap.get(date) ?? null;

    let status: 'not_opened' | 'reading_viewed' | 'record_complete';
    if (!reading) status = 'not_opened';
    else if (!reflection) status = 'reading_viewed';
    else status = 'record_complete';

    return {
      date,
      status,
      reading: reading
        ? { topic: reading.topic, content: reading.content, question: reading.question }
        : null,
      reflection: reflection
        ? {
            feelingScore: reflection.feeling_score as number,
            mood: reflection.mood as string | null,
            memo: reflection.memo as string | null,
            updatedAt: reflection.updated_at as string,
          }
        : null,
    };
  });

  const recordedDays = days.filter((d) => d.reflection !== null);
  const recordCount = recordedDays.length;
  const averageScore =
    recordCount > 0
      ? Math.round(
          (recordedDays.reduce((s, d) => s + d.reflection!.feelingScore, 0) / recordCount) * 10
        ) / 10
      : null;

  res.json({ days, summary: { recordCount, averageScore } });
});

export default router;
