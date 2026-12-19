import 'dotenv/config';
import { randomBytes } from 'crypto';
import { AddressInfo } from 'net';
import { Server } from 'http';
import express from 'express';
import { Pool } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import profileRouter from '../routes/profile';
import readingsRouter from '../routes/readings';
import reflectionsRouter from '../routes/reflections';
import { createAccountRouter, DeleteAuthUser } from '../routes/account';
import { AuthRequest } from '../middleware/auth';

// 로컬 Supabase 전용. 계정 삭제(DELETE /api/account)와 다른 사용자 격리(S2).
// Auth 사용자는 로컬 Auth 서버(admin API)로 만들고 지운다. 인증 미들웨어는 requireAuth처럼
// 'auth.users에 없는 사용자면 401'을 흉내 내는 가짜로 바꾼다(실제 토큰 검증은 브라우저 흐름에서 확인).
const ADMIN_URL =
  process.env.ADMIN_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const SUPABASE_URL = process.env.SUPABASE_URL ?? '';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(SUPABASE_URL)) {
  throw new Error('account-delete.int.ts는 로컬 Supabase에서만 실행한다');
}
const authAdmin = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY ?? '', {
  auth: { autoRefreshToken: false, persistSession: false },
}).auth.admin;

const BIRTH = { year: 1991, month: 3, day: 14, hour: 9, minute: 30 }; // 가상값
const CONFIRM = { confirm: '계정 삭제' };

let admin: Pool;
let server: Server;
let base = '';
let userA = '';
let userB = '';
let userC = '';
/** 다음 Auth 삭제를 한 번 실패시키는 스위치(부분 실패 후 재시도 검증용) */
let failNextAuthDelete = false;
let deleteCalls = 0;

const realDelete: DeleteAuthUser = async (id) => {
  const { error } = await authAdmin.deleteUser(id);
  if (!error) return { ok: true };
  const e = error as { status?: number; code?: string };
  return { ok: false, notFound: e.status === 404 || e.code === 'user_not_found', error };
};
const testDelete: DeleteAuthUser = async (id) => {
  deleteCalls += 1;
  if (failNextAuthDelete) {
    failNextAuthDelete = false;
    return { ok: false, notFound: false, error: Object.assign(new Error('simulated'), { code: 'TEST' }) };
  }
  return realDelete(id);
};

