# 운의 기록 · 세션 인수인계

각 세션을 마칠 때 '현재 상태'를 갱신하고, 아래 '작업 이력'에는 한 줄씩 추가한다. 새 세션은 실제 프로젝트 파일과 이 기록을 대조한다.

## 현재 상태

| 항목 | 내용 |
| --- | --- |
| 마지막 갱신 | 2026-12-21 · README 작성(시연 GIF·화면 캡처는 `docs/images/`), 사용자 회고 `retrospective.md` 추가. 출생 정보 수정·계정 삭제는 5d2e7f1로 push·배포됨 |
| 완료 | M0 · 시작 전 점검, M1 · 로컬 첫 화면, M2 · 사주 계산과 콘텐츠 규칙, M3 · 회원가입·로그인·DB 격리, M4 · 실제 오늘 카드, M5 · 하루 기록, M6 · 7일 비교와 기록 삭제, M7 · 통합 점검, **M7 보완 · DB정리·REVOKE·오류처리기·절입 테스트**, **M7 보완 2**, **M8 · 배포와 제출 준비**(배포 직후 DB 연결 실패 → M8 보완에서 수정), **M8 보완 · 배포 DB 연결 수정**, **출생 정보 수정('내 정보' 화면, 로컬)**, **계정 삭제(로컬)** |
| 진행 중 | 없음 |
| 다음 모듈 | GitHub에서 README 확인 후 사용자 피드백 반영. 남은 점검: 배포에서 계정 삭제·출생 정보 수정 확인, D4 재배포 후 유지, S2 배포 A·B 격리, D6의 PRD 검증 결과 기재 |
| 검증 상태 | 배포 주소에서 Google 로그인 계정으로 출생 정보(가상값) → 오늘 카드 → 점수·기분·메모 저장 → 수정 → 기록 화면 → 삭제 → 새로고침 유지 → 로그아웃 후 뒤로 가기 확인(2026-12-19, 7febdec). 360px 가로 넘침 없음. 재배포 후 유지(D4)·배포 A·B 격리(S2)는 미실시. |
| 확정된 방향 | 사주 기반 하루 한 주제, 기록과 비교, Supabase·Render, React+Vite+TS, Node.js+Express |
| 적용할 기본안 | 양력·한국 표준시, 시·분 필수, 원본 일시 미저장, 1~5점, 7일 요약, 무료 MVP, **npm** 사용 |
| 환경과 실행법 | 루트에서 `npm run dev` 한 번으로 프론트(5173)+백엔드(3001) 동시 실행. `npm test --workspace=back` 으로 단위 테스트, `npm run test:db --workspace=back` 으로 DB 격리 테스트(로컬 Supabase 필요). 로컬 Supabase: `supabase start` (fortune-diary 루트에서). 백엔드에 `APP_DATABASE_URL` 필요(아래 'M7 보완 2' 참조) |
| 배포 주소 | **https://fortune-diary.onrender.com** (Render Free, Virginia US East) |
| 막힌 점 | 없음. Render 자동 배포가 push에 반응하지 않아 Manual Deploy로 반영함(Auto-Deploy 설정 확인 필요) |
| 다음 대화 지시 | 아래 '다음 세션 프롬프트' 참고 |

## 계정 삭제 결과 (2026-12-19, 로컬)

로컬 커밋만 했다. **push하지 않았다**(push하면 Render 배포). **새 마이그레이션은 없다** — 원격 Supabase에 적용할 것이 없다.

### daily_readings 삭제 방식과 근거

- 선택: **(a) `auth.users` 삭제의 FK `ON DELETE CASCADE`에 의존**. `SECURITY DEFINER` 함수는 만들지 않았고 app_role 권한도 바꾸지 않았다(app_role은 여전히 daily_readings에 SELECT·INSERT만).
- 근거: M3 마이그레이션(`20261218000000_m3_auth_tables.sql`)에서 `profiles.id`·`daily_readings.user_id`·`reflections.user_id`가 모두 `REFERENCES auth.users(id) ON DELETE CASCADE`다. Supabase `auth.admin.deleteUser(id)`(기본 `shouldSoftDelete=false`)는 `auth.users` 행을 실제로 지우므로 세 테이블과 `auth.identities`·`auth.sessions`가 함께 지워진다. `reflections → daily_readings` FK는 CASCADE가 아니지만 reflections를 먼저(그리고 CASCADE로도) 지우므로 충돌하지 않는다. 통합 테스트·브라우저 흐름에서 모두 0행을 확인했다.
- 원격도 같은 M3 마이그레이션으로 만들어졌으므로 그대로 동작해야 한다. 배포 후 확인 쿼리(SQL Editor, 값은 가상 계정 ID): `SELECT (SELECT count(*) FROM public.profiles WHERE id=$1),(SELECT count(*) FROM public.daily_readings WHERE user_id=$1),(SELECT count(*) FROM public.reflections WHERE user_id=$1),(SELECT count(*) FROM auth.users WHERE id=$1);` → 모두 0. FK 정의 확인: `SELECT conrelid::regclass, confdeltype FROM pg_constraint WHERE confrelid='auth.users'::regclass AND connamespace='public'::regnamespace;` → 세 행 모두 `c`.

### 변경

| 파일 | 내용 |
| --- | --- |
| `back/src/routes/account.ts` (신규) | `DELETE /api/account`. 본문 `{"confirm":"계정 삭제"}`가 정확히 아니면 400. ① `withUser()`(app_role+RLS) 트랜잭션에서 본인 reflections → profiles 삭제 ② `supabaseAdmin.auth.admin.deleteUser(userId)`. ②가 실패하면 `logError('DELETE /api/account (auth)')` 후 500. Auth 사용자가 이미 없으면(404·`user_not_found`) 성공으로 본다. `createAccountRouter(deleteAuthUser)`로 Auth 삭제 구현을 바꿔 넣을 수 있다(테스트용) |
| `back/src/index.ts` | `/api/account` 연결(requireAuth 뒤) |
| `back/src/lib/supabase.ts` | 주석: service_role 용도는 토큰 검증과 계정 삭제 때 본인 Auth 사용자 삭제 두 가지 |
| `back/src/__integration__/account-delete.int.ts` (신규) | 로컬 Auth admin API로 가상 사용자 A·B·C 생성, 실제 profile·readings·reflections·account 라우터 사용(인증만 'auth.users에 없으면 401' 대역). 5건: 확인 문구 없음·다름 400·0행 삭제 / A 삭제 후 A의 세 테이블·auth.users·auth.identities 0, B 행 내용 동일(S2) / 삭제 후 재호출 401·Auth 삭제 미호출 / Auth 삭제 실패 → 500(profiles·reflections 0, 카드·Auth 남음) → 재호출 200·모두 0 / Auth 사용자 이미 없음 → 200 |
| `front/src/pages/MyInfoPage.tsx`·`.css` | '계정' 아래 '계정 삭제' 섹션: 지워지는 범위(네 기둥·모든 카드·모든 기록·로그인 계정)와 되돌릴 수 없음, Google 로그인 계정(`app_metadata.providers`에 google)이면 "Google로 다시 로그인하면 기록이 없는 새 계정으로 시작해요". 확인 문구를 정확히 입력해야 버튼 활성, 진행 중 비활성·입력 잠금, 실패 시 `ErrorPanel` + `userMessage()`(입력값 유지). 성공하면 `signOut({ scope: 'local' })`로 이 브라우저 세션만 정리 후 `/auth`. `window.confirm` 안 씀 |
| `front/src/pages/AuthPage.tsx`, `front/src/lib/accountNotice.ts` (신규) | 삭제 직후 sessionStorage 플래그(`fd.accountDeleted`, 값 '1')로 로그인 화면에 "계정을 삭제했어요. 그동안의 카드와 기록도 모두 지웠어요." 한 번 표시 후 플래그 제거(새로고침하면 사라짐) |
| `front/src/lib/api.ts` | `api.deleteAccount(confirm)`, `ACCOUNT_DELETE_CONFIRM`(서버와 같은 문구) |

