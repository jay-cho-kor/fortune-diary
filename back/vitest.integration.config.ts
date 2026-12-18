import { defineConfig } from 'vitest/config';

// DB가 필요한 통합 테스트 전용 설정. 기본 `npm test`(단위 테스트)에는 포함되지 않는다.
export default defineConfig({
  test: {
    include: ['src/__integration__/**/*.int.ts'],
    testTimeout: 20000,
    fileParallelism: false,
  },
});
