'use client';

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import type { TodayDesign, NextDirection } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 07단계 'TODAY DESIGN 정리' — 1WAY 신규 코스 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 TodayDesignStep 은 원장님이 쓰는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 담는 값(todayDesign · *Memo · nextDirection)과
//   선택지, 여러 개 고르기, '필수 4개를 골라야 다음' 규칙은 기존과 같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            왼쪽 열에 큰 번호 + 항목(위 검정 선), 오른쪽에 한 줄 목록(고르면 진한 글씨 + 검정 점),
//            각 항목 아래 메모 칸, 자동 문장은 옅은 회색 상자,
//            NEXT DIRECTION 도 같은 번호 칸으로, 아래 '이전 / 다음 →' 버튼(NavigationButtons).
// ─────────────────────────────────────────────────────────────────────────

const LENGTH_OPTIONS = ['숏', '단발', '미디움', '롱'];
const BANGS_OPTIONS = ['없음', '시스루', '풀뱅', '사이드뱅', '스틱뱅', '처피뱅', '남자'];
const CURL_OPTIONS = ['스트레이트', 'C컬', 'S컬', 'CS컬', '웨이브'];
const COLOR_OPTIONS = ['톤다운', '톤업', '뿌리', '탈색', '현재 상태 유지'];

const NEXT_LENGTH_OPTIONS = ['롱', '미디움', '단발', '숏'];
const NEXT_COLOR_OPTIONS = ['톤업', '톤다운', '탈색', '특수컬러'];
const NEXT_OTHER_OPTIONS = ['앞머리 디자인 변경', '펌 / 볼륨 추가', '손상도 회복 후 디자인 확장', '이미지 변화 컨설팅'];

const HIGH_DAMAGE = ['중손상', '강손상', '극손상', '초극손상'];

interface Props {
  todayDesign: TodayDesign;
  nextDirection: NextDirection;
  clientName: string;
  imageType: string;
  damageLevel: string;
  onTodayDesignChange: (data: TodayDesign) => void;
  onNextDirectionChange: (data: NextDirection) => void;
  onNext: () => void;
  onBack: () => void;
}

export function TodayDesignEditorial({
  todayDesign, nextDirection, clientName, imageType, damageLevel,
  onTodayDesignChange, onNextDirectionChange, onNext, onBack,
}: Props) {
  // 기존과 같은 규칙 — 길이 · 앞머리 · 컬/질감 · 컬러를 하나씩은 골라야 다음으로
  const isValid = todayDesign.length.length > 0 && todayDesign.bangs.length > 0 &&
    todayDesign.curlTexture.length > 0 && todayDesign.color.length > 0;
  const isHighDamage = HIGH_DAMAGE.includes(damageLevel);
  const nextCount = nextDirection.lengthChange.length + nextDirection.colorChange.length + nextDirection.others.length;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 · 설명 — 1WAY 화면과 같은 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Today Design</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            오늘의 디자인
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            오늘의 디자인 요소를 정리해주세요. 여러 개 고를 수 있어요.
          </p>
        </motion.div>

        {/* 01–04 오늘 디자인 (필수) */}
        <div>
          <Section no="01" title="길이" sub={requiredSub(todayDesign.length.length)} delay={0.1}>
            <OptionList
              options={LENGTH_OPTIONS}
              selected={todayDesign.length}
              onChange={(v) => onTodayDesignChange({ ...todayDesign, length: v })}
            />
            <MemoInput value={todayDesign.lengthMemo} onChange={(m) => onTodayDesignChange({ ...todayDesign, lengthMemo: m })} />
          </Section>
          <Section no="02" title="앞머리" sub={requiredSub(todayDesign.bangs.length)} delay={0.16}>
            <OptionList
              options={BANGS_OPTIONS}
              selected={todayDesign.bangs}
              onChange={(v) => onTodayDesignChange({ ...todayDesign, bangs: v })}
            />
            <MemoInput value={todayDesign.bangsMemo} onChange={(m) => onTodayDesignChange({ ...todayDesign, bangsMemo: m })} />
          </Section>
          <Section no="03" title="컬 · 질감" sub={requiredSub(todayDesign.curlTexture.length)} delay={0.22}>
            <OptionList
              options={CURL_OPTIONS}
              selected={todayDesign.curlTexture}
              onChange={(v) => onTodayDesignChange({ ...todayDesign, curlTexture: v })}
            />
            <MemoInput value={todayDesign.curlTextureMemo} onChange={(m) => onTodayDesignChange({ ...todayDesign, curlTextureMemo: m })} />
          </Section>
          <Section no="04" title="컬러" sub={requiredSub(todayDesign.color.length)} delay={0.28}>
            <OptionList
              options={COLOR_OPTIONS}
              selected={todayDesign.color}
              onChange={(v) => onTodayDesignChange({ ...todayDesign, color: v })}
            />
            <MemoInput value={todayDesign.colorMemo} onChange={(m) => onTodayDesignChange({ ...todayDesign, colorMemo: m })} />
          </Section>
        </div>

        {/* 자동 문장 — 옅은 회색 상자, 핵심 단어만 진하게 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.34, duration: 0.5 }}
          className="mt-10 mb-16 rounded-lg bg-[#FAFAFA] px-5 py-4 text-[13px] text-[#555555] leading-[170%]"
        >
          <p>
            오늘 디자인은 <strong className="font-semibold text-[#111111]">{imageType.toUpperCase()}</strong> 인상과
            현재 얼굴과 모질 컨디션을 기준으로 <strong className="font-semibold text-[#111111]">{clientName}</strong>님께
            가장 어울리는 방향으로 제안되었습니다.
          </p>
          {isHighDamage && (
            <p className="mt-2">
              모발 컨디션을 고려해 과한 디자인 요소는 배제하고 회복을 우선한 방향으로 조율했습니다.
            </p>
          )}
        </motion.div>

        {/* 05 NEXT DIRECTION (선택) */}
        <div>
          <Section
            no="05"
            title={'Next Direction\n다음 디자인 방향'}
            sub={nextCount > 0 ? `선택 · ${nextCount}개 선택` : '선택 · 복수 선택'}
            delay={0.4}
          >
            <SubLabel first>길이 변화</SubLabel>
            <OptionList
              options={NEXT_LENGTH_OPTIONS}
              selected={nextDirection.lengthChange}
              onChange={(v) => onNextDirectionChange({ ...nextDirection, lengthChange: v })}
            />
            <SubLabel>컬러 변화</SubLabel>
            <OptionList
              options={NEXT_COLOR_OPTIONS}
              selected={nextDirection.colorChange}
              onChange={(v) => onNextDirectionChange({ ...nextDirection, colorChange: v })}
            />
            <SubLabel>그 밖의 방향</SubLabel>
            <OptionList
              options={NEXT_OTHER_OPTIONS}
              selected={nextDirection.others}
              onChange={(v) => onNextDirectionChange({ ...nextDirection, others: v })}
            />
          </Section>
        </div>

        <NavigationButtons onBack={onBack} onNext={onNext} nextDisabled={!isValid} />
      </div>
    </div>
  );
}

