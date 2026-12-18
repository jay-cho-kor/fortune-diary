import 'dotenv/config';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, withUser } from '../lib/db';

// 로컬 Supabase 전용. 관리자 연결은 테스트 사용자 생성·정리에만 쓴다.
// 기본값은 `supabase start`가 쓰는 공개 로컬 기본값이다.
const ADMIN_URL =
  process.env.ADMIN_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

const A = randomUUID();
const B = randomUUID();
const DAY = '2000-01-01';

let admin: Pool;
let pool: Pool; // max: 1 — 모든 요청이 같은 연결을 재사용한다

beforeAll(async () => {
  admin = new Pool({ connectionString: ADMIN_URL, max: 1 });
  pool = createPool({ max: 1 });
  for (const [id, tag] of [[A, 'a'], [B, 'b']]) {
    await admin.query(
      `INSERT INTO auth.users (id, email, aud, role) VALUES ($1, $2, 'authenticated', 'authenticated')`,
      [id, `isolation-${tag}-${id.slice(0, 8)}@example.com`]
    );
  }
  // A의 행을 app_role 경로로 만든다
  await withUser(A, async (db) => {
    await db.query(`INSERT INTO public.profiles (id, pillars) VALUES ($1, '{}'::jsonb)`, [A]);
    await db.query(
      `INSERT INTO public.daily_readings (user_id, date, topic, content, question, rationale)
       VALUES ($1, $2, 't', 'c', 'q', 'r')`,
      [A, DAY]
    );
    await db.query(
      `INSERT INTO public.reflections (user_id, date, feeling_score) VALUES ($1, $2, 5)`,
      [A, DAY]
    );
  }, pool);
});

afterAll(async () => {
  // auth.users 삭제 시 세 테이블 행은 ON DELETE CASCADE로 함께 지워진다
  await admin?.query(`DELETE FROM auth.users WHERE id = ANY($1::uuid[])`, [[A, B]]);
  await pool?.end();
  await admin?.end();
});

async function countAll(db: { query: Pool['query'] }) {
  const { rows } = await db.query(
    `SELECT (SELECT count(*) FROM public.profiles)::int AS p,
            (SELECT count(*) FROM public.daily_readings)::int AS d,
            (SELECT count(*) FROM public.reflections)::int AS r`
  );
  return rows[0] as { p: number; d: number; r: number };
}

describe('app_role 역할 속성', () => {
  it('LOGIN이고 superuser·BYPASSRLS가 아니며 테이블 소유자가 아니다', async () => {
    const { rows } = await pool.query(
      `SELECT current_user AS who, r.rolcanlogin, r.rolsuper, r.rolbypassrls,
              (SELECT count(*) FROM pg_tables
                WHERE schemaname = 'public'
                  AND tablename IN ('profiles','daily_readings','reflections')
                  AND tableowner = current_user)::int AS owned
         FROM pg_roles r WHERE r.rolname = current_user`
    );
    expect(rows[0]).toEqual({ who: 'app_role', rolcanlogin: true, rolsuper: false, rolbypassrls: false, owned: 0 });
  });
});

