import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
}

// 서버 전용 클라이언트: 두 가지 용도로만 사용한다.
//   1) 요청의 Bearer 토큰 검증(auth.getUser) — middleware/auth.ts
//   2) 계정 삭제 때 본인 Auth 사용자 삭제(auth.admin.deleteUser) — routes/account.ts
// 사용자 데이터(DB) 접근에는 쓰지 않는다 — DB는 lib/db.ts의 app_role 연결과 RLS를 거친다.
// 세션 자동 갱신·영속화 없음.
export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
