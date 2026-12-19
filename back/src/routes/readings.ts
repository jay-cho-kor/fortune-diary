import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { withUser } from '../lib/db';
import { logError } from '../lib/log';
import { getDayPillarByKstDate, FourPillars } from '../fortune/pillars';
import { getContent, dateSeed } from '../fortune/content';

const router = Router();

/** 서버 기준 KST 날짜 문자열 반환 (YYYY-MM-DD) */
function getKstDateStr(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

const READING_COLUMNS = `date, topic, content, question, rationale, version,
  to_json(published_at) #>> '{}' AS published_at`;

type Outcome =
  | { kind: 'ok'; status: 200 | 201; row: Record<string, unknown> }
  | { kind: 'error'; status: number; error: string };

router.post('/today', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const dateStr = getKstDateStr();

  let outcome: Outcome;
  try {
    outcome = await withUser(userId, async (db): Promise<Outcome> => {
      // 이미 발행된 카드가 있으면 그대로 반환
      const existing = await db.query(
        `SELECT ${READING_COLUMNS} FROM public.daily_readings WHERE user_id = $1 AND date = $2`,
        [userId, dateStr]
      );
      if (existing.rows[0]) return { kind: 'ok', status: 200, row: existing.rows[0] };

      // 프로필(네 기둥) 조회
      const profile = await db.query(`SELECT pillars FROM public.profiles WHERE id = $1`, [userId]);
      if (!profile.rows[0]) {
        return { kind: 'error', status: 409, error: '출생 정보가 등록되지 않았습니다' };
      }

      const fourPillars = profile.rows[0].pillars as FourPillars;
      const birthDayStem = fourPillars.day.heavenlyStem;
      const todayPillar = getDayPillarByKstDate(dateStr);
      const seed = dateSeed(dateStr);

      let content;
      try {
        content = getContent({ birthDayStem, todayDayStem: todayPillar.heavenlyStem, seed });
      } catch (err) {
        logError('POST /api/readings/today content', err);
        return {
          kind: 'error',
          status: 422,
          error: '사주 풀이 생성에 실패했습니다. 출생 정보를 다시 확인해 주세요.',
        };
      }

      // 동시 요청 중복 방지: 충돌 시 아무것도 하지 않고, 먼저 발행된 행을 재조회
      const inserted = await db.query(
        `INSERT INTO public.daily_readings (user_id, date, topic, content, question, rationale, version)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id, date) DO NOTHING
         RETURNING ${READING_COLUMNS}`,
        [userId, dateStr, content.topic, content.text, content.question, content.reason, content.version]
      );
      if (inserted.rows[0]) return { kind: 'ok', status: 201, row: inserted.rows[0] };

      const raced = await db.query(
        `SELECT ${READING_COLUMNS} FROM public.daily_readings WHERE user_id = $1 AND date = $2`,
        [userId, dateStr]
      );
      if (!raced.rows[0]) return { kind: 'error', status: 500, error: '카드 발행 충돌 처리 실패' };
      return { kind: 'ok', status: 200, row: raced.rows[0] };
    });
  } catch (err) {
    logError('POST /api/readings/today', err);
    res.status(500).json({ error: '카드 발행 실패' });
    return;
  }

  if (outcome.kind === 'error') {
    res.status(outcome.status).json({ error: outcome.error });
    return;
  }
  res.status(outcome.status).json(toResponse(outcome.row));
});

function toResponse(row: Record<string, unknown>) {
  return {
    date: row.date,
    topic: row.topic,
    content: row.content,
    question: row.question,
    rationale: row.rationale,
    version: row.version,
    published_at: row.published_at,
  };
}

export default router;
