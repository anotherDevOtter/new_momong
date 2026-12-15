import type { Metadata } from 'next';

// 문자·카카오톡에 설문 링크를 보내면 이 정보로 '사진 미리보기 카드'가 뜬다
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.merci-momong.com';
const TITLE = '헤어컨설팅 사전 인터뷰 — MERCI MOMONG';
const DESCRIPTION = '방문 전, 나에게 맞는 상담을 준비해요.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'MERCI MOMONG',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/pre-survey/og-image.jpg', width: 1200, height: 630, alt: 'MERCI MOMONG 헤어컨설팅 사전 인터뷰' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/pre-survey/og-image.jpg'],
  },
};

export default function PreSurveyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
