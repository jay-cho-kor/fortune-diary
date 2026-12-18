-- M3: 인증 및 데이터 격리용 테이블과 권한 설정

-- profiles: 사용자 명식(네 기둥) 저장. 원본 생년월일시 없음. 계정당 1건.
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  pillars JSONB NOT NULL,
  calculation_version TEXT NOT NULL DEFAULT 'v1',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- daily_readings: 사용자 ID + 한국 날짜 복합 기본키. 발행 후 일반 경로로 수정 불가.
CREATE TABLE public.daily_readings (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  topic TEXT NOT NULL,
  content TEXT NOT NULL,
  question TEXT NOT NULL,
  rationale TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT 'v1',
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date)
);

-- reflections: 사용자 ID + 한국 날짜 복합 기본키. daily_readings 참조 필수.
CREATE TABLE public.reflections (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  feeling_score SMALLINT NOT NULL CHECK (feeling_score BETWEEN 1 AND 5),
  mood TEXT CHECK (mood IN ('좋음', '보통', '아쉬움')),
  memo TEXT CHECK (char_length(memo) <= 200),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date),
  FOREIGN KEY (user_id, date) REFERENCES public.daily_readings(user_id, date)
);

-- RLS 활성화
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reflections ENABLE ROW LEVEL SECURITY;

-- authenticated 역할: 자신의 행만 읽기·쓰기 (PostgREST/Supabase 클라이언트 접근)
CREATE POLICY "profiles_self_only" ON public.profiles
  FOR ALL TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "daily_readings_self_only" ON public.daily_readings
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reflections_self_only" ON public.reflections
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- app_role: 소유권·관리자·RLS 우회 없이 CRUD만 허용 (M4+ 직접 DB 연결용)
CREATE ROLE app_role NOLOGIN;
GRANT USAGE ON SCHEMA public TO app_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO app_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_readings TO app_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reflections TO app_role;

-- app_role RLS: 트랜잭션 한정 파라미터로 소유자 확인
CREATE POLICY "profiles_app_role" ON public.profiles
  FOR ALL TO app_role
  USING (id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY "daily_readings_app_role" ON public.daily_readings
  FOR ALL TO app_role
  USING (user_id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (user_id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY "reflections_app_role" ON public.reflections
  FOR ALL TO app_role
  USING (user_id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (user_id = current_setting('app.current_user_id', true)::uuid);
