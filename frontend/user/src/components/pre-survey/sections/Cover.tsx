'use client';

import Image from 'next/image';
import { PageLayout } from '../PageLayout';

interface CoverProps {
  customerName: string;
  onNext: () => void;
  /** 고객 성별 — 남자면 리포트 표지와 같은 남자 사진을 쓴다 (2026-12-09) */
  gender?: 'female' | 'male' | null;
}

export function Cover({ customerName, onNext, gender }: CoverProps) {
  return (
    <PageLayout onNext={onNext} showPageNumber={false}>
      <div className="flex flex-col">
        <div className="relative overflow-hidden bg-[#E8E4DF] h-[65vh] min-h-[480px]">
          <Image
            src={gender === 'male' ? '/new/male/report-cover.jpg' : '/pre-survey/cover.jpg'}
            alt="Editorial beauty portrait"
            fill
            className="object-cover"
            priority
          />
          {/* 여자 표지 사진에는 About 글자가 사진 안에 들어 있어서, 남자 사진에도 같은 자리에 글자를 얹는다 */}
          {gender === 'male' && (
            <div className="absolute left-1/2 bottom-[11%] -translate-x-1/2 text-center text-[#111] pointer-events-none">
              <p
                className="text-[46px] leading-none tracking-[-0.02em]"
                style={{ fontFamily: 'Poppins, Montserrat, "Helvetica Neue", Arial, sans-serif', fontWeight: 800 }}
              >
                About
              </p>
              <p className="mt-3 text-[11px] tracking-[0.02em]" style={{ fontWeight: 500 }}>
                MERCI MOMONG
              </p>
            </div>
          )}
        </div>

        <div className="bg-white px-7 py-20">
          <div className="mb-20 text-center">
            <p className="text-[9px] text-[#7A7A7A] tracking-[0.25em] uppercase" style={{ fontWeight: 500 }}>
              MERCI MOMONG
            </p>
            {customerName && (
              <p className="mt-6 text-[12px] text-[#B88A5A] tracking-[0.1em]" style={{ fontWeight: 500 }}>
                {customerName} 고객님께 드리는 인터뷰
              </p>
            )}
          </div>

          <div className="space-y-20 max-w-[340px] mx-auto">
            <p className="text-[17px] leading-[2.2] text-[#111111] text-center" style={{ fontWeight: 400 }}>
              사람들은 <span style={{ fontWeight: 700 }}>디자인</span>을 원한다고 말하지만, <br />
              실제로는 <span style={{ fontWeight: 700 }}>자신</span>을 더 <span style={{ fontWeight: 700 }}>사랑</span>할 수 있는 <br />
              방법을 찾고 있습니다.
            </p>

            <div className="py-10">
              <h1
                className="text-[56px] leading-[1.0] tracking-tight text-center"
                style={{ fontFamily: 'Georgia, serif', fontWeight: 500, color: '#8B3A3A' }}
              >
                <span style={{ fontWeight: 700 }}>Be</span><br />
                yourself
              </h1>
            </div>

            <p className="text-[13px] leading-[2.2] text-[#7A7A7A] text-center" style={{ fontWeight: 400 }}>
              우리는 모든 사람들이 자신만의 아름다움을 발견하고, <br />
              스스로를 사랑할 수 있도록 돕습니다. <br />
              <span style={{ fontWeight: 700 }}>메르시모몽이 세상에 전하는 가치입니다</span>
            </p>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
