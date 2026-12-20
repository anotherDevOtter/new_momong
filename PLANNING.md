# MERCI MOMONG — 제품 정의

> 헤어 디자이너용 디지털 컨설팅 도구. **무엇을 만들고 있는가** 의 single source of truth.
> 기술 구조는 [ARCHITECTURE.md](./ARCHITECTURE.md), 실행 방법은 [README.md](./README.md), 남은 작업은 [TODO.md](./TODO.md).
> 최종 갱신: 2026-12-20 — **1WAY · 2WAY(퍼스널컬러/골격) · 3WAY 모든 코스 완성** 반영.

---

## 1. 제품 개요

| 항목 | 내용 |
|---|---|
| 브랜드 | **MERCI MOMONG** |
| 슬로건 | _오늘 나에게 가장 어울리는 디자인을 제안합니다_ |
| 목적 | 디자이너가 매장에서 고객 컨설팅을 진행/기록/공유하는 디지털 도구 |
| 주 사용자 | 헤어 디자이너 (매장 태블릿/PC) |
| 보조 사용자 | 매장 운영자 (관리자 화면) |

---

## 2. 서비스 구성

코스 선택 화면(`/3way`) 위쪽 탭에서 **3WAY / FIT** 를 고르고, 아래에서 코스를 고른다.

### 2-1. 3WAY 탭 (메인) — ✅ 모든 코스 완성

진단 깊이에 따라 코스를 고른다. 코스별로 실제로 다른 화면을 거친다 (분기 완료).

| 코스 카드 | 코스 id | 하는 것 | 운영자 토글 |
|---|---|---|---|
| **3WAY** (추천) | `new3` | 얼굴 정밀 분석 + 퍼스널컬러 + 골격 이미지 진단 | `courses['3way']` |
| **2WAY 옵션 A** | `new2-personal` | 얼굴 정밀 분석 + 퍼스널컬러 | `courses['2way-personal']` |
| **2WAY 옵션 B** | `new2-skeleton` | 얼굴 정밀 분석 + 골격 이미지 진단 | `courses['2way-skeleton']` |
| **1WAY** | `new` | 얼굴 정밀 분석 기반 헤어컨설팅 | 항상 노출 |

- 2WAY 카드는 옵션 A·B 중 켜진 것만 보이고, 둘 다 꺼지면 카드 자체가 사라진다.
- 코스마다 리포트 이름이 다르다: 1WAY / 2WAY / 3WAY HAIR REPORT.
- 예전 코스 id(`1way` · `2way-personal` · `2way-skeleton` · `3way`)는 옛 상담 기록을 열기 위해 코드에 남아 있다. 새 상담은 위 id 로 시작한다.

### 2-2. FIT 탭

| 코스 카드 | 흐름 | 하는 것 |
|---|---|---|
| **FIT CUT** | `/fit-new` | 오늘 어울리는 커트 디자인 + 다음 방향 · 6개월 관리 주기 + AFTER NOTE |
| **FIT COLOR** | `/fit-color` | 퍼스널컬러 진단 기반 컬러컨설팅 + COLOR REPORT |

- 예전 FIT(`/fit`, 12단계)는 홈의 "FIT 컨설팅 시작"(`fitEnabled`)으로 들어가는 이전 흐름이다. 아래 3-2 참조.

---

## 3. 화면 흐름

### 3-1. 진입 동선

```
[홈 /]
  ├─ FIT 컨설팅 시작 →  /  내부에서 step 1 시작
  ├─ 3WAY 컨설팅 시작 →  /3way?start=1  (코스 선택부터)
  └─ 고객 목록 →  기존 고객 리스트 + 상세
```

### 3-2. 예전 FIT 컨설팅 `/fit` (12 step)

| # | 화면 | 입력/표시 |
|---|---|---|
| 1 | 인트로 | 시작 / 고객 목록 / 3WAY 시작 |
| 2 | 고객 기본 정보 | 이름, 연락처, 연령대, 성별 |
| 3 | Today Keyword | 얼굴 보완 부위 · 헤어 고민 · 선호 이미지 키워드 |
| 4 | Fashion Style | 선호 패션 스타일 다중 선택 |
| 5 | Loading | 임의 진단 진행 표시 |
| 6 | Design Summary | 선택 내용 요약 카드 |
| 7 | Face Image Type | WARM / NEUTRAL / COOL + 이목구비 보정 |
| 8 | Hair Condition | 손상도, 모질, 두께, 밀도, 웨이브 |
| 9 | Hair Style Proposal | 길이 + 레퍼런스 이미지 선택 |
| 10 | Today Design + Next Direction | 결과 + 다음 변화 방향 |
| 11 | After Note | 사이클 가이드 + 디자이너 메모 |
| 12 | Review | 저장 및 공유 링크 발급 |

### 3-3. 3WAY 탭 컨설팅 (`/3way/consulting?course=…`)

