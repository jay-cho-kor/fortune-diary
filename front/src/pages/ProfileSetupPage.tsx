import { api } from '../lib/api';
import BirthInfoForm, { BirthInput } from '../components/BirthInfoForm';
import './ProfileSetupPage.css';

interface Props {
  onComplete: () => void;
}

/** 최초 출생 정보 입력 */
export default function ProfileSetupPage({ onComplete }: Props) {
  async function handleSubmit(input: BirthInput) {
    await api.putProfile(input);
    onComplete();
  }

  return (
    <main className="profile-setup-page">
      <h1 className="app-title">운의 기록</h1>
      <h2 className="setup-title">출생 정보 입력</h2>

      <p className="setup-notice">
        양력·한국 표준시 기준입니다.<br />
        출생 시각을 모르면 현재 버전에서는 계산할 수 없어요.
      </p>

      <BirthInfoForm onSubmit={handleSubmit} submitLabel="사주 등록하기" />
    </main>
  );
}
