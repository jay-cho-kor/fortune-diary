import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { withUser } from '../lib/db';
import { logError } from '../lib/log';

const router = Router();

function getKstDateStr(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

const REFLECTION_COLUMNS = `date, feeling_score, mood, memo, to_json(updated_at) #>> '{}' AS updated_at`;

// GET /api/reflections/today — 오늘 기록 조회
router.get('/today', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const dateStr = getKstDateStr();

  let data: Record<string, unknown> | null;
  try {
    data = await withUser(userId, async (db) => {
      const { rows } = await db.query(
        `SELECT ${REFLECTION_COLUMNS} FROM public.reflections WHERE user_id = $1 AND date = $2`,
        [userId, dateStr]
      );
      return rows[0] ?? null;
    });
  } catch (err) {
    logError('GET /api/reflections/today', err);
    res.status(500).json({ error: '조회 실패' });
    return;
  }

  if (!data) {
    res.status(404).json({ error: '기록 없음' });
    return;
  }
  res.json(toResponse(data));
});

type PutOutcome =
  | { kind: 'ok'; row: Record<string, unknown> }
  | { kind: 'error'; status: number; error: string };

// PUT /api/reflections/today — 오늘 기록 생성·수정
router.put('/today', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const serverDateStr = getKstDateStr();

  const { displayedDate, feelingScore, mood, memo } = (req.body ?? {}) as {
    displayedDate: string;
    feelingScore: unknown;
    mood?: unknown;
    memo?: unknown;
  };

  // 날짜 변경 감지 (자정 넘김)
  if (displayedDate !== serverDateStr) {
    res.status(409).json({ error: '날짜가 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' });
    return;
  }

  let outcome: PutOutcome;
  try {
    outcome = await withUser(userId, async (db): Promise<PutOutcome> => {
      // 오늘 카드 존재 여부 확인
      const reading = await db.query(
        `SELECT 1 FROM public.daily_readings WHERE user_id = $1 AND date = $2`,
        [userId, serverDateStr]
      );
      if (reading.rowCount === 0) {
        return { kind: 'error', status: 409, error: '오늘 카드가 없습니다. 카드를 먼저 발행해 주세요.' };
      }

      // 체감 점수 검증
      if (!Number.isInteger(feelingScore) || (feelingScore as number) < 1 || (feelingScore as number) > 5) {
        return { kind: 'error', status: 422, error: '체감 점수는 1~5 사이의 정수여야 합니다.' };
      }

      // 기분 검증
      const validMoods = ['좋음', '보통', '아쉬움'];
      if (mood !== undefined && mood !== null && mood !== '' && !validMoods.includes(mood as string)) {
        return { kind: 'error', status: 422, error: '기분은 좋음·보통·아쉬움 중 하나여야 합니다.' };
      }

      // 메모 검증: 앞뒤 공백 제거 후 유니코드 코드 포인트 기준 200자
      const trimmedMemo = memo !== undefined && memo !== null ? String(memo).trim() : null;
      if (trimmedMemo !== null && [...trimmedMemo].length > 200) {
        return { kind: 'error', status: 422, error: '메모는 200자 이내여야 합니다.' };
      }

      const { rows } = await db.query(
        `INSERT INTO public.reflections (user_id, date, feeling_score, mood, memo, updated_at)
         VALUES ($1, $2, $3, $4, $5, now())
         ON CONFLICT (user_id, date) DO UPDATE
           SET feeling_score = EXCLUDED.feeling_score,
               mood = EXCLUDED.mood,
               memo = EXCLUDED.memo,
               updated_at = EXCLUDED.updated_at
         RETURNING ${REFLECTION_COLUMNS}`,
        [
          userId,
          serverDateStr,
          feelingScore as number,
          mood !== undefined && mood !== null && mood !== '' ? (mood as string) : null,
          trimmedMemo || null,
        ]
      );
      return { kind: 'ok', row: rows[0] };
    });
  } catch (err) {
    logError('PUT /api/reflections/today', err);
    res.status(500).json({ error: '저장 실패' });
    return;
  }

  if (outcome.kind === 'error') {
    res.status(outcome.status).json({ error: outcome.error });
    return;
  }
  res.json(toResponse(outcome.row));
});

// DELETE /api/reflections/:date — 해당 날짜 기록 삭제 (카드 유지)
router.delete('/:date', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const date = req.params['date'] as string;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: '날짜 형식이 올바르지 않습니다.' });
    return;
  }

  let deleted: number;
  try {
    deleted = await withUser(userId, async (db) => {
      const { rowCount } = await db.query(
        `DELETE FROM public.reflections WHERE user_id = $1 AND date = $2`,
        [userId, date]
      );
      return rowCount ?? 0;
    });
  } catch (err) {
    logError('DELETE /api/reflections/:date', err);
    res.status(500).json({ error: '삭제 실패' });
    return;
  }

  if (deleted === 0) {
    res.status(404).json({ error: '기록이 없습니다.' });
    return;
  }

  res.json({ ok: true });
});

function toResponse(row: Record<string, unknown>) {
  return {
    date: row.date,
    feelingScore: row.feeling_score,
    mood: row.mood,
    memo: row.memo,
    updatedAt: row.updated_at,
  };
}

export default router;