화면 구성은 `frontend/user/src/app/(app)/3way/consulting/page.tsx` 의 `COURSE_STEPS` 가 정한다.
1WAY 흐름이 기본이고, 2WAY·3WAY 는 **이미지타입 결과 바로 뒤에** 진단 화면을 끼운다.

```
코스 선택 → 고객 선택/등록
  → 컨설팅 요약 (사전설문 내용 — 사전설문이 없으면 건너뜀)
  → 얼굴 촬영 → 얼굴 분석 중 → 이목구비 분석 → 최종 이미지타입
  → [2WAY 옵션 A · 3WAY] 퍼스널컬러
  → [2WAY 옵션 B · 3WAY] 골격 이미지 진단
  → 헤어컨설팅 (이미지맵 · 모질 분석 · 스타일 제안)
  → 다음 방향 → 최종 리포트 (모달, PDF 저장 가능) → 완료
```

| 코스 | 끼우는 화면 |
|---|---|
| 1WAY `new` | 없음 |
| 2WAY 옵션 A `new2-personal` | 퍼스널컬러 |
| 2WAY 옵션 B `new2-skeleton` | 골격 이미지 진단 |
| 3WAY `new3` | 퍼스널컬러 → 골격 이미지 진단 |

- 사전 인터뷰는 상담 중에 하지 않는다 — 고객이 방문 전 사전설문 링크(`/pre-survey`)로 작성한다.

### 3-4. 얼굴 분석 (3WAY 탭 핵심)

- **촬영** — 카메라 또는 파일 업로드
  - MediaPipe 로 얼굴이 가이드 타원 안에 들어왔는지 실시간 검출
  - 업로드 사진은 자동 크롭 + 확대/이동, 3MB / 2048px 초과 시 자동 리사이즈
- **측정** — 2026-10-10 부터 **브라우저에서** 한다 (`frontend/*/src/lib/face-measure`). 예전 Python `face_landmark` 서버는 쓰지 않는다.
  - WNC · SNH 항목 → 최종 이미지타입 ("W / S" 등)
  - 측정 도형을 원본 사진 위에 겹쳐 보여준다
- **결과** — 디자이너가 항목별로 수정 가능 (수동 보정)

---

## 4. 사용자 권한 & 인증

### 4-1. 매장 (디자이너) 유저
- 이메일/비번 회원가입 → **status: pending** 으로 생성
- 관리자가 승인하면 **status: approved**, 로그인 가능
- 로그인 후 모든 컨설팅 화면 접근 가능
- 화면: `/login`, `/signup`, `/find-id`, `/reset-password`

### 4-2. 관리자
- 별도 admin 계정 (`admin_accounts` 테이블)
- 부팅 시 어드민 0명이면 기본 계정 자동 시드: `admin@momong.com` / `!Password1234`
- 어드민 화면:
  - **대시보드** — 사용자 통계, 승인 대기 유저 처리
  - **유저 관리** — 전체 유저 목록 + 상태 변경
  - **기능 설정** — 컨설팅 종류/코스 활성화 토글
  - **얼굴 분석 테스트 · 얼굴 분석 항목 · 판정 기준** — 운영팀이 분석을 직접 돌려 보고 항목을 편집
  - **랜드마크 정확도 · 검수 · 정답** — 자동 측정 점의 오차를 정답과 비교
  - **고객 통계** (`/insights`) — 퍼스널컬러·골격·연령대 분포
  - **시술 사진** (`/treatment-photos`)

---

## 5. 기능 플래그 (운영자 토글)

| 플래그 | 영향 |
|---|---|
| `fitEnabled` | 홈에서 "FIT 컨설팅 시작" 버튼 노출 |
| `threeWayEnabled` | 홈 "3WAY 컨설팅 시작" 노출 + `/3way` 직접 접근 가드 |
| `courses['1way']` | 현재 코스 선택 화면은 이 값을 보지 않는다 — 1WAY 카드는 항상 노출 |
| `courses['2way-personal']` | 2WAY 옵션 A 노출 |
| `courses['2way-skeleton']` | 2WAY 옵션 B 노출 (A·B 둘 다 꺼지면 2WAY 카드가 사라짐) |
| `courses['3way']` | 3WAY 카드 노출 |

- 백엔드 싱글톤 테이블 `feature_settings` 에 저장
- 부팅 시 행이 없으면 모두 `true` 로 시드
- user 프론트는 페이지 로드 시 1회 fetch (캐시) → 변경 반영하려면 새로고침

---

## 6. 디자인 시스템

### 6-1. 톤
- 흰 배경 / 검정 텍스트 (`#111111`) / 보조 회색 (`#999999`, `#777777`, `#E5E5E5`)
- 절제된 라인, 컴팩트한 자간, 한글 타이틀

### 6-2. 토큰

| 토큰 | 값 |
|---|---|
| primary | `#111111` |
| primary hover | `#222222` |
| muted text | `#999999` / `#777777` |
| border default | `#E5E5E5` |
| border focus | `#111111` |
| input underline | `#EAEAEA` |
| input placeholder | `#BBBBBB` |
| 폰트 | Pretendard Variable |
| 본문 weight | 400 |
| 강조 weight | 500 / 600 |

