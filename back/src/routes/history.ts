import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { withUser } from '../lib/db';
import { logError } from '../lib/log';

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

  let readings: Record<string, unknown>[];
  let reflections: Record<string, unknown>[];
  try {
    [readings, reflections] = await withUser(userId, async (db) => {
      const r1 = await db.query(
        `SELECT date, topic, content, question
           FROM public.daily_readings
          WHERE user_id = $1 AND date = ANY($2::date[])`,
        [userId, dates]
      );
      const r2 = await db.query(
        `SELECT date, feeling_score, mood, memo, to_json(updated_at) #>> '{}' AS updated_at
           FROM public.reflections
          WHERE user_id = $1 AND date = ANY($2::date[])`,
        [userId, dates]
      );
      return [r1.rows, r2.rows];
    });
  } catch (err) {
    logError('GET /api/history', err);
    res.status(500).json({ error: '조회 실패' });
    return;
  }

  const readingMap = new Map(readings.map((r) => [r.date as string, r]));
  const reflectionMap = new Map(reflections.map((r) => [r.date as string, r]));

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
        ? {
            topic: reading.topic as string,
            content: reading.content as string,
            question: reading.question as string,
          }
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
