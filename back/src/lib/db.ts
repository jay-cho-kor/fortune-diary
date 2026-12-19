import fs from 'fs';
import path from 'path';
import { Pool, PoolClient, PoolConfig, types } from 'pg';
import { logError } from './log';

// DATE(1082)는 'YYYY-MM-DD' 문자열 그대로 사용한다(시간대 변환 방지).
types.setTypeParser(1082, (v: string) => v);

/**
 * 사용자 데이터 경로 전용 DB 연결.
 * app_role(LOGIN, 소유권·관리자·RLS 우회 권한 없음)로 접속하고,
 * 요청마다 트랜잭션 한정 설정 app.current_user_id에 검증된 사용자 ID를 넣어
 * RLS 정책이 행 소유자를 대조하게 한다.
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const SSL_QUERY_KEYS = ['ssl', 'sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'uselibpqcompat'];

/** 기본 CA 인증서 위치: back/certs/supabase-ca.crt (src/lib, dist/lib 어디서 실행해도 같은 파일) */
export const DEFAULT_CA_PATH = path.join(__dirname, '..', '..', 'certs', 'supabase-ca.crt');

/**
 * 원격 DB는 Supabase CA 인증서로 서버를 검증하는 TLS로 접속한다.
 * - pg 8.x는 `sslmode=require`를 verify-full로 취급하는데, Supabase CA는 Node 기본 신뢰 목록에 없어
 *   SELF_SIGNED_CERT_IN_CHAIN으로 실패한다. 그래서 접속 문자열의 SSL 관련 쿼리는 지우고
 *   `ssl: { ca, rejectUnauthorized: true }`를 직접 준다(쿼리 값이 ssl 설정을 덮어쓰지 않게).
 * - 로컬(localhost·127.0.0.1)은 기존처럼 그대로 둔다.
 * - 인증서를 읽지 못해도 검증을 끄지 않는다(접속 실패가 로그에 남는다).
 */
export function resolveConnection(
  connectionString: string,
  readCa: () => string = () => fs.readFileSync(process.env.APP_DATABASE_CA_PATH ?? DEFAULT_CA_PATH, 'utf8')
): Pick<PoolConfig, 'connectionString' | 'ssl'> {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return { connectionString };
  }
  if (LOCAL_HOSTS.has(url.hostname)) return { connectionString };

  for (const key of SSL_QUERY_KEYS) url.searchParams.delete(key);
  let ca: string | undefined;
  try {
    ca = readCa();
  } catch (err) {
    logError('db ssl ca read', err);
  }
  return {
    connectionString: url.toString(),
    ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: true },
  };
}

export function createPool(config: PoolConfig = {}): Pool {
  const raw = config.connectionString ?? process.env.APP_DATABASE_URL;
  if (!raw) {
    throw new Error('APP_DATABASE_URL must be set');
  }
  const pool = new Pool({ max: 10, ...config, ...resolveConnection(raw) });
  // 유휴 연결 오류가 프로세스를 종료시키지 않게 한다. 접속 정보는 기록하지 않는다.
  pool.on('error', (err) => {
    logError('db pool idle client', err);
  });
  return pool;
}

let defaultPool: Pool | null = null;

function getPool(): Pool {
  if (!defaultPool) defaultPool = createPool();
  return defaultPool;
}

/**
 * 연결 하나를 빌려 BEGIN → set_config(…, true) → fn → COMMIT.
 * 오류 시 ROLLBACK 후 다시 던진다. 연결은 항상 반환한다.
 */
export async function withUser<T>(
  userId: string,
  fn: (client: PoolClient) => Promise<T>,
  pool: Pool = getPool()
): Promise<T> {
  if (!userId) throw new Error('withUser: userId is required');
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      // 롤백조차 실패한 연결은 재사용하지 않는다.
      logError('withUser rollback', rollbackErr);
      broken = true;
    }
    throw err;
  } finally {
    client.release(broken);
  }
}

/**
 * 기동 시 DB 연결을 한 번 점검한다. 실패해도 서버는 계속 기동한다.
 * 접속 정보는 남기지 않고 결과와 오류 코드만 남긴다.
 */
export async function checkDbOnStartup(): Promise<void> {
  if (!process.env.APP_DATABASE_URL) {
    console.error('[db] startup check: APP_DATABASE_URL is not set');
    return;
  }
  try {
    await getPool().query('SELECT 1');
    console.log('[db] startup check: ok');
  } catch (err) {
    logError('db startup check', err);
  }
}