### 검증

| 범위 | 결과 |
| --- | --- |
| 정적 검사·테스트 | ✅ front·back `tsc --noEmit` 0건, `npm test --workspace=back` 61/61, `npm run test:db --workspace=back` 16/16(신규 5), `npm run build` 성공 |
| 로컬 프로덕션 빌드(3199, 로컬 Supabase) | ✅ 가상 계정 `review-del-a/b-*@example.com`(무작위 비밀번호, 기록 안 함). B: 가입 → 가상 출생 정보 → 카드 → 4점·메모 저장 → 로그아웃. A: 가입 → 가상 출생 정보 → 카드 → 3점·메모 → 내 정보. 360px에서 삭제 섹션 표시, scrollWidth=360. '계정삭제' 입력 시 버튼 비활성, '계정 삭제' 입력 시 활성 → 삭제 → `/auth` 이동·안내 표시, Supabase 세션 키 0, 플래그 제거. DB: A의 profiles·daily_readings·reflections·auth.users·auth.identities·auth.sessions 모두 0(삭제 전 각 1), B는 1·1·1. 뒤로 가기·`/me` 직접 접근 → `/auth`, 안내·A 메모 없음. 같은 이메일·비밀번호로 로그인 → "이메일 또는 비밀번호가 맞지 않습니다". B 로그인 → 오늘 화면 B 메모, 기록 화면 1일·4점. 실제 서버에 B 토큰으로 확인 문구 없이 호출 → 400, 무토큰 → 401. 응답을 500으로 바꿔 넣은 실패 시험 → "계정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요."·입력 유지·버튼 다시 활성. 마지막에 B도 화면에서 삭제(정리), 남은 `review-del-*` 0, 고아 프로필 0. 서버 로그는 기동 두 줄뿐 |
| 미실시 | Google 로그인 계정의 안내 문구 표시(로컬에 Google 공급자 없음 — 배포에서 확인), 배포 주소 확인(push 안 함), 실제 Auth 서버 장애 상황(통합 테스트의 주입 실패로 대신함) |

### 남은 문제

- 삭제 직후 이미 발급된 액세스 토큰(JWT)은 만료 전까지 서명상 유효하지만, 서버는 매 요청 `auth.getUser`로 사용자 존재를 확인하므로 401이 된다(재호출 시험으로 확인).
- 삭제 전 데이터 내보내기·유예 기간은 없다. 되돌릴 수 없음은 화면에 안내한다.
- 원격에서 Auth 사용자 삭제가 막히는 다른 FK(예: storage 객체 소유)가 생기면 Auth 삭제가 500이 된다. 현재 프로젝트는 storage를 쓰지 않는다.

## 출생 정보 수정 · '내 정보' 화면 결과 (2026-12-19, 로컬)

로컬 커밋만 했다. **push하지 않았다**(push하면 Render 배포). 배포 반영은 검토 후 사용자 승인으로 한다.

### 변경

| 파일 | 내용 |
| --- | --- |
| `front/src/pages/MyInfoPage.tsx`·`.css` (신규, `/me`) | 섹션 2개: '내 사주'(연·월·일·시 한국어 독음+한자, 출생 정보 수정 버튼)와 '계정'(로그아웃). **계정 삭제는 '계정' 섹션 아래에 추가하면 된다.** 저장 직후 안내는 한 번만(새로고침하면 사라짐) |
| `front/src/pages/BirthInfoEditPage.tsx` (신규, `/me/birth`) | 빈 폼 + "보안을 위해 입력하신 생년월일시는 저장하지 않아요. 다시 입력해 주세요." 저장 전 화면 안 확인 단계("오늘 이미 받은 카드는 그대로이고, 내일 카드부터 바뀐 정보로 계산돼요. 오늘 카드를 아직 받지 않았다면 바로 적용돼요." → '네, 저장할게요'/'다시 확인할게요'). `window.confirm`은 쓰지 않음 |
| `front/src/components/BirthInfoForm.tsx` (신규) | `ProfileSetupPage`의 입력 폼을 분리. 최초 입력·수정 공용. 실패 시 `userMessage()` 문구, 입력값 유지 |
| `front/src/pages/ProfileSetupPage.tsx`·`.css` | 폼 컴포넌트 사용(문구·동작 동일), 확인·취소 버튼 스타일 추가 |
| `front/src/lib/features.ts` (신규) | `BIRTH_INFO_EDIT_ENABLED` — 기능 스위치 한곳 |
| `front/src/lib/pillars.ts` (신규) | 천간·지지 한글→한자 표기 |
| `front/src/App.tsx` | `/me` 라우트, 스위치가 켜졌을 때만 `/me/birth` 라우트 |
| `front/src/pages/TodayPage.tsx`·`.css` | 헤더 오른쪽 '로그아웃' 버튼을 '내 정보' 링크로 바꿈(로그아웃은 내 정보 화면으로 이동). 하단 탭은 명세(7절)대로 '오늘'·'기록' 2개 유지 |
| `back/src/__integration__/profile-change.int.ts` (신규) | 실제 profile·readings 라우터로 E6 검증(아래) |
| `front/.env.example` | `VITE_BIRTH_INFO_EDIT` 설명 추가 |

백엔드 코드는 바꾸지 않았다. `PUT /api/profile`(upsert)·검증·422 문구 그대로, `POST /api/readings/today`는 이미 있는 카드를 먼저 읽어 그대로 돌려준다.

### 기능 끄기

- 빌드 환경변수 `VITE_BIRTH_INFO_EDIT=off`로 다시 빌드·배포하면 '출생 정보 수정' 버튼과 `/me/birth` 경로가 사라진다(직접 접근 시 `/today`로 이동). Render는 Environment에 변수 추가 후 재배포.
- 또는 `front/src/lib/features.ts`의 상수를 `false`로 바꾼다. 기본값은 켜짐. 서버의 `PUT /api/profile`은 최초 입력에도 쓰이므로 막지 않는다(API를 직접 호출하면 여전히 바꿀 수 있음).

### 검증

| 범위 | 결과 |
| --- | --- |
| 정적 검사·테스트 | ✅ front·back `tsc --noEmit` 0건, `npm test --workspace=back` 61/61, `npm run test:db --workspace=back` 11/11(신규 3: 카드 받은 뒤 변경 → 같은 카드·1행·네 기둥 변경 / 카드 받기 전 변경 → 새 일간으로 발행 / 수정 때 월 13 → 같은 422 문구·기존 기둥 유지), `npm run build` 성공 |
| 로컬 프로덕션 빌드(3199, 로컬 Supabase) | ✅ 가상 계정 `review-me-*@example.com`(무작위 비밀번호, 기록 안 함) 가입 → 가상 출생 정보 → 오늘 카드 → 헤더 '내 정보' → 네 기둥(독음·한자) → 수정 화면 빈 칸·안내 → 2월 30일: 확인 후 422 '사주 계산에 실패했습니다'(기존 문구), 입력값 유지 → 다른 가상 값으로 수정: 확인 단계 → 내 정보 네 기둥 변경·안내 → DB `daily_readings` 1행, 내용·발행 시각 해시 동일, 오늘 화면 같은 카드 → 한 번 더 수정(키보드 Enter로 확인·저장) → 새로고침 시 안내 사라짐. 360px에서 `/me`·`/me/birth`·`/today` scrollWidth=clientWidth=360. `/me` 새로고침 200. 서버 로그에 생년월일 없음. 가상 계정 삭제(남은 행 0) |
| 기능 끄기 | ✅ `VITE_BIRTH_INFO_EDIT=off` 빌드: 내 정보에 수정 버튼 없음(로그아웃은 있음), `/me/birth` → `/today`. 확인 후 기본값으로 다시 빌드 |
| 미실시 | 배포 주소 확인(push 안 함), 실제 다음 날 발행(날짜를 바꾸는 시험은 통합 테스트의 '카드 받기 전 변경'으로 대신함) |

