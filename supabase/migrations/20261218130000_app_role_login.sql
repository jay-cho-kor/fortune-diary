-- S3: 사용자 데이터 경로를 RLS 우회 없는 app_role로 전환
-- 비밀번호는 이 파일에 넣지 않는다. 환경별로 psql에서 따로 설정한다(HANDOFF 참조).

-- 1) 로그인만 허용한다. app_role은 M3에서 기본 속성(NOSUPERUSER·NOBYPASSRLS 등)으로
--    만들어졌다. Supabase의 postgres 역할은 SUPERUSER 속성을 바꿀 수 없으므로
--    속성은 아래 4)에서 검사만 한다.
ALTER ROLE app_role WITH LOGIN;

-- 타임스탬프 직렬화를 Data API와 같게 유지(UTC)
ALTER ROLE app_role SET timezone = 'UTC';

-- 2) 발행 후 불변: 오늘 카드는 app_role이 수정·삭제할 수 없다.
REVOKE UPDATE, DELETE, TRUNCATE ON public.daily_readings FROM app_role;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.profiles, public.reflections FROM app_role;

-- 3) 정책 보강: 설정값이 없거나 빈 문자열이면 NULL로 보고 모든 행을 거부한다.
--    (트랜잭션 한정 설정이 끝난 연결은 값이 ''로 남으므로 NULLIF로 처리)
DROP POLICY IF EXISTS "profiles_app_role" ON public.profiles;
DROP POLICY IF EXISTS "daily_readings_app_role" ON public.daily_readings;
DROP POLICY IF EXISTS "reflections_app_role" ON public.reflections;

CREATE POLICY "profiles_app_role" ON public.profiles
  FOR ALL TO app_role
  USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

CREATE POLICY "daily_readings_app_role_select" ON public.daily_readings
  FOR SELECT TO app_role
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

CREATE POLICY "daily_readings_app_role_insert" ON public.daily_readings
  FOR INSERT TO app_role
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

CREATE POLICY "reflections_app_role" ON public.reflections
  FOR ALL TO app_role
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- 4) 테이블 소유자가 app_role이 아님을 확인(아니면 마이그레이션 실패)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'daily_readings', 'reflections')
      AND tableowner = 'app_role'
  ) THEN
    RAISE EXCEPTION 'app_role must not own personal tables';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = 'app_role'
      AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)
  ) THEN
    RAISE EXCEPTION 'app_role must not have admin or RLS-bypass attributes';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_auth_members m
    WHERE m.member = 'app_role'::regrole
  ) THEN
    RAISE EXCEPTION 'app_role must not inherit other roles';
  END IF;
END $$;
