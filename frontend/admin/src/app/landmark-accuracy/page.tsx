'use client';

// 랜드마크 정확도 (로컬 · 운영은 관리자 본인 계정만) — '랜드마크 정답'에서 고친 점과 MediaPipe 가 찍은 점을 비교해
// 어느 점이 · 어느 쪽으로 · 얼마나 자주 틀리는지 보여 주고, 늘 같은 쪽으로 틀리는 점은 보정값을 제안한다.
// 채점은 브라우저에서 한다 — 정답 화면과 같은 모델로 사진마다 점을 다시 찍어 비교 (서버는 정답 · 사진만 준다).
// 보정값은 내려받기만 한다. 실제 측정에 적용하는 것은 따로 (lib/face-measure).

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import AdminHeader from '@/components/AdminHeader';
import LocalOnlyNotice from '@/components/LocalOnlyNotice';
import { useIsOwner } from '@/lib/localOnly';
import { getAdminToken } from '@/utils/auth';
import { detectLandmarksFromUrl } from '@/lib/face-measure/browser';
import { POINT_BY_ID, STEPS, TRUTH_POINTS, seedPosition } from '@/lib/landmark-truth/points';
import {
  MISS_PCT,
  MIN_PHOTOS_FOR_FIX,
  buildAccuracyReport,
  correctionJson,
  type AccuracyReport,
  type PhotoSample,
  type PointStat,
  type XY,
} from '@/lib/landmark-truth/accuracy';
import { exportTruth, fetchTruthPhotoBlob, type TruthExportItem } from '@/utils/landmark-truth-api';

const STEP_OF: Record<string, string> = {};
for (const st of STEPS) for (const id of st.points) STEP_OF[id] ??= st.title;

function pointName(id: string): string {
  const short = POINT_BY_ID[id]?.short ?? id;
  if (id.endsWith('_l')) return `${short} (사진 왼쪽)`;
  if (id.endsWith('_r')) return `${short} (사진 오른쪽)`;
  return short;
}

/** 운영 상담 사진(prod_YYMMDD_…)은 촬영일을 붙인다 — 정답 화면과 같은 규칙 */
function photoLabel(name: string, i: number): string {
  const m = /^prod_(\d{2})(\d{2})(\d{2})_/.exec(name);
  return m ? `사진 ${i + 1} · ${m[2]}.${m[3]}` : `사진 ${i + 1}`;
}

const f1 = (v: number) => v.toFixed(1);

/** 치우침을 말로 — "정답이 자동 위치보다 아래로 3.1 · 왼쪽으로 0.4" */
function biasText([dx, dy]: XY): string {
  const parts: string[] = [];
  if (Math.abs(dy) >= 0.3) parts.push(`${dy > 0 ? '아래로' : '위로'} ${f1(Math.abs(dy))}`);
  if (Math.abs(dx) >= 0.3) parts.push(`${dx > 0 ? '오른쪽으로' : '왼쪽으로'} ${f1(Math.abs(dx))}`);
  return parts.length ? parts.join(' · ') : '치우침 거의 없음';
}

export default function LandmarkAccuracyPage() {
  const owner = useIsOwner();
  if (owner === null) return null; // 운영: 토큰 확인 전
  return owner ? <LandmarkAccuracy /> : <LocalOnlyNotice owner />;
}

