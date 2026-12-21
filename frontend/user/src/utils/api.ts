import { Customer, ConsultationData, ConsultationRecord } from '@/types';
import { apiFetch } from './api-error';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3200/api';

function authHeaders(token?: string | null): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

// ──────────────────────────────────────────────
// Customers
// ──────────────────────────────────────────────

export const getAllCustomers = async (token: string, query?: string): Promise<Customer[]> => {
  const url = query
    ? `${API_BASE}/customers?q=${encodeURIComponent(query)}`
    : `${API_BASE}/customers`;
  const res = await fetch(url, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('고객 목록 조회 실패');
  const json = await res.json();
  return json.data.customers;
};

export const getCustomerById = async (token: string, id: string): Promise<Customer> => {
  const res = await fetch(`${API_BASE}/customers/${id}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('고객 조회 실패');
  const json = await res.json();
  return json.data;
};

export const createCustomer = async (token: string, data: Partial<Customer>): Promise<Customer> => {
  const res = await fetch(`${API_BASE}/customers`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    // 서버가 알려준 이유(예: 이미 등록된 연락처)를 그대로 보여준다
    const err = await res.json().catch(() => null);
    throw new Error(err?.message ? `고객 등록 실패: ${err.message}` : '고객 등록 실패');
  }
  const json = await res.json();
  return json.data;
};

export const updateCustomer = async (token: string, id: string, data: Partial<Customer>): Promise<Customer> => {
  const res = await fetch(`${API_BASE}/customers/${id}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    // 서버가 알려준 이유(예: 이미 등록된 연락처)를 그대로 보여준다
    const err = await res.json().catch(() => null);
    throw new Error(err?.message ? `고객 정보 수정 실패: ${err.message}` : `고객 정보 수정 실패 (${res.status})`);
  }
  const json = await res.json();
  return json.data;
};

export const deleteCustomer = async (token: string, id: string): Promise<void> => {
  const res = await fetch(`${API_BASE}/customers/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error('고객 삭제 실패');
};

// ──────────────────────────────────────────────
// Consultations
// ──────────────────────────────────────────────

export const saveConsultation = async (token: string, data: ConsultationData): Promise<ConsultationRecord> => {
  const res = await fetch(`${API_BASE}/consultations`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('컨설팅 저장 실패');
  const json = await res.json();
  return json.data.consultation;
};

export const getAllConsultations = async (token: string): Promise<ConsultationRecord[]> => {
  const res = await fetch(`${API_BASE}/consultations`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('컨설팅 목록 조회 실패');
  const json = await res.json();
  return json.data.consultations;
};

export const getConsultationById = async (token: string, id: string): Promise<ConsultationRecord> => {
  const res = await fetch(`${API_BASE}/consultations/${id}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error('컨설팅 조회 실패');
  const json = await res.json();
  return json.data.consultation;
};

// 고객 UUID 로 컨설팅 이력 조회 (전화번호 변경·미입력에도 안정적으로 연결)
export const getConsultationsByCustomerId = async (token: string, customerId: string): Promise<ConsultationRecord[]> => {
  const res = await fetch(`${API_BASE}/consultations/by-customer-id/${encodeURIComponent(customerId)}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error('컨설팅 이력 조회 실패');
  const json = await res.json();
  return json.data.consultations;
};

export const updateConsultation = async (token: string, id: string, data: ConsultationData): Promise<ConsultationRecord> => {
  const json = await apiFetch<{ data: { consultation: ConsultationRecord } }>(
    `${API_BASE}/consultations/${id}`,
    { method: 'PATCH', token, body: JSON.stringify(data) },
  );
  return json.data.consultation;
};

export const deleteConsultation = async (token: string, id: string): Promise<void> => {
  const res = await fetch(`${API_BASE}/consultations/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error('컨설팅 삭제 실패');
};

// ──────────────────────────────────────────────
// Shares
// ──────────────────────────────────────────────

export const createShare = async (token: string, consultationId: string, password: string): Promise<{ token: string }> => {
  const res = await fetch(`${API_BASE}/shares/${consultationId}`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error('링크 생성 실패');
  const json = await res.json();
  return json.data;
};

export const getShareByConsultation = async (token: string, consultationId: string): Promise<{ token: string; password: string; url: string } | null> => {
  const res = await fetch(`${API_BASE}/shares/by-consultation/${consultationId}`, {
    headers: authHeaders(token),
  });
  // 조회 실패를 '링크 없음' 으로 보여주면 새 링크를 만들어 손님에게 보낸 링크가 끊긴다 → 실패는 실패로 알린다
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('공유 링크 조회 실패');
  const json = await res.json();
  return json.data;
};

export const verifyShare = async (shareToken: string, password: string): Promise<ConsultationData> => {
  const res = await fetch(`${API_BASE}/shares/${shareToken}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (res.status === 401) throw new Error('비밀번호가 올바르지 않습니다');
  if (!res.ok) throw new Error('링크를 찾을 수 없습니다');
  const json = await res.json();
  return json.data;
};
