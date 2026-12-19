import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import BirthInfoForm, { BirthInput } from '../components/BirthInfoForm';
import './ProfileSetupPage.css';

export const BIRTH_EDIT_CONFIRM =
  '오늘 이미 받은 카드는 그대로이고, 내일 카드부터 바뀐 정보로 계산돼요. 오늘 카드를 아직 받지 않았다면 바로 적용돼요.';

/** 출생 정보 수정 — 원본 생년월일시를 저장하지 않으므로 빈 칸에서 다시 입력받는다. */
export default function BirthInfoEditPage() {
  const navigate = useNavigate();

  async function handleSubmit(input: BirthInput) {
    await api.putProfile(input);
    navigate('/me', { replace: true, state: { birthInfoSaved: true } });
  }

  return (
    <main className="profile-setup-page">
      <h1 className="app-title">운의 기록</h1>
      <h2 className="setup-title">출생 정보 수정</h2>

      <p className="setup-notice">
        보안을 위해 입력하신 생년월일시는 저장하지 않아요. 다시 입력해 주세요.<br />
        양력·한국 표준시 기준입니다.
      </p>

      <BirthInfoForm
        onSubmit={handleSubmit}
        submitLabel="바꾼 정보로 저장하기"
        confirmText={BIRTH_EDIT_CONFIRM}
        onCancel={() => navigate('/me')}
      />
    </main>
  );
}
