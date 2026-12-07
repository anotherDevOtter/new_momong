# MERCI MOMONG — 기술 구조

> **어떻게 만들었는가** 의 single source of truth. 디렉토리, 데이터, 인프라, 배포 흐름.
> 제품 정의는 [PLANNING.md](./PLANNING.md), 실행 방법은 [README.md](./README.md).

---

## 1. 시스템 구성도

2026-10-11 부터 운영(prod)은 Lightsail 이다. 예전 EB · RDS · Python 서버는 1주 관찰 후 내린다 ([deploy/lightsail/DECOMMISSION.md](./deploy/lightsail/DECOMMISSION.md)).

```
   디자이너 https://www.merci-momong.com        운영팀 https://admin.merci-momong.com
                    │                                        │
                    ▼                                        ▼
   ┌─────────────────────────────────┐     ┌─────────────────────────────────┐
   │ user frontend (Next.js)          │     │ admin frontend (Next.js)         │
   │ Amplify new_momong-user (main)   │     │ Amplify new_momong-admin (admin) │
   │ 얼굴 측정: 브라우저 (MediaPipe+TS) │     │ 얼굴 측정 테스트: 브라우저         │
   └───────┬──────────────┬──────────┘     └──────────────┬──────────────────┘
           │ JWT bearer   │ presigned PUT                  │ JWT bearer (admin)
           ▼              ▼                                ▼
   ┌───────────────────────────────────────────┐   ┌───────────────────────────┐
   │ Lightsail momong-prod-api (3.36.224.81)   │   │ S3 momong-prod (비공개)     │
   │ https://manager-api.merci-momong.com/api  │──►│ face-analysis/ · pre-surveys/│
   │ Docker: caddy(HTTPS) → api(NestJS :3200)   │   │ 읽을 때마다 presigned GET   │
   └───────────────────┬───────────────────────┘   └───────────────────────────┘
                       │ TypeORM (SSL)
                       ▼
   ┌───────────────────────────────────────────┐
   │ Lightsail DB momong-prod-db                │
   │ PostgreSQL 18.6 · DB momong_prod · 비공개   │
   └───────────────────────────────────────────┘
```

- 얼굴 측정은 브라우저가 하고 백엔드는 결과를 검증 · 저장만 한다. Python 서버(`face_landmark`)는 운영에서 쓰지 않는다.
- 사진 주소는 서명 없이 저장하고, API 가 응답할 때 새로 서명한다 (`S3Service.refreshOwnUrls`).
- 이전 기록: [INFRA-MIGRATION.md](./INFRA-MIGRATION.md) · 전환 런북: [deploy/lightsail/README.md](./deploy/lightsail/README.md)

---

## 2. 기술 스택

| 영역 | 기술 | 비고 |
|---|---|---|
| Backend | NestJS 11 + TypeORM | port 3200 (local) |
| DB | PostgreSQL 18 (운영) / 17 (로컬) | Lightsail DB `momong-prod-db` (운영), 로컬 Postgres.app `momong_dev` |
| Frontend (user) | Next.js 16 + React 19 + Tailwind v4 | port 3203 (local) |
| Frontend (admin) | Next.js 16 + React 19 + Tailwind v4 | port 3202 (local) |
| 인증 | JWT (HS256) | secret = `JWT_SECRET` env |
| 얼굴 자동 측정 | 브라우저 — MediaPipe FaceLandmarker 0.10.35 + TS 판정 (`frontend/*/src/lib/face-measure`) | 2026-10-11 운영 반영. 예전 Python `face_landmark/` 는 안 쓴다 |
| 클라이언트 얼굴 검출 | `@mediapipe/tasks-vision` | CDN 모델, 픽스된 버전 0.10.35 |
| 애니메이션 | `motion/react` | |
| 이미지 저장 | AWS S3 (`momong-prod`, 로컬 `momong-dev`) | presigned URL PUT/GET. DB 에는 서명 없는 주소 |
| E2E 테스트 | Playwright | `e2e/` 디렉토리 |
| 배포 (backend) | GitHub Actions → Docker 이미지 → Lightsail (SSH) | `.github/workflows/deploy-backend.yml`, `deploy/lightsail/` |
| 배포 (frontend) | AWS Amplify (auto on push) | `amplify.yml` |

---

## 3. 디렉토리 구조