describe('같은 연결을 A→B 순서로 재사용', () => {
  it('A는 자기 행을 보고, 같은 연결의 B에게는 A의 행이 보이지 않는다', async () => {
    const a = await withUser(A, async (db) => ({
      pid: (await db.query('SELECT pg_backend_pid() AS pid')).rows[0].pid,
      counts: await countAll(db),
    }), pool);
    const b = await withUser(B, async (db) => ({
      pid: (await db.query('SELECT pg_backend_pid() AS pid')).rows[0].pid,
      counts: await countAll(db),
      direct: (await db.query('SELECT * FROM public.reflections WHERE user_id = $1', [A])).rowCount,
    }), pool);
    expect(b.pid).toBe(a.pid); // 정말 같은 연결
    expect(a.counts).toEqual({ p: 1, d: 1, r: 1 });
    expect(b.counts).toEqual({ p: 0, d: 0, r: 0 });
    expect(b.direct).toBe(0);
  });

  it('B는 A의 행을 수정·삭제하지 못하고, A 명의로 행을 만들지 못한다', async () => {
    const changed = await withUser(B, async (db) => {
      const u = await db.query('UPDATE public.reflections SET feeling_score = 1 WHERE user_id = $1', [A]);
      const d = await db.query('DELETE FROM public.reflections WHERE user_id = $1', [A]);
      const p = await db.query('DELETE FROM public.profiles WHERE id = $1', [A]);
      return (u.rowCount ?? 0) + (d.rowCount ?? 0) + (p.rowCount ?? 0);
    }, pool);
    expect(changed).toBe(0);

    await expect(
      withUser(B, (db) =>
        db.query(
          `INSERT INTO public.daily_readings (user_id, date, topic, content, question, rationale)
           VALUES ($1, '2000-01-02', 't', 'c', 'q', 'r')`,
          [A]
        ), pool)
    ).rejects.toMatchObject({ code: '42501' }); // RLS WITH CHECK 위반

    const a = await withUser(A, (db) =>
      db.query('SELECT feeling_score FROM public.reflections WHERE user_id = $1', [A]), pool);
    expect(a.rows).toEqual([{ feeling_score: 5 }]);
  });

  it('발행된 카드는 소유자도 수정·삭제할 수 없다', async () => {
    await expect(
      withUser(A, (db) => db.query(`UPDATE public.daily_readings SET topic = 'x' WHERE user_id = $1`, [A]), pool)
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      withUser(A, (db) => db.query(`DELETE FROM public.daily_readings WHERE user_id = $1`, [A]), pool)
    ).rejects.toMatchObject({ code: '42501' });
  });
});

describe('트랜잭션 오류 뒤 설정이 남지 않음', () => {
  it('A의 트랜잭션이 실패한 뒤 같은 연결에 A 설정이 남지 않는다', async () => {
    const pidA = await withUser(A, async (db) => (await db.query('SELECT pg_backend_pid() AS pid')).rows[0].pid, pool);
    await expect(
      withUser(A, async (db) => {
        await db.query('SELECT 1 FROM public.profiles');
        await db.query('SELECT * FROM no_such_table'); // 강제 오류
      }, pool)
    ).rejects.toBeTruthy();

    const client = await pool.connect();
    try {
      const { rows } = await client.query(
        `SELECT pg_backend_pid() AS pid,
                coalesce(current_setting('app.current_user_id', true), '') AS setting`
      );
      expect(rows[0].pid).toBe(pidA);
      expect(rows[0].setting).toBe('');
      expect(await countAll(client as unknown as Pool)).toEqual({ p: 0, d: 0, r: 0 });
    } finally {
      client.release();
    }

    // 이어지는 B 요청에도 A의 행이 보이지 않는다
    const b = await withUser(B, (db) => countAll(db as unknown as Pool), pool);
    expect(b).toEqual({ p: 0, d: 0, r: 0 });
  });
});

describe('설정 없이 접근', () => {
  it('설정이 없으면 조회는 0행이고 쓰기는 거부된다', async () => {
    expect(await countAll(pool)).toEqual({ p: 0, d: 0, r: 0 });
    await expect(
      pool.query(`INSERT INTO public.profiles (id, pillars) VALUES ($1, '{}'::jsonb)`, [B])
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('빈 문자열로 설정해도 조회 0행·쓰기 거부', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_user_id', '', true)`);
      expect(await countAll(client as unknown as Pool)).toEqual({ p: 0, d: 0, r: 0 });
      await expect(
        client.query(`INSERT INTO public.profiles (id, pillars) VALUES ($1, '{}'::jsonb)`, [B])
      ).rejects.toMatchObject({ code: '42501' });
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('withUser는 빈 사용자 ID를 거부한다', async () => {
    await expect(withUser('', async () => 1, pool)).rejects.toThrow();
  });
});
