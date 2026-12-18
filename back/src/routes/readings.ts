import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';
import { getDayPillarByKstDate, FourPillars } from '../fortune/pillars';
import { getContent, dateSeed } from '../fortune/content';

const router = Router();

/** 서버 기준 KST 날짜 문자열 반환 (YYYY-MM-DD) */
function getKstDateStr(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

router.post('/today', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const dateStr = getKstDateStr();

  // 이미 발행된 카드가 있으면 그대로 반환
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from('daily_readings')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .maybeSingle();

  if (fetchErr) {
    res.status(500).json({ error: '조회 실패' });
    return;
  }
  if (existing) {
    res.json(toResponse(existing));
    return;
  }

  // 프로필(네 기둥) 조회
  const { data: profile, error: profileErr } = await supabaseAdmin
    .from('profiles')
    .select('pillars')
    .eq('id', userId)
    .maybeSingle();

  if (profileErr) {
    res.status(500).json({ error: '프로필 조회 실패' });
    return;
  }
  if (!profile) {
    res.status(409).json({ error: '출생 정보가 등록되지 않았습니다' });
    return;
  }

  const fourPillars = profile.pillars as FourPillars;
  const birthDayStem = fourPillars.day.heavenlyStem;
  const todayPillar = getDayPillarByKstDate(dateStr);
  const seed = dateSeed(dateStr);

  let content;
  try {
    content = getContent({ birthDayStem, todayDayStem: todayPillar.heavenlyStem, seed });
  } catch {
    res.status(422).json({ error: '사주 풀이 생성에 실패했습니다. 출생 정보를 다시 확인해 주세요.' });
    return;
  }

  const row = {
    user_id: userId,
    date: dateStr,
    topic: content.topic,
    content: content.text,
    question: content.question,
    rationale: content.reason,
    version: content.version,
  };

  // 동시 요청 중복 방지: INSERT 후 충돌 시 기존 행 반환
  const { error: insertErr } = await supabaseAdmin
    .from('daily_readings')
    .insert(row);

  if (insertErr) {
    if (insertErr.code === '23505') {
      // 고유 키 충돌 — 다른 요청이 먼저 발행. 발행된 행 재조회
      const { data: raced, error: raceErr } = await supabaseAdmin
        .from('daily_readings')
        .select('*')
        .eq('user_id', userId)
        .eq('date', dateStr)
        .single();
      if (raceErr || !raced) {
        res.status(500).json({ error: '카드 발행 충돌 처리 실패' });
        return;
      }
      res.json(toResponse(raced));
      return;
    }
    res.status(500).json({ error: '카드 발행 실패' });
    return;
  }

  // 삽입 성공 — 저장된 행 반환
  const { data: saved, error: savedErr } = await supabaseAdmin
    .from('daily_readings')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .single();

  if (savedErr || !saved) {
    res.status(500).json({ error: '발행 후 조회 실패' });
    return;
  }

  res.status(201).json(toResponse(saved));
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
