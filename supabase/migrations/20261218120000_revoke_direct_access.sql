-- anon·authenticated·PUBLIC의 테이블 직접 접근 차단
-- 모든 데이터 접근은 service_role + user_id 필터링을 거치는 백엔드 API를 통해서만 허용한다.
REVOKE ALL ON public.profiles, public.daily_readings, public.reflections FROM anon, authenticated, PUBLIC;
