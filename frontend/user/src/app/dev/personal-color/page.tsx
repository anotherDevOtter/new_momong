'use client';

/**
 * 얼굴 사진으로 퍼스널컬러 자동 분석 — 시험용 개발 페이지. (2026-12-23)
 * 화면은 앱에 바로 끼울 수 있게 components/personalColor/auto/PersonalColorAutoAnalysis 로 옮겼다.
 * 기본 화면은 촬영 → 분석 결과이고 고객이 보는 글로 나온다. ?detail=1 — 측정 숫자·조명 보정·방식 비교까지 보는 직원용.
 * ?step=consult — 2WAY·3WAY 퍼스널컬러 단계를 '얼굴을 이미 찍은 상태'로 미리 본다 (샘플 얼굴). &photo=0 이면 사진 없이 시작해 여기서 찍는다.
 * ?step=capture — 퍼스널컬러가 있는 코스의 얼굴 촬영 화면 (목선·어깨선 가이드). 확인만 하고 저장하지 않는다.
 * ?step=batch — 디자이너 판정을 파일 이름에 붙인 사진 여러 장으로 정확도 채점.
 * ?step=expert — 전문가 3~4명이 시험 얼굴을 따로 판정 (결과 CSV는 batch에 넣어 다수결 채점).
 * 운영 빌드에서는 열리지 않는다.
 */

import { Suspense, useState } from 'react';
import { notFound, useSearchParams } from 'next/navigation';
import { PersonalColorAutoAnalysis } from '@/components/personalColor/auto/PersonalColorAutoAnalysis';
import { PersonalColorAnalysis } from '@/components/3way/PersonalColorAnalysis';
import { FaceAnalysisCapture } from '@/components/3way/FaceAnalysisCapture';
import { PersonalColorBatchTest } from '@/components/personalColor/auto/PersonalColorBatchTest';
import { PersonalColorExpertLabel } from '@/components/personalColor/auto/PersonalColorExpertLabel';

const SAMPLE_FACE = '/new/face-photo.jpg';

export default function PersonalColorTestPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  // 주소의 ?step= 을 읽는 화면은 Suspense 안에 있어야 운영 빌드가 된다
  return <Suspense fallback={null}><TestScreens /></Suspense>;
}

function TestScreens() {
  const params = useSearchParams();
  const [, setPicked] = useState<unknown>(null);
  if (params.get('step') === 'consult') {
    return <PersonalColorAnalysis facePhotoUrl={params.get('photo') === '0' ? null : SAMPLE_FACE} onBack={() => history.back()} onNext={() => {}} onChange={setPicked} />;
  }
  if (params.get('step') === 'capture') return <FaceAnalysisCapture layout={params.get('layout') === 'classic' ? 'classic' : 'editorial'} askSide={false} capeGuide={params.get('cape') !== '0'} onBack={() => history.back()} onNext={() => {}} />;
  if (params.get('step') === 'batch') return <PersonalColorBatchTest />;
  if (params.get('step') === 'expert') return <PersonalColorExpertLabel />;
  return <PersonalColorAutoAnalysis inConsult={params.get('detail') !== '1'} />;
}
