import { motion } from 'motion/react';
import { Download, Share2, PenLine, Check } from 'lucide-react';
import { CHAPTERS } from './PremiumReportV2';
import reportCover from '@/assets/guide/report-cover.webp';

interface CompletionPageProps {
  onDownloadPDF: () => void;
  onShareLink: () => void;
  onGoHome: () => void;
  /** 다음 방향 화면으로 돌아가 고친다 (시술 후 사진 추가 등). 없으면 버튼을 그리지 않는다 */
  onEdit?: () => void;
  /** 화면에 쓸 코스 이름. 시안이 '3WAY' 로 박아둬서 1WAY 에도 3WAY 라고 떴다. */
  courseLabel?: string;
  /** 표지 사진 위에 쓰는 고객 이름 */
  customerName?: string;
  /** 방문 날짜 (예: '2026. 12. 20.'). 없으면 오늘 */
  visitDate?: string;
  /** 리포트에 들어간 장 목록 (reportChaptersOf). 없으면 기본 4장 */
  chapters?: typeof CHAPTERS;
  /** 남자 고객이면 리포트 표지와 같은 남자 사진을 쓴다 (안 넘기면 여자 사진) */
  isMale?: boolean;
}

const COVER_IMAGE = reportCover.src;
const MALE_COVER_IMAGE = '/new/male/report-cover.jpg';

const INK = '#111111';
const BODY = '#555555';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const SOFT = '#F0F0F0';

const fade = (delay: number) => ({
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { delay, duration: 0.8 },
});

/**
 * 6. 완료 화면 — 시안 C′ (2026-12-10)
 * 위: 가운데 머리말(✓ · 리포트가 완성됐어요 · BE yourself)
 * 아래: 왼쪽 표지 사진(원래 비율, 안 잘림) + 오른쪽 목차(장마다 담긴 항목) · 버튼.
 * 목차는 리포트 표지와 같은 장 목록(chapters)을 쓴다 — 리포트와 내용이 갈라지면 안 된다.
 */
export function CompletionPage({ onDownloadPDF, onShareLink, onGoHome, onEdit, courseLabel = '1WAY', customerName, visitDate, chapters = CHAPTERS, isMale = false }: CompletionPageProps) {
  const dateLabel = ((visitDate || new Date().toLocaleDateString('ko-KR')).match(/\d+/g) ?? [])
    .map((n) => n.padStart(2, '0'))
    .join('.');

  return (
    <div className="min-h-screen bg-white px-5 sm:px-10 pt-14 pb-20">
      <div className="max-w-[920px] mx-auto">
        {/* 머리말 */}
        <motion.div {...fade(0.1)} className="text-center">
          <div
            className="mx-auto mb-5 flex items-center justify-center rounded-full"
            style={{ width: 44, height: 44, border: `1px solid ${INK}` }}
          >
            <Check className="w-5 h-5" strokeWidth={1.5} color={INK} />
          </div>
          <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: MUTE }}>Report Complete</p>
          <h1 className="text-[26px] sm:text-[28px] mt-2 tracking-[-0.02em]" style={{ color: INK, fontWeight: 600 }}>
            리포트가 완성됐어요
          </h1>
          <div className="mx-auto my-4" style={{ width: 40, height: 1, background: INK }} />
          <p className="text-[22px]" style={{ color: INK, fontWeight: 200 }}>&apos;BE yourself&apos;</p>
          <p className="text-[13px] leading-[1.8] mt-2" style={{ color: BODY }}>
            오늘의 분석부터 원하는 이미지, 세부 디자인,
            <br />
            앞으로의 관리 주기까지 하나의 리포트로 담았어요
          </p>
        </motion.div>

        {/* 표지 + 목차 */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-[minmax(0,420px)_1fr] gap-8 sm:gap-11 items-stretch">
          <motion.div {...fade(0.3)} className="relative self-start w-full overflow-hidden rounded-[4px] bg-[#F7F7F7]" style={{ aspectRatio: '806 / 1036' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={isMale ? MALE_COVER_IMAGE : COVER_IMAGE} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: 'center top' }} />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,.6), transparent 55%)' }} />
            <div className="absolute left-[18px] right-[18px] bottom-[18px] text-white">
              <p className="text-[9px] tracking-[0.2em] opacity-80">PERSONAL HAIR REPORT</p>
              {customerName && <p className="text-[20px] mt-1.5" style={{ fontWeight: 600 }}>{customerName}</p>}
              <p className="text-[12px] opacity-85">{dateLabel} · {courseLabel}</p>
            </div>
          </motion.div>

          <motion.div {...fade(0.5)} className="flex flex-col">
            <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: MUTE }}>Contents</p>
            <p className="text-[14px] mt-1.5" style={{ color: INK, fontWeight: 600 }}>리포트에 담긴 내용 · 총 {chapters.length}장</p>

            <div className="mt-3.5" style={{ borderTop: `1px solid ${INK}` }}>
              {chapters.map(ch => (
                <div key={ch.num} className="grid grid-cols-[30px_1fr] py-3.5" style={{ borderBottom: `1px solid ${SOFT}` }}>
                  <span className="text-[11px] pt-[3px]" style={{ color: MUTE }}>{ch.num}</span>
                  <div>
                    <div className="flex justify-between items-baseline gap-3">
                      <span className="text-[14.5px]" style={{ color: INK, fontWeight: 600 }}>{ch.ko}</span>
                    </div>
                    <p className="text-[12.5px] leading-[1.6] mt-1" style={{ color: BODY }}>{ch.items.join(' · ')}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 sm:mt-auto pt-0 sm:pt-6 grid grid-cols-2 gap-2.5">
              <button
                onClick={onDownloadPDF}
                className="col-span-2 h-[50px] rounded-[4px] flex items-center justify-center gap-2 text-[14px] text-white transition-colors hover:bg-[#222222]"
                style={{ background: INK, fontWeight: 600 }}
              >
                <Download className="w-4 h-4" strokeWidth={1.8} />
                PDF 다운로드
              </button>
              <button
                onClick={onShareLink}
                className={`${onEdit ? '' : 'col-span-2 '}h-[50px] rounded-[4px] flex items-center justify-center gap-2 text-[14px] bg-white transition-colors hover:bg-[#FAFAFA]`}
                style={{ border: `1px solid ${LINE}`, color: SUB }}
              >
                <Share2 className="w-4 h-4" strokeWidth={1.5} />
                링크 공유
              </button>
              {/* 수정하기 — 시술 후 사진은 상담이 끝난 뒤에 찍으므로 돌아가서 올릴 수 있어야 한다 */}
              {onEdit && (
                <button
                  onClick={onEdit}
                  className="h-[50px] rounded-[4px] flex items-center justify-center gap-2 text-[14px] bg-white transition-colors hover:bg-[#FAFAFA]"
                  style={{ border: `1px solid ${LINE}`, color: SUB }}
                >
                  <PenLine className="w-4 h-4" strokeWidth={1.5} />
                  수정하기
                </button>
              )}
            </div>
            <button
              onClick={onGoHome}
              className="self-start mt-4 text-[12.5px] underline underline-offset-[3px]"
              style={{ color: SUB }}
            >
              홈으로 이동
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