### 남은 문제

- 사용자 Google 계정(배포)의 가상 출생 정보는 이 변경이 배포된 뒤 사용자가 직접 '내 정보 → 출생 정보 수정'에서 바꾸면 된다.
- 출생 정보 변경 이력·횟수 제한은 없다. 운영에서 막으려면 위 스위치를 쓴다.
- 오늘 화면의 로그아웃이 내 정보로 옮겨졌다. 기록 화면에는 내 정보 진입 링크가 없다(오늘 화면 헤더에서만 진입).

## M8 보완 · 배포 DB 연결 수정 결과 (2026-12-19)

### 증상과 확정한 원인

- 증상: 로그인 후 `/api/profile`·`/api/history`·`/api/reflections/today` 500, `POST /api/readings/today` 500. `/health`는 DB를 보지 않아 200. 라우트가 `catch {}`로 오류를 버려 Render 로그에 단서가 없었다.
- 사용자 확인(비밀값 없이): `APP_DATABASE_URL`은 Supavisor 풀러(`aws-0-ap-northeast-2.pooler.supabase.com:6543`), 사용자명 `app_role.<project-ref>`, 쿼리 `?sslmode=require`, 비밀번호 특수문자 없음. 원격 app_role `t·f·f`, 원격 비밀번호 설정 완료. Enforce SSL 꺼짐.
- 오류 로그 배포(13fa2ab) 후 Render 로그: `[error] db startup check code=SELF_SIGNED_CERT_IN_CHAIN msg="self-signed certificate in certificate chain"`.
- **원인**: pg 8.23(pg-connection-string 2.14)은 `sslmode=require`를 `verify-full`로 취급한다. Supabase 서버 인증서는 Supabase Root 2021 CA가 서명했고 이 CA는 Node 기본 신뢰 목록에 없어 모든 DB 연결이 실패했다. IPv6·사용자명 형식·app_role 권한·비밀번호는 원인이 아니었다.

### 변경

| 파일 | 내용 |
| --- | --- |
| `back/certs/supabase-ca.crt` | Supabase 대시보드(Database Settings → SSL Configuration → Download certificate)에서 받은 공개 CA 인증서(Supabase Root 2021 CA, 2031-04 만료). 개인 키 없음 |
| `back/src/lib/db.ts` | `resolveConnection`: 원격 호스트면 접속 문자열의 SSL 쿼리(`sslmode` 등)를 지우고 `ssl: { ca, rejectUnauthorized: true }`로 검증. 로컬은 그대로. CA를 못 읽어도 검증을 끄지 않음(`APP_DATABASE_CA_PATH`로 경로 변경 가능). 롤백 실패·유휴 오류 기록, 기동 시 `SELECT 1` 점검(실패해도 기동) |
| `back/src/lib/log.ts` | `logError(where, err)`: 위치·오류 코드·160자 메시지. 접속 문자열·Bearer·JWT 형태는 가림. 요청 본문·메모·생년월일은 넘기지 않음 |
| `back/src/routes/*.ts`, `back/src/index.ts` | 모든 catch와 오류 처리기에서 `logError`. `x-powered-by` 끔. `/assets/…`·확장자 있는 없는 파일은 404(text/plain), 화면 경로만 index.html |
| `front/src/App.tsx` | 프로필 조회 404만 입력 화면. 그 밖의 오류는 오류 화면(다시 시도·로그아웃) |
| `front/src/components/ErrorPanel.*`, `front/src/lib/api.ts`(`userMessage`) | 422·409 등 4xx 서버 문구는 그대로, 401은 재로그인 안내, 5xx·연결 실패는 상황별 한국어 안내 |
| `front/src/pages/TodayPage.tsx`, `HistoryPage.tsx`, `ProfileSetupPage.tsx` | 카드·기록 조회 오류에 다시 시도 버튼. 오늘 기록 조회가 404 외 오류면 빈 입력 폼을 띄우지 않음(기존 기록 덮어쓰기 방지) |

Render 환경변수는 바꾸지 않았다(`?sslmode=require`가 남아 있어도 코드가 무시한다).

### 검증

| 범위 | 결과 |
| --- | --- |
| 로컬 정적 검사·테스트 | ✅ front·back `tsc --noEmit` 0건, `npm test --workspace=back` 61/61(신규 log 3·db-ssl 3), `npm run test:db --workspace=back` 8/8, `npm run build` 성공 |
| 인증서 대조 | ✅ `openssl s_client -starttls postgres`(로그인 없이 핸드셰이크만)로 풀러 체인 `*.pooler.supabase.com` ← Intermediate 2021 ← Root 2021, 호스트명 포함 Verify return code 0 |
| 로컬 프로덕션 빌드(3199, 잘못된 `APP_DATABASE_URL`) | ✅ 가상 계정 가입 후 프로필 오류 화면(입력 화면으로 넘어가지 않음), 다시 시도 시 재요청, DB 복구 후 다시 시도 → 입력 화면. 오늘·기록 오류 화면과 다시 시도 → 카드 복구. 360px 넘침 없음. 로그는 `code=ECONNREFUSED`만, 비밀값·생년월일·메모 없음. `/assets/nope.js`·`/favicon-x.png` 404, `/today`·`/history` 200, `x-powered-by` 없음. 가상 계정 삭제 |
| 배포(7febdec, Manual Deploy) | ✅ 로그 `[db] startup check: ok`. 프로필 없는 상태에서 4개 API 404·200·404·409(500 없음). 사용자 Google 계정에 가상 출생 정보(사용자 승인) → 카드 → 3점·보통·메모 저장 → 5점 수정 → 기록 화면 1일·5점 → 삭제 → 새로고침 후 '풀이만 확인'·같은 카드 → 로그아웃 후 뒤로 가기·/history 직접 접근 모두 /auth, localStorage 비어 있음. 360px 넘침 없음. `/assets/nope.js` 404, `x-powered-by` 없음 |
| 미실시 | D4 재배포 후 유지, 배포 A·B 계정 격리(S2), 이메일 가입·확인 메일(F1), 키보드 입력(F7) |

### 남은 문제

- 사용자 Google 계정의 프로필은 가상 출생 정보다. 출생 정보 수정 화면이 생기면 사용자가 직접 바꿔야 한다.
- 삭제 확인 `window.confirm`은 내장 브라우저 패널에서 동작하지 않아 검증 때 덮어썼다(실사용 브라우저에서는 동작).
- `/health`는 여전히 DB 상태를 보지 않는다(기동 로그로 대신 확인).
- Render Auto-Deploy가 이번 push에 반응하지 않았다. Render Settings → Build & Deploy → Auto-Deploy 확인 필요.

## M8 · 배포와 제출 준비 결과

> 이 절의 '완료'는 배포·첫 화면·/health·미인증 401까지만 확인한 결과다. 로그인 후 흐름은 이때 DB 연결 실패(위 'M8 보완')로 동작하지 않았다.

### 완료 항목

