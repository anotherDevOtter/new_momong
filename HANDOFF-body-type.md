# 인수인계 — 원본 dev 위에 2WAY·3WAY(신규) + 체형 리포트 만들기

새 세션에 이 문서를 그대로 붙여 넣고 시작하면 된다.

## 목표
`dev` 브랜치를 기준으로(원본 dev의 퍼스널컬러 12톤 화면은 그대로 둔다):
1. 3WAY(신규) 코스 = 기존 'new' 흐름 + 퍼스널컬러 + 골격이미지 분석
2. 골격이미지 분석 화면에 **실루엣 선택**과 **밸런스 체크** 추가
3. 리포트(PremiumReportV2)에 **BODY TYPE 페이지** 추가
4. 이미지 슬롯: `public/new/body/` 에 사진을 넣으면 사진, 없으면 SVG

톤: 흰 배경 · 블랙 · 미니멀. 글만 말고 시각자료와 함께.

## 참고 브랜치
작업은 `claude/kind-goldberg-0ngcwj` 에 있다 (dev에 머지 안 됨).
이 브랜치는 dev에 없는 `claude/modest-carson-p38n6i`(2WAY 신규: new2-personal · new2-skeleton)를 포함하고 있고,
그 브랜치의 퍼스널컬러 화면이 dev의 12톤 화면과 충돌한다 → **브랜치를 통째로 머지하지 말고 아래 파일만 가져온다.**

## 1. 그대로 가져올 파일 (dev에 없음 — 충돌 없음)
```bash
git fetch origin claude/kind-goldberg-0ngcwj
git checkout FETCH_HEAD -- \
  frontend/user/src/components/new/bodyTypeData.ts \
  frontend/user/src/components/new/bodyTypeGuide.ts \
  frontend/user/src/components/new/bodyTypeVisuals.tsx \
  frontend/user/src/components/new/BodyTypeReport.tsx \
  frontend/user/src/components/new/bodyAssets.tsx \
  frontend/user/public/new/body/README.md
```
- `bodyTypeData.ts` — 스트레이트/웨이브/내추럴, 밸런스 6부위(진단 입력), 핏 가이드, 스타일링, `bodyTypeOf(skeleton)` (저장값 → 리포트용, 타입 없으면 null)
- `bodyTypeGuide.ts` — Canva '체형/골격'(DAHdCAbW37Q) 내용: 타입별 특징, 실루엣 9유형(S·M·O / I·A·Q / T·Y·W) 설명·Best/Worst 아이템, 소재 Best/Worst
- `bodyTypeVisuals.tsx` — SVG 그림(토르소, 넥라인, 의류, 소재 스와치, 실루엣 도형). html2canvas(PDF) 때문에 SVG 필터 쓰지 않음
- `BodyTypeReport.tsx` — `BalanceCheck`, `SilhouettePicker`(상담 화면용), `BodyTypeReportPage`(리포트 페이지)
- `bodyAssets.tsx` — `AssetImage`: 이미지 있으면 img, 404면 SVG로 폴백
- `public/new/body/README.md` — 필요한 이미지 32장 목록 + GPT 프롬프트

## 2. dev 파일에 손으로 넣을 것
비교용: `git diff origin/dev FETCH_HEAD -- <파일>` (단, modest-carson 2WAY 변경이 섞여 있으니 아래 항목만 골라 넣기)

**components/3way/SkeletonImageAnalysis.tsx**
- `SkeletonData` 에 `balance?: BalanceSel`, `silhouette?: string | null` 추가
- state: `balance`, `silhouette {of: BodyType, id}` (대표 타입이 바뀌면 실루엣 초기화)
- `onChange` 에 balance · silhouette 포함
- 차트 표시 모드(`showChart`)에서: 골격 보드 → `<SilhouettePicker>`(타입 골랐을 때) → `<BalanceCheck>`

**components/new/PremiumReportV2.tsx**
- prop `skeleton?: unknown` 추가 → `const body = bodyTypeOf(skeleton)`
- body 있으면 총 4페이지: … → BODY TYPE(3) → NEXT DIRECTION(4). 없으면 기존 3페이지
- 표지 챕터 목록에 BODY TYPE 장 추가 (`chaptersFor(hasBody)`), 헤더·점 네비·PDF 출력 영역도 total 기준으로
- `COURSE_TITLE` 에 `new3: '3WAY'`

**app/(app)/3way/consulting/page.tsx**
- 코스 `'new3'` = 'new' 흐름에서 `aiFaceResultDerived` 다음에 `personalColor`, `skeletonImage` 삽입
- 'new' 전용 조건(`selectedCourse === 'new'`)들을 `isNewFlowCourse(course)` 로 묶어 new3 도 같이 타게
- COURSE_NAMES `'new3': '3WAY (신규 이식 · 개발)'`
- 리포트에 `skeleton={skeletonData}` 전달
- 퍼스널컬러는 **dev의 PersonalColorAnalysis 그대로** 사용 (저장값: tones, metal, undertone, tonePosition)

**기타**
- `components/3way/CourseSelection.tsx` — '3WAY 헤어컨설팅 (신규)' 카드 (개발 전용 노출)
- `app/(app)/consulting/start/page.tsx` — 제목 `'new3': '3WAY · 신규'`
- `components/new/PremiumReport.tsx` — `'new3': '3WAY'`
- `app/share/[token]/page.tsx` — `skeleton` 읽어서 리포트에 전달, 코스명 '3WAY…신규' → 'new3'

## 3. 확인 방법 (dev 서버)
- `origin/feat/dev-entry-page` 를 커밋 없이 체리픽(`git cherry-pick -n`)하면 로그인 없이 목업으로 화면을 볼 수 있다. 확인 후 그 파일들은 되돌릴 것
- localStorage: `dev_mock=1`, `auth_token=dev-mock-token`, `auth_user={...}`
- `/3way/consulting?course=new3&customerId=dev-customer&step=skeletonImage&demoFace=1`
- 확인: 실루엣 선택 시 Best/Worst 표시 · 밸런스 체크 집계 · 리포트 표지 BODY TYPE 장 · 03/04 BODY TYPE 페이지
- 기존 에러(무시): FaceImageTypeStep png import tsc 에러, start/page.tsx lint

## 4. 남은 일
- 이미지 32장 (타입 3 · 실루엣 9 · 소재 20) — `public/new/body/README.md` 프롬프트로 GPT 생성 → webp로 넣기
- 2WAY(신규) 코스(new2-personal / new2-skeleton)를 dev에도 만들지 결정