```
new_momong/
├─ backend/                       NestJS API 서버
│  ├─ src/
│  │  ├─ admin/                   어드민 인증 + 유저 관리
│  │  ├─ auth/                    매장(디자이너) 회원/로그인
│  │  ├─ customers/               고객 정보
│  │  ├─ consultations/           컨설팅 기록 (FIT/3WAY 공용)
│  │  ├─ shares/                  공유 링크
│  │  ├─ pre-surveys/             사전설문지 (공개 토큰 기반)
│  │  │  ├─ pre-surveys.entity.ts        (table: pre_surveys)
│  │  │  ├─ pre-surveys.service.ts       (토큰 생성/조회/저장 + photoDisplayUrls 매핑)
│  │  │  └─ pre-surveys.controller.ts    (인증 + 공개 토큰 endpoint)
│  │  ├─ feature-settings/        기능 플래그 (FIT/3WAY/코스 on-off)
│  │  ├─ module-configs/         얼굴분석 모듈 표시 설정 (라벨/순서/노출/단위)
│  │  │  ├─ module-config.entity.ts      (table: module_configs)
│  │  │  ├─ module-configs.service.ts    (조회/수정 + 24개 시드 + 새 모듈 자동생성)
│  │  │  └─ module-configs.controller.ts (공개 조회 + admin 수정)
│  │  ├─ storage/                 S3 presigned URL (s3.service.ts — 얼굴 사진 · 사전설문 사진)
│  │  ├─ face-analysis/           얼굴 측정 결과 저장 (측정은 브라우저)
│  │  │  ├─ face-analysis.entity.ts        (table: face_analysis_results)
│  │  │  ├─ face-measure.ts                (결과 검증 · 키 표 · final 재계산)
│  │  │  ├─ face-analysis.service.ts       (검증 후 DB 저장 + 기록 조회)
│  │  │  └─ face-analysis.controller.ts    (user/admin 분리 endpoint)
│  │  └─ common/                  미들웨어/필터
│  ├─ migrations/                 운영 DB 수동 마이그레이션 SQL
│  │  ├─ 001_create_face_analysis_results.sql
│  │  ├─ 002_add_source_to_face_analysis_results.sql
│  │  ├─ 003_create_pre_surveys.sql
│  │  ├─ 004_create_module_configs.sql
│  │  ├─ 005_face_measure_keys.sql   (+ .down) 결과 키 → 화면 항목 id
│  │  └─ 006_s3_bucket_rename.sql    (+ .down) 사진 주소 버킷 변경 · 서명 제거
│  └─ Dockerfile                  운영 이미지 (node:22, migrations 포함)
├─ frontend/
│  ├─ user/                       디자이너용 (3203)
│  │  └─ src/
│  │     ├─ app/
│  │     │  ├─ (app)/             공통 AppHeader layout (인증 필요)
│  │     │  │  ├─ /3way, /3way/consulting
│  │     │  │  ├─ /fit
│  │     │  │  ├─ /consulting/start
│  │     │  │  └─ /customers, /customers/[id]
│  │     │  ├─ login, signup, find-id, reset-password
│  │     │  ├─ share/[token]      컨설팅 결과 공유 (공개, 비밀번호)
│  │     │  └─ pre-survey/[token] 사전설문지 작성 (공개, 토큰만)
│  │     ├─ components/
│  │     │  ├─ steps/             FIT 컨설팅 step 컴포넌트
│  │     │  ├─ 3way/              3WAY 컨설팅 화면 (28+ 컴포넌트)
│  │     │  ├─ pre-survey/        사전설문 8섹션 + PageLayout + PhotoUploader
│  │     │  └─ ui/                공용 UI (Modal, ProgressBar 등)
│  │     ├─ contexts/             AuthContext, FeaturesContext
│  │     └─ utils/                api.ts, 3way-api.ts, face-analysis-api.ts, pre-survey-api.ts, image-resize.ts
│  └─ admin/                      운영자용 (3202)
│     └─ src/
│        ├─ app/                  /dashboard, /users, /features, /face-analysis-test, /face-modules
│        ├─ components/           AdminHeader, AdminFaceAnalysisCapture, FaceOverlay, useFaceDetector
│        └─ utils/                api.ts, auth.ts, face-analysis-api.ts, image-resize.ts
├─ .github/workflows/             deploy-backend.yml (GitHub Actions → Lightsail)
├─ deploy/lightsail/              docker-compose · Caddyfile · 서버 세팅 · 런북 · 예전 인프라 정리(DECOMMISSION.md)
├─ amplify.yml                    Amplify 빌드 설정 (user/admin 동시 정의)
├─ e2e/                           Playwright E2E
├─ figma/                         Figma Make 원본 (참고용)
├─ docs/                          기능별 상세 설계 노트 (얼굴분석 매핑/동적구조, 3WAY 디자인방향 로직, 디자이너 폼)
├─ PLANNING.md                    제품 정의
├─ ARCHITECTURE.md                본 문서
├─ README.md                      실행/운영
└─ TODO.md                        남은 작업
```

