'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

// ─────────────────────────────────────────────────────────────────────────
// 기존 FIT(/fit) → FIT 신규(/fit-new) 로 교체 (2026-12-13).
//
//   /fit-new 에서 원장님 수정 요청(1WAY 신규 톤 화면, 7·8단계 합침, 6개월 관리 플랜)
//   검증이 끝나 기존 /fit 도 같은 흐름을 쓴다. 홈·고객 상세·컨설팅 시작에서 /fit 으로
//   들어와도 주소 값(customerId, editId 등)을 그대로 넘겨 /fit-new 로 보낸다.
// ─────────────────────────────────────────────────────────────────────────

export default function FitPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <FitRedirect />
    </Suspense>
  );
}

function FitRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = searchParams.toString();
    router.replace(qs ? `/fit-new?${qs}` : '/fit-new');
  }, [router, searchParams]);

  return <div className="min-h-screen bg-white" />;
}
