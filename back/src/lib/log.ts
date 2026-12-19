/**
 * 오류를 비밀값 없이 한 줄로 남긴다.
 * 남기는 것: 위치(메서드·경로), 오류 코드, 짧게 자른 메시지.
 * 남기지 않는 것: 접속 문자열, 토큰, 요청 본문, 메모, 생년월일.
 */
export function describeError(err: unknown): { code: string; message: string } {
  const e = (err ?? {}) as { code?: unknown; message?: unknown };
  const code = typeof e.code === 'string' || typeof e.code === 'number' ? String(e.code) : 'NO_CODE';
  const raw = typeof e.message === 'string' ? e.message : String(err);
  const message = raw
    // 접속 문자열 형태는 통째로 가린다
    .replace(/postgres(ql)?:\/\/\S+/gi, '[db-url]')
    // Bearer 토큰·JWT 형태 가리기
    .replace(/Bearer\s+\S+/gi, 'Bearer [token]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[jwt]')
    .replace(/\s+/g, ' ')
    .slice(0, 160);
  return { code, message };
}

export function logError(where: string, err: unknown): void {
  const { code, message } = describeError(err);
  console.error(`[error] ${where} code=${code} msg="${message}"`);
}
