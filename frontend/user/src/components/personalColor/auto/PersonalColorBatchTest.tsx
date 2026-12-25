'use client';

/**
 * 퍼스널컬러 자동 분석 채점 화면 — 시험용 (/dev/personal-color?step=batch).
 * 디자이너가 드레이핑으로 정한 12톤을 파일 이름에 붙인 사진(예: 여름뮤트_001.jpg)을 여러 장 넣으면
 * 한 장씩 자동 분석해서, 디자이너 판정과 몇 % 맞는지 계산한다.
 * 사진은 브라우저 안에서만 읽고 어디에도 보내지 않는다.
 * 사진 모으는 법: docs/personal-color-test-data-guide.md
 * 전문가 여러 명 판정(?step=expert에서 받은 CSV)을 넣으면 파일 이름 대신 다수결을 정답으로 쓰고,
 * 전문가끼리 일치율과 '분석기 vs 전문가' 일치율을 나란히 보여 준다.
 * '지금 방식'과 '피부+눈동자만'(머리·눈썹·입술 제외) 결과도 나란히 채점한다.
 */

import { useRef, useState } from 'react';
import { TONES, type ToneKey } from '@/components/personalColor/tones';
import { analyzeSkinEye, scoreTones, DEFAULT_WHITE_MODE, type WhiteMode } from '@/lib/personal-color/analyze';
import { analyzeFacePhoto } from './analyzeFacePhoto';
import { axesFromPairs, isUnclear, PAIRS, type Answer, type Answers } from './PairDraping';
import { loadTestFaces, TEST_FACE_DIR } from './PersonalColorExpertLabel';
import { TONE_DRAPES } from './pccs';

type Season = 'spring' | 'summer' | 'autumn' | 'winter';
const SEASON_KO: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const WARM: Season[] = ['spring', 'autumn'];

const toneKo = (k: ToneKey) => TONES.find((t) => t.key === k)!.subtitle.split(' · ')[0];
const seasonOf = (k: ToneKey) => k.split('-')[0] as Season;

const norm = (s: string) =>
  s.normalize('NFC').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[\s_\-()[\].0-9]/g, '').replace(/[웜쿨]/g, '');

/** 파일 이름에서 정답 읽기 — 12톤이 있으면 12톤, 계절만 있으면 계절만 */
export function labelFromName(name: string): { tone: ToneKey | null; season: Season | null } {
  const n = norm(name);
  const names = TONES.flatMap((t) => [
    { k: t.key, s: norm(toneKo(t.key)) },
    { k: t.key, s: norm(t.key) },
    { k: t.key, s: norm(t.name) },
  ]).sort((a, b) => b.s.length - a.s.length);
  const hit = names.find((x) => n.includes(x.s));
  if (hit) return { tone: hit.k, season: seasonOf(hit.k) };
  const s = SEASONS.find((x) => n.includes(norm(SEASON_KO[x])) || n.includes(x) || (x === 'autumn' && n.includes('fall')));
  return { tone: null, season: s ?? null };
}

type Metal = 'gold' | 'silver';
type Label = { tone: ToneKey | null; season: Season | null; metal?: Metal | null };
interface Expert {
  name: string;
  labels: Record<string, Label>;
}

/** 전문가판정_*.csv (파일,전문가,골드실버,계절,12톤) 읽기 — 열 이름으로 찾아서 골드실버가 없어도 된다 */
function parseExpertCsv(text: string, fallbackName: string): Expert {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const head = lines[0].split(',').map((h) => h.trim());
  const col = (h: string) => head.indexOf(h);
  const [cf, ce, ct, cs] = [col('파일'), col('전문가'), col('12톤'), col('계절')];
  const cm = col('골드실버');
  const labels: Record<string, Label> = {};
  let name = fallbackName;
  for (const line of lines.slice(1)) {
    const c = line.split(',').map((x) => x.trim());
    if (!c[cf]) continue;
    if (ce >= 0 && c[ce]) name = c[ce];
    const tone = ct >= 0 && c[ct] ? labelFromName(c[ct]).tone : null;
    const seasonCell = cs >= 0 ? c[cs] : '';
    if (!tone && !seasonCell) continue; // 아직 판정 안 함
    const metal: Metal | null = cm >= 0 && c[cm] === '골드' ? 'gold' : cm >= 0 && c[cm] === '실버' ? 'silver' : null;
    labels[c[cf]] = { tone, season: tone ? seasonOf(tone) : labelFromName(seasonCell).season, metal };
  }
  return { name, labels };
}

/**
 * 링크 판정 페이지(public/personal-color/expert-link)에서 복사해 온 결과 읽기 — 여러 명 것을 한꺼번에 붙여도 된다.
 * 모양: 퍼컬판정1[이름] + 얼굴마다 2글자 (골드실버 G/S/N, 판정 a~l = 12톤 · P/U/A/W = 계절 · X = 모름, 0 = 안 함)
 */
