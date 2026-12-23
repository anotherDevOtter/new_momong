'use client';

/**
 * 체형 촬영 가이드 — 상담실에 붙이는 그림판(docs/body-shooting-guide)과 같은 내용을 휴대폰에서 읽기 좋게 옮긴 것.
 * 그림은 public/new/body/guide 의 SVG.
 */

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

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

  const h3 = 'mt-9 text-[17px] font-bold';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="체형 촬영 가이드" className="fixed inset-0 z-[100] overflow-y-auto bg-white text-[#111111] break-keep">
      <div className="mx-auto max-w-[560px] px-5 pb-12">
        <div className="sticky top-0 -mx-5 flex items-center justify-between bg-white px-5 py-3">
          <h2 className="text-[18px] font-bold">체형 촬영 가이드</h2>
          <button type="button" onClick={onClose} aria-label="가이드 닫기" className="-mr-2 flex h-11 w-11 items-center justify-center">
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {/* eslint-disable @next/next/no-img-element -- 벡터 그림이라 크기 최적화가 필요 없다 */}
        <h3 className="mt-3 text-[17px] font-bold">휴대폰은 배꼽 높이에 세워요</h3>
        <img src={src('setup')} alt="휴대폰을 고객의 배꼽 높이에 세로로 세운 그림" className="mt-3 w-full" />
        <p className="mt-2.5 text-[14px] leading-relaxed text-[#555555]">허리보다 낮게 두고 올려 찍으면 다리가 실제보다 길게 나와요. 삼각대에 세로로 세우면 편해요.</p>

        <h3 className={h3}>이렇게 서요</h3>
        <div className="mt-3 flex gap-5">
          <img src={src('good')} alt="낮게 묶은 머리, 몸에 붙는 옷, 몸에서 뗀 팔, 맨발로 선 정면" className="w-[38%] shrink-0 self-start" />
          <ol className="space-y-3">
            {RULES.map(([title, text]) => (
              <li key={title}>
                <p className="text-[14px] font-semibold">{title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[#555555]">{text}</p>
              </li>
            ))}
          </ol>
        </div>

        <h3 className={h3}>한 사람당 3장 찍어요</h3>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[['front', '정면'], ['side-left', '옆모습'], ['side-right', '반대쪽 옆모습']].map(([name, label]) => (
            <figure key={name} className="bg-[#F7F7F7] px-2 pb-3 pt-4">
              <img src={src(name)} alt="" className="mx-auto h-[150px]" />
              <figcaption className="mt-2.5 text-[13px] font-semibold">{label}</figcaption>
            </figure>
          ))}
        </div>

        <h3 className={h3}>이렇게 찍으면 결과가 틀어져요</h3>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {WRONG.map(([name, title, text]) => (
            <figure key={name} className="relative bg-[#F7F7F7]">
              <img src={src(name)} alt="" className="w-full" />
              <span aria-hidden="true" className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#D93025] text-white"><X className="h-4 w-4" strokeWidth={3} /></span>
              <figcaption className="px-3 pb-3 pt-2.5">
                <p className="text-[13px] font-semibold">{title}</p>
                <p className="mt-0.5 text-[12px] text-[#555555]">{text}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        {/* eslint-enable @next/next/no-img-element */}

        <p className="mt-8 text-[13px] leading-relaxed text-[#555555]">찍기 전에 고객에게 동의를 받아 주세요. 휴대폰 카메라로 따로 찍은 사진은 앨범에 남으니, 상담이 끝나면 지워 주세요.</p>
      </div>
    </div>,
    document.body,
  );
}
