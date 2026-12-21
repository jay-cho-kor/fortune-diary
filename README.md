# 운의 기록

> 아침엔 오늘의 운세 한 줄, 저녁엔 내 하루 한 줄 — 사주로 하루를 돌아보는 개인 다이어리

**공개 주소** → https://fortune-diary.onrender.com · **[시연 보기](#시연)**

> Render Free 플랜으로 운영됩니다. 한동안 접속이 없으면 서버가 잠들어 첫 요청에 50초 이상 걸릴 수 있습니다.

---

## 프로젝트 소개

운세를 아침에 읽어도 저녁이면 잊고, 실제 하루와 어디가 비슷했는지 돌아보기 어렵습니다. **운의 기록**은 생년월일시로 계산한 사주(네 기둥)를 바탕으로 매일 한 가지 주제와 짧은 풀이, 회고 질문 하나를 보여 줍니다. 사용자는 그 옆에 실제 하루의 체감 점수와 한 줄 메모를 남기고, 최근 7일을 다시 읽어 봅니다.

| 단계 | 사용자가 하는 일 |
| --- | --- |
| P1 · 오늘의 풀이 | 생년월일시로 계산한 네 기둥을 바탕으로 오늘의 주제·풀이·질문을 받는다 |
| P2 · 하루 기록 | 체감 점수(1~5)와 기분, 한 줄 메모를 남기고 고친다 |
| P3 · 돌아보기 | 오늘 포함 최근 7일의 기록 일수와 체감 평균, 날짜별 풀이와 기록을 함께 본다 |

자세한 기획은 [기획서](docs/1_PRD.md), 계산 기준과 권한 설계는 [기술명세서](docs/2_TECH_SPEC.md)에 있습니다.

## 주요 기능

- **가입·로그인**: 이메일·비밀번호 또는 Google 계정 (Supabase Auth)
- **사주 계산**: 양력·한국 표준시 생년월일과 시·분으로 연주·월주·일주·시주를 계산합니다(절입 시각 기준, `manseryeok`). 원본 생년월일시는 저장하지 않고 계산된 네 기둥만 저장합니다.
- **오늘의 카드**: 출생 일간과 오늘 일진의 오행 관계로 하루 한 주제(관계·표현·일상 정리·집중·배움)를 고르고, 짧은 풀이와 회고 질문을 보여 줍니다. 하루에 한 장 발행되며 같은 날 다시 열어도 내용이 같습니다(한국 시간 자정 기준).
- **하루 기록**: 체감 점수 1~5(필수), 기분 ‘좋음·보통·아쉬움’(선택), 메모 200자(선택). 같은 날 다시 저장하면 수정됩니다.
- **최근 7일**: 기록한 날 수와 체감 평균, 날짜별 풀이와 기록 비교, 기록 삭제(통계에 바로 반영)
- **내 정보**: 네 기둥 확인, 출생 정보 수정(이미 받은 오늘 카드는 바뀌지 않음), 로그아웃, 계정 삭제(확인 문구 입력 후 기록·프로필·계정 영구 삭제)
- **계정 격리**: 다른 계정의 기록은 읽거나 바꿀 수 없습니다(PostgreSQL RLS).
- **오류 안내**: 연결 실패·저장 실패 시 한국어 안내와 ‘다시 시도’ 버튼을 보여 줍니다.
- 모바일(360px) 우선 한국어 화면

### 이번 버전에서 하지 않는 것

