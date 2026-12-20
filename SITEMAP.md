# 사이트맵 — 현재 앱 ↔ 시안 `figma/1way (Copy)`

> 갱신 2026-12-20. **모든 코스(1WAY · 2WAY 퍼스널컬러/골격 · 3WAY) 완성** 기준.
> 0·1절이 현재 앱, 2·3절은 2026-08 시안 이식 당시의 기록이다. 이식 계획은 [MIGRATION.md](./MIGRATION.md)

---

## 0. 먼저 알아야 할 것

**3WAY 탭의 네 코스와 FIT 탭의 두 코스가 모두 개발되어 있다.**

| 탭 | 코스 카드 | 코스 id / 경로 | 노출 조건 | 개발 |
|---|---|---|---|:--:|
| 3WAY | **3WAY** (추천) | `new3` | `courses['3way']` | 완료 |
| 3WAY | **2WAY 옵션 A** 퍼스널컬러 | `new2-personal` | `courses['2way-personal']` | 완료 |
| 3WAY | **2WAY 옵션 B** 골격 | `new2-skeleton` | `courses['2way-skeleton']` | 완료 |
| 3WAY | **1WAY** | `new` | 항상 | 완료 |
| FIT | **FIT CUT** | `/fit-new` | 항상 | 완료 |
| FIT | **FIT COLOR** | `/fit-color` | 항상 | 완료 |

- 2WAY 는 1WAY 흐름에 진단 화면 하나, 3WAY 는 두 개를 **이미지타입 결과 바로 뒤에** 끼운다.
- 예전 코스 id(`1way` · `2way-*` · `3way`)는 옛 상담 기록을 열기 위해 `COURSE_STEPS` 에 남아 있다.

---

## 1. 현재 우리 사이트맵

### 🔓 비로그인
```
/login              로그인 (디자이너)
/signup             회원가입 → 어드민 승인 대기
/find-id            아이디 찾기
/reset-password     비밀번호 재설정
/share/[token]      결과 공유 링크 — 고객에게 리포트를 그대로 보여줌
/pre-survey/[token] 사전설문 — 고객이 방문 전 작성
/p/[token]          사전설문 짧은 링크 (문자·카카오톡 발송용, /pre-survey 와 같은 화면)
```

### 🔒 로그인 후 (디자이너)
```
/                             홈 — FIT / 3WAY / 고객관리 3갈래
│
├─ /3way                      코스 선택 — 위 탭 3WAY / FIT
│   ├─ [3WAY 탭] 3WAY · 2WAY(A/B) · 1WAY
│   │   └─ /consulting/start  고객 선택 / 신규 등록
│   │       └─ /3way/consulting?course=…  ★ 컨설팅 본체 — 코스에 따라 화면 목록이 결정됨
│   └─ [FIT 탭]
│       ├─ /fit-new           ★ FIT CUT
│       └─ /fit-color         ★ FIT COLOR
│
├─ /consulting/start?type=fit 고객 선택
│   └─ /fit                   예전 FIT 컨설팅 (홈의 FIT 버튼)
│
└─ /customers                 고객 목록 · 상담 이력 탭
    └─ /customers/[id]        고객 상세 — 이력 · 사전설문 · 공유링크 · 고객 정보 수정
```

### ★ 3WAY 탭 컨설팅 화면 (`/3way/consulting?course=…`)
```
 1 컨설팅 요약        ConsultingSummary        ← 사전설문 내용. 사전설문이 없으면 건너뜀
 2 얼굴 촬영          FaceAnalysisCapture
 3 얼굴 분석 중       FaceAnalysisProcessing   ← 전환 화면, 진행률에 안 셈
 4 이목구비 분석      AIFaceFeature
 5 최종 이미지타입    AIFaceResultDerived
   ├ [2WAY A · 3WAY]  퍼스널컬러      PersonalColorAnalysis
   └ [2WAY B · 3WAY]  골격 이미지 진단 SkeletonImageAnalysis
 6 헤어컨설팅         HairConsulting           ← 이미지맵 · 모질 분석 · 스타일 제안
 7 다음 방향          NextDirection  └ 최종 리포트(PremiumReport) 모달 — PDF 저장 가능
   완료               CompletionPage
```
> 1WAY `new` = 끼우는 화면 없음 · 2WAY `new2-personal`/`new2-skeleton` = 1개 · 3WAY `new3` = 2개 (퍼스널컬러 → 골격).

