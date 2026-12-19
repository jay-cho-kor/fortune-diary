import { supabase } from './supabase';

async function getAuthHeader(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('인증 세션 없음');
  return `Bearer ${token}`;
}

export const NETWORK_ERROR_MESSAGE = '연결이 불안정해요. 잠시 후 다시 시도해 주세요.';
const GENERIC_ERROR_MESSAGE = '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';

export interface ApiError extends Error {
  status?: number;
  body?: unknown;
}

function apiError(message: string, status?: number, body?: unknown): ApiError {
  return Object.assign(new Error(message), { status, body });
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const authorization = await getAuthHeader();

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        authorization,
        ...(options.headers ?? {}),
      },
    });
  } catch {
    // 네트워크 단절·서버 미응답(TypeError) — 브라우저 내부 문구 대신 한국어 안내
    throw apiError(NETWORK_ERROR_MESSAGE);
  }

  // 빈 응답·HTML 등 JSON이 아닌 응답도 안내 문구로 바꾼다
  let json: unknown = null;
  try {
    const text = await res.text();
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  const isObject = typeof json === 'object' && json !== null;
  const serverError =
    isObject && typeof (json as { error?: unknown }).error === 'string'
      ? (json as { error: string }).error
      : null;

  if (!res.ok) {
    // 서버가 보낸 한국어 오류 문구는 그대로, 없으면 상태별 안내
    const fallback = !isObject || res.status >= 500 ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE;
    throw apiError(serverError ?? fallback, res.status, json);
  }
  if (!isObject) throw apiError(NETWORK_ERROR_MESSAGE, res.status, json);
  return json as T;
}

export interface ProfileData {
  pillars: {
    year: { heavenlyStem: string; earthlyBranch: string };
    month: { heavenlyStem: string; earthlyBranch: string };
    day: { heavenlyStem: string; earthlyBranch: string };
    hour: { heavenlyStem: string; earthlyBranch: string };
  };
  calculation_version: string;
  updated_at: string;
}

export interface ReadingData {
  date: string;
  topic: string;
  content: string;
  question: string;
  rationale: string;
  version: string;
  published_at: string;
}

export interface ReflectionData {
  date: string;
  feelingScore: number;
  mood: string | null;
  memo: string | null;
  updatedAt: string;
}

export interface DayItem {
  date: string;
  status: 'not_opened' | 'reading_viewed' | 'record_complete';
  reading: {
    topic: string;
    content: string;
    question: string;
  } | null;
  reflection: {
    feelingScore: number;
    mood: string | null;
    memo: string | null;
    updatedAt: string;
  } | null;
}

export interface HistoryData {
  days: DayItem[];
  summary: {
    recordCount: number;
    averageScore: number | null;
  };
}

export const api = {
  getProfile: () => apiFetch<ProfileData>('/api/profile'),
  putProfile: (body: { year: number; month: number; day: number; hour: number; minute: number }) =>
    apiFetch<ProfileData>('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),
  getTodayReading: () =>
    apiFetch<ReadingData>('/api/readings/today', { method: 'POST' }),
  getTodayReflection: () =>
    apiFetch<ReflectionData>('/api/reflections/today'),
  putTodayReflection: (body: {
    displayedDate: string;
    feelingScore: number;
    mood: string | null;
    memo: string;
  }) => apiFetch<ReflectionData>('/api/reflections/today', { method: 'PUT', body: JSON.stringify(body) }),
  getHistory: () => apiFetch<HistoryData>('/api/history'),
  deleteReflection: (date: string) =>
    apiFetch<{ ok: boolean }>(`/api/reflections/${date}`, { method: 'DELETE' }),
  deleteAccount: (confirm: string) =>
    apiFetch<{ ok: boolean }>('/api/account', { method: 'DELETE', body: JSON.stringify({ confirm }) }),
};

/** 계정 삭제 확인 문구 — 서버(back/src/routes/account.ts)와 같아야 한다. */
export const ACCOUNT_DELETE_CONFIRM = '계정 삭제';

/**
 * 화면에 보여 줄 오류 문구.
 * 422·409처럼 입력·상태를 설명하는 서버 문구는 그대로 보여 주고,
 * 서버 내부 오류(5xx)·연결 실패는 상황에 맞는 안내(fallback)로 바꾼다.
 */
export function userMessage(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined;
  const status = e?.status;
  if (status === 401) return '로그인이 만료됐어요. 로그아웃 후 다시 로그인해 주세요.';
  if (status && status >= 400 && status < 500 && e?.message) return e.message;
  return fallback;
}