궁합·친구 초대, 공개 피드·공유, 음력·해외 출생·출생 시각 미상·진태양시 보정, 생성형 AI 상담, 결제·구독. ([기획서 · 첫 버전의 경계](docs/1_PRD.md#첫-버전의-경계))

## 시연

가입부터 계정 삭제까지 한 사람이 쓰는 흐름입니다. 가상 계정과 가상 출생 정보(1990-05-15 10:30)로 로컬 프로덕션 빌드에서 진행하며 캡처했습니다(모바일 폭 390px).

<p align="center">
  <img src="docs/images/demo.gif" width="300" alt="회원가입부터 계정 삭제까지 시연 GIF">
</p>

| 순서 | 화면 | 하는 일 |
| :---: | --- | --- |
| 1 | 시작 화면 | Google 또는 이메일로 로그인·가입 |
| 2 | 회원가입 | 이메일과 비밀번호(8자 이상)로 가입 |
| 3 | 출생 정보 입력 | 양력 생년월일과 시·분 입력 → 네 기둥 계산 |
| 4 | 오늘의 카드 | 오늘의 주제·풀이·회고 질문 확인 |
| 5 | 하루 기록 입력 | ‘왜 이 주제인가요?’ 근거 확인, 체감 점수·기분·메모 입력 |
| 6 | 기록 저장 | 저장된 기록 확인, 같은 날 다시 수정 가능 |
| 7 | 최근 7일 | 기록한 날 수·체감 평균, 날짜별 풀이와 기록 비교·삭제 |
| 8 | 내 정보 | 네 기둥(한글·한자), 로그아웃 |
| 9 | 출생 정보 수정 | 생년월일시를 다시 입력해 네 기둥 변경 |
| 10 | 계정 삭제 확인 | 확인 문구 ‘계정 삭제’를 입력해야 버튼이 켜짐 |
| 11 | 삭제 완료 | 카드·기록·계정이 지워지고 로그인 화면으로 이동 |

### 주요 화면

| 로그인·가입 | 출생 정보 입력 | 오늘의 카드 |
| :---: | :---: | :---: |
| <img src="docs/images/01-auth.jpg" width="220" alt="로그인·가입 화면"> | <img src="docs/images/02-birth.jpg" width="220" alt="출생 정보 입력 화면"> | <img src="docs/images/03-today.jpg" width="220" alt="오늘의 카드와 기록 입력"> |
| **오늘의 기록 저장** | **최근 7일** | **내 정보** |
| <img src="docs/images/04-saved.jpg" width="220" alt="저장된 오늘의 기록"> | <img src="docs/images/05-history.jpg" width="220" alt="최근 7일 기록 화면"> | <img src="docs/images/06-me.jpg" width="220" alt="내 정보: 네 기둥, 로그아웃, 계정 삭제"> |

## 시스템 구성

```
브라우저 (React SPA)
   │  Supabase Auth 로그인 → 액세스 토큰
   ▼
Express 서버 (Render Web Service 하나가 API와 프론트 빌드를 함께 제공)
   │  1) 토큰 검증 — service_role 키로 auth.getUser (토큰 확인·계정 삭제에만 사용)
   │  2) 사용자 데이터 — app_role로 접속, 요청마다 트랜잭션 + app.current_user_id 설정
   ▼
Supabase PostgreSQL (RLS가 현재 사용자 행만 허용)
```

- 개인 테이블은 Supabase Data API(anon·authenticated)에서 직접 읽거나 쓸 수 없게 권한을 회수했습니다.
- `app_role`은 소유권·관리자·RLS 우회 권한이 없고, 발행된 카드(`daily_readings`)는 고칠 수 없습니다.
- 원격 DB는 저장소에 포함된 Supabase CA 인증서(`back/certs/supabase-ca.crt`)로 서버를 검증하는 TLS로 접속합니다.

## 데이터베이스 구조

세 테이블 모두 `auth.users(id)`를 `ON DELETE CASCADE`로 참조하므로 계정을 지우면 함께 삭제됩니다. 스키마는 [`supabase/migrations`](supabase/migrations)에 있습니다.

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "1:1"
    AUTH_USERS ||--o{ DAILY_READINGS : "하루 한 장"
    DAILY_READINGS ||--o| REFLECTIONS : "그날의 기록"

    PROFILES {
        uuid id PK "auth.users.id"
        jsonb pillars "계산된 네 기둥"
        text calculation_version
        timestamptz updated_at
    }
    DAILY_READINGS {
        uuid user_id PK
        date date PK
        text topic
        text content
        text question
        text rationale
        text version
        timestamptz published_at
    }
    REFLECTIONS {
        uuid user_id PK
        date date PK
        smallint feeling_score "1~5"
        text mood "좋음·보통·아쉬움"
        text memo "200자 이하"
        timestamptz updated_at
    }
```

## 기술 스택

| 영역 | 선택 |
| --- | --- |
| 프론트엔드 | React 18 + Vite 6 + TypeScript, React Router 7 |
| 백엔드 | Node.js + Express 4 + TypeScript, `pg` |
| 데이터베이스 | Supabase (PostgreSQL + RLS) |
| 인증 | Supabase Auth (이메일, Google) |
| 사주 계산 | manseryeok 2.0.0 |
| 테스트 | Vitest |
| 배포 | Render Web Service (Free) |

## 프로젝트 구조

```
fortune-diary/
├── front/                  # React + Vite 프론트엔드
│   └── src/
│       ├── pages/          # 로그인, 출생 정보 입력, 오늘, 기록, 내 정보, 출생 정보 수정
│       ├── components/     # 출생 정보 입력 폼, 하단 탭, 오류 안내
│       ├── context/        # 로그인 상태
│       └── lib/            # API 호출, Supabase 클라이언트, 기능 스위치
├── back/                   # Express 백엔드
│   ├── certs/              # Supabase CA 인증서 (공개 인증서)
│   └── src/
│       ├── fortune/        # 사주 계산·콘텐츠 규칙
│       ├── routes/         # API 라우트
│       ├── middleware/     # 토큰 검증
│       ├── lib/            # DB 연결(withUser), 오류 로그
│       └── __integration__/# 로컬 DB 격리·수정·삭제 통합 테스트
├── supabase/
│   └── migrations/         # 테이블·RLS·권한 마이그레이션
└── docs/                   # 기획서, 기술명세서, 작업 단위, 최종 점검, 인수인계
```

## 설치 및 환경 설정

필요한 것: Node.js(개발 확인 v24), npm, Docker, [Supabase CLI](https://supabase.com/docs/guides/local-development)

```bash
# 1) 의존성 설치
npm install

# 2) 로컬 Supabase 시작 (Docker 필요, 마이그레이션 적용)
npx supabase start

# 3) 환경변수 파일 만들기
cp back/.env.example back/.env
cp front/.env.example front/.env
```

`npx supabase start`가 출력한 API URL, anon key, service_role key를 각 `.env`에 넣습니다.

로컬 `app_role`에는 처음에 비밀번호가 없습니다. 로컬 Studio(http://127.0.0.1:54323)의 SQL Editor에서 임의의 값으로 비밀번호를 정하고, 같은 값을 `back/.env`의 `APP_DATABASE_URL`에 넣습니다.

```sql
ALTER ROLE app_role WITH PASSWORD '<임의의 값>';
```

### 환경변수

실제 값은 Git에서 제외된 `.env`에만 둡니다. 예시는 [`back/.env.example`](back/.env.example), [`front/.env.example`](front/.env.example)을 참고하세요.

| 변수 | 위치 | 설명 |
| --- | --- | --- |
| `PORT` | 백엔드 (선택) | 서버 포트 (기본 3001) |
| `SUPABASE_URL` | 백엔드 | Supabase 프로젝트 URL |
| `SUPABASE_SERVICE_ROLE_KEY` | 백엔드 | 토큰 검증과 계정 삭제에만 쓰는 서비스 롤 키 |
| `APP_DATABASE_URL` | 백엔드 | `app_role` 접속 문자열 (배포: Supabase 트랜잭션 풀러, 사용자명 `app_role.<project-ref>`) |
| `APP_DATABASE_CA_PATH` | 백엔드 (선택) | 원격 DB CA 인증서 경로 (기본 `back/certs/supabase-ca.crt`) |
| `CORS_ORIGIN` | 백엔드 (선택) | 허용 Origin (기본 `http://localhost:5173`, 같은 서버에서 프론트를 제공하면 불필요) |
| `VITE_SUPABASE_URL` | 프론트 (빌드 시) | Supabase 프로젝트 URL |
| `VITE_SUPABASE_ANON_KEY` | 프론트 (빌드 시) | Supabase 공개(anon/publishable) 키 |
| `VITE_BIRTH_INFO_EDIT` | 프론트 (빌드 시, 선택) | `off`로 빌드하면 출생 정보 수정 화면을 숨김 (기본 켜짐) |

## 실행 방법

```bash
# 개발: 프론트(5173) + 백엔드(3001) 동시 실행
npm run dev
```

http://localhost:5173 에 접속합니다. 개발 서버는 `/api`, `/health` 요청을 백엔드로 넘깁니다.

```bash
# 프로덕션 빌드와 실행 (Express가 front/dist도 함께 제공)
npm run build
npm start
```

### 배포 (Render)

| 항목 | 값 |
| --- | --- |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| 환경변수 | 위 표의 백엔드·프론트 변수 (`VITE_*`는 빌드 시점에 필요) |

Supabase Auth의 Site URL·Redirect URL에 배포 주소를 등록해야 이메일 확인과 Google 로그인이 돌아옵니다.

## API

모든 `/api/*` 요청은 `Authorization: Bearer <Supabase 액세스 토큰>`이 필요합니다. 없거나 유효하지 않으면 401입니다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/health` | 서버 상태 (`{"status":"ok"}`, 인증 불필요) |
| GET | `/api/profile` | 내 네 기둥 조회 (없으면 404) |
| PUT | `/api/profile` | 생년월일시로 네 기둥 계산·저장 (잘못된 값 422) |
| POST | `/api/readings/today` | 오늘의 카드 발행 또는 이미 발행된 카드 반환 |
| GET | `/api/reflections/today` | 오늘의 기록 조회 |
| PUT | `/api/reflections/today` | 오늘의 기록 저장·수정 |
| DELETE | `/api/reflections/:date` | 해당 날짜 기록 삭제 |
| GET | `/api/history` | 오늘 포함 최근 7일의 카드·기록과 집계 |
| DELETE | `/api/account` | 계정과 모든 데이터 삭제 (본문에 확인 문구 필요) |

## 테스트

```bash
# 단위 테스트 (사주 계산·절입 경계·콘텐츠·DB 접속 설정·로그)
npm test --workspace=back

# DB 통합 테스트 (로컬 Supabase 실행 중, back/.env 필요)
# 계정 A·B 격리, 출생 정보 수정, 계정 삭제
npm run test:db --workspace=back
```

통합 테스트는 로컬 DB(`127.0.0.1:54322`)를 기본으로 사용합니다. 원격 DB를 대상으로 실행하지 마세요.

## 제약사항 및 주의사항

- 양력·한국 표준시 출생만 지원하며, 출생 시·분을 모두 입력해야 합니다. 진태양시 보정은 하지 않습니다.
- 하루는 한국 시간 자정 기준이고, 발행된 카드는 수정되지 않습니다.
- 풀이와 체감 점수는 하루를 돌아보기 위한 기록이며, 예측이나 중요한 결정의 근거가 아닙니다.
- 계정 삭제는 되돌릴 수 없고, 삭제 전 데이터 내보내기 기능은 없습니다.
- Render Free 플랜 특성상 잠든 뒤 첫 접속이 느릴 수 있습니다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [기획서](docs/1_PRD.md) | 목표 사용자, 필수 기능 P1~P3, 제외 범위 |
| [기술명세서](docs/2_TECH_SPEC.md) | 사주 계산 기준, 풀이 규칙, 저장·권한·API·배포 |
| [단위 작업](docs/3_WORK_UNITS.md) | M0~M8 작업 범위와 통과 조건 |
| [최종 체크리스트](docs/4_FINAL_CHECKLIST.md) | 사용자 흐름·예외·권한·배포 검증 항목 |
| [인수인계](docs/HANDOFF.md) | 진행 상황과 검증 기록 |
| [회고](retrospective.md) | 기획 과정, 작업 방식, 아쉬운 점과 다음에 해 볼 것 |

## 회고

주제를 정하는 과정, 관계 풀이를 MVP에서 뺀 이유, 세션을 나눠 긴 작업을 이어 간 방법, 배포 후 DB 연결 문제를 찾은 과정을 [회고록](retrospective.md)에 정리했습니다.
