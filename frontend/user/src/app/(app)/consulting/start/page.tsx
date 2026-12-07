'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { CustomerSelector, type CustomerSummary, type NewCustomerData } from '@/components/CustomerSelector';
import { CustomerConfirmDialog } from '@/components/CustomerConfirmDialog';
import type { ConfirmableCustomer } from '@/components/CustomerConfirm';
import { getAllCustomers, getCustomerById, createCustomer } from '@/utils/api';

export default function ConsultingStartPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ConsultingStartInner />
    </Suspense>
  );
}

function ConsultingStartInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading } = useAuth();

  const type = (searchParams.get('type') as 'fit' | 'fit-new' | '3way' | null) || 'fit';
  const course = searchParams.get('course') || '';
  const preCustomerId = searchParams.get('customerId') || '';

  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [confirming, setConfirming] = useState<ConfirmableCustomer | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (type === '3way' && !course) router.replace('/3way');
  }, [type, course, router]);

  useEffect(() => {
    if (!token) return;
    setCustomersLoading(true);
    getAllCustomers(token)
      .then((list) => setCustomers(list.map((c) => ({ id: c.id, name: c.name, phone: c.phone }))))
      .catch(() => undefined)
      .finally(() => setCustomersLoading(false));
  }, [token]);

  // preselect ?customerId=xxx → 다이얼로그 자동 오픈
  useEffect(() => {
    if (!token || !preCustomerId) return;
    getCustomerById(token, preCustomerId)
      .then((c) => {
        setConfirming({
          source: 'existing',
          id: c.id,
          name: c.name,
          phone: c.phone,
          ageGroup: c.age_group || '',
          gender: c.gender === 'male' ? 'male' : 'female',
        });
      })
      .catch(() => undefined);
  }, [token, preCustomerId]);

  if (loading) return null;
  if (!user) return null;

  // type 은 라우트 계열('fit' | '3way')이지 코스가 아니다 — 1WAY·2WAY·3WAY 가 전부 '3way' 로 들어온다.
  // 그래서 코스 값이 있으면 그걸로 제목을 만든다 (1WAY 로 시작했는데 3WAY 라고 뜨던 문제).
  const COURSE_TITLE: Record<string, string> = {
    '1way': '1WAY',
    '2way-personal': '2WAY 퍼스널컬러',
    '2way-skeleton': '2WAY 골격',
    '3way': '3WAY',
    'new': '1WAY · 신규',
  };
  const title =
    type === 'fit' ? 'FIT 컨설팅 시작'
    : type === 'fit-new' ? 'FIT · 신규 컨설팅 시작'
    : `${COURSE_TITLE[course] || '3WAY'} 컨설팅 시작`;

  const handleSelectExisting = async (c: CustomerSummary) => {
    if (!token) return;
    try {
      const full = await getCustomerById(token, c.id);
      setConfirming({
        source: 'existing',
        id: c.id,
        name: c.name,
        phone: c.phone,
        ageGroup: full.age_group || '',
        gender: full.gender === 'male' ? 'male' : 'female',
      });
    } catch (e) {
      console.error('고객 상세 조회 실패', e);
    }
  };

  const handleCreateNew = async (data: NewCustomerData) => {
    if (!token) return;
    // 같은 연락처의 고객이 이미 있으면 새로 만들지 않고 그 고객으로 진행한다
    // (같은 연락처는 서버가 등록을 거부한다 — 예전엔 "고객 등록 실패"만 떴다)
    const digits = (p: string) => p.replace(/\D/g, '');
    const dup = customers.find((c) => c.phone && digits(c.phone) === digits(data.phone));
    if (dup) {
      if (window.confirm(`이미 등록된 연락처예요 (${dup.name} 고객).\n이 고객으로 진행할까요?`)) {
        await handleSelectExisting(dup);
      }
      return;
    }
    try {
      const created = await createCustomer(token, {
        name: data.name,
        phone: data.phone,
        gender: data.gender,
        age_group: data.ageGroup,
      });
      setConfirming({
        source: 'new',
        id: created.id,
        name: data.name,
        phone: data.phone,
        ageGroup: data.ageGroup,
        gender: data.gender,
        occupation: data.occupation,
      });
    } catch (e) {
      alert(e instanceof Error ? e.message : '고객 등록 실패');
    }
  };

  const handleConfirm = () => {
    if (!confirming || !confirming.id) return;
    const customerId = confirming.id;
    if (type === 'fit') {
      router.push(`/fit?customerId=${customerId}`);
    } else if (type === 'fit-new') {
      router.push(`/fit-new?customerId=${customerId}`);
    } else {
      const q = new URLSearchParams();
      q.set('course', course);
      q.set('customerId', customerId);
      if (confirming.occupation) q.set('occupation', confirming.occupation);
      router.push(`/3way/consulting?${q.toString()}`);
    }
  };

  const handleCancel = () => {
    if (type === 'fit') router.push('/');
    else router.push('/3way');   // fit-new 도 3WAY 코스 선택에서 들어왔다
  };

  return (
    <>
      <CustomerSelector
        customers={customers}
        onSelectExisting={handleSelectExisting}
        onCreateNew={handleCreateNew}
        onCancel={handleCancel}
        title={title}
        subtitle={customersLoading ? '고객 목록 불러오는 중...' : '기존 고객을 검색하거나 신규 고객을 등록해주세요'}
      />
      <CustomerConfirmDialog
        open={!!confirming}
        customer={confirming}
        onClose={() => setConfirming(null)}
        onConfirm={handleConfirm}
        confirmLabel="시작하기"
      />
    </>
  );
}
