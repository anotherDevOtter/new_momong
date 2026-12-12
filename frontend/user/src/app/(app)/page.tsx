'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useFeatures } from '@/contexts/FeaturesContext';
import { IntroStep } from '@/components/steps/IntroStep';

export default function HomePage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { features, loading: featuresLoading } = useFeatures();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  // 메인(FIT) 화면 대신 바로 코스 선택(3WAY / FIT 탭)으로 보낸다 (2026-12-12).
  // 고객 목록은 위 바(AppHeader)의 '고객 목록' 버튼으로 간다. 3WAY 가 꺼진 매장은 예전 메인 화면 그대로.
  const goCourses = !loading && !!user && !featuresLoading && features.threeWayEnabled;
  useEffect(() => {
    if (goCourses) router.replace('/3way');
  }, [goCourses, router]);

  if (loading || featuresLoading || goCourses) {
    return <div className="min-h-screen flex items-center justify-center bg-white"><p className="text-sm text-[#999999]">불러오는 중...</p></div>;
  }
  if (!user) return null;

  return (
    <IntroStep
      onNext={features.fitEnabled ? () => router.push('/consulting/start?type=fit') : undefined}
      onViewClients={() => router.push('/customers')}
      onStart3Way={features.threeWayEnabled ? () => router.push('/3way') : undefined}
    />
  );
}
