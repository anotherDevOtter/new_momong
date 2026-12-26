'use client';

/**
 * 체형 촬영 가이드 — 상담실에 붙이는 그림판(docs/body-shooting-guide)과 같은 내용을 휴대폰에서 읽기 좋게 옮긴 것.
 * 그림은 public/new/body/guide 의 SVG.
 */

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { btnPrimary } from '@/components/ui/buttonTone';

const RULES = [
  ['머리는 뒤로 낮게 묶기', '목과 어깨가 보이게. 정수리 위로 올려 묶으면 키가 잘못 잡혀요.'],
  ['몸에 붙는 옷', '레깅스와 민소매처럼 몸 선이 보이는 옷. 배경과 다른 색이 좋아요.'],
  ['팔은 몸에서 살짝 떼기', '팔과 허리 사이로 배경이 보일 만큼만 벌려요.'],
  ['맨발로 똑바로 서기', '다리는 살짝 벌리고, 어깨가 기울지 않게 서요.'],
  ['머리 위 · 발 아래 여백', '머리끝부터 발끝까지, 한 사람만 나오게 찍어요.'],
];

const WRONG = [
  ['wrong-1', '낮은 곳에서 올려 찍기', '다리가 길게 나와요'],
  ['wrong-2', '헐렁한 옷', '둘레가 크게 나와요'],
  ['wrong-3', '팔을 몸에 붙이기', '허리가 틀리게 나와요'],
  ['wrong-4', '굽 있는 신발', '다리가 길게 나와요'],
  ['wrong-5', '머리나 발이 잘림', '키에 맞춰 잴 수 없어요'],
  ['wrong-6', '한 장에 여러 명', '엉뚱한 사람을 재요'],
];

const src = (name: string) => `/new/body/guide/${name}.svg`;

export function BodyShootingGuide({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="체형 촬영 가이드" className="fixed inset-0 z-[100] overflow-y-auto bg-white text-[#111111] break-keep">
      <div className="mx-auto max-w-[560px] px-5 pb-10">
        <div className="sticky top-0 z-10 -mx-5 flex justify-end bg-white/95 px-3 py-2">
          <button type="button" onClick={onClose} aria-label="가이드 닫기" className="flex h-11 w-11 items-center justify-center">
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>
        <header className="mb-9 text-center">
          <p className="mb-2.5 text-[12px] uppercase tracking-[0.2em] text-[#777777]">Shooting Guide</p>
          <h2 className="text-[24px] font-semibold leading-[1.3] tracking-[-0.02em]">체형 촬영 가이드</h2>
          <div className="mx-auto my-3.5 h-px w-10 bg-[#111111]" />
          <p className="text-[13px] leading-[1.7] text-[#555555]">배꼽 높이에서, 전신이 다 나오게 찍어요</p>
        </header>

        {/* eslint-disable @next/next/no-img-element -- 벡터 그림이라 크기 최적화가 필요 없다 */}
        <Section no="01" title="휴대폰은 배꼽 높이에">
          <img src={src('setup')} alt="휴대폰을 고객의 배꼽 높이에 세로로 세운 그림" className="w-full" />
          <p className="mt-3 text-[13px] leading-[1.7] text-[#555555]">허리보다 낮게 두고 올려 찍으면 다리가 실제보다 길게 나와요. 삼각대에 세로로 세우면 편해요.</p>
        </Section>

        <Section no="02" title="이렇게 서요">
          <div className="flex gap-5">
            <img src={src('good')} alt="낮게 묶은 머리, 몸에 붙는 옷, 몸에서 뗀 팔, 맨발로 선 정면" className="w-[36%] shrink-0 self-start" />
            <ul className="min-w-0 flex-1 divide-y divide-[#E5E5E5]">
              {RULES.map(([title, text]) => (
                <li key={title} className="py-2.5 first:pt-0">
                  <p className="text-[14px] font-semibold">{title}</p>
                  <p className="mt-0.5 text-[13px] leading-[1.6] text-[#777777]">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Section no="03" title="한 사람당 2장">
          <div className="grid grid-cols-2 gap-2 text-center">
            {[['front', '앞모습'], ['side-left', '옆모습']].map(([name, label]) => (
              <figure key={name}>
                <div className="bg-[#F5F5F5] py-4"><img src={src(name)} alt="" className="mx-auto h-[150px]" /></div>
                <figcaption className="mt-2 text-[13px] font-semibold">{label}</figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-3 text-[13px] leading-[1.7] text-[#555555]">옆모습은 어느 쪽을 보고 서도 괜찮아요.</p>
        </Section>

        <Section no="04" title="이렇게 찍으면 틀어져요">
          <div className="grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3">
            {WRONG.map(([name, title, text]) => (
              <figure key={name}>
                <div className="relative">
                  <img src={src(name)} alt="" className="w-full" />
                  <span aria-hidden="true" className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center bg-[#111111] text-white"><X className="h-3.5 w-3.5" strokeWidth={2} /></span>
                </div>
                <figcaption className="mt-2">
                  <p className="text-[14px] font-semibold">{title}</p>
                  <p className="mt-0.5 text-[13px] text-[#777777]">{text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </Section>
        {/* eslint-enable @next/next/no-img-element */}

        <p className="border-y border-[#E5E5E5] py-3.5 text-[13px] leading-[1.7] text-[#777777]">찍기 전에 고객에게 동의를 받아 주세요. 휴대폰 카메라로 따로 찍은 사진은 앨범에 남으니, 상담이 끝나면 지워 주세요.</p>
        <button type="button" onClick={onClose} className={`${btnPrimary} mt-6 w-full`}>확인했어요</button>
      </div>
    </div>,
    document.body,
  );
}

function Section({ no, title, children }: { no: string; title: string; children: ReactNode }) {
  return (
    <section className="mb-11">
      <h3 className="mb-4 flex items-baseline gap-2.5 border-t-2 border-[#111111] pt-3.5 text-[16px] font-semibold tracking-[-0.01em]">
        <span aria-hidden="true" className="text-[11px] font-normal tracking-[0.14em] text-[#777777]">{no}</span>{title}
      </h3>
      {children}
    </section>
  );
}