### 3-1. 프론트 공통 코드 중복 (의도된 것 — 합칠 수 없음)

`user` 와 `admin` 은 **완전히 독립된 두 Next.js 앱**이다. `amplify.yml` 이 각 앱의
`appRoot` 안에서 따로 `npm ci` 를 돌리므로, `frontend/` 상위에는 `node_modules` 가 없다.

그래서 아래 두 파일은 **양쪽에 동일한 복사본으로 존재한다.**

| 파일 | user | admin |
|---|---|---|
| `useFaceDetector.ts` | `src/components/3way/` | `src/components/` |
| `image-resize.ts` | `src/utils/` | `src/utils/` |

`frontend/shared/` 로 빼는 방법은 **검증 결과 실패한다** — Turbopack 이 프로젝트 루트
바깥 경로를 해석하지 못하고(`Module not found: Can't resolve '@shared/...'`),
TypeScript 도 `react` / `@mediapipe/tasks-vision` 을 해석하지 못한다.

> **합치려면**: `frontend/` 를 npm workspaces 로 전환 + `amplify.yml` 의 `npm ci` 를
> repo 루트로 이동 (또는 `next.config.ts` 에 `turbopack.root` 지정).
> 배포 구조 변경이라 보류 중.
>
> **그때까지**: 두 파일 상단에 동기화 경고 주석이 달려 있다. **한쪽을 고치면 반드시 나머지도 같이 고칠 것.**

---

## 4. 데이터 모델

> 컬럼 상세는 `backend/src/**/*.entity.ts` 가 정답. 여기는 개요.

| 엔티티 | 키 컬럼 | 비고 |
|---|---|---|
| `users` | id, email, store_name, owner_name, password_hash, phone, status, role | 디자이너 |
| `customers` | id, user_id, name, phone, gender, age_group, memo | 고객 |
| `consultations` | id, user_id, customer_id, visit_date, designer_name, after_note, client_info(jsonb), today_keyword, fashion_style, face_image_type, hair_condition, hair_style_proposal, today_design, next_direction, design_cycle_guide | FIT + 3WAY 공용 |
| `consultation_shares` | id, consultation_id, token, password, expires_at | 공유 링크 |
| `admin_accounts` | id, email, password_hash | 디자이너 users 와 별도 |
| `feature_settings` | id(=1), fit_enabled, three_way_enabled, course_*_enabled | 싱글톤 |
| `face_analysis_results` | id, user_id, customer_id, detection_type(WNC/SNH), source(consultation/admin_test), face_image_url, python_analysis_result(jsonb), client_provided_data(jsonb), detected_at | 한 분석 = WNC + SNH 2행 |
| `pre_surveys` | id, user_id, customer_id, token(unique), answers(jsonb), filled_at, created_at, updated_at | 디자이너 발급 토큰으로 고객이 방문 전 작성. 사진 URL 도 answers 안에 raw S3 URL 로 저장 |
| `module_configs` | id, axis(WNC/SNH), module_key, label, sort_order, display, unit, updated_at | 얼굴분석 모듈의 **표시** 설정 (전역). `(axis, module_key)` unique. 측정값과 분리된 표시 SSOT — 상세는 [docs/face-analysis-dynamic-architecture.md](./docs/archive/face-analysis-dynamic-architecture.md) |

### 4-1. consultation 에서 얼굴 분석 결과 참조

`consultations.client_info.threeWay.faceAnalysis` jsonb 안에:

```jsonc
{
  "wncId": "uuid-...",           // face_analysis_results FK 역할
  "snhId": "uuid-...",
  "wncFinal": "W",               // 빠른 조회용 캐시
  "snhFinal": "N",
  "imageType": "W / N",
  "faceImageUrl": "https://momong-prod.s3.../face-analysis/<uid>/<uuid>.jpg"   // 서명 없이 저장
}
```