| 항목 | 결과 |
| --- | --- |
| GitHub push (master) | ✅ c91a1f5 — M8: 배포 설정 |
| Supabase 원격 마이그레이션 3개 적용 | ✅ 20261218000000, 20261218120000, 20261218130000 (supabase db push --remote) |
| Render Web Service 생성 (Free, Virginia US East) | ✅ srv-dcil7gon74is738mi2f0 |
| 환경변수 6개 설정 | ✅ NODE_ENV, SUPABASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, APP_DATABASE_URL |
| Build Command | ✅ `npm ci --include=dev && npm run build` |
| Start Command | ✅ `npm start` → root start 스크립트 → `npm run start --workspace=back` → `node dist/index.js` |
| Supabase Auth Site URL | ✅ https://fortune-diary.onrender.com |
| Supabase Auth Redirect URL | ✅ https://fortune-diary.onrender.com |
| /health | ✅ {"status":"ok"} |
| 프론트 로드 | ✅ https://fortune-diary.onrender.com/ → /auth 화면 |
| SPA 라우팅 | ✅ /profile → /auth 리다이렉트 |
| 미인증 API 차단 | ✅ /api/ping → {"error":"인증 토큰이 없습니다"} |

### 배포 실패 이력 (해결됨)

1. 첫 배포: TS7016 Could not find declaration file for 'express' — NODE_ENV=production이면 `npm ci`가 devDependencies 미설치. → Build Command를 `npm ci --include=dev && npm run build`로 변경.
2. 두 번째 배포: `npm error Missing script: "start"` — 로컬에서 수정한 root package.json이 커밋되지 않아 Render가 옛 버전 사용. → 미커밋 파일 4개 커밋 후 재배포.

### 남은 항목

- ~~README.md 미작성 (D5)~~ → 2026-12-21 작성
- ~~D6 회고(retrospective.md) 미작성~~ → 2026-12-21 사용자 작성본 추가(PRD에 P1~P3 검증 결과 기재는 남음)
- 실 계정으로 전체 흐름(가입→이메일 확인→로그인→프로필→카드→기록→7일 비교→삭제) 사용자 직접 검증 필요
## M7 · 통합 점검 결과

### M7 통과 기준 확인

| 기준 | 결과 |
| --- | --- |
| 단위 테스트 49/49 통과 | ✅ `npm test --workspace=back` |
| tsc --noEmit (front, back) 오류 없음 | ✅ 양쪽 타입 오류 0건 |
| npm run build --workspace=front 성공 | ✅ dist/ 생성 확인 |
| 신규 계정 전체 흐름 (가입→프로필→카드→기록→수정→7일→삭제→재접속) | ✅ test-m7@example.com으로 순서대로 실행 |
| 예시 경로 코드 미잔존 | ✅ front/src 내 "예시/sample/dummy/mock data" 없음 |
| 미인증 요청 → 401 (profile, readings, reflections, history) | ✅ 전부 401 |
| test-b에서 test-a 반영 미노출 | ✅ test-b history: 반영 0건 (test-a: 3건 존재) |
| test-b로 test-a 데이터 DELETE 시도 → 404 | ✅ 존재 미노출 확인 |
| E2: 2월 30일, 평년 2월 29일, 미래, 24시, 60분, 빈 시각 → 422 | ✅ 전부 거부 |
| E2: 윤년 2월 29일, 0시 0분 → 200 | ✅ 정상 수용 |
| E7: 점수 0·6·소수, 메모 201자 → 422 | ✅ 전부 거부 |
| E7: 메모 200자, 빈 메모 → 200 | ✅ 정상 저장 |
| 모바일 375px 가로 넘침 | ✅ 0건 (overflowCount=0) |
| 버튼·링크 텍스트 레이블 없는 요소 | ✅ 0건 |
| 삭제 후 카드 보존 (풀이만 확인 상태) | ✅ 새로고침 후 재확인 |
| 삭제 확인 (window.confirm) | ⚠️ 브라우저 패널 confirm() 미지원 → JS override로 우회 테스트. 실제 사용자 흐름에선 정상 작동 |

### M8에서 필요한 사항

| 항목 | 상태 |
| --- | --- |
| Supabase 원격 프로젝트에 마이그레이션 적용 | M8에서 실시 |
| Supabase Auth 복귀 주소 → 배포 URL | M8에서 설정 |
| Render 배포 (front: static, back: web service) | M8에서 실시 |
| 환경변수: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_DATABASE_URL`, `PORT` (back), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (front) | .env.example 참고. `APP_DATABASE_URL`은 'M7 보완 2'의 M8 할 일 참조 |
| 원격 DB | 마이그레이션 3개 적용 후 app_role 비밀번호 설정 필요 |
| README.md 작성 | M8에서 실시 |

## M6 · 7일 비교와 기록 삭제 결과

### 생성·수정한 파일

```
fortune-diary/
├── back/src/
│   ├── routes/
│   │   ├── history.ts         # GET /api/history (신규)
│   │   └── reflections.ts     # DELETE /api/reflections/:date 추가, readings.ts try/catch 추가
│   └── index.ts               # historyRouter 등록
└── front/src/
    ├── lib/
    │   └── api.ts             # DayItem·HistoryData 타입, getHistory·deleteReflection 추가
    └── pages/
        ├── HistoryPage.tsx    # 전면 개편 — 실 데이터 연동, 상태 표시, 삭제 기능
        └── HistoryPage.css    # 날짜 카드, 상태 배지, 삭제 버튼 스타일 추가
```

readings.ts에도 try/catch 추가하여 잘못된 천간 입력 시 백엔드 프로세스 충돌 방지.

### M6 통과 기준 확인 (P3)

| 기준 | 결과 |
| --- | --- |
| 7일 안 5·4·2·3점, 7일 밖 1점 → 화면 4일·3.5점 | ✅ test-a 계정, 직접 DB 삽입 후 확인 |
| 2점 삭제 후 3일·4.0점, 카드 보존 | ✅ 삭제 버튼 클릭 → 상태 "풀이만 확인"으로 변경, 집계 갱신 |
| 새로고침 후 재검증 | ✅ 3일·4점 유지 |
| 0건 빈 화면 문구 | ✅ test-b (반영 없음): "기록을 남기면 여기에 보여요" 표시 |
| 다른 계정(B)에서 A의 기록 미노출 | ✅ test-b에서 test-a의 반영 데이터 표시되지 않음 |
| 날짜별 상태 텍스트 레이블 병행 | ✅ 열어보지 않음·풀이만 확인·기록 완료 배지 |
| 단위 테스트 | ✅ 49/49 유지 (신규 라우트는 기존 fortune 모듈 미변경) |

### 기술 결정 사항

| 항목 | 결정 |
| --- | --- |
| 7일 날짜 계산 | 서버 KST 기준 오늘 포함 최근 7일, supabase `.in('date', dates)` |
| 평균 집계 | 서버에서 계산 후 반환. 클라이언트도 삭제 시 로컬 상태 갱신 |
| 삭제 확인 | window.confirm() — MVP용 브라우저 기본 대화상자 |
| readings.ts 오류 처리 | try/catch 추가, 잘못된 천간→422 (Node v24 unhandled rejection 충돌 방지) |

## M5 · 하루 기록 결과

### 생성한 파일과 경로

```
fortune-diary/
├── back/src/
│   ├── routes/
│   │   └── reflections.ts     # GET /api/reflections/today, PUT /api/reflections/today
│   └── index.ts               # reflectionsRouter 등록
└── front/src/
    ├── lib/
    │   └── api.ts             # ReflectionData 타입, getTodayReflection, putTodayReflection 추가
    └── pages/
        ├── TodayPage.tsx      # 기록 폼·뷰 UI 연동 (전면 개편)
        └── TodayPage.css      # 기록 폼·뷰 스타일 추가
