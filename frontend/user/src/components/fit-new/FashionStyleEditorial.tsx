'use client';

import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import { FEMALE_FASHION_STYLES, MALE_FASHION_STYLES } from '@/data/fashion-styles';
import type { FashionStyle } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 2단계 '선호하는 패션 키워드' — 1WAY 신규 톤 / 오늘의 키워드(시안 A)와 같은 결 (2026-12-12).
//
//   기존 FashionStyleStep · FitFashionStyleCard 는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 담는 값(FashionStyle.selected)과 사진은 기존과 같다.
//
//   사진 아래 이름은 가운데 정렬: 번호 위 · 동그라미(고르면 검정 점) + 이름 아래,
//   고른 사진은 가는 검정 테두리. 검정 네모 체크는 쓰지 않는다.
// ─────────────────────────────────────────────────────────────────────────

interface Props {
  data: FashionStyle;
  gender: 'female' | 'male';
  onChange: (data: FashionStyle) => void;
  onNext: () => void;
  onBack: () => void;
}

export function FashionStyleEditorial({ data, gender, onChange, onNext, onBack }: Props) {
  const styles = gender === 'male' ? MALE_FASHION_STYLES : FEMALE_FASHION_STYLES;
  const keys = Object.keys(styles);

  const toggle = (style: string) =>
    onChange({
      selected: data.selected.includes(style)
        ? data.selected.filter((s) => s !== style)
        : [...data.selected, style],
    });

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 · 설명 — 1WAY 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Fashion Style</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            선호하는 패션 키워드
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            마음에 드는 스타일을 자유롭게 골라주세요. 여러 개 고를 수 있어요.
          </p>
        </motion.div>

        {/* 머리줄 — 검정 선, 고른 개수 */}
        <div className="flex items-baseline justify-between pb-3 border-b border-[#111111] mb-8">
          <span className="text-xs tracking-[0.15em] text-[#777777]">STYLE · {keys.length}</span>
          <span className="text-xs text-[#999999]">
            {data.selected.length > 0 ? `${data.selected.length}개 선택` : '복수 선택'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-9">
          {keys.map((style, i) => {
            const on = data.selected.includes(style);
            return (
              <motion.button
                key={style}
                type="button"
                onClick={() => toggle(style)}
                aria-pressed={on}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 + i * 0.04, duration: 0.5 }}
                className="group text-left"
              >
                {/* 사진 — 고르면 가는 검정 테두리. 안 고르면 테두리 자리만 비워 둬 줄이 흔들리지 않게 */}
                <div
                  className={
                    'p-1 rounded-lg border transition-colors duration-200 ' +
                    (on ? 'border-[#111111]' : 'border-transparent group-hover:border-[#E5E5E5]')
                  }
                >
                  <StylePhotos title={style} images={styles[style]} />
                </div>

                {/* 이름 — 가운데 정렬. 1WAY 촬영 화면 아래 '01 / 정면' 처럼 번호 위 · 이름 아래,
                    이름 앞 동그라미(고르면 검정 점)는 오늘의 키워드 목록과 같은 표시 */}
                <div className="flex flex-col items-center pt-3 pb-1 text-center">
                  <span className="text-[11px] tracking-[0.15em] text-[#AAAAAA]">{String(i + 1).padStart(2, '0')}</span>
                  <span className="mt-1.5 inline-flex items-center gap-2">
                    <span
                      aria-hidden
                      className={
                        'relative flex-none w-[16px] h-[16px] rounded-full border transition-colors duration-200 ' +
                        (on ? 'border-[#111111]' : 'border-[#D5D5D2] group-hover:border-[#111111]')
                      }
                    >
                      {on && <span className="absolute inset-[3.5px] rounded-full bg-[#111111]" />}
                    </span>
                    <span
                      className={
                        'text-[15px] tracking-[-0.01em] transition-colors duration-200 ' +
                        (on ? 'text-[#111111] font-semibold' : 'text-[#888888] group-hover:text-[#111111]')
                      }
                    >
                      {style}
                    </span>
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <NavigationButtons onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}

/** 사진 1·2·3장 배치 — 기존 카드와 같은 나눔(1장 통째 / 2장 좌우 / 3장 위1·아래2), 3:4 */
function StylePhotos({ title, images }: { title: string; images: string[] }) {
  const img = (src: string, idx: number, extra = '') => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={idx}
      src={src}
      alt={`${title} ${idx + 1}`}
      className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${extra}`}
      onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
    />
  );
  const frame = 'aspect-[3/4] overflow-hidden rounded-[5px] bg-[#F5F5F3]';

  if (images.length >= 3) {
    return (
      <div className={`grid grid-rows-2 gap-0.5 ${frame}`}>
        <div className="overflow-hidden">{img(images[0], 0)}</div>
        <div className="grid grid-cols-2 gap-0.5 overflow-hidden">
          {img(images[1], 1)}
          {img(images[2], 2)}
        </div>
      </div>
    );
  }
  return (
    <div className={`grid ${images.length === 2 ? 'grid-cols-2' : 'grid-cols-1'} gap-0.5 ${frame}`}>
      {images.map((src, idx) => img(src, idx))}
    </div>
  );
}