→ DB schema 변경 없이 jsonb 만으로 연결. 한 컨설팅 = 한 행 + face_analysis_results 의 2행.

### 4-3. 모몽 OS 연동 (리포트 → 직원 앱 고객 기록)

`backend/src/os-sync/` — 상담 저장 · 수정 · 삭제, 공유 링크 만들기 때 `OsSyncService` 가
모몽 OS(`momong9311-dot/merci-care-cloudflare`) `POST /api/consult-report` 로 요약을 보낸다
(헤더 `x-merci-key`, 기다리지 않음 · 실패해도 저장은 그대로). env `MOMONG_OS_URL` + `MOMONG_OS_KEY`.
보내는 것: 상담 id · 매장(`users.store_name`) · 담당 · 날짜 · 코스 · 고객(이름 · 전화 · 성별 · 연령대) ·
요약(`consult-summary.ts` — 이미지 타입 · 원하는 이미지 · 키워드 · 모발 상태 · 오늘 디자인 · 다음 방향 ·
관리 주기 · 애프터 노트) · 공유 링크와 비밀번호. 모몽 OS 는 전화번호 + 이름으로 자기 고객을 찾아
고객 창 '헤어컨설팅 리포트'에 보여 준다. 1WAY 스타일 id → 이름 표는 `HairConsulting.tsx` 의 옵션과 맞출 것.

### 4-2. face_analysis_results.python_analysis_result jsonb 구조

> 컬럼 이름은 예전 그대로지만 2026-10-10 부터 내용은 **브라우저 측정 결과**다.
> `results` 키 = 화면 항목 id (`faceline`, `facelen` …). 예전 Python 기록도 `migrations/005` 로 같은 키로 바꿨고,
> 웹으로 옮기지 않은 7개 모듈(WNC 1·4·10, SNH 1·3·8·10)만 예전 번호 키로 남아 있다.

```jsonc
{
  "final": "W",                    // 다수결 W/N/C 또는 S/N/H — 서버가 results 로 다시 계산
  "counts": { "W": 4, "N": 2, "C": 1 },
  "engine": { "name": "face-measure-web", "version": "1.0-mp0.10.35" },  // 브라우저 측정 기록만
  "results": {
    "faceline": {
      "name": "페이스라인",
      "grade": "W",
      "value": 1.42,                // optional, 모듈마다 다름
      "description": "...",          // optional
      "measurement": {               // 오버레이 그리기용
        "image_size": { "width": 800, "height": 1000 },
        "shapes": [
          { "type": "rectangle", "points": [...], "stroke": "#A52A2A", "dashed": true },
          { "type": "text", "point": {...}, "text": "1.42" }
        ]
      }
    }
  }
}
```

---

## 5. API 구조

> 전역 프리픽스 `/api` (`main.ts` 의 `setGlobalPrefix('api', { exclude: ['/'] })`).
> 정확한 시그니처/스키마는 Swagger 가 자동 생성: `http://localhost:3200/api/docs` (Basic Auth)

가드 표기: **J** = `JwtAuthGuard` (디자이너 토큰) · **A** = `AdminGuard` (어드민 토큰) · **공개** = 인증 없음

### 5-0. 헬스 체크
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| GET | `/` | 공개 | 헬스 체크 (배포 워크플로가 확인). `{ status, uptime, timestamp }` (프리픽스 제외 대상) |

### 5-1. 인증/유저 (`/api/auth`)
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| POST | `/signup` | 공개 | 디자이너 가입 (`status: pending`) |
| POST | `/login` | 공개 | 로그인 |
| POST | `/find-id` | 공개 | 아이디(이메일) 찾기 |
| POST | `/reset-password` | 공개 | 비밀번호 재설정 |
| GET | `/me` | J | 내 정보 |

- 디자이너 status: `pending` → admin 승인 → `approved` (거절 시 `rejected`)

### 5-2. 고객 (`/api/customers`) — 전부 **J**
`GET /` · `GET /:id` · `POST /` · `PATCH /:id` · `DELETE /:id`

