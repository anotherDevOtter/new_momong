# 체형 리포트 이미지 (public/new/body/)

파일을 이 폴더에 넣기만 하면 상담 화면·리포트에 바로 나온다.
없는 파일은 기존 SVG 그림이 대신 나오므로, 하나씩 채워 넣어도 된다.

- 형식: **.webp** (PNG 를 만들었다면 webp 로 변환 — 파일명 확장자까지 똑같이)
- 공통 톤: 흰/아이보리 배경, 무채색 위주, 미니멀 에디토리얼. 글자·로고·워터마크 없음.
- 실존 인물·연예인 얼굴 금지 (얼굴은 잘리거나 흐리게).

## 1. 골격 타입 (3장) — 리포트 BODY TYPE 머리 · 3:4 세로, 900×1200

| 파일 | 프롬프트 |
|---|---|
| type-straight.webp | Minimal fashion editorial illustration of a woman's upper body to thigh, front view, STRAIGHT body type: thick, three-dimensional ribcage, straight broad shoulders, high bust, short neck, firm and toned, wearing a plain fitted ivory knit top and straight slacks. Face cropped out. Soft beige line drawing with light grey shading on an off-white background, no text. |
| type-wave.webp | Same style. WAVE body type: thin flat torso, narrow sloping shoulders, long slender neck, low bust, soft curves, lower body weighted hips, wearing a soft fitted blouse tucked into a high-waist flared skirt. Face cropped out. No text. |
| type-natural.webp | Same style. NATURAL body type: wide angular frame, broad square shoulders, prominent collarbones, long limbs, balanced proportions, wearing an oversized linen shirt and wide trousers. Face cropped out. No text. |
| type-straight-side.webp · type-wave-side.webp · type-natural-side.webp | 같은 사람의 옆모습. 세 명이 나란히 선 원본(1536×1024)을 3등분해 앞모습(type-*.webp)과 같은 키·위치로 900×1200 흰 배경에 맞춤. 리포트 맨 위에 앞모습과 나란히 나온다. |
| celeb-s-1~4.webp · celeb-m-1~3.webp | S형·M형 실루엣 대표 연예인 사진 (M형: 에스파 닝닝 · 지젤 · 아이브 리즈, O형 celeb-o-1~4: 트와이스 지효 · 조이 · 트와이스 정연 · 현아, I형 celeb-i-1~3: 아이유 · 윈터 · 제니, A형 celeb-a-1~3: 카리나 · 수지 · 아이브 장원영, Q형 celeb-q-1~3: 화사 · 효린 · 제시, T형 celeb-t-1~3: 한소희 · 다니엘 · 있지 유나, Y형 celeb-y-1~3: 나나 · 리사 · 한예슬, W형 celeb-w-1~3: 진서연 · 티파니 · 공효진) (bodyTypeGuide 의 celebs 순서: 안유진 · 가비 · 차주영 · 김혜수). 600×800. 다른 실루엣은 celeb-<실루엣>-<번호>.webp 로 넣고 bodyAssets.tsx 의 CELEB_PHOTOS 에 장 수를 적는다. 연예인 사진은 쓰기 전 사용 권리 확인 필요. |

> 세 장은 한 대화에서 연달아 만들어 톤(선 굵기·색)이 같게.

> **현재 들어간 파일 (실사 사진):** 위 프롬프트 대신 실사 사진으로 만들었다. 같은 모델·같은 하얀 피부·같은 자세·머리 묶음,
> 검정 튜브톱 + 검정 3부 쇼츠, 흰 배경, 얼굴은 눈 아래로 잘림. 2:3 원본(1024×1536)을 좌우 배경을 늘려 3:4(900×1200)로 맞춤.
> 스트레이트 = 짧은 허리·짧은 목·탄탄한 상체 / 웨이브 = 긴 허리·낮은 골반·여리여리 / 내추럴 = 쇄골·어깨뼈·무릎·발목뼈가 드러남.

## 2. 실루엣 9유형 — 상담 실루엣 선택 · 리포트 SILHOUETTE · 1:2 세로, 600×1200

공통 프롬프트 앞부분:
`Minimal flat fashion figure illustration, full body front view, faceless mannequin-like woman in a plain ivory bodysuit, thin black outline with very light grey fill, centered on pure white background, no text, consistent style across a series. Body silhouette: `

| 파일 | 뒷부분 |
|---|---|
| sil-s.webp | S — hourglass: full bust, very narrow waist, full hips, toned |
| sil-m.webp | M — rectangle: straight hip line, short waist, sturdy torso |
| sil-o.webp | O — round: thick rounded torso, fuller midsection |
| sil-i.webp | I — straight and slim: flat narrow torso with no curves, delicate |
| sil-a.webp | A — triangle: narrow shoulders, flat torso, gently wider hips |
| sil-q.webp | Q — pear: narrow upper body, prominent hips and outer thighs |
| sil-t.webp | T — inverted triangle: broad bony shoulders, slim hips |
| sil-y.webp | Y — balanced golden ratio: broad shoulders, defined waist, slim long legs |
| sil-w.webp | W — straight: shoulders, waist and hips all in one straight line, angular |

