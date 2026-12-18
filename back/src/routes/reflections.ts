import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

function getKstDateStr(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

// GET /api/reflections/today — 오늘 기록 조회
router.get('/today', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const dateStr = getKstDateStr();

  const { data, error } = await supabaseAdmin
    .from('reflections')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: '조회 실패' });
    return;
  }
  if (!data) {
    res.status(404).json({ error: '기록 없음' });
    return;
  }
  res.json(toResponse(data));
});

// PUT /api/reflections/today — 오늘 기록 생성·수정
router.put('/today', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const serverDateStr = getKstDateStr();

  const { displayedDate, feelingScore, mood, memo } = req.body as {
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

  // 오늘 카드 존재 여부 확인
  const { data: reading, error: readingErr } = await supabaseAdmin
    .from('daily_readings')
    .select('date')
    .eq('user_id', userId)
    .eq('date', serverDateStr)
    .maybeSingle();

  if (readingErr) {
    res.status(500).json({ error: '카드 조회 실패' });
    return;
  }
  if (!reading) {
    res.status(409).json({ error: '오늘 카드가 없습니다. 카드를 먼저 발행해 주세요.' });
    return;
  }

  // 체감 점수 검증
  if (!Number.isInteger(feelingScore) || (feelingScore as number) < 1 || (feelingScore as number) > 5) {
    res.status(422).json({ error: '체감 점수는 1~5 사이의 정수여야 합니다.' });
    return;
  }

  // 기분 검증
  const validMoods = ['좋음', '보통', '아쉬움'];
  if (mood !== undefined && mood !== null && mood !== '' && !validMoods.includes(mood as string)) {
    res.status(422).json({ error: '기분은 좋음·보통·아쉬움 중 하나여야 합니다.' });
    return;
  }

  // 메모 검증: 앞뒤 공백 제거 후 유니코드 코드 포인트 기준 200자
  const trimmedMemo = memo !== undefined && memo !== null ? String(memo).trim() : null;
  if (trimmedMemo !== null && [...trimmedMemo].length > 200) {
    res.status(422).json({ error: '메모는 200자 이내여야 합니다.' });
    return;
  }

  const row = {
    user_id: userId,
    date: serverDateStr,
    feeling_score: feelingScore as number,
    mood: mood !== undefined && mood !== null && mood !== '' ? (mood as string) : null,
    memo: trimmedMemo || null,
    updated_at: new Date().toISOString(),
  };

  const { error: upsertErr } = await supabaseAdmin
    .from('reflections')
    .upsert(row, { onConflict: 'user_id,date' });

  if (upsertErr) {
    res.status(500).json({ error: '저장 실패' });
    return;
  }

  const { data: saved, error: savedErr } = await supabaseAdmin
    .from('reflections')
    .select('*')
    .eq('user_id', userId)
    .eq('date', serverDateStr)
    .single();

  if (savedErr || !saved) {
    res.status(500).json({ error: '저장 후 조회 실패' });
    return;
  }

  res.json(toResponse(saved));
});

// DELETE /api/reflections/:date — 해당 날짜 기록 삭제 (카드 유지)
router.delete('/:date', async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const date = req.params['date'] as string;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: '날짜 형식이 올바르지 않습니다.' });
    return;
  }

  const { data, error: checkErr } = await supabaseAdmin
    .from('reflections')
    .select('date')
    .eq('user_id', userId)
    .eq('date', date)
    .maybeSingle();

  if (checkErr) {
    res.status(500).json({ error: '조회 실패' });
    return;
  }
  if (!data) {
    res.status(404).json({ error: '기록이 없습니다.' });
    return;
  }

  const { error: deleteErr } = await supabaseAdmin
    .from('reflections')
    .delete()
    .eq('user_id', userId)
    .eq('date', date);

  if (deleteErr) {
    res.status(500).json({ error: '삭제 실패' });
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