### 5-3. 컨설팅 (`/api/consultations`) — 전부 **J**
| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/` | 저장 (body 의 `customerId` 로 고객 연결, 전화번호 upsert 폴백) |
| GET | `/` | 내 컨설팅 목록 |
| GET | `/by-customer/:phone` | 전화번호로 조회 (레거시 경로) |
| GET | `/by-customer-id/:customerId` | **고객 ID 로 조회 (현재 프론트가 쓰는 경로)** |
| GET | `/:id` | 단건 조회 |
| PATCH | `/:id` | 수정 |
| DELETE | `/:id` | 삭제 |

### 5-4. 공유 링크 (`/api/shares`)
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| POST | `/:consultationId` | J | 공유 링크 발급 (비밀번호 지정) |
| GET | `/by-consultation/:consultationId` | J | 해당 컨설팅의 발급된 링크 조회 |
| POST | `/:token/verify` | 공개 | 비밀번호 검증 후 컨설팅 내용 반환 |

> 공유 페이지는 비밀번호를 **POST body 로** 보내 검증한다. 토큰만으로 조회하는 `GET /:token` 은 **없다.**

### 5-5. 얼굴 분석 (`/api/face-analysis`)
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| POST | `/upload-url` | J | PUT presigned URL 발급 |
| POST | `/analyze` | J | 브라우저 측정 결과 검증 + 저장 (`source=consultation`). 촬영본은 우리 버킷 URL 만 |
| POST | `/admin/upload-url` | A | admin 테스트용 presigned URL |
| POST | `/analyze-test` | A | 위와 같음, `source=admin_test` |
| GET | `/admin/history?limit=N` | A | admin_test 기록 목록 |
| DELETE | `/admin/:id` | A | WNC/SNH 짝 삭제 |

### 5-6. 사전설문지 (`/api/pre-surveys`)
**디자이너** (J, owner 확인)
| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/` | 토큰 발급 (body: `{ customerId }`) |
| GET | `/by-customer/:customerId` | 고객별 설문 목록 |
| GET | `/:id` | 단건 상세 (answers + `photoDisplayUrls` 매핑) |
| DELETE | `/:id` | 삭제 |

