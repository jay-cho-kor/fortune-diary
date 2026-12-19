/**
 * 기능 켜기·끄기 — 한곳에서 관리한다.
 *
 * 출생 정보 수정: 기본 켜짐.
 * 운영에서 막으려면 빌드 환경변수 `VITE_BIRTH_INFO_EDIT=off`로 다시 빌드·배포한다
 * (Vite 변수는 빌드할 때 들어가므로 Render에서는 환경변수 추가 후 재배포).
 * 끄면 '내 정보'의 수정 버튼과 `/me/birth` 경로가 사라진다. 서버의 PUT /api/profile은
 * 최초 입력에도 쓰이므로 그대로 둔다.
 */
export const BIRTH_INFO_EDIT_ENABLED: boolean =
  (import.meta.env.VITE_BIRTH_INFO_EDIT ?? '').toString().trim().toLowerCase() !== 'off';
