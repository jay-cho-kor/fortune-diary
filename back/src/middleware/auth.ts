import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../lib/supabase';

export interface AuthRequest extends Request {
  userId?: string;
}

// Bearer 토큰을 Supabase Auth getUser로 검증.
// 검증된 user.id만 req.userId에 첨부 — 요청 본문·URL의 ID는 사용하지 않음.
export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: '인증 토큰이 없습니다' });
    return;
  }

  const token = authHeader.slice(7);
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ error: '유효하지 않은 토큰입니다' });
    return;
  }

  req.userId = user.id;
  next();
}
