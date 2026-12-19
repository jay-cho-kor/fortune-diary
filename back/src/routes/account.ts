import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { withUser } from '../lib/db';
import { logError } from '../lib/log';

/** 요청 본문에 이 문구가 정확히 있어야 계정을 지운다(실수·남용 방지). */
export const ACCOUNT_DELETE_CONFIRM = '계정 삭제';

/** Auth 사용자 삭제 결과. 이미 없는 사용자(notFound)는 성공으로 본다(재시도 안전). */
export type DeleteAuthUser = (userId: string) => Promise<{ ok: true } | { ok: false; notFound: boolean; error: unknown }>;

/** 기본 구현: service_role 클라이언트의 auth.admin.deleteUser(하드 삭제). */
async function deleteAuthUserWithAdmin(userId: string): ReturnType<DeleteAuthUser> {
  // 필요할 때만 불러온다 — 테스트에서 다른 구현을 넣을 수 있게
  const { supabaseAdmin } = await import('../lib/supabase');
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (!error) return { ok: true };
  const e = error as { status?: number; code?: string };
  return { ok: false, notFound: e.status === 404 || e.code === 'user_not_found', error };
}

/**
 * DELETE /api/account — 본인 계정과 파생 데이터를 모두 지운다.
 *
 * 1) withUser(app_role + RLS) 트랜잭션에서 본인의 reflections → profiles 삭제
 * 2) auth.admin.deleteUser(userId)로 Auth 사용자 삭제.
 *    daily_readings는 app_role에 DELETE 권한이 없다(발행 후 불변). 세 테이블 모두
 *    auth.users(id)를 ON DELETE CASCADE로 참조하므로 이 단계에서 함께 지워진다.
 *
 * 2)가 실패하면 500. 다시 호출하면 1)은 0행 삭제로 지나가고 2)를 다시 시도한다.
 * 2)가 성공한 뒤의 호출은 토큰 검증(requireAuth)에서 401로 끝난다.
 */
export function createAccountRouter(deleteAuthUser: DeleteAuthUser = deleteAuthUserWithAdmin): Router {
  const router = Router();

  router.delete('/', async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = req.userId!;
    const confirm = (req.body as { confirm?: unknown } | undefined)?.confirm;
    if (confirm !== ACCOUNT_DELETE_CONFIRM) {
      res.status(400).json({ error: `확인 문구 '${ACCOUNT_DELETE_CONFIRM}'를 정확히 입력해 주세요` });
      return;
    }

    try {
      await withUser(userId, async (db) => {
        await db.query('DELETE FROM public.reflections WHERE user_id = $1', [userId]);
        await db.query('DELETE FROM public.profiles WHERE id = $1', [userId]);
      });
    } catch (err) {
      logError('DELETE /api/account (db)', err);
      res.status(500).json({ error: '계정 삭제 실패' });
      return;
    }

    let result: Awaited<ReturnType<DeleteAuthUser>>;
    try {
      result = await deleteAuthUser(userId);
    } catch (err) {
      result = { ok: false, notFound: false, error: err };
    }
    if (!result.ok && !result.notFound) {
      logError('DELETE /api/account (auth)', result.error);
      res.status(500).json({ error: '계정 삭제 실패' });
      return;
    }

    res.json({ ok: true });
  });

  return router;
}

export default createAccountRouter();