**고객** (공개 — 토큰 자체가 권한)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/token/:token` | 설문 + 작성중 답변 + `photoDisplayUrls`(signed GET) |
| PATCH | `/token/:token` | `{ answers, submit? }`. `submit=true` 면 `filled_at` 세팅 (제출 후 수정 불가) |
| POST | `/token/:token/upload-url` | 사진 업로드용 S3 PUT presigned URL (5MB 제한, 제출된 설문은 거부) |

- 토큰은 `crypto.randomBytes(24).toString('base64url')` (192 bit), 만료 없음, 재발급 무제한

### 5-7. 기능 플래그
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| GET | `/api/feature-settings` | 공개 | FIT/3WAY/코스 on-off 조회 (user 프론트가 부팅 시 조회) |
| PATCH | `/api/admin/feature-settings` | A | 토글 수정 (admin `/features`) |

### 5-8. 얼굴분석 모듈 표시 설정
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| GET | `/api/module-configs` | 공개 | 모듈 라벨/순서/노출/단위 조회 (user 얼굴분석 표가 이걸로 렌더) |
| PATCH | `/api/admin/module-configs/:id` | A | 라벨/순서/노출/단위 수정 (admin `/face-modules`) |

> 분석 응답에 설정에 없는 `module_key` 가 오면 백엔드가 행을 **자동 생성**(`display:false`)한다.
> 설계 배경: [docs/face-analysis-dynamic-architecture.md](./docs/archive/face-analysis-dynamic-architecture.md)

### 5-9. Admin (`/api/admin`)
| 메서드 | 경로 | 가드 | 설명 |
|---|---|---|---|
| POST | `/auth/login` | 공개 | 어드민 로그인 |
| GET | `/users` | A | 전체 디자이너 목록 |
| GET | `/stats` | A | 가입/승인 통계 |
| PATCH | `/users/:id/approve` | A | 디자이너 승인 |
| PATCH | `/users/:id/reject` | A | 디자이너 거절 |

---

## 6. 얼굴 자동 측정

### 6-0. 지금 구조 (2026-10-10 ~)

- 측정은 **브라우저**: `frontend/user/src/lib/face-measure/` (admin 은 같은 코드의 복사본 `frontend/admin/src/lib/face-measure/`)
  - 랜드마크: `@mediapipe/tasks-vision` FaceLandmarker 0.10.35 (CPU)
  - 판정: Python 모듈 19개를 TS 로 옮긴 것 (`form.ts` 7+1 · `prop.ts` 10+1). 17개는 new 화면 항목 id 키, 1way 표 전용 피부톤 · 코 폭은 예전 번호 키 `1` · `10`. CLAHE · Canny · Sobel 등은 `imageops.ts` 에 직접 구현
  - 촬영본을 **업로드 전에** 측정 → 얼굴을 못 찾으면 올리지 않는다 → 업로드 → `POST /face-analysis/analyze` 로 결과 저장
- 옮기지 않은 Python 모듈 5개 (WNC 4 윤곽 · 10 입술산, SNH 1 피부톤밝기 · 3 눈썹두께 · 8 눈밑지방) — 어느 화면에도 표시되지 않는다. 화면 항목 중 눈썹 방향 · 눈 앞머리 · 코 높이는 측정 모듈이 없다
- Python 과의 비교 · 검증 도구: `tools/face-baseline/` (기준값 · 비교 · 비교 이미지 · API 점검)
- 이식 계획 · 검증 결과: [INFRA-MIGRATION.md §1-1 · §6](./INFRA-MIGRATION.md)

### 6-1 ~ 6-3. (예전) face_landmark Python 서버

> 운영은 이전 배포 전까지 이 서버를 쓴다. 배포 · 1주 관찰 후 종료 예정. 아래는 기록용.

별도 repo: `/Users/won/Development Project/NAS-Projects/02-Work/W007-MerciMomong/face_landmark/`

#### 구조
- FastAPI 앱 (`application.py`) — `/analyze`, `/analyze-url`, `/analyze-base64`, `/health`
- `analyze_face.py` — subprocess 진입점, 모듈 24개 호출
- `modules/` — **24개 = WNC 10 + SNH 14** (`WNC_TYPE_01_skin_tone.py` 등). 디렉토리 파일 수 = 레지스트리 등록 수
  - `SNH_TYPE_07_eyelid.py`(쌍꺼풀 형태) · `SNH_TYPE_08_eye_fat.py`(눈 밑 지방) 는 파일만 있고
    `snh_modules` dict 에 등록되지 않아 오래 실행되지 않았다. **2026-08-22 에 등록 복구** —
    동시에 나머지 22개와 동일한 반환 규격(`value` / `description` / `measurement`)으로 맞췄다.
  - 두 모듈은 `module_configs` 에 `display:false` 로 시드된다. 노출하려면 admin `/face-modules` 에서 켠다.
- MediaPipe Face Mesh 468 landmarks + OpenCV 영상 분석

#### 분석 모듈 분류

**WNC (Warm / Neutral / Cool) — 10 모듈**
1 피부톤 · 2 턱각도 · 3 광대발달 · 4 윤곽라인 · 5 눈썹형태
6 눈형태 · 7 눈꼬리각도 · 8 코형태 · 9 입술두께 · 10 입술산형태

**SNH (Soft / Neutral / Hard) — 14 모듈**
1 피부톤밝기 · 2 얼굴길이 · 3 눈썹두께 · 4 눈썹-눈거리
5 눈사이거리 · 6 눈바깥여백 · **7 쌍꺼풀형태** · **8 눈밑지방**
9 코길이 · 10 코너비 · 11 중안부비율 · 12 인중길이 · 13 입너비 · 14 턱길이

각 모듈은 `{grade, value, description, measurement}` 반환. measurement 는 오버레이 좌표 데이터.

#### measurement schema (웹 측정도 같은 규격)

frontend `FaceOverlay` 가 그릴 수 있는 도형:
- `point`, `line`, `polyline`, `polygon`, `rectangle`, `circle`, `text`
- 좌표는 원본 이미지 절대 픽셀 (image_size 기준)
- 색상/두께/dashed 등 스타일 옵션 포함

**좌표 키 규약** (2026-08-22 정리)

| 도형 | 좌표 키 |
|---|---|
| `point` · `circle` · `text` | `point: {x, y}` (+ `circle` 은 `radius`) |
| `line` · `polyline` · `polygon` · `rectangle` | `points: [{x, y}, ...]` |

> ⚠️ 과거 일부 모듈(SNH_04 · SNH_13)이 `circle` 에 `center` 키를 보내
> `FaceOverlay` 가 `shape.point.x` 에서 터지던 버그가 있었다. Python 쪽을 `point` 로 통일했고,
> `FaceOverlay` 는 이미 저장된 과거 jsonb 호환을 위해 `point ?? center` 둘 다 받는다.

---

## 7. S3 / 환경 분리

환경은 prod(AWS) · dev(로컬) 둘뿐이다. staging 은 없다.

| 환경 | S3 버킷 | 백엔드 | DB |
|---|---|---|---|
| dev (로컬) | `momong-dev` (localhost CORS) | localhost:3200 | Postgres.app `momong_dev` |
| prod | `momong-prod` (`https://*.merci-momong.com` CORS) | Lightsail `momong-prod-api` | Lightsail `momong-prod-db` / `momong_prod` |

