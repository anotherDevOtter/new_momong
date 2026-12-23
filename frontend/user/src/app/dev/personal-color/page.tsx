'use client';

/**
 * 얼굴 사진으로 퍼스널컬러 자동 분석 — 시험용 개발 페이지. (2026-12-23)
 * 화면은 앱에 바로 끼울 수 있게 components/personalColor/auto/PersonalColorAutoAnalysis 로 옮겼다.
 * 운영 빌드에서는 열리지 않는다.
 */

import { notFound } from 'next/navigation';
import { PersonalColorAutoAnalysis } from '@/components/personalColor/auto/PersonalColorAutoAnalysis';

export default function PersonalColorTestPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <PersonalColorAutoAnalysis />;
}
