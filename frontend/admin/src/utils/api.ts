const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3200/api';

function authHeaders(token?: string | null): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export type AdminUser = {
  id: string;
  email: string;
  storeName: string;
  ownerName: string;
  phone?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  consultationCount: number;
};

export type AdminStats = {
  totalUsers: number;
  pendingUsers: number;
  approvedUsers: number;
  rejectedUsers: number;
  totalConsultations: number;
};

export const adminLogin = async (email: string, password: string): Promise<{ token: string }> => {
  const res = await fetch(`${API_BASE}/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error('로그인 실패');
  const json = await res.json();
  return json.data;
};

export const getAdminUsers = async (token: string): Promise<AdminUser[]> => {
  const res = await fetch(`${API_BASE}/admin/users`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('유저 목록 조회 실패');
  const json = await res.json();
  return json.data;
};

export const approveUser = async (token: string, userId: string): Promise<void> => {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/approve`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error('승인 실패');
};

export const rejectUser = async (token: string, userId: string): Promise<void> => {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/reject`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error('거절 실패');
};

export const updateStoreName = async (
  token: string,
  userId: string,
  storeName: string,
): Promise<{ id: string; storeName: string }> => {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/store-name`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ storeName }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    const msg = json?.message;
    throw new Error((Array.isArray(msg) ? msg[0] : msg) || '매장명 수정 실패');
  }
  const json = await res.json();
  return json.data;
};

export const getAdminStats = async (token: string): Promise<AdminStats> => {
  const res = await fetch(`${API_BASE}/admin/stats`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('통계 조회 실패');
  const json = await res.json();
  return json.data;
};

export type FeatureSettings = {
  fitEnabled: boolean;
  threeWayEnabled: boolean;
  courses: {
    '1way': boolean;
    '2way-personal': boolean;
    '2way-skeleton': boolean;
    '3way': boolean;
  };
};

export const getFeatureSettings = async (): Promise<FeatureSettings> => {
  const res = await fetch(`${API_BASE}/feature-settings`);
  if (!res.ok) throw new Error('기능 설정 조회 실패');
  const json = await res.json();
  return json.data;
};

export const updateFeatureSettings = async (
  token: string,
  patch: Partial<FeatureSettings>,
): Promise<FeatureSettings> => {
  const res = await fetch(`${API_BASE}/admin/feature-settings`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('기능 설정 수정 실패');
  const json = await res.json();
  return json.data;
};

// ── 얼굴분석 모듈 표시 설정 (전역) ──
export type ModuleConfig = {
  id: string;
  axis: 'WNC' | 'SNH';
  moduleKey: string;
  label: string;
  order: number;
  display: boolean;
  unit: string | null;
};

export const getModuleConfigs = async (): Promise<ModuleConfig[]> => {
  const res = await fetch(`${API_BASE}/module-configs`);
  if (!res.ok) throw new Error('모듈 설정 조회 실패');
  const json = await res.json();
  return json.data;
};

export const updateModuleConfig = async (
  token: string,
  id: string,
  patch: Partial<Pick<ModuleConfig, 'label' | 'order' | 'display' | 'unit'>>,
): Promise<ModuleConfig> => {
  const res = await fetch(`${API_BASE}/admin/module-configs/${id}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('모듈 설정 수정 실패');
  const json = await res.json();
  return json.data;
};

export type TreatmentPhotoSlot = {
  /** 고객에게 보이는 사진 */
  shown: string | null;
  /** 보정 전 원본. 이 기능 전에 저장한 사진은 없다 */
  original: string | null;
};

export type TreatmentPhotoRecord = {
  id: string;
  visitDate: string;
  storeName: string;
  designerName: string | null;
  customerName: string;
  before: TreatmentPhotoSlot;
  after: TreatmentPhotoSlot;
};

export type TreatmentPhotoPage = {
  items: TreatmentPhotoRecord[];
  total: number;
  page: number;
  perPage: number;
};

export const getTreatmentPhotos = async (token: string, page: number): Promise<TreatmentPhotoPage> => {
  const res = await fetch(`${API_BASE}/admin/treatment-photos?page=${page}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('시술 사진 조회 실패');
  const json = await res.json();
  return json.data;
};

// ── 고객 통계 (/admin/stats/insights) ────────────────────────────────
// 서버 backend/src/admin/admin-insights.ts 의 InsightsResult 와 같은 모양

export type InsightPeriod = '30d' | '90d' | '12m' | 'all';

export type InsightBucket = { key: string; label: string; count: number };

export type InsightDistribution = { total: number; buckets: InsightBucket[] };

export type AdminInsights = {
  period: InsightPeriod;
  generatedAt: string;
  summary: { consultations: number; customers: number; activeStores: number; drafts: number };
  monthly: InsightBucket[];
  course: InsightDistribution;
  gender: InsightDistribution;
  ageGroup: InsightDistribution;
  season: InsightDistribution;
  undertone: InsightDistribution;
  skeleton: InsightDistribution;
  imageType: InsightDistribution;
  ageBySeason: { rows: string[]; cols: InsightBucket[]; cells: number[][] };
  topStores: InsightBucket[];
};

export const getAdminInsights = async (token: string, period: InsightPeriod): Promise<AdminInsights> => {
  const res = await fetch(`${API_BASE}/admin/stats/insights?period=${period}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('고객 통계 조회 실패');
  const json = await res.json();
  return json.data;
};
