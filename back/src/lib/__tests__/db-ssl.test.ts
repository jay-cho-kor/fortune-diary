import { describe, it, expect } from 'vitest';
import { resolveConnection } from '../db';

const FAKE_CA = '-----BEGIN CERTIFICATE-----\nfake\n-----END CERTIFICATE-----\n';

describe('resolveConnection', () => {
  it('로컬 주소는 그대로 둔다', () => {
    const cs = 'postgresql://app_role:pw@127.0.0.1:54322/postgres';
    expect(resolveConnection(cs, () => FAKE_CA)).toEqual({ connectionString: cs });
  });

  it('원격 주소는 sslmode를 지우고 CA로 검증한다', () => {
    const r = resolveConnection(
      'postgresql://app_role.ref:pw@aws-0-region.pooler.supabase.com:6543/postgres?sslmode=require',
      () => FAKE_CA
    );
    expect(r.connectionString).toBe('postgresql://app_role.ref:pw@aws-0-region.pooler.supabase.com:6543/postgres');
    expect(r.ssl).toEqual({ ca: FAKE_CA, rejectUnauthorized: true });
  });

  it('CA를 읽지 못해도 검증을 끄지 않는다', () => {
    const r = resolveConnection('postgresql://u:pw@db.example.com:5432/postgres?sslmode=no-verify', () => {
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    });
    expect(r.connectionString).not.toContain('sslmode');
    expect(r.ssl).toEqual({ rejectUnauthorized: true });
  });
});
