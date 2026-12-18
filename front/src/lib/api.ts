import { supabase } from './supabase';

async function getAuthHeader(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('인증 세션 없음');
  return `Bearer ${token}`;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const authorization = await getAuthHeader();
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      authorization,
      ...(options.headers ?? {}),
    },
  });
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error(json.error ?? '요청 실패'), { status: res.status, body: json });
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
};