function LandmarkAccuracy() {
  const router = useRouter();
  const [items, setItems] = useState<TruthExportItem[] | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number } | null>(null);
  const [report, setReport] = useState<AccuracyReport | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!getAdminToken()) {
      router.push('/login');
      return;
    }
    exportTruth()
      .then(setItems)
      .catch((e) => {
        toast.error(e instanceof Error ? e.message : '정답을 불러오지 못했습니다');
        setItems([]);
      });
    return () => {
      cancelRef.current = true;
    };
  }, [router]);

  const run = useCallback(async () => {
    if (!items?.length) return;
    cancelRef.current = false;
    setReport(null);
    const samples: PhotoSample[] = [];
    let failed = 0;
    setProgress({ done: 0, total: items.length, failed: 0 });
    for (let i = 0; i < items.length; i++) {
      if (cancelRef.current) return;
      const it = items[i];
      let url: string | null = null;
      try {
        url = URL.createObjectURL(await fetchTruthPhotoBlob(it.name));
        const { landmarks } = await detectLandmarksFromUrl(url);
        if (!landmarks) throw new Error('얼굴을 못 찾음');
        const auto: Record<string, XY> = {};
        for (const p of TRUTH_POINTS) {
          auto[p.id] = p.mp !== null ? [landmarks[p.mp].x, landmarks[p.mp].y] : seedPosition(p.id, landmarks);
        }
        samples.push({ name: it.name, width: it.imageWidth, height: it.imageHeight, truth: it.points, auto });
      } catch {
        failed += 1;
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
      setProgress({ done: i + 1, total: items.length, failed });
    }
    setNames(items.map((i) => i.name));
    setReport(buildAccuracyReport(samples));
  }, [items]);

  const download = useCallback(() => {
    if (!report) return;
    const data = correctionJson(report);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `landmark-correction-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`보정값 ${Object.keys(data.points).length}개를 내려받았습니다`);
  }, [report]);

  const running = !!progress && progress.done < progress.total;
  const recommended = report?.points.filter((p) => p.recommend) ?? [];

  return (
    <div className="min-h-screen bg-white">
      <AdminHeader currentPath="/landmark-accuracy" />

      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-lg font-medium text-[#111111]">랜드마크 정확도</h1>
            <p className="text-xs text-[#999999] mt-1">
              &lsquo;랜드마크 정답&rsquo;에서 고친 점과 자동으로 찍힌 점을 비교합니다. 정답 {items?.length ?? '…'}장
            </p>
          </div>
          <div className="flex items-center gap-2">
            {report && (
              <button
                onClick={download}
                disabled={!recommended.length}
                className="rounded-full border border-[#E5E5E5] px-4 py-1.5 text-xs text-[#555555] hover:border-[#111111] disabled:opacity-40"
                title={recommended.length ? '' : '추천할 보정이 없습니다'}
              >
                보정값 내려받기 ({recommended.length})
              </button>
            )}
            <button
              onClick={run}
              disabled={running || !items?.length}
              className="rounded-full bg-[#111111] px-5 py-1.5 text-xs text-white disabled:opacity-40"
            >
              {running ? '채점 중…' : report ? '다시 채점' : '채점 시작'}
            </button>
          </div>
        </div>

        <div className="border border-[#E5E5E5] p-5 mb-8 text-xs text-[#555555] leading-relaxed">
          <p>
            <b className="font-medium text-[#111111]">오차 %</b> = 두 눈꼬리 사이 거리를 100으로 놓았을 때 어긋난
            정도입니다. 예) 3% = 두 눈꼬리 사이 거리의 3%만큼 어긋남. {MISS_PCT}%를 넘으면 &lsquo;틀림&rsquo;으로 셉니다.
          </p>
          <p className="mt-1">
            <b className="font-medium text-[#111111]">치우침</b> = 늘 같은 쪽으로 틀리는 정도. 치우침이 크면 그만큼
            옮겨 주는 것(보정)으로 오차를 줄일 수 있습니다. 보정 효과는 그 사진을 뺀 나머지 사진으로 구한 값으로 잽니다.
          </p>
        </div>

        {items && items.length === 0 && (
          <p className="text-sm text-[#999999]">
            아직 정답이 없습니다. &lsquo;랜드마크 정답&rsquo; 메뉴에서 사진마다 점을 고쳐 저장하면 여기서 채점할 수 있습니다.
          </p>
        )}

        {progress && running && (
          <div className="mb-8">
            <div className="h-1 bg-[#F4F4F4] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#111111] transition-all"
                style={{ width: `${(progress.done / progress.total) * 100}%` }}
              />
            </div>
            <p className="text-[11px] text-[#999999] mt-2 tabular-nums">
              사진에서 점 다시 찍는 중 {progress.done} / {progress.total}
            </p>
          </div>
        )}

        {report && <Report report={report} failed={progress?.failed ?? 0} names={names} />}
      </main>
    </div>
  );
}

/** 이보다 작게 틀리는 점은 처음에 접어 둔다 (%) */
const QUIET_PCT = 1;

function Report({ report, failed, names }: { report: AccuracyReport; failed: number; names: string[] }) {
  const [showAll, setShowAll] = useState(false);
  const rows = report.points.filter((p) => p.n > 0).sort((a, b) => b.meanErr - a.meanErr);
  const loud = rows.filter((p) => p.recommend || p.meanErr >= QUIET_PCT || p.missRate > 0);
  const shown = showAll ? rows : loud;
  const maxErr = Math.max(1, ...rows.map((p) => p.meanErr));
  const maxStep = Math.max(1, ...report.steps.map((s) => s.meanErr));
  const fixedCount = report.points.filter((p) => p.recommend).length;

  if (report.photos === 0) {
    return <p className="text-sm text-[#999999]">비교할 수 있는 사진이 없습니다 (얼굴을 못 찾음 {failed}장).</p>;
  }

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile label="채점한 사진" value={`${report.photos}장`} sub={failed ? `얼굴 못 찾음 ${failed}장 제외` : undefined} />
        <Tile label="평균 오차" value={`${f1(report.meanErr)}%`} />
        <Tile label={`틀린 점 비율 (${MISS_PCT}% 넘게)`} value={`${Math.round(report.missRate * 100)}%`} />
        <Tile
          label={`보정하면 (${fixedCount}개 점)`}
          value={`${f1(report.fixedMeanErr)}%`}
          sub={
            report.meanErr > 0
              ? `평균 오차 ${Math.round((1 - report.fixedMeanErr / report.meanErr) * 100)}% 줄어듦`
              : undefined
          }
        />
      </div>

      <section>
        <h2 className="text-sm font-medium text-[#111111] tracking-wide mb-4">부위별 평균 오차</h2>
        <ul className="space-y-2">
          {report.steps.map((s) => (
            <li key={s.id} className="grid grid-cols-[96px_1fr_56px] items-center gap-3 text-xs" title={`${s.title} · ${f1(s.meanErr)}%`}>
              <span className="text-[#555555]">{s.title}</span>
              <span className="h-3 bg-[#F4F4F4] rounded-r-[4px]">
                <span
                  className="block h-full bg-[#111111] rounded-r-[4px]"
                  style={{ width: `${(s.meanErr / maxStep) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums text-[#111111]">{f1(s.meanErr)}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-sm font-medium text-[#111111] tracking-wide">점별 결과</h2>
          <p className="text-[11px] text-[#999999] mt-1">
            많이 틀리는 순. 화살표 = 정답이 자동 위치보다 있는 쪽. 보정 추천 = 사진 {MIN_PHOTOS_FOR_FIX}장 이상이고, 보정하면
            오차가 20% 넘게 줄어드는 점.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="text-[#999999]">
                {['부위', '점', '사진', '평균 오차', '틀림', '치우침', '보정하면', ''].map((h, i) => (
                  <th key={i} className={`font-normal p-2.5 border-b border-[#E5E5E5] ${i >= 2 ? 'text-right' : 'text-left'}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <PointRow key={p.id} p={p} maxErr={maxErr} />
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > loud.length && (
          <button
            onClick={() => setShowAll((v) => !v)}
            className="mt-3 rounded-full border border-[#E5E5E5] px-4 py-1.5 text-xs text-[#555555] hover:border-[#111111]"
          >
            {showAll
              ? '잘 맞는 점 접기'
              : `잘 맞는 점 ${rows.length - loud.length}개 더 보기 (평균 오차 ${QUIET_PCT}% 미만)`}
          </button>
        )}
      </section>

      <section>
        <h2 className="text-sm font-medium text-[#111111] tracking-wide mb-1">오차가 큰 사진</h2>
        <p className="text-[11px] text-[#999999] mb-4">
          조명 · 각도 · 앞머리 때문일 수 있습니다. &lsquo;랜드마크 정답&rsquo;에서 같은 번호의 사진을 열어 확인해 보세요.
        </p>
        <ul className="border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
          {report.worstPhotos.map((ph) => (
            <li key={ph.name} className="flex items-center justify-between px-5 py-3 text-xs">
              <span className="text-[#111111]">{photoLabel(ph.name, names.indexOf(ph.name))}</span>
              <span className="text-[#555555] tabular-nums">
                평균 {f1(ph.meanErr)}% · 가장 큰 곳 {pointName(ph.worstPoint)} {f1(ph.worstErr)}%
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border border-[#E5E5E5] p-6">
      <p className="text-3xl font-light text-[#111111] mb-1 tabular-nums">{value}</p>
      <p className="text-xs text-[#999999]">{label}</p>
      {sub && <p className="text-[11px] text-[#555555] mt-1">{sub}</p>}
    </div>
  );
}

function PointRow({ p, maxErr }: { p: PointStat; maxErr: number }) {
  const [dx, dy] = p.bias;
  const mag = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <tr className="border-b border-[#E5E5E5]">
      <td className="p-2.5 text-[#999999]">{STEP_OF[p.id] ?? ''}</td>
      <td className="p-2.5 text-[#111111]">
        {pointName(p.id)}
        {POINT_BY_ID[p.id]?.mp === null && <span className="text-[#999999]"> · 추정 위치</span>}
      </td>
      <td className="p-2.5 text-right tabular-nums text-[#555555]">{p.n}</td>
      <td className="p-2.5">
        <div className="flex items-center justify-end gap-2">
          <span className="w-20 h-2 bg-[#F4F4F4] rounded-r-[4px]">
            <span className="block h-full bg-[#111111] rounded-r-[4px]" style={{ width: `${(p.meanErr / maxErr) * 100}%` }} />
          </span>
          <span className="w-10 text-right tabular-nums text-[#111111]">{f1(p.meanErr)}%</span>
        </div>
      </td>
      <td className="p-2.5 text-right tabular-nums text-[#555555]">{Math.round(p.missRate * 100)}%</td>
      <td className="p-2.5">
        <div className="flex items-center justify-end gap-2 text-[#555555]">
          <span>{biasText(p.bias)}</span>
          <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden className="shrink-0">
            {mag >= 0.3 ? (
              <g transform={`rotate(${angle})`}>
                <line x1={-5} y1={0} x2={4} y2={0} stroke="#111111" strokeWidth={1.5} strokeLinecap="round" />
                <path d="M 1 -3 L 5 0 L 1 3" fill="none" stroke="#111111" strokeWidth={1.5} strokeLinecap="round" />
              </g>
            ) : (
              <circle r={2} fill="#BBBBBB" />
            )}
          </svg>
        </div>
      </td>
      <td className="p-2.5 text-right tabular-nums text-[#555555]">{p.fixedErr === null ? '-' : `${f1(p.fixedErr)}%`}</td>
      <td className="p-2.5 text-right">
        {p.recommend && (
          <span className="rounded-full bg-[#111111] text-white px-2.5 py-1 text-[11px] whitespace-nowrap">보정 추천</span>
        )}
      </td>
    </tr>
  );
}