> 예전 운영 자원(`momong-staging` 버킷 · EB `Momong-staging-env` · `momong-face-analyze-staging-env` · RDS `momong-staging`)은
> 이름에 staging 이 있지만 실제 운영이었다. 2026-10-11 전환 후 [DECOMMISSION.md](./deploy/lightsail/DECOMMISSION.md) 일정대로 내린다.

### S3 키 구조
- 사용자 얼굴 사진: `face-analysis/<userId>/<uuid>.<ext>`
- admin 테스트: `face-analysis/admin/<uuid>.<ext>`
- 사전설문 사진: `pre-surveys/<customerId>/<uuid>.<ext>`

### S3Client 옵션 (브라우저 PUT 호환)
`S3Service`(`backend/src/storage/s3.service.ts`) 의 `S3Client` 인스턴스는 다음 옵션 필수:
```ts
new S3Client({
  region,
  credentials,
  requestChecksumCalculation: 'WHEN_REQUIRED',   // presigned URL 에 x-amz-checksum-* 자동 추가 끄기
  responseChecksumValidation: 'WHEN_REQUIRED',
})
```
AWS SDK v3 가 기본으로 추가하는 CRC32 체크섬 헤더 때문에 브라우저 fetch PUT 이 SignatureDoesNotMatch 로 거부되던 문제를 해결. face-analysis 와 pre-surveys 양쪽 모두에 영향.

### CORS 정책 (`momong-prod`)
```json
AllowedOrigins: ["https://*.merci-momong.com"]
AllowedMethods: ["PUT", "POST", "GET", "HEAD"]
```
버킷은 퍼블릭 접근 차단. 접근은 IAM 사용자 `momong-prod-s3` (이 버킷만 허용하는 인라인 정책) 키로만.

---

## 8. 배포 흐름

### 8-1. Backend (자동)
1. `main` 에 `backend/` · `deploy/lightsail/` 변경 push → GitHub Actions ([.github/workflows/deploy-backend.yml](.github/workflows/deploy-backend.yml))
2. Docker 이미지 빌드 → 파일로 저장 → SSH 로 서버에 복사
3. 서버 `~/momong` 에서 `docker load` → `docker compose up -d`
4. 서버 안에서 `GET /` 응답 확인. 2분 정도
- Secrets: `LIGHTSAIL_HOST` · `LIGHTSAIL_USER` · `LIGHTSAIL_SSH_KEY`
- 서버 관리 명령 (로그 · 재시작): [deploy/lightsail/README.md](./deploy/lightsail/README.md) "서버 관리"

### 8-2. Frontend (자동)
- user: Amplify `new_momong-user` 가 `main` 을 watch
- admin: Amplify `new_momong-admin` 도 `main` 을 watch (2026-10-21 `admin` 브랜치에서 변경 · `admin` 브랜치 삭제)
- 브랜치는 `dev` · `main` 두 개. PR 은 `dev` 로 받고, `dev` 를 `main` 에 빨리감기로 반영한다 (`dev` 는 Amplify 에 연결되지 않아 배포되지 않음)
- `amplify.yml` 에 각 앱의 appRoot 정의 (`frontend/user`, `frontend/admin`)
- 빌드 시간: 각 3-5분

### 8-3. Python 서버 (face_landmark) — 운영에서 안 씀
- 예전 EB `momong-face-analyze-staging-env` 는 2026-10-18 종료, 저장소 배포 워크플로도 끔
- 웹 · Python 비교 화면(`test` 코스)도 2026-10-18 삭제 — 로컬에서도 띄울 일이 없다