### 6-3. 공통 컴포넌트 (FIT 출처)
- `<Button variant="primary"|"secondary" fullWidth>` — `h-12`, 검정/외곽선
- `<Input label required>` — underline only (`border-b`), 박스 없음
- `<CheckboxGroup variant="button-grid">` — 다중 선택, 선택 시 검정 fill
- `<RadioGroup variant="button-grid">` — 단일 선택
- `<ProgressBar>` — FIT / 3WAY 공용 (3WAY 는 코스별 `visibleSteps` 로 단계 수 계산). 구 `<ProgressSteps>` 는 통합되어 제거됨

### 6-4. 선택 패턴 규칙

| 패턴 | 적용 | 선택 시 |
|---|---|---|
| **button-grid** (작은 옵션) | 다중/단일 선택 텍스트 옵션 | 검정 배경 + 흰 글자 |
| **대형 카드** (제목+설명) | CourseCard, PersonalColor, Skeleton | 보더만 검정, 우측 체크박스만 채움 |
| **이미지 카드** | `ui/FitFashionStyleCard` (FIT) · `3way/FashionStyleCard` (3WAY) | 검정 보더 + 하단 체크 아이콘 |

---

## 7. 비즈니스 결정 사항

### 7-1. 확정된 결정

- **얼굴 분석은 실제 측정** — 더미 데이터 X. 2026-10-10 부터 브라우저에서 측정 (그 전에는 Python `face_landmark` 서버)
- **코스 구성** — 1WAY 를 기본으로, 2WAY 는 진단 하나(퍼스널컬러 또는 골격), 3WAY 는 둘 다를 이미지타입 결과 뒤에 끼운다
- **사전 인터뷰는 방문 전 사전설문으로** — 상담 중 사전 인터뷰 화면은 뺐다 (2026-09-01)
- **얼굴 분석 데이터 보존 정책** — `face_analysis_results` 테이블에 영구 저장. consultation 의 jsonb 에 `faceAnalysis: { wncId, snhId, ... }` 로 연결
- **테스트와 운영 분리** — `face_analysis_results.source` 컬럼으로 `consultation` / `admin_test` 구분
- **이미지 크기 제한** — 업로드 3MB / 2048px. 초과 시 프론트가 자동 리사이즈 (재압축 X, 디테일 보존)
- **운영 환경 분리** — 별도 momong-staging 버킷 + EB 환경 (실제로는 'staging' 이름이지만 운영용)

### 7-2. 미결정 (TODO.md 참조)

- ~~1WAY 코스 정체 · 3WAY 코스 분기 · 리포트 코스별 구성 · 모질 분석 필수 여부~~ — ✅ 결정·구현 완료 (2-1, 3-3 참조)
- **예전 코스 id 정리** — `1way` · `3way` 등 옛 id 를 언제 코드에서 지울지 (옛 상담 기록 열람과 함께 판단)

---

## 8. 알려진 한계 / 미완성

| # | 항목 | 상태 |
|---|---|---|
| 1 | ~~3WAY 코스 분기 로직 미구현~~ | ✅ 해결 — 1WAY · 2WAY(A/B) · 3WAY 코스별로 다른 화면 (3-3 참조) |
| 2 | ~~PremiumReport 코스별 분기 X~~ | ✅ 해결 — 코스에 따라 퍼스널컬러·골격 페이지 포함 |
| 3 | ~~PDF 출력~~ | ✅ 3WAY 탭 최종 리포트는 PDF 저장 가능 (`components/new/PremiumReport.tsx`) |
| 4 | 얼굴 분석 비율 데이터 | 🟡 (2026-08 기준 기록) 상중하 비율은 수동 입력이었음 — 현재 브라우저 측정에서 다시 확인 필요 |
| 5 | ~~ImageDirectionSetting `currentType` 하드코딩~~ | ✅ 그 화면은 흐름에서 빠지고 헤어컨설팅의 이미지맵(고유미 → 추구미)으로 대체 |
| 6 | admin 프론트에서 컨설팅의 얼굴 분석 결과 표시 | 🟡 **user 고객 상세에는 구현됨** (`79116dd`). admin 프론트에는 아직 없음 |
| 7 | 기능 플래그 실시간 반영 X | user 프론트는 새로고침 시 갱신 |
| 8 | 운영 DB 마이그레이션 자동화 X | `backend/migrations/*.sql` 수동 실행 |

---

## 9. 추가/심화 학습 자료

- 코드 자체가 single source of truth
- 데이터 모델 정확한 정의: `backend/src/**/*.entity.ts`
- API 정확한 시그니처: `http://localhost:3200/api/docs` (Swagger, dev 모드)
- 인프라/배포 흐름: [ARCHITECTURE.md](./ARCHITECTURE.md)