function requiredSub(count: number) {
  return count > 0 ? `필수 · ${count}개 선택` : '필수 · 1개 이상 선택';
}

interface SectionProps {
  no: string;
  title: string;
  sub: string;
  delay: number;
  children: ReactNode;
}

function Section({ no, title, sub, delay, children }: SectionProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-x-8 gap-y-4 py-7 border-t border-[#111111] last:border-b"
    >
      {/* 왼쪽 열 — 큰 가는 번호 · 항목 · 필수/고른 개수 */}
      <div>
        <span className="block text-[36px] font-extralight leading-none tracking-[-0.02em] text-[#111111]">{no}</span>
        <h2 className="mt-3 text-[16px] font-semibold text-[#111111] tracking-[-0.01em] leading-snug break-keep whitespace-pre-line">{title}</h2>
        <p className="mt-1.5 text-xs text-[#999999]">{sub}</p>
      </div>
      <div>{children}</div>
    </motion.section>
  );
}

function SubLabel({ children, first }: { children: ReactNode; first?: boolean }) {
  return <p className={'text-xs tracking-[0.05em] text-[#777777] ' + (first ? 'mb-1' : 'mt-6 mb-1')}>{children}</p>;
}

interface OptionListProps {
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

// 한 줄 목록 — 칸 테두리 없이 가는 밑줄, 오른쪽 동그라미(고르면 검정 점). 여러 개 고르기(누르면 넣고/빼기)
function OptionList({ options, selected, onChange }: OptionListProps) {
  const toggle = (opt: string) =>
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
      {options.map((opt) => {
        const on = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            aria-pressed={on}
            className={
              'group flex items-center justify-between gap-2 h-[48px] border-b border-[#F0F0EE] text-left text-[14px] tracking-[-0.02em] transition-colors duration-200 ' +
              (on ? 'text-[#111111] font-semibold' : 'text-[#888888] hover:text-[#111111]')
            }
          >
            <span>{opt}</span>
            <span
              aria-hidden
              className={
                'relative flex-none w-[18px] h-[18px] rounded-full border transition-colors duration-200 ' +
                (on ? 'border-[#111111]' : 'border-[#BBBBBB] group-hover:border-[#111111]')
              }
            >
              {on && <span className="absolute inset-[4px] rounded-full bg-[#111111]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// 세부사항 메모 — 항목마다 한 줄 입력 칸
function MemoInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="세부사항 메모 (디자인 디테일)"
      aria-label="세부사항 메모"
      className="mt-3 w-full h-11 px-4 rounded-lg border border-[#E5E5E5] text-sm text-[#111111] placeholder:text-[#999999] focus:outline-none focus:border-[#111111]"
    />
  );
}