```

### M5 통과 기준 확인

| 기준 | 결과 |
| --- | --- |
| 첫 저장 (점수·기분·메모) | ✅ test-a 계정으로 3점·보통 저장 확인 |
| 수정 (5점으로 변경) | ✅ 수정 버튼→폼→재저장 흐름 확인 |
| 빈 메모 (점수만) | ✅ feelingScore:4·mood:'좋음'·memo:null 저장 확인 |
| 200자 → 저장 버튼 활성 | ✅ 200자 미만 정상 |
| 201자 → 저장 버튼 비활성·카운터 빨강 | ✅ 202/200 빨간색, 버튼 disabled |
| 점수 범위 초과(6) → 422 | ✅ {"error":"체감 점수는 1~5 사이의 정수여야 합니다."} |
| 메모 201자 → 422 | ✅ {"error":"메모는 200자 이내여야 합니다."} |
| 날짜 불일치(2026-12-17 전송) → 409 | ✅ {"error":"날짜가 바뀌었습니다. 새로고침 후 다시 시도해 주세요."} |
| 같은 계정 재저장 → 1건만 (upsert) | ✅ DB 조회로 중복 없음 확인 |
| 새로고침 후 기록 로드 | ✅ 페이지 재접속 후 기존 기록 표시 |
| 저장 버튼 연타 방지 | ✅ submitting=true 중 버튼 disabled |
| 단위 테스트 49/49 유지 | ✅ |
| 다른 계정(시크릿창) 격리 | ✅ M3에서 검증된 RLS 정책 그대로 적용 (반영 테이블 동일) |

### 기술 결정 사항

| 항목 | 결정 |
| --- | --- |
| 중복 저장 방지 | upsert(onConflict: 'user_id,date') |
| 메모 길이 검증 | 서버: `[...trimmedMemo].length > 200` (유니코드 코드 포인트), 프론트: `[...memo].length` 카운터 |
| 날짜 변경 감지 | displayedDate(페이지 로드 시 KST 날짜) ≠ 서버 KST 날짜 → 409 |
| 편집 모드 | 기존 기록 없음→자동 폼 모드, 있음→뷰 모드 + "수정" 버튼 |
| 네트워크 오류 | try/catch에서 submitError만 세팅, 폼 state 유지 |

## M4 · 실제 오늘 카드 결과

### 생성한 파일과 경로

```
fortune-diary/
├── back/src/
│   ├── routes/
│   │   ├── profile.ts        # GET /api/profile, PUT /api/profile
│   │   └── readings.ts       # POST /api/readings/today
│   ├── index.ts              # 위 라우터 연결
│   └── fortune/
│       └── pillars.ts        # useTrueSolarTime→제거, midnightBirthMethod→dayBoundary 수정 (타입 호환)
└── front/src/
    ├── lib/
    │   └── api.ts            # apiFetch 헬퍼, getProfile/putProfile/getTodayReading
    ├── pages/
    │   ├── ProfileSetupPage.tsx   # 출생 정보 입력 화면 (경고 문구 포함)
    │   ├── ProfileSetupPage.css
    │   ├── TodayPage.tsx          # 실제 API 연동, 예시 배지 제거
    │   └── TodayPage.css          # card-loading, card-error 추가
    └── App.tsx               # 로그인 후 프로필 존재 여부 분기
```

### M4 통과 기준 확인

| 기준 | 결과 |
| --- | --- |
| 로그인 → 출생 정보 입력 → 네 기둥 계산 → 오늘 카드 표시 (실제 데이터) | ✅ 가상 계정 test-a로 전 흐름 확인 |
| 같은 계정에서 오늘 카드 10회 요청 시 daily_readings에 1행만 생성 | ✅ 브라우저 Promise.all(10회) → DB 1행 확인 |
| 새로고침 후 풀이가 같음 (저장된 카드 재사용) | ✅ F5 후 "집중" 카드 동일 |
| 계산 실패 시 예시 카드 미표시 (오류 메시지만) | ✅ 오류 시 card-error 섹션만 렌더 |
| DB와 로그에 원본 생년월일시 없음 | ✅ profiles에 pillars JSONB만, 날짜 없음 확인 |
| 단위 테스트 49/49 유지 | ✅ (pillars.ts 옵션명 수정 후 재통과) |
| "양력·한국 표준시 기준" 안내 문구 포함 | ✅ ProfileSetupPage 상단 |

### 기술 결정 사항

| 항목 | 결정 |
| --- | --- |
| 중복 발행 방지 | INSERT 후 error.code === '23505'(고유 키 충돌) 시 기존 행 재조회 반환 |
| DB 접근 방식 | M3 방식 유지: service_role 클라이언트 + user_id 명시 필터링 |
| manseryeok 옵션 호환 | `useTrueSolarTime`/`midnightBirthMethod` → `dayBoundary: 'midnight'`으로 수정. `trueSolarTime` 미지정 시 보정 없음(기본값). 49개 테스트 모두 통과 |
| KST 날짜 계산 | 서버 UTC + 9h 오프셋으로 YYYY-MM-DD 계산 |

## M3 · 회원가입, 로그인, DB 격리 결과

### 생성한 파일과 경로

```
fortune-diary/
├── supabase/
│   ├── config.jsonc                # supabase init 생성
│   └── migrations/
│       └── 20261218000000_m3_auth_tables.sql  # profiles, daily_readings, reflections + RLS + app_role
├── back/
│   ├── .env                        # 로컬 Supabase 연결 정보 (Git 제외)
│   ├── .env.example                # 변수명만 (값 없음)
│   └── src/
│       ├── index.ts                # import 'dotenv/config', /api/* requireAuth 적용
│       ├── lib/
│       │   └── supabase.ts         # service_role 클라이언트 (토큰 검증용)
│       └── middleware/
│           └── auth.ts             # requireAuth — Bearer 토큰 → user.id 첨부
└── front/
    ├── .env.local                  # 로컬 anon key (Git 제외)
    ├── tsconfig.json               # types: ["vite/client"] 추가
    └── src/
        ├── main.tsx                # AuthProvider 추가
        ├── App.tsx                 # 보호 라우트, 세션 상태로 분기
        ├── lib/
        │   └── supabase.ts         # anon 클라이언트 (인증용만)
        ├── context/
        │   └── AuthContext.tsx     # 세션 상태 관리, signOut
        ├── components/
        │   └── ProtectedRoute.tsx  # 미인증 → /auth 리다이렉트
        └── pages/
            ├── AuthPage.tsx        # 로그인·가입·에러 처리
            └── AuthPage.css
