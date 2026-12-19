import { describe, it, expect } from 'vitest';
import { describeError } from '../log';

describe('describeError', () => {
  it('오류 코드와 메시지를 남긴다', () => {
    const err = Object.assign(new Error('self-signed certificate in certificate chain'), {
      code: 'SELF_SIGNED_CERT_IN_CHAIN',
    });
    expect(describeError(err)).toEqual({
      code: 'SELF_SIGNED_CERT_IN_CHAIN',
      message: 'self-signed certificate in certificate chain',
    });
  });

  it('접속 문자열과 토큰을 가린다', () => {
    const err = new Error(
      'failed postgresql://app_role:secretpw@host:6543/postgres with Bearer abc.def eyJhbGciOi.eyJzdWIi.c2ln'
    );
    const { code, message } = describeError(err);
    expect(code).toBe('NO_CODE');
    expect(message).not.toContain('secretpw');
    expect(message).not.toContain('abc.def');
    expect(message).not.toContain('eyJhbGciOi');
    expect(message).toContain('[db-url]');
  });

  it('메시지를 160자로 자른다', () => {
    expect(describeError(new Error('x'.repeat(500))).message.length).toBe(160);
  });
});
