import 'dotenv/config';
import { randomUUID } from 'crypto';
import { AddressInfo } from 'net';
import { Server } from 'http';
import express from 'express';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import profileRouter from '../routes/profile';
import readingsRouter from '../routes/readings';
import { AuthRequest } from '../middleware/auth';

// 로컬 Supabase 전용. 출생 정보 변경(E6): 이미 발행한 오늘 카드는 그대로, 카드가 없으면 바로 적용.
// 실제 라우터를 그대로 쓰고, 인증만 검증된 사용자 ID를 넣는 가짜 미들웨어로 바꾼다.
const ADMIN_URL =
  process.env.ADMIN_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

const WITH_CARD = randomUUID(); // 오늘 카드를 받은 뒤 출생 정보를 바꾸는 사용자
const NO_CARD = randomUUID(); // 카드를 받기 전에 출생 정보를 바꾸는 사용자

// 가상 출생 정보 — 일주가 각각 을축(을)·병인(병)이다(pillars.test.ts 기준값)
const BIRTH_EUL = { year: 2026, month: 12, day: 17, hour: 12, minute: 0 };
const BIRTH_BYEONG = { year: 2026, month: 12, day: 18, hour: 12, minute: 0 };

let admin: Pool;
let server: Server;
let base = '';

function call(userId: string, method: string, path: string, body?: unknown) {
  return fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-test-user': userId },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, json: (await r.json()) as Record<string, any> }));
}

beforeAll(async () => {
  admin = new Pool({ connectionString: ADMIN_URL, max: 1 });
  for (const [id, tag] of [[WITH_CARD, 'card'], [NO_CARD, 'nocard']]) {
    await admin.query(
      `INSERT INTO auth.users (id, email, aud, role) VALUES ($1, $2, 'authenticated', 'authenticated')`,
      [id, `profile-change-${tag}-${id.slice(0, 8)}@example.com`]
    );
  }
  const app = express();
  app.use(express.json());
  app.use('/api', (req: AuthRequest, _res, next) => {
    req.userId = String(req.headers['x-test-user'] ?? '');
    next();
  });
  app.use('/api/profile', profileRouter);
  app.use('/api/readings', readingsRouter);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  await admin?.query(`DELETE FROM auth.users WHERE id = ANY($1::uuid[])`, [[WITH_CARD, NO_CARD]]);
  await admin?.end();
});

describe('출생 정보 변경(E6)', () => {
  it('이미 발행한 오늘 카드는 그대로 두고, 프로필의 네 기둥만 바뀐다', async () => {
    expect((await call(WITH_CARD, 'PUT', '/api/profile', BIRTH_EUL)).status).toBe(200);
    const first = await call(WITH_CARD, 'POST', '/api/readings/today');
    expect(first.status).toBe(201);
    expect(first.json.rationale).toContain('출생 일간 을');

    const changed = await call(WITH_CARD, 'PUT', '/api/profile', BIRTH_BYEONG);
    expect(changed.status).toBe(200);
    expect(changed.json.pillars.day).toEqual({ heavenlyStem: '병', earthlyBranch: '인' });

    const profile = await call(WITH_CARD, 'GET', '/api/profile');
    expect(profile.json.pillars.day).toEqual({ heavenlyStem: '병', earthlyBranch: '인' });

    const again = await call(WITH_CARD, 'POST', '/api/readings/today');
    expect(again.status).toBe(200);
    expect(again.json).toEqual(first.json); // 주제·문구·질문·근거·발행 시각까지 같다

    const { rows } = await admin.query(
      `SELECT count(*)::int AS n FROM public.daily_readings WHERE user_id = $1`,
      [WITH_CARD]
    );
    expect(rows[0].n).toBe(1);
  });

  it('오늘 카드를 받기 전에 바꾸면 바뀐 정보로 바로 발행한다', async () => {
    expect((await call(NO_CARD, 'PUT', '/api/profile', BIRTH_EUL)).status).toBe(200);
    expect((await call(NO_CARD, 'PUT', '/api/profile', BIRTH_BYEONG)).status).toBe(200);
    const card = await call(NO_CARD, 'POST', '/api/readings/today');
    expect(card.status).toBe(201);
    expect(card.json.rationale).toContain('출생 일간 병');
  });

  it('수정 때도 잘못된 날짜는 같은 422 문구로 거절하고 기존 네 기둥을 유지한다', async () => {
    const bad = await call(WITH_CARD, 'PUT', '/api/profile', { ...BIRTH_EUL, month: 13 });
    expect(bad.status).toBe(422);
    expect(bad.json.error).toBe('날짜 또는 시간 범위가 올바르지 않습니다');
    const profile = await call(WITH_CARD, 'GET', '/api/profile');
    expect(profile.json.pillars.day).toEqual({ heavenlyStem: '병', earthlyBranch: '인' });
  });
});