### ⚙️ 어드민 (별도 앱 :3202)
```
/login  /dashboard(가입승인)  /users  /features(기능토글)
/face-analysis-test  /face-modules(얼굴분석 항목 편집)  /face-criteria(판정 기준)
/landmark-accuracy  /landmark-review  /landmark-truth   (자동 측정 점 정확도)
/insights(고객 통계)  /treatment-photos(시술 사진)
```

---

## 2. (기록, 2026-08) 시안 `1way (Copy)` 사이트맵

로그인·라우트 없음. **화면 17개를 한 페이지에서 state 로 전환.**
하단 `DevNav` 바로 아무 화면이나 점프 가능 (개발용).

```
랜딩 (About / MERCI MOMONG)
│
├─ 고객 이력 ──→ 고객 이력 상세
│
└─ 코스 선택
   └─ 사전 인터뷰   ← Section 01~06
      │   01 얼굴 중 보완을 원하는 부위
      │   02 요즘 헤어 고민
      │   03 선호하는 이미지      (3×3 카드)
      │   04 선호하지 않는 이미지  (3×3 카드)
      │   05 선호하는 패션 스타일
      │   06 선호하지 않는 패션 스타일
      └─ 컨설팅 요약
         └─ 얼굴 촬영
            └─ 얼굴 분석 중
               └─ 이목구비 분석
                  └─ 최종 이미지타입
                     └─ ★ 헤어컨설팅
                        │   ① 컨설팅 방향  3×3 이미지맵
                        │   ② 모질 분석    손상도·굵기·숱·곱슬정도
                        │   ③ 스타일 제안  앞머리·가르마·길이·컬감·컬러
                        ├─ [2way] 퍼스널컬러 / 골격
                        └─ 헤어 디자인 ⚠구버전 → 헤어 질감 ⚠구버전
                           └─ 다음 방향 → 최종 리포트(모달) → 완료
```

⚪️ **고아 파일 12개** — 코드에 있으나 아무데서도 import 안 됨.
`ImagePreferenceDiagnosis` `FashionPreferenceDiagnosis` `ImageDirectionSetting`
`FaceAnalysisResult` `CustomerInfo` `AIFaceAnalysis` `AIFaceAnalysisSummary`
`AIImageInterpretation` `ConcernsCheck` `BrandIntro` `FashionStyleCard` `KeywordCard`
→ **사전 인터뷰·헤어컨설팅으로 통합되면서 버려진 옛 화면들.**

---

## 3. (기록, 2026-08) 범위 비교

| 영역 | 우리 | 시안 | 판단 |
|---|:--:|:--:|---|
| 로그인 · 회원가입 · 계정찾기 | ● 4화면 | — | 건드리지 않음 |
| 홈 (3갈래) | ● | — | 건드리지 않음 |
| 코스 선택 | ● | ● | 디자인 맞춤 |
| **1WAY 컨설팅** | ● **13화면** | ● **10화면** | ← **이번 작업 전부** |
| FIT 컨설팅 | ● 11단계 | — | 건드리지 않음 |
| 고객 목록 · 상세 | ● | ● | 디자인 맞춤 |
| 사전설문 (고객용 8섹션) | ● | — | 건드리지 않음 |
| 결과 공유 링크 | ● | — | 건드리지 않음 |
| 어드민 앱 (7화면) | ● | — | 건드리지 않음 |
| 랜딩 (About) | — | ● | ❓ 판단 필요 |

> **시안이 다시 그린 건 1WAY 컨설팅 흐름 하나뿐이다.**
> FIT · 사전설문 · 공유 · 어드민 · 로그인은 시안에 아예 없다.