### 8-4. DB 마이그레이션 (수동)
- **`synchronize` 는 모든 환경에서 꺼져 있다** (2026-10-10, TODO D1). 구조 변경은 `backend/migrations/*.sql` 로만
- 빈 DB: `000_baseline_schema.sql` 한 번 (앱 테이블 9개, 001~004 포함)
- 운영 · 기존 DB: 아직 적용 안 한 번호만 psql 로 수동 실행 (운영 DB 는 비공개라 서버에 설치된 `psql` 18 로 실행)
  - `001_create_face_analysis_results.sql` (테이블 생성)
  - `002_add_source_to_face_analysis_results.sql` (source 컬럼)
  - `003_create_pre_surveys.sql` (pre_surveys 테이블 + 인덱스 3개)
  - `004_create_module_configs.sql` (module_configs 테이블 — 첫 부팅 시 24개 시드 자동 삽입)
  - `005_face_measure_keys.sql` (+ `.down.sql`) — 측정 결과 · module_configs 의 키를 모듈 번호 → 화면 항목 id
  - `006_s3_bucket_rename.sql` (+ `.down.sql`) — 사진 주소의 버킷 변경 · 서명 제거 (`-v old_bucket=… -v new_bucket=…`)
  - 운영 `momong_prod` 는 2026-10-11 전환 때 005 · 006 까지 적용됨

---

## 9. 환경 변수 (운영)

### Backend (서버 `~/momong/.env.prod`, Git 에 넣지 않음)

틀과 설명: [deploy/lightsail/.env.prod.example](./deploy/lightsail/.env.prod.example)

| 키 | 용도 |
|---|---|
| `NODE_ENV=production` · `PORT=3200` | SSL ON (synchronize 는 코드에서 항상 OFF) |
| `DB_HOST/PORT/USERNAME/PASSWORD/DATABASE` | Lightsail DB `momong-prod-db` / `momong_prod` |
| `JWT_SECRET` | JWT 서명 (2026-10-11 새로 만듦 → 전환 때 모두 재로그인) |
| `ADMIN_*` · `ADMIN_SEED_*` | 관리자 시드 (계정이 이미 있어 실제로는 안 쓰임) |
| `ALLOWED_ORIGINS` | `https://www.merci-momong.com,https://admin.merci-momong.com` |
| `FRONTEND_URL` | 공유 링크 base URL (`https://www.merci-momong.com`) |
| `AWS_REGION` · `AWS_S3_BUCKET` | `ap-northeast-2` · `momong-prod` |
| `AWS_ACCESS_KEY_ID` / `SECRET_ACCESS_KEY` | IAM 사용자 `momong-prod-s3` |
| `AWS_PRESIGNED_EXPIRES_IN` | 기본 300 |
| `SWAGGER_USER` / `SWAGGER_PASSWORD` | Swagger Basic Auth |

`PYTHON_SERVER_URL` 은 더 이상 쓰지 않는다.

### Frontend (Amplify Environment Variables)

| 키 | 값 (운영) |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://manager-api.merci-momong.com/api` |

---

## 10. 로컬 개발 환경

> 자세한 실행 절차는 [README.md](./README.md). 여기는 인프라 차이점만.

| 항목 | 로컬 | 운영 |
|---|---|---|
| DB | Postgres.app `momong_dev` | Lightsail DB `momong_prod` |
| backend | `npm run start:dev` (3200) | Lightsail Docker (GitHub Actions 자동 배포) |
| user frontend | `PORT=3203 npm run dev` | Amplify |
| admin frontend | `PORT=3202 npm run dev` | Amplify |
| S3 | `momong-dev` (CORS: localhost) | `momong-prod` (CORS: `*.merci-momong.com`) |
| 인증 | 자동 시드 admin (`admin@momong.com` / `!Password1234`) | env 통한 강한 시드 |

---

## 11. 보안/운영 메모

- **JWT secret** — env 로 강제. 운영에선 절대 default 사용 금지
- **얼굴 이미지 원본 보존 정책** — 현재 영구. S3 lifecycle 정책 (30일/90일) 추후 검토
- **운영 DB 는 비공개** — 맥에서는 DataGrip SSH 터널(서버 3.36.224.81 경유)로만 접속. 읽기 전용 연결 권장
- **운영 DB 의 빈 예전 테이블 4개** (`image_detection_results` · `image_detection_types` · `image_analysis_result_files` · `manager`) — 옛 momong_backend 것, 코드에서 안 씀. 정리 때 삭제 검토