export function parseExpertText(text: string): Expert[] {
  return parseCodes(text, '퍼컬판정1', (i) => i + 1);
}

/** "10장 다시 판정" 얼굴 번호 — 링크 페이지의 RE 순서와 같아야 한다 */
const RETEST_FACES = [20, 28, 25, 14, 31, 38, 9, 47, 45, 1];
export function parseRetestText(text: string): Expert[] {
  return parseCodes(text, '퍼컬재판정1', (i) => RETEST_FACES[i]);
}

interface StepExpert extends Expert {
  answers: Record<string, Answers>;
}
/**
 * '순서대로 판정' 링크(public/personal-color/step-link) 결과 읽기.
 * 모양: 퍼컬순서1[이름] + 얼굴마다 번호 2자리와 답 8글자 (a·b = 고른 색, s = 비슷함, 0 = 안 함)
 */
export function parseStepText(text: string): StepExpert[] {
  const word: Record<string, Answer | undefined> = { a: 'a', b: 'b', s: 'same' };
  return [...text.matchAll(/퍼컬순서1\[([^\]]+)\]((?:\s*\d{2}[abs0]{8})+)/g)].map(([, name, raw]) => {
    const labels: Record<string, Label> = {};
    const answers: Record<string, Answers> = {};
    for (const [, no, code] of raw.matchAll(/(\d{2})([abs0]{8})/g)) {
      if (code.includes('0')) continue; // 8가지를 다 고른 얼굴만
      const file = `face-0${no}.jpg`;
      const a: Answers = Object.fromEntries(PAIRS.map((p, i) => [p.id, word[code[i]]]));
      const axes = axesFromPairs(a);
      const tone = isUnclear(axes) ? null : scoreTones(axes)[0].key;
      answers[file] = a;
      labels[file] = { tone, season: tone && seasonOf(tone) };
    }
    return { name, labels, answers };
  });
}

function parseCodes(text: string, head: string, faceNo: (i: number) => number | undefined): Expert[] {
  const seasons: Record<string, Season> = { P: 'spring', U: 'summer', A: 'autumn', W: 'winter' };
  return [...text.matchAll(new RegExp(`${head}\\[([^\\]]+)\\]((?:\\s*[GSN0][a-lPUAWX0])+)`, 'g'))].map(([, name, raw]) => {
    const body = raw.replace(/\s/g, '');
    const labels: Record<string, Label> = {};
    for (let i = 0; i < body.length / 2; i++) {
      const [m, v] = [body[i * 2], body[i * 2 + 1]];
      const no = faceNo(i);
      if (v === '0' || !no) continue; // 아직 판정 안 함
      const tone = TONE_DRAPES['abcdefghijkl'.indexOf(v)]?.key ?? null;
      labels[`face-${String(no).padStart(3, '0')}.jpg`] = { tone, season: tone ? seasonOf(tone) : (seasons[v] ?? null), metal: m === 'G' ? 'gold' : m === 'S' ? 'silver' : null };
    }
    return { name, labels };
  });
}