async function createUser(tag: string): Promise<string> {
  const { data, error } = await authAdmin.createUser({
    email: `account-delete-${tag}-${randomBytes(4).toString('hex')}@example.com`,
    password: randomBytes(18).toString('base64url'),
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error('createUser failed');
  return data.user.id;
}

function call(userId: string, method: string, path: string, body?: unknown) {
  return fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-test-user': userId },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, json: (await r.json()) as Record<string, any> }));
}

async function counts(userId: string) {
  const { rows } = await admin.query(
    `SELECT (SELECT count(*) FROM public.profiles WHERE id = $1)::int AS profiles,
            (SELECT count(*) FROM public.daily_readings WHERE user_id = $1)::int AS readings,
            (SELECT count(*) FROM public.reflections WHERE user_id = $1)::int AS reflections,
            (SELECT count(*) FROM auth.users WHERE id = $1)::int AS users,
            (SELECT count(*) FROM auth.identities WHERE user_id = $1)::int AS identities`,
    [userId]
  );
  return rows[0] as Record<string, number>;
}

async function setupDiary(userId: string, memo: string) {
  expect((await call(userId, 'PUT', '/api/profile', BIRTH)).status).toBe(200);
  const card = await call(userId, 'POST', '/api/readings/today');
  expect(card.status).toBe(201);
  const saved = await call(userId, 'PUT', '/api/reflections/today', {
    displayedDate: card.json.date,
    feelingScore: 4,
    mood: '좋음',
    memo,
  });
  expect(saved.status).toBe(200);
}

beforeAll(async () => {
  admin = new Pool({ connectionString: ADMIN_URL, max: 1 });
  userA = await createUser('a');
  userB = await createUser('b');
  userC = await createUser('c');

  const app = express();
  app.use(express.json());
  // requireAuth 대역: 검증된 ID만 쓰고, Auth 사용자가 없으면 401
  app.use('/api', async (req: AuthRequest, res, next) => {
    const id = String(req.headers['x-test-user'] ?? '');
    const { rows } = await admin.query('SELECT 1 FROM auth.users WHERE id = $1', [id]);
    if (rows.length === 0) {
      res.status(401).json({ error: '유효하지 않은 토큰입니다' });
      return;
    }
    req.userId = id;
    next();
  });
  app.use('/api/profile', profileRouter);
  app.use('/api/readings', readingsRouter);
  app.use('/api/reflections', reflectionsRouter);
  app.use('/api/account', createAccountRouter(testDelete));
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  await setupDiary(userA, '가상 메모 A');
  await setupDiary(userB, '가상 메모 B');
  await setupDiary(userC, '가상 메모 C');
});

afterAll(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  // 남은 테스트 사용자 정리(이미 지워졌으면 0행)
  await admin?.query(`DELETE FROM auth.users WHERE id = ANY($1::uuid[])`, [
    [userA, userB, userC].filter(Boolean),
  ]);
  await admin?.end();
});

describe('계정 삭제 DELETE /api/account', () => {
  it('확인 문구가 없거나 다르면 400이고 아무것도 지우지 않는다', async () => {
    for (const body of [undefined, {}, { confirm: '계정삭제' }, { confirm: ' 계정 삭제' }]) {
      const r = await call(userA, 'DELETE', '/api/account', body);
      expect(r.status).toBe(400);
      expect(r.json.error).toContain('계정 삭제');
    }
    expect(await counts(userA)).toEqual({ profiles: 1, readings: 1, reflections: 1, users: 1, identities: 1 });
    expect(deleteCalls).toBe(0);
  });

  it('A를 지우면 A의 세 테이블 행과 Auth 사용자가 0건이고, B의 행은 그대로다(S2)', async () => {
    const bBefore = await admin.query(
      `SELECT r.feeling_score, r.memo, d.content, to_json(d.published_at) AS published_at, p.pillars
         FROM public.reflections r
         JOIN public.daily_readings d USING (user_id, date)
         JOIN public.profiles p ON p.id = r.user_id
        WHERE r.user_id = $1`,
      [userB]
    );

    const r = await call(userA, 'DELETE', '/api/account', CONFIRM);
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });
    expect(await counts(userA)).toEqual({ profiles: 0, readings: 0, reflections: 0, users: 0, identities: 0 });

    expect(await counts(userB)).toEqual({ profiles: 1, readings: 1, reflections: 1, users: 1, identities: 1 });
    const bAfter = await admin.query(
      `SELECT r.feeling_score, r.memo, d.content, to_json(d.published_at) AS published_at, p.pillars
         FROM public.reflections r
         JOIN public.daily_readings d USING (user_id, date)
         JOIN public.profiles p ON p.id = r.user_id
        WHERE r.user_id = $1`,
      [userB]
    );
    expect(bAfter.rows).toEqual(bBefore.rows);
    const bApi = await call(userB, 'GET', '/api/reflections/today');
    expect(bApi.status).toBe(200);
    expect(bApi.json.memo).toBe('가상 메모 B');
  });

  it('지운 뒤 같은 사용자가 다시 호출해도 안전하다(401, 다른 사용자 영향 없음)', async () => {
    const callsBefore = deleteCalls;
    const again = await call(userA, 'DELETE', '/api/account', CONFIRM);
    expect(again.status).toBe(401);
    expect(deleteCalls).toBe(callsBefore);
    expect(await counts(userA)).toEqual({ profiles: 0, readings: 0, reflections: 0, users: 0, identities: 0 });
    expect((await counts(userB)).reflections).toBe(1);
  });

  it('Auth 삭제가 실패하면 500이고, 다시 호출하면 끝까지 지운다(멱등)', async () => {
    failNextAuthDelete = true;
    const failed = await call(userC, 'DELETE', '/api/account', CONFIRM);
    expect(failed.status).toBe(500);
    expect(failed.json.error).toBe('계정 삭제 실패');
    // DB 트랜잭션 몫(reflections·profiles)은 지워졌고, 카드와 Auth 사용자는 남아 있다
    expect(await counts(userC)).toEqual({ profiles: 0, readings: 1, reflections: 0, users: 1, identities: 1 });

    const retry = await call(userC, 'DELETE', '/api/account', CONFIRM);
    expect(retry.status).toBe(200);
    expect(await counts(userC)).toEqual({ profiles: 0, readings: 0, reflections: 0, users: 0, identities: 0 });
    expect((await counts(userB)).reflections).toBe(1);
  });

  it('Auth 사용자가 이미 없으면(404) 성공으로 본다', async () => {
    const router = createAccountRouter(realDelete);
    const app = express();
    app.use(express.json());
    app.use('/api/account', (req: AuthRequest, _res, next) => {
      req.userId = userA; // 이미 지운 사용자
      next();
    }, router);
    const s = await new Promise<Server>((resolve) => {
      const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
    });
    try {
      const port = (s.address() as AddressInfo).port;
      const r = await fetch(`http://127.0.0.1:${port}/api/account`, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(CONFIRM),
      });
      expect(r.status).toBe(200);
    } finally {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  });
});
