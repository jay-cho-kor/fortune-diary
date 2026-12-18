# 운의 기록

사주 기반 하루 한 주제 · 오늘의 운세와 하루 기록

**공개 주소** → https://fortune-diary.onrender.com

> Render Free 플랜으로 운영됩니다. 비활성 상태에서 첫 요청은 50초 이상 걸릴 수 있습니다.

---

## 주요 기능

- 생년월일시를 입력하면 오늘의 사주 한 주제(집중·표현·배움·관계·일상 정리)와 풀이·회고 질문이 나타납니다.
- 하루 체감 점수(1~5)와 메모를 남기고, 최근 7일 평균을 한 화면에서 확인합니다.
- 계정별 완전 격리 — 다른 계정의 기록은 볼 수 없습니다.
- 모바일 우선 한국어 UI.

## 로컬 실행

```bash
# 의존성 설치
npm install

# Supabase 로컬 서버 시작 (Docker 필요)
npx supabase start

# 환경변수 설정
cp back/.env.example back/.env
# back/.env에 로컬 Supabase 연결 정보 채우기

# 프론트(5173) + 백엔드(3001) 동시 실행
npm run dev
```

## 테스트

```bash
# 단위 테스트 (사주 계산·콘텐츠)
npm test --workspace=back

# DB 격리 테스트 (로컬 Supabase 실행 중 필요)
npm run test:db --workspace=back
```

## 빌드

```bash
npm run build
```

## 기술 스택

| 영역 | 선택 |
| --- | --- |
| 프론트엔드 | React 18 + Vite + TypeScript |
| 백엔드 | Node.js + Express + TypeScript |
| 데이터베이스 | Supabase (PostgreSQL + RLS) |
| 인증 | Supabase Auth |
| 배포 | Render Web Service (Free) |
| 사주 계산 | manseryeok 2.0.0 |

## 프로젝트 구조

```
fortune-diary/
├── front/          # React + Vite 프론트엔드
├── back/           # Express 백엔드
│   └── src/
│       ├── fortune/    # 사주 계산·콘텐츠 모듈
│       ├── routes/     # API 라우트
│       ├── middleware/ # 인증 미들웨어
│       └── lib/        # Supabase 클라이언트·pg Pool
└── supabase/
    └── migrations/ # DB 스키마·권한 마이그레이션
```

## 환경변수

| 변수 | 위치 | 설명 |
| --- | --- | --- |
| `SUPABASE_URL` | 백엔드 | Supabase 프로젝트 URL |
| `SUPABASE_SERVICE_ROLE_KEY` | 백엔드 | 토큰 검증 전용 서비스 롤 키 |
| `APP_DATABASE_URL` | 백엔드 | app_role pg 연결 문자열 (트랜잭션 풀러) |
| `VITE_SUPABASE_URL` | 프론트 (빌드 시) | Supabase 프로젝트 URL |
| `VITE_SUPABASE_ANON_KEY` | 프론트 (빌드 시) | Supabase anon key |
| `CORS_ORIGIN` | 백엔드 (선택) | 허용 Origin (기본값: http://localhost:5173) |