> **현재 들어간 파일 (3D 렌더):** 위 프롬프트 대신 골격 타입 3장과 같은 3D 캐릭터(같은 얼굴·머리·피부톤·검정 수영복·자세, 흰 배경)로
> 유형별 체형만 바꿔 만들고, 몸 위에 유형 모양(흰색 반투명 채움 + 회색 테두리)을 올렸다.
> S 모래시계 · M 둥근 직사각형 · O 타원 · I 좁은 직사각형 · A 사다리꼴 · Q 서양배 · T 역삼각형 · Y Y자 · W 직사각형.
> 2:3 원본(1024×1536)의 가운데를 1:2로 잘라 600×1200으로 맞춤.

## 3. 소재 (20장) — 리포트 FABRIC · 1:1, 600×600

현재 들어 있는 20장(2026-12-11): ChatGPT 이미지 생성으로 10개씩 한 장(5×2)에 만들어 칸별로 잘라 320×320 으로 저장.
모두 같은 조명·배경(#F2F0EC)·살짝 접힌 3D 렌더 스타일. 프롬프트 요지: `photorealistic 3D render of a small square fabric swatch with a soft gentle fold, studio soft lighting, subtle shadow, plain very light warm-grey background, no text`.
하나만 바꿀 때도 같은 스타일로 맞춰 주세요.

(예전) 공통: `Extreme close-up macro photo of folded ___ fabric, soft natural daylight, neutral color, fills the frame, no text.`

| 파일 | 소재 | ___ 에 넣을 말 |
|---|---|---|
| fabric-cashmere.webp | 캐시미어 | oatmeal cashmere knit |
| fabric-silk.webp | 실크 | ivory silk satin |
| fabric-cotton.webp | 면 | white cotton jersey |
| fabric-wool.webp | 울 | grey wool suiting |
| fabric-denim.webp | 데님 | indigo denim |
| fabric-leather.webp | 가죽 | smooth black leather |
| fabric-hard-leather.webp | 하드한 가죽 | stiff thick brown leather |
| fabric-suede.webp | 스웨이드 | camel suede |
| fabric-shearling.webp | 무스탕 | brown shearling with cream fleece |
| fabric-lace.webp | 레이스 | white floral lace |
| fabric-fur.webp | 퍼 | beige faux fur |
| fabric-tweed.webp | 트위드 | pastel bouclé tweed |
| fabric-chiffon.webp | 쉬폰 | sheer pale chiffon |
| fabric-organza.webp | 오간자 | translucent blush organza |
| fabric-angora.webp | 앙고라 | fluffy pink angora knit |
| fabric-polyester.webp | 폴리에스테르 | glossy smooth polyester |
| fabric-lowgauge-knit.webp | 로우게이지 니트 | chunky low-gauge cable knit |
| fabric-hemp.webp | 마 | raw natural hemp weave |
| fabric-linen.webp | 린넨 | wrinkled natural linen |
| fabric-corduroy.webp | 코듀로이 | brown corduroy |

크기는 위보다 크게 만들어도 된다(화면에서 맞춰 자른다). 비율만 지켜 주세요.

## 아이템 사진 — 리포트 ITEM(어울리는 아이템) 칸 · items/ · 3:4 세로

실루엣별 BEST/WORST 아이템에 선 그림 대신 사진을 넣는다. `bodyAssets.tsx` 의 `ITEM_PHOTOS` 에
`실루엣 → 아이템 이름 → 파일 이름` 으로 적으면 나오고, 적지 않은 아이템은 선 그림 그대로.

- 파일: `items/<실루엣 소문자>-<영문 이름>.webp` (예: `s-slim-dress.webp`)
- 자르기: 입술 바로 위부터 시작(눈·코 안 보이게), 바지·스커트 밑단과 신발까지 보이게, 3:4.
  너무 길쭉하면 아래를 자르지 않고 양옆을 흐린 배경으로 채움.
- 현재: 스트레이트 S형 13개 (오버핏 자켓은 2장 — 크게 볼 때 나란히).
- 출처: 핀터레스트 참고 사진. **고객에게 내보내기 전 사용 권리 확인 필요.**

## 남자 (male/) — 남자 고객 리포트 · 상담 화면

- `male/type-{straight,wave,natural}{,-side,-back}.webp` (900×1200): 남자 3D 모델 앞·옆·뒤. 여자 3D와 같은 방식(ChatGPT 이미지 생성, 가상 인물, 검정 박서 브리프, 흰 배경).
- `male/sil-{m,o,i,a,t,h}.webp` (600×1200): 남자 실루엣 6가지 — 스트레이트 M(근육)·O(볼륨) / 웨이브 I(슬림)·A(하체) / 내추럴 T(역삼각)·H(직선).
  2026-12-11 ChatGPT 이미지 생성으로 만들었다. 골격별 앞모습(type-*.webp)을 참고 사진으로 올리고 "같은 남자를 두 명 나란히, 왼쪽 ○형 · 오른쪽 ○형"으로 1536×1024 한 장씩(M·O / I·A / T·H) 받은 뒤,
  사람마다 반으로 잘라 1:2(600×1200)로 맞추고 여자 실루엣과 같은 방식으로 유형 모양(흰색 반투명 채움 + 회색 테두리)을 올렸다. 원본 3장은 docs/male-sil-src/.