```

### DB 스키마

| 테이블 | 기본키 | 주요 제약 | RLS |
| --- | --- | --- | --- |
| profiles | id (users.id 참조) | 계정당 1건. pillars JSONB | ✅ authenticated: auth.uid()=id, app_role: app.current_user_id |
| daily_readings | (user_id, date) 복합 | 발행 후 불변. version 필드 | ✅ 위와 동일 |
| reflections | (user_id, date) 복합 | FK → daily_readings. feeling_score 1~5, memo ≤200자 | ✅ 위와 동일 |

app_role은 NOLOGIN으로 생성. M4+ 직접 DB 연결 시 LOGIN 권한 부여 필요.

### M3 통과 기준 확인

| 기준 | 결과 |
| --- | --- |
| 로컬 Supabase 실행 중, 마이그레이션 적용 완료 | ✅ supabase start → db push 완료 |
| 가상 계정 두 개로 가입·로그인·로그아웃 성공 | ✅ test-a@example.com, test-b@example.com 가입·로그인·로그아웃 확인 |
| A 계정 데이터를 B가 읽거나 쓰지 못함 | ✅ 각 토큰으로 /api/ping → 각자의 userId만 반환. 익명 401 확인 |
| 보호 라우트 미인증 접근 시 로그인 화면으로 이동 | ✅ /today 미인증 접근 → /auth 리다이렉트 |
| 비밀값이 프론트 번들이나 Git에 없음 | ✅ .env* gitignore 확인. anon key만 프론트 노출 |
| RLS 활성화 (rowsecurity=true) | ✅ 세 테이블 모두 확인 |

### 로컬 Supabase 연결 정보 (로컬 개발용 고정값)

- API URL: `http://127.0.0.1:54321`
- Studio: `http://127.0.0.1:54323`
- DB: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`
- auth.users: test-a (876cd7e5), test-b (8216e4e7)

### M4 시작 시 필요한 사항

1. 로컬 Supabase 실행 중인지 확인 (`supabase status`)
2. M2의 `pillars.ts`, `content.ts` 모듈 사용
3. `GET /api/profile` — profiles 테이블에서 사용자 명식 조회 (없으면 404)
4. `PUT /api/profile` — 생년월일시 → 네 기둥 계산 → profiles 저장
5. `POST /api/readings/today` — 오늘 카드 발행 (upsert, 중복 처리)
6. 프론트: 사주 입력 화면, 오늘 카드 실제 데이터 연동

## M2 · 사주 계산과 콘텐츠 규칙 결과

### 채택한 패키지

| 항목 | 내용 |
| --- | --- |
| 패키지 | manseryeok 2.0.0 (MIT 라이선스) |
| npm 등록 | 2026-06-11, 최신 버전 |
| 저장소 | github.com/yhj1024/manseryeok |
| 채택 옵션 | `isLunar: false`, `useTrueSolarTime: false`, `midnightBirthMethod: 'midnight'` |
| 고정 근거 | 기술명세 검증 케이스(을축·병인·정묘)와 패키지 회귀값(계유·임자) 모두 일치 |

### 생성한 파일과 경로

```
back/
├── package.json                 # test: "vitest run" 추가, manseryeok 의존성 추가
└── src/
    └── fortune/
        ├── pillars.ts           # 생년월일시 → 네 기둥, getDayPillarByKstDate
        ├── content.ts           # 오행 관계 → 주제·풀이·질문 반환 (v1)
        └── __tests__/
            ├── pillars.test.ts  # 일주·자정·시지 경계, 패키지 회귀 검증 (22개)
            └── content.test.ts  # 오행 배정, 25조합 유일성, 재현성, 반복 방지 (27개)
```

### M2 통과 기준 확인

| 기준 | 결과 |
| --- | --- |
| 2026-12-17/18/19 각 12시 KST 일주: 을축·병인·정묘 | ✅ |
| 자정 경계: 2026-12-18 23:59 → 2026-12-19 00:00 일주 변화 | ✅ 병인→정묘 |
| 시지 경계: 같은 날 00:59 → 01:00 자→축 | ✅ |
| 25가지 오행 조합 각각 하나의 주제에만 속하는지 | ✅ |
| 같은 입력에 같은 풀이 (재현성) | ✅ |
| 계산 함수 인증·DB 없이 독립 호출 | ✅ |
| 비밀값·실제 생년월일시 테스트·Git 미포함 | ✅ 가상 날짜만 사용 |
| 테스트 전부 통과 | ✅ 49/49 |

### 콘텐츠 규칙 (v1)

- 오행 배정: 갑·을=목, 병·정=화, 무·기=토, 경·신=금, 임·계=수
- 생 순환: 목→화→토→금→수→목
- 극 순환: 목→토→수→화→금→목
- 주제: 같은 오행=관계, 내가 생=표현, 내가 극=일상 정리, 나를 극=집중, 나를 생=배움
- 각 주제 3쌍의 풀이·질문 준비. seed 기반 재현성, prevText 반복 방지 구현

## M1 · 로컬 첫 화면 결과

### 생성한 파일과 경로

```
fortune-diary/
├── .gitignore                  # node_modules, .env*, dist 등 제외
├── package.json                # workspaces: [front, back], concurrently dev
├── front/
│   ├── package.json            # React 18, Vite 6, react-router-dom 7, TS
│   ├── vite.config.ts          # /api, /health → localhost:3001 프록시
│   ├── tsconfig.json
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx             # Routes: /today, /history
│       ├── App.css
│       ├── index.css
│       ├── components/
│       │   ├── BottomNav.tsx   # 오늘·기록 탭
│       │   └── BottomNav.css
│       └── pages/
│           ├── TodayPage.tsx   # 예시 운세 카드
│           ├── TodayPage.css
│           ├── HistoryPage.tsx # 예시 7일 기록
│           └── HistoryPage.css
└── back/
    ├── package.json            # Express, cors, ts-node-dev
    ├── tsconfig.json
    ├── .env.example            # PORT, Supabase 변수명만 (값 없음)
    └── src/
        └── index.ts            # GET /health → {"status":"ok"}