/** 과반수가 같은 12톤이면 12톤, 아니면 과반수 계절, 그것도 없으면 의견 갈림 */
function majority(votes: Label[]): { label: Label; split: boolean } {
  const n = votes.length;
  const top = <T,>(xs: (T | null)[]) => {
    const m = new Map<T, number>();
    xs.forEach((x) => x && m.set(x, (m.get(x) ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1])[0];
  };
  const t = top(votes.map((v) => v.tone));
  const s = top(votes.map((v) => v.season));
  const tone = t && t[1] > n / 2 ? t[0] : null;
  const season = tone ? seasonOf(tone) : s && s[1] > n / 2 ? s[0] : null;
  return { label: { tone, season }, split: n > 0 && !season };
}

interface Row {
  file: string;
  thumb: string;
  label: { tone: ToneKey | null; season: Season | null };
  status: 'wait' | 'run' | 'ok' | 'fail';
  top?: { key: ToneKey; pct: number }[];
  confident?: boolean;
  /** 분석기의 골드·실버 */
  metal?: Metal;
  /** 피부+눈동자만으로 매긴 결과. 눈동자를 못 찾으면 null */
  eye?: { top: { key: ToneKey; pct: number }[]; metal: Metal } | null;
  votes?: string;
  split?: boolean;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function PersonalColorBatchTest() {
  const [rows, setRows] = useState<Row[]>([]);
  const [mode, setMode] = useState<WhiteMode>(DEFAULT_WHITE_MODE);
  const [running, setRunning] = useState(false);
  const stop = useRef(false);
  const [experts, setExperts] = useState<Expert[]>([]);
  const [retests, setRetests] = useState<Expert[]>([]);
  const [stepExperts, setStepExperts] = useState<StepExpert[]>([]);
  const [pasted, setPasted] = useState('');
  const [pasteMsg, setPasteMsg] = useState('');

  const addPasted = () => {
    const list = parseExpertText(pasted);
    const again = parseRetestText(pasted);
    const byStep = parseStepText(pasted);
    if (!list.length && !again.length && !byStep.length) return setPasteMsg('판정 결과를 못 찾았어요. "퍼컬판정1", "퍼컬재판정1", "퍼컬순서1"로 시작하는 줄까지 모두 붙여넣어 주세요.');
    // 같은 이름은 새것으로 바꾼다
    const merge = <E extends Expert>(add: E[]) => (old: E[]) => [...new Map([...old, ...add].map((e) => [e.name, e])).values()];
    setExperts(merge(list));
    setRetests(merge(again));
    setStepExperts(merge(byStep));
    setPasted('');
    setPasteMsg([...list.map((e) => `${e.name} ${Object.keys(e.labels).length}장`), ...again.map((e) => `${e.name} 다시 판정 ${Object.keys(e.labels).length}장`), ...byStep.map((e) => `${e.name} 순서대로 판정 ${Object.keys(e.labels).length}장`)].join(', ') + ' 넣었어요.');
  };

  const loadFaces = async () => {
    const faces = await loadTestFaces();
    rows.forEach((r) => r.thumb.startsWith('blob:') && URL.revokeObjectURL(r.thumb));
    setRows(faces.map((f) => ({ file: f, thumb: TEST_FACE_DIR + f, label: labelFromName(f), status: 'wait' })));
  };

  const pickExperts = async (files: FileList | null) => {
    if (!files) return;
    const list = await Promise.all([...files].map(async (f) => parseExpertCsv(await f.text(), f.name.replace(/\.csv$/i, ''))));
    setExperts(list);
  };

  const pick = (files: FileList | null) => {
    if (!files) return;
    rows.forEach((r) => r.thumb.startsWith('blob:') && URL.revokeObjectURL(r.thumb));
    const list = [...files].filter((f) => f.type.startsWith('image/')).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    setRows(list.map((f) => ({ file: f.name, thumb: URL.createObjectURL(f), label: labelFromName(f.name), status: 'wait' })));
  };

  const run = async () => {
    setRunning(true);
    stop.current = false;
    for (let i = 0; i < rows.length; i++) {
      if (stop.current) break;
      setRows((rs) => rs.map((r, j) => (j === i ? { ...r, status: 'run' } : r)));
      let next: Partial<Row> = { status: 'fail' };
      try {
        const a = await analyzeFacePhoto(rows[i].thumb, mode);
        const eye = a && analyzeSkinEye(a.result);
        if (a) next = { status: 'ok', eye: eye ? { top: eye.tones.slice(0, 3).map((t) => ({ key: t.key, pct: t.pct })), metal: eye.axes.cool < 0.5 ? 'gold' : 'silver' } : null, top: a.result.tones.slice(0, 3).map((t) => ({ key: t.key, pct: t.pct })), confident: a.result.confident, metal: a.result.axes.cool < 0.5 ? 'gold' : 'silver' };
      } catch {
        /* 실패로 표시 */
      }
      setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...next } : r)));
    }
    setRunning(false);
  };

  // 전문가 판정이 있으면 다수결을 정답으로
  const view: Row[] = experts.length
    ? rows.map((r) => {
        const votes = experts.map((e) => e.labels[r.file]).filter(Boolean) as Label[];
        const m = majority(votes);
        const vtxt = experts
          .filter((e) => e.labels[r.file])
          .map((e) => {
            const l = e.labels[r.file];
            return l.tone ? toneKo(l.tone) : l.season ? SEASON_KO[l.season] : '모름';
          })
          .join(' / ');
        return { ...r, label: m.label, votes: vtxt, split: m.split };
      })
    : rows;

  const done = view.filter((r) => r.status === 'ok' && r.top);
  const withTone = done.filter((r) => r.label.tone);
  const withSeason = done.filter((r) => r.label.season);
  const toneHit = withTone.filter((r) => r.top![0].key === r.label.tone).length;
  const top3Hit = withTone.filter((r) => r.top!.some((t) => t.key === r.label.tone)).length;
  const seasonHit = withSeason.filter((r) => seasonOf(r.top![0].key) === r.label.season).length;
  const wcHit = withSeason.filter((r) => WARM.includes(seasonOf(r.top![0].key)) === WARM.includes(r.label.season!)).length;
  const confRows = withTone.filter((r) => r.confident);
  const confHit = confRows.filter((r) => r.top![0].key === r.label.tone).length;

  // 일치율: 전문가끼리(둘씩 짝지어) vs 분석기와 각 전문가
  const agree = (pairs: [Label | undefined, Label | undefined][]) => {
    let t = 0, tn = 0, se = 0, sn = 0, m = 0, mn = 0;
    for (const [a, b] of pairs) {
      if (!a || !b) continue;
      if (a.tone && b.tone) { tn++; if (a.tone === b.tone) t++; }
      if (a.season && b.season) { sn++; if (a.season === b.season) se++; }
      if (a.metal && b.metal) { mn++; if (a.metal === b.metal) m++; }
    }
    return { tone: pct(t, tn), toneN: tn, season: pct(se, sn), seasonN: sn, metal: pct(m, mn), metalN: mn };
  };
  const files = rows.map((r) => r.file);
  const expertPairs = experts.flatMap((a, i) => experts.slice(i + 1).map((b) => [a, b] as const));
  const eeAgree = agree(expertPairs.flatMap(([a, b]) => files.map((f) => [a.labels[f], b.labels[f]] as [Label, Label])));
  const aeAgree = agree(experts.flatMap((e) => done.map((r) => [e.labels[r.file], { tone: r.top![0].key, season: seasonOf(r.top![0].key), metal: r.metal }] as [Label, Label])));
  // 지금 방식 vs 피부+눈동자만 — 두 결과가 다 있는 같은 사진끼리만 비교한다
  const pairRows = done.filter((r) => r.eye);
  const scoreBy = (get: (r: Row) => { top: { key: ToneKey }[]; metal?: Metal }) => {
    const tr = pairRows.filter((r) => r.label.tone);
    const sr = pairRows.filter((r) => r.label.season);
    const first = (r: Row) => get(r).top[0].key;
    return {
      tone: [tr.filter((r) => first(r) === r.label.tone).length, tr.length],
      top3: [tr.filter((r) => get(r).top.some((t) => t.key === r.label.tone)).length, tr.length],
      season: [sr.filter((r) => seasonOf(first(r)) === r.label.season).length, sr.length],
      wc: [sr.filter((r) => WARM.includes(seasonOf(first(r))) === WARM.includes(r.label.season!)).length, sr.length],
      each: agree(experts.flatMap((e) => pairRows.map((r) => [e.labels[r.file], { tone: first(r), season: seasonOf(first(r)), metal: get(r).metal }] as [Label, Label]))),
    };
  };
  const nowScore = scoreBy((r) => ({ top: r.top!, metal: r.metal }));
  const eyeScore = scoreBy((r) => r.eye!);
  const seasonMoved = pairRows.filter((r) => seasonOf(r.top![0].key) !== seasonOf(r.eye!.top[0].key)).length;
  const splitCount = view.filter((r) => r.split).length;

  const matrix = SEASONS.map((a) => SEASONS.map((p) => withSeason.filter((r) => r.label.season === a && seasonOf(r.top![0].key) === p).length));

  const csv = () => {
    const head = ['파일', '정답12톤', '정답계절', '전문가표', '자동1등', '확률', '자동2등', '자동3등', '12톤맞음', '3순위안', '계절맞음', '1등뚜렷', '피부눈동자1등', '피부눈동자확률', '피부눈동자12톤맞음', '피부눈동자계절맞음'];
    const body = view.map((r) => {
      const t = r.top;
      return [
        r.file,
        r.label.tone ? toneKo(r.label.tone) : '',
        r.label.season ? SEASON_KO[r.label.season] : '',
        r.votes ?? '',
        t ? toneKo(t[0].key) : r.status === 'fail' ? '실패' : '',
        t ? Math.round(t[0].pct) : '',
        t?.[1] ? toneKo(t[1].key) : '',
        t?.[2] ? toneKo(t[2].key) : '',
        t && r.label.tone ? (t[0].key === r.label.tone ? 'O' : 'X') : '',
        t && r.label.tone ? (t.some((x) => x.key === r.label.tone) ? 'O' : 'X') : '',
        t && r.label.season ? (seasonOf(t[0].key) === r.label.season ? 'O' : 'X') : '',
        t ? (r.confident ? 'O' : 'X') : '',
        r.eye ? toneKo(r.eye.top[0].key) : '',
        r.eye ? Math.round(r.eye.top[0].pct) : '',
        r.eye && r.label.tone ? (r.eye.top[0].key === r.label.tone ? 'O' : 'X') : '',
        r.eye && r.label.season ? (seasonOf(r.eye.top[0].key) === r.label.season ? 'O' : 'X') : '',
      ].join(',');
    });
    const blob = new Blob(['\uFEFF' + [head.join(','), ...body].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `퍼스널컬러-채점-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const unlabeled = view.filter((r) => !r.label.season).length;
  const failed = rows.filter((r) => r.status === 'fail').length;

  return (
    <div className="mx-auto max-w-[960px] px-5 py-12 text-[#111]">
      <p className="text-[12px] tracking-[0.2em] text-[#888]">TEST</p>
      <h1 className="mt-2 text-[28px] font-bold">퍼스널컬러 자동 분석 채점</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-[#555]">
        디자이너가 드레이핑으로 정한 톤을 파일 이름 앞에 붙여 주세요. 예: <b>여름뮤트_001.jpg</b>, <b>겨울트루_002.jpg</b>.
        계절만 알면 <b>봄_001.jpg</b>처럼 적어도 돼요. 사진은 이 컴퓨터 밖으로 나가지 않아요.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <label className="cursor-pointer bg-[#111] px-5 py-3 text-[14px] font-semibold text-white">
          사진 고르기 (여러 장)
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files)} disabled={running} />
        </label>
        <button type="button" onClick={loadFaces} disabled={running} className="border border-[#111] px-5 py-3 text-[14px] font-semibold">
          시험 얼굴 불러오기
        </button>
        <label className="cursor-pointer border border-[#111] px-5 py-3 text-[14px] font-semibold">
          전문가 판정 파일 넣기{experts.length ? ` (${experts.length}명)` : ''}
          <input type="file" accept=".csv,text/csv" multiple className="hidden" onChange={(e) => pickExperts(e.target.files)} disabled={running} />
        </label>
        <div className="flex border border-[#ddd] text-[13px]">
          {(
            [
              ['cape', '흰 케이프 보정'],
              ['sclera', '눈 흰자 보정'],
              ['none', '보정 안 함'],
            ] as [WhiteMode, string][]
          ).map(([m, t]) => (
            <button key={m} type="button" disabled={running} onClick={() => setMode(m)} className={`px-4 py-3 ${mode === m ? 'bg-[#111] text-white' : 'bg-white text-[#555]'}`}>
              {t}
            </button>
          ))}
        </div>
        {rows.length > 0 &&
          (running ? (
            <button type="button" onClick={() => (stop.current = true)} className="border border-[#111] px-5 py-3 text-[14px] font-semibold">
              멈추기
            </button>
          ) : (
            <button type="button" onClick={run} className="border border-[#111] px-5 py-3 text-[14px] font-semibold">
              {rows.length}장 채점 시작
            </button>
          ))}
        {done.length > 0 && !running && (
          <button type="button" onClick={csv} className="px-3 py-3 text-[14px] text-[#555] underline">
            엑셀(CSV) 받기
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-3">
        <textarea
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          disabled={running}
          rows={2}
          placeholder="카톡으로 받은 판정 결과를 여기에 붙여넣기 (여러 명 것을 이어서 붙여도 돼요)"
          className="min-w-[260px] flex-1 border border-[#ddd] px-4 py-3 text-[13px] outline-none focus:border-[#111]"
        />
        <button type="button" onClick={addPasted} disabled={running || !pasted.trim()} className="border border-[#111] px-5 py-3 text-[14px] font-semibold disabled:opacity-30">
          판정 결과 넣기
        </button>
        {pasteMsg && <p className="w-full text-[13px] text-[#555]">{pasteMsg}</p>}
      </div>
      {retests.map((e) => (
        <RetestCompare key={e.name} again={e} first={experts.find((x) => x.name === e.name)} />
      ))}
      {stepExperts.length > 0 && <StepCompare list={stepExperts} experts={experts} />}
      {experts.length > 0 && (
        <p className="mt-3 text-[13px] text-[#555]">
          정답 = 전문가 {experts.length}명({experts.map((e) => e.name).join(', ')}) 다수결. 과반수가 같은 12톤이면 12톤, 아니면 과반수 계절로 채점해요.
        </p>
      )}
      {unlabeled > 0 && (
        <p className="mt-3 text-[13px] text-[#b00]">
          {experts.length ? `전문가 의견이 갈렸거나 판정이 없는 얼굴 ${unlabeled}장은 점수에서 빠져요.` : `파일 이름에서 톤을 못 읽은 사진 ${unlabeled}장은 점수에서 빠져요.`}
        </p>
      )}

      {done.length > 0 && (
        <section className="mt-10">
          <p className="text-[12px] tracking-[0.2em] text-[#888]">SCORE · {done.length}장 분석{failed ? ` · 얼굴 못 찾음 ${failed}장` : ''}</p>
          <div className="mt-4 grid grid-cols-2 gap-px bg-[#e5e5e5] sm:grid-cols-4">
            {[
              ['12톤 일치', pct(toneHit, withTone.length), `${toneHit} / ${withTone.length}장`],
              ['3순위 안에 정답', pct(top3Hit, withTone.length), `${top3Hit} / ${withTone.length}장`],
              ['4계절 일치', pct(seasonHit, withSeason.length), `${seasonHit} / ${withSeason.length}장`],
              ['웜·쿨 일치', pct(wcHit, withSeason.length), `${wcHit} / ${withSeason.length}장`],
            ].map(([t, v, s]) => (
              <div key={t as string} className="bg-white p-5">
                <p className="text-[13px] text-[#555]">{t}</p>
                <p className="mt-2 text-[36px] font-light leading-none">
                  {v}
                  <span className="text-[16px]">%</span>
                </p>
                <p className="mt-2 text-[12px] text-[#888]">{s}</p>
              </div>
            ))}
          </div>
          {confRows.length > 0 && (
            <p className="mt-3 text-[13px] text-[#555]">
              &quot;1등이 뚜렷해요&quot;로 나온 {confRows.length}장만 보면 12톤 일치 {pct(confHit, confRows.length)}%
            </p>
          )}

          {pairRows.length > 0 && (
            <div className="mt-8">
              <h2 className="text-[17px] font-bold">두 방식 비교</h2>
              <p className="mt-1 text-[14px] text-[#555]">
                피부 + 눈동자는 염색·문신·메이크업으로 바뀌는 머리·눈썹·입술을 빼고 잰 결과예요. {pairRows.length}장 중 {seasonMoved}장은 계절이 달라졌어요.
              </p>
              <table className="mt-3 w-full max-w-[640px] border-collapse text-[14px]">
                <thead>
                  <tr className="border-b border-[#111] text-left text-[13px] text-[#555]">
                    <th className="py-2 font-normal">정답과 같음</th>
                    <th className="py-2 font-normal">지금 방식</th>
                    <th className="py-2 font-normal">피부 + 눈동자</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ['12톤', nowScore.tone, eyeScore.tone],
                    ['3순위 안에 정답', nowScore.top3, eyeScore.top3],
                    ['4계절', nowScore.season, eyeScore.season],
                    ['웜·쿨', nowScore.wc, eyeScore.wc],
                  ] as [string, number[], number[]][]).map(([name, a, b]) => (
                    <tr key={name} className="border-b border-[#eee]">
                      <td className="py-2">{name}</td>
                      {[a, b].map(([hit, n], i) => (
                        <td key={i} className="py-2 tabular-nums">
                          {n ? <><b>{pct(hit, n)}%</b> <span className="text-[#777]">({hit}/{n}장)</span></> : <span className="text-[#777]">정답 없음</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {experts.length > 0 && ([
                    ['전문가 한 명씩 · 계절', nowScore.each.season, eyeScore.each.season, nowScore.each.seasonN],
                    ['전문가 한 명씩 · 골드·실버', nowScore.each.metal, eyeScore.each.metal, nowScore.each.metalN],
                  ] as [string, number, number, number][]).map(([name, a, b, n]) => (
                    <tr key={name} className="border-b border-[#eee]">
                      <td className="py-2">{name}</td>
                      {[a, b].map((v, i) => (
                        <td key={i} className="py-2 tabular-nums">{n ? <><b>{v}%</b> <span className="text-[#777]">({n}쌍)</span></> : '–'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {experts.length > 0 && (
            <div className="mt-8">
              <p className="text-[13px] font-semibold">사람끼리는 얼마나 같을까 — 분석기 점수를 이것과 비교해요</p>
              <table className="mt-3 w-full max-w-[520px] border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#111] text-left text-[12px] text-[#888]">
                    <th className="py-2 font-normal" />
                    <th className="py-2 font-normal">골드·실버 같음</th>
                    <th className="py-2 font-normal">계절 같음</th>
                    <th className="py-2 font-normal">12톤 같음</th>
                  </tr>
                </thead>
                <tbody>
                  {experts.length > 1 && (
                    <tr className="border-b border-[#eee]">
                      <td className="py-2">전문가끼리 (둘씩)</td>
                      {([[eeAgree.metal, eeAgree.metalN], [eeAgree.season, eeAgree.seasonN], [eeAgree.tone, eeAgree.toneN]] as const).map(([v, n], i) => (
                        <td key={i} className="py-2">{n ? `${v}% ` : '– '}<span className="text-[#888]">({n}쌍)</span></td>
                      ))}
                    </tr>
                  )}
                  <tr className="border-b border-[#eee] font-semibold">
                    <td className="py-2">분석기 vs 전문가 한 명</td>
                    {([[aeAgree.metal, aeAgree.metalN], [aeAgree.season, aeAgree.seasonN], [aeAgree.tone, aeAgree.toneN]] as const).map(([v, n], i) => (
                      <td key={i} className="py-2">{n ? `${v}% ` : '– '}<span className="font-normal text-[#888]">({n}쌍)</span></td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-[12px] text-[#888]">
                분석기 줄이 전문가끼리 줄과 비슷하면 사람만큼 하는 거예요.{splitCount ? ` 의견이 갈린 얼굴 ${splitCount}장.` : ''}
              </p>
            </div>
          )}

          <p className="mt-8 text-[13px] font-semibold">계절별로 어디로 헷갈렸나 (세로 = {experts.length ? '전문가 다수결' : '디자이너 판정'}, 가로 = 자동 결과)</p>
          <table className="mt-3 w-full max-w-[520px] border-collapse text-center text-[13px]">
            <thead>
              <tr>
                <th className="p-2" />
                {SEASONS.map((s) => (
                  <th key={s} className="p-2 font-normal text-[#888]">
                    {SEASON_KO[s]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SEASONS.map((a, i) => (
                <tr key={a}>
                  <th className="p-2 font-normal text-[#888]">{SEASON_KO[a]}</th>
                  {matrix[i].map((n, j) => (
                    <td key={j} className={`border border-[#eee] p-2 ${i === j ? 'bg-[#111] text-white' : n ? 'bg-[#f3f3f3]' : ''}`}>
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {rows.length > 0 && (
        <table className="mt-10 w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-[#111] text-left text-[12px] text-[#888]">
              <th className="py-2 pr-2 font-normal">사진</th>
              <th className="py-2 pr-2 font-normal">{experts.length ? '정답 (전문가 표)' : '디자이너 판정'}</th>
              <th className="py-2 pr-2 font-normal">지금 방식 1~3등</th>
              <th className="py-2 pr-2 font-normal">피부 + 눈동자 1~3등</th>
              <th className="py-2 font-normal">결과</th>
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const right = (k?: ToneKey) => (!k ? null : r.label.tone ? k === r.label.tone : r.label.season ? seasonOf(k) === r.label.season : null);
              const ok = right(r.top?.[0].key);
              const eyeOk = right(r.eye?.top[0].key);
              return (
                <tr key={r.file} className="border-b border-[#eee] align-middle">
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.thumb} alt="" className="h-12 w-10 object-cover" />
                      <span className="break-all text-[#555]">{r.file}</span>
                    </div>
                  </td>
                  <td className="py-2 pr-2">
                    {r.label.tone ? toneKo(r.label.tone) : r.label.season ? SEASON_KO[r.label.season] : <span className="text-[#b00]">{r.split ? '의견 갈림' : experts.length ? '판정 없음' : '이름에 톤 없음'}</span>}
                    {r.votes && <span className="block text-[11px] text-[#888]">{r.votes}</span>}
                  </td>
                  <td className="py-2 pr-2">
                    {r.status === 'wait' && <span className="text-[#bbb]">대기</span>}
                    {r.status === 'run' && <span className="text-[#888]">분석 중…</span>}
                    {r.status === 'fail' && <span className="text-[#b00]">얼굴을 못 찾았어요</span>}
                    {r.top && (
                      <span>
                        {r.top.map((t, i) => (
                          <span key={t.key} className={i === 0 ? 'font-semibold' : 'text-[#888]'}>
                            {i > 0 && ' · '}
                            {toneKo(t.key)} {Math.round(t.pct)}%
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-2">
                    {r.eye?.top.map((t, i) => (
                      <span key={t.key} className={i === 0 ? 'font-semibold' : 'text-[#777]'}>
                        {i > 0 && ' · '}
                        {toneKo(t.key)} {Math.round(t.pct)}%
                      </span>
                    ))}
                    {r.eye === null && <span className="text-[#777]">눈동자를 못 찾았어요</span>}
                  </td>
                  <td className="whitespace-nowrap py-2 text-[13px]">
                    {ok !== null && <span className="block">지금 {ok ? '○' : '✕'}</span>}
                    {eyeOk !== null && <span className="block">피부 {eyeOk ? '○' : '✕'}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** 같은 전문가의 처음 답과 다시 판정한 답 비교 */
function RetestCompare({ again, first }: { again: Expert; first?: Expert }) {
  const metalKo = (l?: Label) => (l?.metal === 'gold' ? '골드' : l?.metal === 'silver' ? '실버' : '모름');
  const answer = (l?: Label) => (!l ? '–' : l.tone ? toneKo(l.tone) : l.season ? SEASON_KO[l.season] : '모름');
  const list = Object.entries(again.labels).map(([file, b]) => ({ file, a: first?.labels[file], b }));
  const both = list.filter((x) => x.a);
  const same = (key: 'metal' | 'season' | 'tone') => both.filter((x) => x.a![key] && x.a![key] === x.b[key]).length;
  return (
    <section className="mt-6 border border-[#ddd] p-5">
      <h2 className="text-[17px] font-bold">{again.name} 다시 판정</h2>
      <p className="mt-1 text-[14px] text-[#555]">
        {first
          ? `${both.length}장 중 처음과 같은 답: 골드·실버 ${same('metal')}장, 4계절 ${same('season')}장, 12톤 ${same('tone')}장`
          : `처음 판정이 없어서 아직 비교할 수 없어요. ${again.name} 이름으로 받은 50장 결과를 붙여넣어 주세요.`}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {list.map(({ file, a, b }) => (
          <div key={file} className="text-[13px] leading-relaxed text-[#555]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={TEST_FACE_DIR + file} alt="" className="aspect-[3/4] w-full object-cover" />
            {first && <p className="mt-1">처음 {metalKo(a)} · {answer(a)}</p>}
            <p className="font-semibold text-[#111]">다시 {metalKo(b)} · {answer(b)}</p>
            {a && <p>{a.season && a.season === b.season ? '계절 같음' : '계절 다름'}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** 순서대로 판정 — 어느 단계에서 의견이 갈리는지, 4계절을 바로 고른 방법보다 의견이 모이는지 */
function StepCompare({ list, experts }: { list: StepExpert[]; experts: Expert[] }) {
  const files = [...new Set(list.flatMap((e) => Object.keys(e.labels)))].sort();
  // 두 사람씩 짝지어 같은 답인 비율. 둘 중 한 명이라도 답이 없으면 뺀다
  const pairs = <E extends Expert, T>(who: E[], get: (e: E, f: string) => T | null | undefined) => {
    let hit = 0, n = 0;
    who.forEach((a, i) => who.slice(i + 1).forEach((b) => files.forEach((f) => {
      const [x, y] = [get(a, f), get(b, f)];
      if (!x || !y) return;
      n++;
      if (x === y) hit++;
    })));
    return { hit, n };
  };
  // 두 방법은 같은 사람·같은 얼굴끼리만 견준다
  const both = list.map((e) => ({ step: e, before: experts.find((x) => x.name === e.name) })).filter((x) => x.before);
  const has = (e: { step: StepExpert; before?: Expert }, f: string) => !!e.step.labels[f]?.season && !!e.before!.labels[f]?.season;
  const pairOf = both.map((x) => ({ name: x.step.name, labels: Object.fromEntries(files.filter((f) => has(x, f)).map((f) => [f, x.step.labels[f]])) }));
  const pairBefore = both.map((x) => ({ name: x.step.name, labels: Object.fromEntries(files.filter((f) => has(x, f)).map((f) => [f, x.before!.labels[f]])) }));
  const rows: [string, { hit: number; n: number }][] = PAIRS.map((p) => [p.goal, pairs(list, (e, f) => e.answers[f]?.[p.id])]);
  const seasonStep = pairs(pairOf, (e, f) => e.labels[f]?.season);
  const seasonBefore = pairs(pairBefore, (e, f) => e.labels[f]?.season);
  const show = ({ hit, n }: { hit: number; n: number }) => (n ? <><b>{pct(hit, n)}%</b> <span className="text-[#777]">({hit}/{n}쌍)</span></> : <span className="text-[#777]">비교할 답 없음</span>);
  return (
    <section className="mt-6 border border-[#ddd] p-5">
      <h2 className="text-[17px] font-bold">순서대로 판정 · {list.length}명</h2>
      {list.length < 2 ? (
        <p className="mt-1 text-[14px] text-[#555]">두 명 이상 넣으면 어느 단계에서 의견이 갈리는지 보여 줘요.</p>
      ) : (
        <>
          <p className="mt-1 text-[14px] text-[#555]">두 사람씩 짝지어 같은 답을 고른 비율이에요. 낮은 단계에서 의견이 갈려요.</p>
          <table className="mt-3 w-full max-w-[640px] border-collapse text-[14px]">
            <tbody>
              {[...rows, ['계절 결과 · 순서대로 비교', seasonStep] as (typeof rows)[number], ['계절 결과 · 4계절에서 바로 고르기', seasonBefore] as (typeof rows)[number]].map(([t, v]) => (
                <tr key={t} className="border-b border-[#eee]">
                  <td className="py-2">{t}</td>
                  <td className="py-2 tabular-nums">{show(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[13px] text-[#555]">아래 두 줄은 같은 이름으로 두 방법을 모두 한 사람끼리, 같은 얼굴만 견줘요.</p>
        </>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {files.map((f) => (
          <div key={f} className="text-[13px] leading-relaxed text-[#555]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={TEST_FACE_DIR + f} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover" />
            {list.map((e) => e.labels[f] && (
              <p key={e.name}>{e.name} <b className="text-[#111]">{e.labels[f].tone ? toneKo(e.labels[f].tone!) : '계절 정하기 어려움'}</b></p>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