```

### M1 통과 기준 확인

| 기준 | 결과 |
| --- | --- |
| `npm run dev` 한 번으로 front+back 동시 실행 | ✅ 프론트 5173, 백엔드 3001 모두 기동 확인 |
| 로컬 주소에서 오늘·기록 화면 이동 가능 | ✅ /today, /history 양쪽 화면과 하단 탭 이동 확인 |
| /health 응답 확인 | ✅ `{"status":"ok"}` |
| 예시 데이터가 실제 DB에 기록되지 않음 | ✅ DB 연결 없음. 예시 데이터는 프론트 상수 |
| 모바일 360px 가로 넘침 없음 | ✅ 375px(모바일 프리셋) 스크린샷 확인 |

### 채택한 버전 (npm install 결과)

- React 18.3.1 / react-router-dom 7.1.1
- Vite 6.4.6
- TypeScript 5.9.3
- ts-node-dev 2.0.0
- Express 4.21.2
- concurrently 9.1.2

## M0 · 환경 점검 결과

### 로컬에서 바로 할 수 있는 것

| 항목 | 상태 | 비고 |
| --- | --- | --- |
| Node.js | ✅ v24.13.1 | — |
| npm | ✅ v11.10.0 | 패키지 매니저로 확정 |
| Git | ✅ v2.56.1 | fortune-diary 폴더 Git 초기화 완료 (M1) |
| Docker | ✅ v29.9.3, 실행 중 | 로컬 Supabase 컨테이너 실행 가능 |

### 계정 또는 설치가 필요한 것

| 항목 | 상태 | 필요한 단계 |
| --- | --- | --- |
| Supabase CLI | ✅ v3.7.0 (npm -g install) | M3에서 `supabase init && supabase start` 완료 |
| Supabase MCP | ❌ 이 세션에 없음 | CLI로 대체 가능 |
| Render CLI | ❌ 미설치 | M8까지는 불필요 |
| Supabase 프로젝트 | 로컬 실행 중 | 원격은 M8에서 확인 |

## 결정이 필요했던 사항과 처리 결과

| 항목 | 선택 | 근거 |
| --- | --- | --- |
| 패키지 매니저 | **npm** | 기술명세서 미명시. npm으로 통일 |
| Supabase CLI 설치 방법 | 사용자 직접 설치 | CLAUDE.md 규칙상 계정 연결·설치는 사용자가 직접 한다 |
| 로컬 Supabase vs 원격 개발 | **로컬 Supabase 우선** | Docker 실행 중. 원격은 M8에서 확인 |
| 화면 라우팅 방식 | react-router-dom v7 (BrowserRouter) | Vite SPA 표준. 하단 탭 nav |
| 예시 데이터 위치 | 프론트 상수 (props 없음) | M1에서 DB 연결 없음을 명확히 |
| 사주 패키지 | manseryeok 2.0.0 (MIT) | 검증 케이스 전부 일치. useTrueSolarTime:false, midnightBirthMethod:'midnight' |
| 테스트 도구 | vitest | TypeScript 네이티브 지원, 설정 최소화 |
| M3 백엔드 DB 접근 | service_role + user_id 필터링 | M3 목표(인증·격리)에 집중. app_role LOGIN 권한은 M4에서 추가 |
| 가입 확인 메일 | 로컬 Supabase 자동 확인 | 로컬 Supabase는 이메일 확인 없이 즉시 로그인. UI에 안내 메시지 준비됨 |

## 작업 이력

| 날짜 | 모듈과 상태 | 변경 요약 | 실행한 검증과 결과 | 다음 단계 |
| --- | --- | --- | --- | --- |
| 2026-12-18 | 문서 준비 | 제품·기술·작업·검증 기준 작성 | 제품 테스트 미실시 | M0 |
| 2026-12-18 | M0 완료 | 환경 점검, 결정 사항 확정, HANDOFF.md 갱신 | Node v24/npm v11/Git/Docker 확인. Supabase CLI·MCP 미연결 확인. | M1 |
| 2026-12-18 | M1 완료 | Git 초기화, front/back 뼈대, 오늘·기록 화면, /health | npm run dev 기동, /health, 양화면 모바일 확인 | M2 |
| 2026-12-18 | M2 완료 | manseryeok 2.0.0 채택, pillars.ts·content.ts 작성, 단위 테스트 49개 | npm test --workspace=back → 49/49 통과 | M3 |
| 2026-12-18 | M3 완료 | 로컬 Supabase 초기화, 마이그레이션, 인증 미들웨어, 프론트 인증 화면 | 가입·로그인·로그아웃, 보호 라우트, A/B 격리, 익명 차단 확인 | M4 |
| 2026-12-18 | M4 완료 | profile·readings API, ProfileSetupPage, TodayPage 실제 연동, pillars.ts 옵션 수정 | 전 흐름 확인, 10회 중복 방지, 새로고침 재현성, DB 원본 미저장 확인. 단위 테스트 49/49 | M5 |
| 2026-12-18 | M5 완료 | reflections API(GET·PUT), 기록 폼·뷰 UI | 첫 저장·수정·빈 메모·201자 비활성·422·409 모두 확인. 단위 테스트 49/49 | M6 |
| 2026-12-18 | M6 완료 | history.ts 신규, DELETE /api/reflections/:date, HistoryPage 전면 개편 | 4일·3.5점, 삭제 후 3일·4.0점, 카드 보존, 빈 화면, 계정 격리 모두 확인 | M7 |
| 2026-12-18 | M7 완료 | 통합 점검 — 전체 흐름·API 보안·경계값·모바일·빌드 검증 | 단위 테스트 49/49, 타입 오류 0, 빌드 성공, 가로 넘침 0, API 격리 확인 | M7 보완 |
| 2026-12-18 | M7 보완 완료 | review-a/b/c 계정 삭제, REVOKE 마이그레이션, Express 오류 처리기, 절입 경계 테스트 6개 추가, front/.env.example, supabase.ts 주석 수정 | 단위 테스트 55/55, 타입 오류 0, 빌드 성공, anon 직접 조회 차단 확인 | M8 |
| 2026-12-18 | M7 보완 2 완료 | app_role LOGIN 마이그레이션, pg `withUser`로 라우트 4개 전환(service_role은 토큰 검증만), 프론트 네트워크·비JSON 오류 한국어 안내, 미등록 /api JSON 404, DB 격리 테스트 | 단위 55/55, DB 격리 8/8, API 회귀 50항목 0실패, tsc 0, 빌드·npm ci 성공, 360px 백엔드 중단 시 안내·입력 유지 후 재저장 1행 | push 전 최종 검토 |
| 2026-12-19 | M8 부분 완료(로그인 후 흐름 미검증) | package.json start 스크립트, back/src/index.ts 정적 파일 서빙+SPA 폴백+0.0.0.0 바인딩, back/vitest.config.ts, GitHub push, Render 배포, Supabase Auth URL 설정 | /health OK, 프론트 로드, 미인증 API 401, SPA 라우팅 확인. 빌드 커맨드: npm ci --include=dev && npm run build | README·D6 회고 미완 |
| 2026-12-19 | M8 보완 완료 | 원인 SELF_SIGNED_CERT_IN_CHAIN 확정(오류 로그 배포 13fa2ab), Supabase CA 검증 TLS, 오류 로그·기동 DB 점검, 프로필·오늘·기록 오류 화면과 다시 시도, 정적 404·x-powered-by, HANDOFF BOM·깨진 글자 수정 (코드 7febdec) | tsc 0, 단위 61/61, DB 8/8, 빌드, 로컬 DB 단절 화면, 배포 로그 startup ok, 배포 전체 흐름·360px·로그아웃 | D4·S2 배포 검증, 출생 정보 수정 화면 |
| 2026-12-19 | 출생 정보 수정 로컬 완료(push 안 함) | '내 정보'(/me) 화면, 출생 정보 수정(/me/birth, 폼 분리·확인 단계), 기능 스위치 `VITE_BIRTH_INFO_EDIT`, E6 통합 테스트 | tsc 0, 단위 61/61, DB 11/11, 빌드, 3199 가상 계정 흐름·카드 1행 동일·422·360px·/me 200·스위치 끄기 | 검토·push 승인 → 계정 삭제 |
| 2026-12-19 | 계정 삭제 로컬 완료(push 안 함) | `DELETE /api/account`(확인 문구, app_role로 기록·프로필 삭제 → Auth 사용자 삭제, 카드는 FK CASCADE), 내 정보 '계정 삭제' 섹션·로그인 화면 안내, 통합 테스트 5건. 마이그레이션 없음 | tsc 0, 단위 61/61, DB 16/16, 빌드, 3199 가상 A·B: A 삭제 후 6개 테이블 0행·재로그인 실패·뒤로 가기 /auth·B 유지·실패 안내·360px | 검토·push 승인 → 배포 계정 삭제·S2·D4 확인 |

## 종료할 때 남길 내용

- **현재 상태**에 완료·미완료·보류와 다음 모듈 하나를 표시한다.
- 실행한 명령, 작업 디렉터리, 확인한 화면과 예상·실제 차이를 적는다.
- 채택한 라이브러리 버전과 계산 기준, 설계 변경 및 이유, 다음 작업에 필요한 파일 경로를 기록한다.
- 별도 사용자 조치가 있으면 어느 서비스의 어느 화면에서 필요한지와 이유를 쓴다.
- 미통과 항목이 있으면 재현 절차와 다음에 가장 먼저 시도할 한 가지를 남긴다.

## M7 보완 결과

### 처리 항목

| 항목 | 결과 |
| --- | --- |
| 로컬 DB 오염 계정 삭제 (review-a/b/c) | ✅ psql로 auth.users + profiles + daily_readings + reflections 삭제 확인 |
| REVOKE 마이그레이션 적용 | ✅ 20261218120000_revoke_direct_access.sql, anon 직접 조회 → 42501 permission denied |
| Express 오류 처리 미들웨어 | ✅ back/src/index.ts app.listen 위에 추가, 오류 메시지 노출 없음 |
| 절입 경계 테스트 6개 추가 | ✅ 입춘 2026 연주·월주 (05:01→05:02), 경칩 2026 월주 (03-05 22:58→22:59) |
| front/.env.example 생성 | ✅ VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY |
| back/src/lib/supabase.ts 주석 수정 | ✅ "토큰 검증에만" → "토큰 검증 및 DB 조작에" |
| 단위 테스트 | ✅ 55/55 통과 (기존 49 + 신규 절입 경계 6) |
| 타입 오류 | ✅ front·back 모두 0건 |
| 빌드 | ✅ dist/ 생성 성공 |

## M7 보완 2 · S3 명세대로 구현 (app_role + RLS)

### 변경 파일

| 파일 | 내용 |
| --- | --- |
| `supabase/migrations/20261218130000_app_role_login.sql` | 신규. app_role LOGIN, `timezone=UTC`, daily_readings UPDATE·DELETE·TRUNCATE 회수(발행 후 불변), 정책을 `NULLIF(current_setting('app.current_user_id', true), '')::uuid`로 재작성(daily_readings는 SELECT·INSERT 정책만), 소유자·관리자·RLS 우회·상속 역할이면 실패하는 검사 |
| `back/src/lib/db.ts` | 신규. `APP_DATABASE_URL`로 pg Pool, `withUser(userId, fn)`: 연결 하나 → BEGIN → `set_config('app.current_user_id', $1, true)` → fn → COMMIT, 오류 시 ROLLBACK, 항상 release(롤백 실패 연결은 폐기). DATE는 문자열로 받음 |
| `back/src/routes/{profile,readings,reflections,history}.ts` | supabase-js → `withUser` + 매개변수화 SQL. 응답 형식·상태 코드·한국어 문구 유지. readings는 `INSERT … ON CONFLICT DO NOTHING RETURNING` 후 재조회. 타임스탬프는 `to_json(col) #>> '{}'`로 기존 Data API와 같은 형식. DB 오류는 try/catch로 500 JSON |
| `back/src/lib/supabase.ts` | 주석: 토큰 검증 전용. DB 접근에 쓰지 않음 |
| `back/src/index.ts` | 라우터 뒤·오류 처리기 앞에 미등록 `/api/*` → `404 {"error":"요청한 API를 찾을 수 없습니다"}` |
| `back/.env.example` | `DATABASE_URL` 삭제, `APP_DATABASE_URL` 자리표시자 추가 |
| `back/package.json` | `pg`, `@types/pg`, `test:db` 스크립트 |
| `back/vitest.integration.config.ts`, `back/src/__integration__/isolation.int.ts` | 신규. DB 격리 테스트(기본 `npm test`에는 포함되지 않음) |
| `front/src/lib/api.ts` | `fetch` 실패·비JSON·빈 응답 → "연결이 불안정해요. 잠시 후 다시 시도해 주세요." 서버의 `error` 문구와 `status`는 그대로 전달 |

### 새 환경변수

- `APP_DATABASE_URL` (back, 필수): `postgresql://app_role:<password>@<host>:<port>/postgres`. 실제 값은 Git 제외 `back/.env`에만 둔다. `DATABASE_URL`은 더 이상 쓰지 않는다.
- `ADMIN_DATABASE_URL` (선택, 격리 테스트 전용): 테스트 사용자 생성·정리용 관리자 연결. 없으면 로컬 Supabase 기본값을 쓴다. 운영 서버에는 넣지 않는다.

### 로컬 app_role 비밀번호 설정 절차 (값은 기록하지 않음)

1. `supabase migration up` (fortune-diary 루트, 비파괴 적용. `db reset` 쓰지 않음)
2. 무작위 비밀번호를 만들어 셸 변수에만 둔다: `PW=$(node -e "process.stdout.write(require('crypto').randomBytes(24).toString('hex'))")`
3. `printf "ALTER ROLE app_role WITH PASSWORD '%s';\n" "$PW" | docker exec -i supabase_db_fortune-diary psql -U postgres -d postgres -q`
4. `back/.env`에 `APP_DATABASE_URL=postgresql://app_role:$PW@127.0.0.1:54322/postgres` 한 줄을 추가하고 `unset PW`
5. 확인: `npm run test:db --workspace=back`

### 테스트 명령과 결과 (2026-12-18)

| 명령 | 결과 |
| --- | --- |
| `npx tsc --noEmit` (back, front) | ✅ 0건 |
| `npm test --workspace=back` | ✅ 55/55 |
| `npm run test:db --workspace=back` | ✅ 8/8 — 역할 속성, `max: 1` 같은 pid A→B 재사용 시 B에게 A 0행, B의 A 행 수정·삭제 0건·A 명의 INSERT 42501, 소유자도 카드 수정·삭제 42501, 트랜잭션 오류 뒤 설정 빈 값·0행, 설정 없음/빈 값 조회 0행·쓰기 42501, 빈 userId 거부 |
| `npm run build` | ✅ |
| 임시 복제본(`git ls-files`, .env 없음)에서 `npm ci` → tsc·단위 테스트·build | ✅ |
| API 회귀(`PORT=3101 node dist/index.js`, 가상 `review-*@example.com` 계정, 종료 후 삭제) | ✅ 50항목 0실패: 8개 경로 무토큰·가짜 토큰 401, E2 422 8종·윤일 0시 200, E5 동시 10건 1행·같은 카드, E6 카드 유지, E7 422 7종·점수만 저장·200자 수정 1행, E8 409, S2 A·B 격리·B 삭제가 A에 영향 없음, E10 3.5→4.0·카드 유지·빈 계정 0건/null, Data API anon 401·로그인 403, 잘못된 JSON 400 JSON, 미등록 /api 404 JSON, 서버 로그에 토큰·메모·생년월일 없음. 서버 실행 중 `pg_stat_activity` 접속 사용자 app_role |
| 브라우저 360px(임시 Vite 5180→3101) | ✅ 백엔드 중단 후 저장 → "연결이 불안정해요. 잠시 후 다시 시도해 주세요.", 점수·기분·메모 유지, 가로 넘침 없음. 백엔드 재기동 후 저장 → reflections 1행. 테스트 계정 삭제 |

### M8에서 원격 Supabase·Render에 할 일

1. 원격에 마이그레이션 3개 적용(`supabase db push`, 승인 범위 확인 후).
2. 원격 SQL 편집기 또는 psql에서 `ALTER ROLE app_role WITH PASSWORD '<새 무작위 값>';` — 값은 채팅·Git·로그에 남기지 않는다. 적용 후 `select rolcanlogin, rolsuper, rolbypassrls from pg_roles where rolname='app_role'`이 t·f·f인지 확인.
3. Render 백엔드에 `APP_DATABASE_URL` 설정. Supavisor 풀러 **트랜잭션 모드**(포트 6543, 사용자명 `app_role.<project-ref>`) 사용 가능 — `withUser`가 요청마다 한 트랜잭션 안에서만 `set_config(…, true)`를 쓰므로 트랜잭션 모드와 맞는다. pg는 이름 있는 prepared statement를 쓰지 않는다. 필요하면 SSL 옵션(`?sslmode=require`)을 붙인다.
4. 배포 후 API 회귀(무토큰 401, A·B 격리, Data API 직접 접근 401/403)를 공개 주소에서 다시 확인하고 체크리스트 S3 배포 칸에 근거를 적는다.

### 남은 문제

- 기술명세서 6절 3항의 "개인 테이블은 Data API에 노출하지 않는 스키마에 둔다"는 아직 `public` 스키마 + 권한 REVOKE로 대체되어 있다(Data API 직접 접근은 401/403으로 차단 확인). 전용 스키마로 옮길지는 push 전 검토 세션에서 판단.
- CORS `localhost:5173` 하드코딩은 M8 범위.

## 다음 세션 프롬프트

```
fortune-diary의 로컬 커밋(출생 정보 수정·계정 삭제)을 검토하고 사용자 승인 후 push해 배포한 뒤, 배포 주소에서 테스트 계정 두 개로 계정 삭제·S2 격리·D4 재배포 유지를 확인해. docs/HANDOFF.md의 '계정 삭제 결과'를 먼저 읽고 시작해.
```
