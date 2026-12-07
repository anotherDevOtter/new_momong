// 퍼스널컬러 12톤 리포트 데이터.
// 팔레트·스타일 무드·추천 헤어 컬러는 메르시모몽 무드보드(톤별 팔레트·스타일·헤어 컬러 차트)에서 옮겨 왔다.
// 이미지: public/personal-color/<key>/
//   style-N.jpg  스타일링 무드 사진
//   hair-N.jpg   추천 헤어 컬러 샘플 (물방울)
// desc 는 강조 구간에 <b> 를 쓴다 — PersonalColorTonePage 가 그 부분만 굵게 그린다.

export type ToneKey =
  | 'spring-light' | 'spring-true' | 'spring-bright'
  | 'summer-light' | 'summer-true' | 'summer-mute'
  | 'autumn-true' | 'autumn-mute' | 'autumn-dark'
  | 'winter-bright' | 'winter-true' | 'winter-dark';

export interface PaletteRow { en: string; ko: string; colors: string[] }
export interface ToneData {
  key: ToneKey;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonKo: string;
  /** 예: Spring Bright */
  name: string;
  /** 예: 봄 브라이트 · 웜 / 고채도 / 고명도 */
  subtitle: string;
  desc: string;
  /** 0~1 — [웜→쿨, 맑음→탁함, 밝음→깊음] */
  axes: [number, number, number];
  palette: PaletteRow[];
  style: { src: string; dot: string; label: string }[];
  tip: string;
  hair: { src: string; label: string }[];
  pick: string;
  pickDesc: string;
}

export const TONES: ToneData[] = [
  {
    "key": "spring-light",
    "season": "spring",
    "seasonKo": "봄",
    "name": "Spring Light",
    "subtitle": "봄 라이트 · 웜 / 고명도 / 부드러운 채도",
    "desc": "밝고 부드러운 파스텔 컬러가 맑은 피부톤을 살려주는 타입입니다. 진하고 무거운 색보다 <b>밝고 가벼운 컬러</b>가 인상을 화사하게 만듭니다.",
    "axes": [
      0.3,
      0.35,
      0.15
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#FEE260",
          "#FED264",
          "#FEC26B",
          "#FAA77E",
          "#FDA93D"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#FEE3D8",
          "#FED6BB",
          "#E3C9AD",
          "#CBC3AD",
          "#66442A"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#FDD8D1",
          "#FBB9AB",
          "#F8A3B5",
          "#F9A797",
          "#F595A5",
          "#F58891",
          "#F56F61",
          "#F57248",
          "#F35D70",
          "#F03D3C",
          "#E61648",
          "#582822"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#F15A8D",
          "#EE2773",
          "#392C35"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#87BBE8",
          "#6CB9E1",
          "#8F8BD4",
          "#5C9CDA",
          "#4665BB",
          "#01337F"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#B9D688",
          "#6CB35B",
          "#006542"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#9C9B87"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/spring-light/style-0.jpg",
        "dot": "#F2C9C6",
        "label": "핑크 스트라이프 셔츠"
      },
      {
        "src": "/personal-color/spring-light/style-1.jpg",
        "dot": "#E3D3BE",
        "label": "베이지 카디건"
      },
      {
        "src": "/personal-color/spring-light/style-2.jpg",
        "dot": "#B6D3B8",
        "label": "민트 블레이저"
      },
      {
        "src": "/personal-color/spring-light/style-3.jpg",
        "dot": "#BFD8EE",
        "label": "스카이 블라우스"
      },
      {
        "src": "/personal-color/spring-light/style-4.jpg",
        "dot": "#C9CDEB",
        "label": "라벤더 셔츠"
      }
    ],
    "tip": "아이보리·베이지 베이스에 파스텔 한 가지. 블랙 대신 라이트 베이지나 그레이를 쓰세요.",
    "hair": [
      {
        "src": "/personal-color/spring-light/hair-0.jpg",
        "label": "밀크티베이지"
      },
      {
        "src": "/personal-color/spring-light/hair-1.jpg",
        "label": "베이지블론드"
      },
      {
        "src": "/personal-color/spring-light/hair-2.jpg",
        "label": "라이트브라운"
      },
      {
        "src": "/personal-color/spring-light/hair-3.jpg",
        "label": "소프트브라운"
      }
    ],
    "pick": "밀크티베이지",
    "pickDesc": "부드러운 베이지 톤이 맑고 화사한 피부를 더 밝아 보이게 합니다."
  },
  {
    "key": "spring-true",
    "season": "spring",
    "seasonKo": "봄",
    "name": "Spring True",
    "subtitle": "봄 트루 · 웜 / 중채도 / 중명도",
    "desc": "노란 기가 도는 따뜻하고 화사한 컬러가 혈색을 살려주는 타입입니다. 차갑거나 탁한 색보다 <b>햇살 같은 웜 컬러</b>가 얼굴을 환하게 밝혀줍니다.",
    "axes": [
      0.15,
      0.35,
      0.45
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#FDB589",
          "#ECB474",
          "#D4A27A",
          "#CC8A60"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#FEE3D1",
          "#FCD6C2",
          "#FECE99"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#F8957F",
          "#F36571",
          "#F56453",
          "#F46259",
          "#F24E67",
          "#F13D5A",
          "#EA2337",
          "#D8214C",
          "#7A3133",
          "#713331"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#B388BB"
        ]
      },
      {
        "en": "PURPLE",
        "ko": "퍼플",
        "colors": [
          "#7757AA",
          "#5B2C80"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#8CA4E3",
          "#5D83D4",
          "#273870"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#2DAEAB",
          "#257E95"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#C2D261",
          "#84C68B",
          "#8BC46B",
          "#858D38",
          "#397D40",
          "#096143"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#C4BEAB",
          "#B8B7A2",
          "#776B6F",
          "#4A3F47"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/spring-true/style-0.jpg",
        "dot": "#E79AA8",
        "label": "핑크 니트 베스트"
      },
      {
        "src": "/personal-color/spring-true/style-1.jpg",
        "dot": "#B0642A",
        "label": "카멜 스웨이드 코트"
      },
      {
        "src": "/personal-color/spring-true/style-2.jpg",
        "dot": "#A8C46A",
        "label": "라임 그린 블레이저"
      },
      {
        "src": "/personal-color/spring-true/style-3.jpg",
        "dot": "#EBCB4E",
        "label": "옐로 카디건 + 데님"
      },
      {
        "src": "/personal-color/spring-true/style-4.jpg",
        "dot": "#B08A62",
        "label": "베이지 린넨 재킷"
      }
    ],
    "tip": "카멜·아이보리 베이스에 옐로·그린·코랄을 포인트로 더하세요.",
    "hair": [
      {
        "src": "/personal-color/spring-true/hair-0.jpg",
        "label": "골든브라운"
      },
      {
        "src": "/personal-color/spring-true/hair-1.jpg",
        "label": "카라멜브라운"
      },
      {
        "src": "/personal-color/spring-true/hair-2.jpg",
        "label": "오렌지브라운"
      },
      {
        "src": "/personal-color/spring-true/hair-3.jpg",
        "label": "초코브라운"
      }
    ],
    "pick": "골든브라운",
    "pickDesc": "따뜻한 황금빛이 혈색을 살리고 생기 있는 인상을 줍니다."
  },
  {
    "key": "spring-bright",
    "season": "spring",
    "seasonKo": "봄",
    "name": "Spring Bright",
    "subtitle": "봄 브라이트 · 웜 / 고채도 / 고명도",
    "desc": "맑고 선명한 원색이 얼굴을 가장 생기 있게 밝혀주는 타입입니다. 탁한 색보다 <b>채도가 높은 컬러</b>를 가까이 둘수록 인상이 또렷해집니다.",
    "axes": [
      0.28,
      0.18,
      0.38
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#F1D872",
          "#ECC06E",
          "#E6A541",
          "#D25E33"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#F7E9D0",
          "#F8ECB6"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#EFC5C8",
          "#E8AAB1",
          "#DC848C",
          "#D76C4B",
          "#D24D55"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#E4A8C5",
          "#DC86A9",
          "#DB7EA9",
          "#D87790",
          "#BF77A8",
          "#C4477E",
          "#B8426A",
          "#AF375A",
          "#AF3659",
          "#722950"
        ]
      },
      {
        "en": "PURPLE",
        "ko": "퍼플",
        "colors": [
          "#7E68BF"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#B4D5F1",
          "#6098C0",
          "#6186DA",
          "#3B4FBF",
          "#30556B"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#B8DDDE",
          "#85C7DF",
          "#578FA5"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#BCD279",
          "#5D894E",
          "#3B5E39"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#C2B7B9"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/spring-bright/style-0.jpg",
        "dot": "#D24E55",
        "label": "레드 카디건"
      },
      {
        "src": "/personal-color/spring-bright/style-1.jpg",
        "dot": "#D25E33",
        "label": "오렌지 니트"
      },
      {
        "src": "/personal-color/spring-bright/style-2.jpg",
        "dot": "#F2D872",
        "label": "옐로 니트"
      },
      {
        "src": "/personal-color/spring-bright/style-3.jpg",
        "dot": "#5D894E",
        "label": "그린 카디건"
      },
      {
        "src": "/personal-color/spring-bright/style-4.jpg",
        "dot": "#3B4FBF",
        "label": "코발트 카디건"
      }
    ],
    "tip": "포인트 컬러 1개 + 네이비·블랙·화이트 베이스. 원색은 상의(얼굴 가까이)에 두세요.",
    "hair": [
      {
        "src": "/personal-color/spring-bright/hair-0.jpg",
        "label": "코퍼레드"
      },
      {
        "src": "/personal-color/spring-bright/hair-1.jpg",
        "label": "오렌지코퍼"
      },
      {
        "src": "/personal-color/spring-bright/hair-2.jpg",
        "label": "모카브라운"
      },
      {
        "src": "/personal-color/spring-bright/hair-3.jpg",
        "label": "다크초코브라운"
      }
    ],
    "pick": "코퍼레드",
    "pickDesc": "선명한 붉은 구릿빛이 밝은 피부와 또렷한 이목구비를 살립니다."
  },
  {
    "key": "summer-light",
    "season": "summer",
    "seasonKo": "여름",
    "name": "Summer Light",
    "subtitle": "여름 라이트 · 쿨 / 고명도 / 부드러운 채도",
    "desc": "우유를 섞은 듯 밝고 시원한 파스텔이 투명한 피부를 살려주는 타입입니다. <b>밝고 차가운 컬러</b>를 얼굴 가까이에 두세요.",
    "axes": [
      0.7,
      0.4,
      0.15
    ],
    "palette": [
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#E4DCA1"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#E06583",
          "#CA3756"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#F4B2D2",
          "#D781A6",
          "#C64F7A",
          "#A64477",
          "#8D2041"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#A3B4C2",
          "#7DAEE7",
          "#848DC2",
          "#5497CA",
          "#667887",
          "#427692",
          "#4E579E",
          "#033B88",
          "#212158",
          "#023153"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#64B1A7",
          "#1F6B67",
          "#025C51",
          "#074F73",
          "#033A30",
          "#072A38"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#E6E2E4",
          "#D7CED3",
          "#D2C4D2",
          "#BFB4B6",
          "#AF9DA2",
          "#9B9A97",
          "#939AAA",
          "#81757B",
          "#696866",
          "#555B69",
          "#433B3C"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/summer-light/style-0.jpg",
        "dot": "#F2CAD3",
        "label": "파스텔 핑크 니트"
      },
      {
        "src": "/personal-color/summer-light/style-1.jpg",
        "dot": "#EDE39A",
        "label": "레몬 카디건"
      },
      {
        "src": "/personal-color/summer-light/style-2.jpg",
        "dot": "#BCD3B4",
        "label": "민트 슬립 + 셔츠"
      },
      {
        "src": "/personal-color/summer-light/style-3.jpg",
        "dot": "#A8BDD9",
        "label": "블루 폴로 셔츠"
      },
      {
        "src": "/personal-color/summer-light/style-4.jpg",
        "dot": "#C8B4E2",
        "label": "라벤더 톱"
      }
    ],
    "tip": "화이트·라이트 그레이 베이스에 핑크·라벤더·스카이 블루를 더하세요.",
    "hair": [
      {
        "src": "/personal-color/summer-light/hair-0.jpg",
        "label": "로즈핑크"
      },
      {
        "src": "/personal-color/summer-light/hair-1.jpg",
        "label": "화이트블론드"
      },
      {
        "src": "/personal-color/summer-light/hair-2.jpg",
        "label": "애쉬브라운"
      },
      {
        "src": "/personal-color/summer-light/hair-3.jpg",
        "label": "다크브라운"
      }
    ],
    "pick": "애쉬브라운",
    "pickDesc": "노란 기 없는 애쉬 톤이 피부를 투명하고 깨끗하게 보이게 합니다."
  },
  {
    "key": "summer-true",
    "season": "summer",
    "seasonKo": "여름",
    "name": "Summer True",
    "subtitle": "여름 트루 · 쿨 / 중채도 / 중명도",
    "desc": "푸른 기가 도는 시원하고 깨끗한 컬러가 잘 어울리는 타입입니다. 노란 기가 강한 색보다 <b>청량한 쿨 컬러</b>가 피부를 맑게 보이게 합니다.",
    "axes": [
      0.85,
      0.4,
      0.45
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#D3C26D",
          "#DDBB6D",
          "#D3AE5F"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#D9C6A6"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#E7839C",
          "#D93253",
          "#A30023"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#DE9DB6",
          "#DA84AA",
          "#A2838D",
          "#D12D67",
          "#765A6A",
          "#B72A6E",
          "#9D0141",
          "#38232E"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#7491CF",
          "#5675C1",
          "#675BAC",
          "#49515F",
          "#223B58",
          "#352887",
          "#003E88",
          "#090964"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#80CBB9",
          "#62B4D7",
          "#2FB1BC",
          "#2697C7",
          "#15A2A0",
          "#127297",
          "#036969",
          "#074A54",
          "#02424E"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#012D1E"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#ABACB4",
          "#777A86"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/summer-true/style-0.jpg",
        "dot": "#EEF0F2",
        "label": "화이트 원피스"
      },
      {
        "src": "/personal-color/summer-true/style-1.jpg",
        "dot": "#1F5A3E",
        "label": "그린 케이블 베스트"
      },
      {
        "src": "/personal-color/summer-true/style-2.jpg",
        "dot": "#8FB0E0",
        "label": "블루 셔츠 + 화이트"
      },
      {
        "src": "/personal-color/summer-true/style-3.jpg",
        "dot": "#5E8ACD",
        "label": "블루 셔츠 + 그레이"
      },
      {
        "src": "/personal-color/summer-true/style-4.jpg",
        "dot": "#A98BD6",
        "label": "라벤더 재킷"
      }
    ],
    "tip": "화이트·네이비 베이스에 블루·라벤더·로즈를 포인트로 더하세요.",
    "hair": [
      {
        "src": "/personal-color/summer-true/hair-0.jpg",
        "label": "코랄핑크"
      },
      {
        "src": "/personal-color/summer-true/hair-1.jpg",
        "label": "라벤더애쉬"
      },
      {
        "src": "/personal-color/summer-true/hair-2.jpg",
        "label": "쿨다크브라운"
      },
      {
        "src": "/personal-color/summer-true/hair-3.jpg",
        "label": "내추럴블랙"
      }
    ],
    "pick": "쿨다크브라운",
    "pickDesc": "붉은 기를 뺀 차가운 브라운이 피부를 맑고 깨끗하게 정돈합니다."
  },
  {
    "key": "summer-mute",
    "season": "summer",
    "seasonKo": "여름",
    "name": "Summer Mute",
    "subtitle": "여름 뮤트 · 쿨 / 저채도 / 그레이시",
    "desc": "회색이 살짝 섞인 부드럽고 차분한 컬러가 잘 어울리는 타입입니다. 선명한 원색보다 <b>톤 다운된 쿨 컬러</b>가 세련되고 우아한 인상을 만듭니다.",
    "axes": [
      0.7,
      0.75,
      0.5
    ],
    "palette": [
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#E2D2A6"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#E5A4AD",
          "#967A7D"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#F9C1D0",
          "#FAA6C8",
          "#E6AECC",
          "#CE98B1",
          "#E780A1",
          "#E46388",
          "#B27A92",
          "#AA4F71",
          "#774254",
          "#6A3F54",
          "#5C405A"
        ]
      },
      {
        "en": "PURPLE",
        "ko": "퍼플",
        "colors": [
          "#564A63"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#8FBCD3",
          "#8892B4",
          "#7C7B98",
          "#5B819E",
          "#5F7A9E",
          "#575E83",
          "#354E66",
          "#393B57"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#97B9B6",
          "#5B848D",
          "#3E5057"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#9EBAA3"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#EFEBEC",
          "#E6DDDC",
          "#D5CBCC",
          "#D3C9CA",
          "#A2A4B7",
          "#A39797",
          "#9B8F8E",
          "#484651"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/summer-mute/style-0.jpg",
        "dot": "#E8B4BE",
        "label": "핑크 셔츠 + 화이트"
      },
      {
        "src": "/personal-color/summer-mute/style-1.jpg",
        "dot": "#C8878A",
        "label": "로즈 케이블 카디건"
      },
      {
        "src": "/personal-color/summer-mute/style-2.jpg",
        "dot": "#EDE4D2",
        "label": "아이보리 베스트"
      },
      {
        "src": "/personal-color/summer-mute/style-3.jpg",
        "dot": "#6E6E70",
        "label": "차콜 카디건"
      },
      {
        "src": "/personal-color/summer-mute/style-4.jpg",
        "dot": "#2E3A5E",
        "label": "네이비 스트라이프"
      }
    ],
    "tip": "그레이·네이비·데님 베이스에 더스티 핑크나 로즈를 더하세요.",
    "hair": [
      {
        "src": "/personal-color/summer-mute/hair-0.jpg",
        "label": "애쉬베이지브라운"
      },
      {
        "src": "/personal-color/summer-mute/hair-1.jpg",
        "label": "그레이시브라운"
      },
      {
        "src": "/personal-color/summer-mute/hair-2.jpg",
        "label": "다크애쉬브라운"
      },
      {
        "src": "/personal-color/summer-mute/hair-3.jpg",
        "label": "소프트블랙"
      }
    ],
    "pick": "애쉬베이지브라운",
    "pickDesc": "차분한 회색빛이 부드러운 피부 톤과 자연스럽게 어울립니다."
  },
  {
    "key": "autumn-true",
    "season": "autumn",
    "seasonKo": "가을",
    "name": "Autumn True",
    "subtitle": "가을 트루 · 웜 / 중채도 / 깊은 명도",
    "desc": "깊고 따뜻한 어스 컬러가 피부에 고급스러운 윤기를 더하는 타입입니다. <b>카멜·브라운·카키 같은 자연의 색</b>이 가장 잘 어울립니다.",
    "axes": [
      0.15,
      0.55,
      0.6
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#DD9A60",
          "#C3904F",
          "#877E2D",
          "#86503A"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#E4CFB9",
          "#D9C6BA",
          "#DCC093",
          "#DC9F84",
          "#C0A286",
          "#ABA677",
          "#4C3F2E"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#F4C7C5",
          "#EE816E",
          "#EA605E",
          "#D25844",
          "#A15058",
          "#D1223E",
          "#9F2639",
          "#722738"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#503C49",
          "#45353C"
        ]
      },
      {
        "en": "PURPLE",
        "ko": "퍼플",
        "colors": [
          "#54447E",
          "#2C2231"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#5679AD",
          "#212F61"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#48A7C5",
          "#42AAB5",
          "#1B5C6C",
          "#1B292C"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#7B9D5C",
          "#246149"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#ECE3DE",
          "#BAB2AD",
          "#867F84",
          "#705D5C"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/autumn-true/style-0.jpg",
        "dot": "#8E2A28",
        "label": "버건디 니트"
      },
      {
        "src": "/personal-color/autumn-true/style-1.jpg",
        "dot": "#B8A030",
        "label": "머스타드 니트"
      },
      {
        "src": "/personal-color/autumn-true/style-2.jpg",
        "dot": "#B39A74",
        "label": "카멜 트렌치"
      },
      {
        "src": "/personal-color/autumn-true/style-3.jpg",
        "dot": "#E2D8C8",
        "label": "아이보리 코트"
      },
      {
        "src": "/personal-color/autumn-true/style-4.jpg",
        "dot": "#5E4434",
        "label": "브라운 수트"
      }
    ],
    "tip": "카멜·브라운 베이스에 버건디·머스타드를 포인트로 더하세요.",
    "hair": [
      {
        "src": "/personal-color/autumn-true/hair-0.jpg",
        "label": "로즈베이지"
      },
      {
        "src": "/personal-color/autumn-true/hair-1.jpg",
        "label": "카키브라운"
      },
      {
        "src": "/personal-color/autumn-true/hair-2.jpg",
        "label": "카멜브라운"
      },
      {
        "src": "/personal-color/autumn-true/hair-3.jpg",
        "label": "레드브라운"
      }
    ],
    "pick": "카멜브라운",
    "pickDesc": "따뜻한 카멜 톤이 피부에 자연스러운 윤기와 깊이를 더합니다."
  },
  {
    "key": "autumn-mute",
    "season": "autumn",
    "seasonKo": "가을",
    "name": "Autumn Mute",
    "subtitle": "가을 뮤트 · 웜 / 저채도 / 중명도",
    "desc": "베이지와 카키처럼 부드럽게 바랜 웜 컬러가 편안하고 세련된 인상을 만드는 타입입니다. 쨍한 색보다 <b>차분하게 톤 다운된 컬러</b>가 잘 어울립니다.",
    "axes": [
      0.3,
      0.75,
      0.5
    ],
    "palette": [
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#E2D1A9",
          "#E2C49E",
          "#DBBE8D",
          "#C9AA8C",
          "#AAA78E",
          "#AF9A6F",
          "#9F9481",
          "#937C71"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#E39EA9",
          "#D57A88",
          "#9A6F71",
          "#6F4951"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#D67991",
          "#9B4F63",
          "#893C52"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#73A5C9",
          "#8795BD",
          "#5F6D9D",
          "#4975A6",
          "#585E8F",
          "#385582",
          "#2C395C",
          "#303457"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#A4C6C0",
          "#71B5B9",
          "#4F7B81",
          "#34606C",
          "#36494A"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#82AE9D",
          "#8B8B76"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#C7C4C7",
          "#C9C1B3",
          "#A59B9A",
          "#5F555B",
          "#4E5053"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/autumn-mute/style-0.jpg",
        "dot": "#EDE3CC",
        "label": "체크 셔츠 + 베이지"
      },
      {
        "src": "/personal-color/autumn-mute/style-1.jpg",
        "dot": "#A8B07A",
        "label": "올리브 니트"
      },
      {
        "src": "/personal-color/autumn-mute/style-2.jpg",
        "dot": "#B89894",
        "label": "로즈 브라운 카디건"
      },
      {
        "src": "/personal-color/autumn-mute/style-3.jpg",
        "dot": "#9AAFC8",
        "label": "블루 그레이 원피스"
      },
      {
        "src": "/personal-color/autumn-mute/style-4.jpg",
        "dot": "#8E8466",
        "label": "카키 스웨트"
      }
    ],
    "tip": "베이지·카키 톤온톤으로 맞추고, 포인트는 더스티 핑크나 블루 그레이로.",
    "hair": [
      {
        "src": "/personal-color/autumn-mute/hair-0.jpg",
        "label": "베이지블론드"
      },
      {
        "src": "/personal-color/autumn-mute/hair-1.jpg",
        "label": "밀크브라운"
      },
      {
        "src": "/personal-color/autumn-mute/hair-2.jpg",
        "label": "카퍼브라운"
      },
      {
        "src": "/personal-color/autumn-mute/hair-3.jpg",
        "label": "레드코퍼"
      }
    ],
    "pick": "밀크브라운",
    "pickDesc": "부드러운 웜 브라운이 피부 톤을 차분하고 고급스럽게 정리합니다."
  },
  {
    "key": "autumn-dark",
    "season": "autumn",
    "seasonKo": "가을",
    "name": "Autumn Dark",
    "subtitle": "가을 다크 · 웜 / 중채도 / 저명도",
    "desc": "깊고 진한 컬러가 또렷한 이목구비를 더 선명하게 살려주는 타입입니다. 연한 파스텔보다 <b>버건디·다크 브라운·올리브 같은 깊은 색</b>이 잘 어울립니다.",
    "axes": [
      0.25,
      0.5,
      0.85
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#C5A358",
          "#BE7953",
          "#8B5B33"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#CBC69C",
          "#C6AD9E",
          "#CBA87F",
          "#AB8865",
          "#65572B",
          "#4F3413"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#E09B9D",
          "#E27B7D",
          "#E66880",
          "#CC504B",
          "#BF2A4D",
          "#923730",
          "#9D2842",
          "#410B17"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#B381A6",
          "#76245B",
          "#6F112D",
          "#430F2F",
          "#450D2F"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#0C73AD",
          "#125078"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#90BAC0",
          "#4B9FC3",
          "#44A5A7",
          "#29646A",
          "#0F332E"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#889765",
          "#6B6B2D",
          "#2B2A16"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#E2CFCD",
          "#A19993",
          "#171511"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/autumn-dark/style-0.jpg",
        "dot": "#6E1E2A",
        "label": "버건디 셔츠 + 베스트"
      },
      {
        "src": "/personal-color/autumn-dark/style-1.jpg",
        "dot": "#6E6440",
        "label": "카키 플리스"
      },
      {
        "src": "/personal-color/autumn-dark/style-2.jpg",
        "dot": "#3E3430",
        "label": "다크 브라운 수트"
      },
      {
        "src": "/personal-color/autumn-dark/style-3.jpg",
        "dot": "#5E4632",
        "label": "트위드 재킷"
      },
      {
        "src": "/personal-color/autumn-dark/style-4.jpg",
        "dot": "#3A3A2A",
        "label": "올리브 코트"
      }
    ],
    "tip": "다크 브라운·차콜 베이스에 버건디·올리브로 깊이를 더하세요.",
    "hair": [
      {
        "src": "/personal-color/autumn-dark/hair-0.jpg",
        "label": "내추럴블랙"
      },
      {
        "src": "/personal-color/autumn-dark/hair-1.jpg",
        "label": "다크초코브라운"
      },
      {
        "src": "/personal-color/autumn-dark/hair-2.jpg",
        "label": "마호가니브라운"
      },
      {
        "src": "/personal-color/autumn-dark/hair-3.jpg",
        "label": "체리브라운"
      }
    ],
    "pick": "마호가니브라운",
    "pickDesc": "깊은 붉은 기가 또렷한 이목구비를 더 선명하게 살립니다."
  },
  {
    "key": "winter-bright",
    "season": "winter",
    "seasonKo": "겨울",
    "name": "Winter Bright",
    "subtitle": "겨울 브라이트 · 쿨 / 고채도 / 고대비",
    "desc": "선명하고 강한 대비가 또렷한 인상을 살려주는 타입입니다. 탁한 색보다 <b>비비드 레드·코발트·에메랄드 같은 쨍한 원색</b>과 블랙·화이트 대비가 잘 어울립니다.",
    "axes": [
      0.75,
      0.12,
      0.5
    ],
    "palette": [
      {
        "en": "YELLOW · ORANGE",
        "ko": "옐로 · 오렌지",
        "colors": [
          "#F7D83C",
          "#F5B74D"
        ]
      },
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#F9E9B1"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#ED4E64",
          "#CF0114"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#FECCDC",
          "#F05CC0",
          "#C04CBE",
          "#B71D88",
          "#D50153",
          "#C00265",
          "#6A0379",
          "#7F0027",
          "#600054"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#C9C6F7",
          "#5BAAFD",
          "#0084E4",
          "#4D54C5",
          "#2053CC",
          "#0052D7",
          "#0424AA",
          "#00287C",
          "#080454"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#ADEEF7",
          "#43CCFA",
          "#007A81"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#9FD11D",
          "#29B572",
          "#048938"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#FFFFFF",
          "#D9D1D8",
          "#BBBDC8",
          "#8D8E96",
          "#001F0A",
          "#010104"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/winter-bright/style-0.jpg",
        "dot": "#B0182E",
        "label": "레드 니트"
      },
      {
        "src": "/personal-color/winter-bright/style-1.jpg",
        "dot": "#1C7A3A",
        "label": "그린 코트"
      },
      {
        "src": "/personal-color/winter-bright/style-2.jpg",
        "dot": "#1E2E9A",
        "label": "코발트 원피스"
      },
      {
        "src": "/personal-color/winter-bright/style-3.jpg",
        "dot": "#1E2A5A",
        "label": "화이트 + 네이비"
      },
      {
        "src": "/personal-color/winter-bright/style-4.jpg",
        "dot": "#141414",
        "label": "블랙 수트"
      }
    ],
    "tip": "블랙·화이트 베이스에 비비드 컬러 하나로 포인트를 주세요.",
    "hair": [
      {
        "src": "/personal-color/winter-bright/hair-0.jpg",
        "label": "실버애쉬"
      },
      {
        "src": "/personal-color/winter-bright/hair-1.jpg",
        "label": "라벤더실버"
      },
      {
        "src": "/personal-color/winter-bright/hair-2.jpg",
        "label": "블루블랙"
      },
      {
        "src": "/personal-color/winter-bright/hair-3.jpg",
        "label": "체리레드"
      }
    ],
    "pick": "블루블랙",
    "pickDesc": "푸른 광택의 선명한 흑발이 피부를 맑고 또렷하게 보이게 합니다."
  },
  {
    "key": "winter-true",
    "season": "winter",
    "seasonKo": "겨울",
    "name": "Winter True",
    "subtitle": "겨울 트루 · 쿨 / 중채도 / 중저명도",
    "desc": "차갑고 깨끗한 컬러가 피부를 맑게 정돈해 주는 타입입니다. 따뜻한 베이지보다 <b>네이비·버건디·퓨어 화이트 같은 차가운 색</b>이 잘 어울립니다.",
    "axes": [
      0.9,
      0.35,
      0.6
    ],
    "palette": [
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#FCC5E9",
          "#E59DC7",
          "#E679B3",
          "#E459A3",
          "#BB457B",
          "#6A3457"
        ]
      },
      {
        "en": "PURPLE",
        "ko": "퍼플",
        "colors": [
          "#A18ECD",
          "#955EA3",
          "#4F3D89",
          "#583A7A"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#CED4F9",
          "#76C1FC",
          "#5689D8",
          "#195FB5",
          "#1B619D",
          "#1F5F83",
          "#424B58",
          "#313C86",
          "#1A419B",
          "#213860"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#C2F1FE",
          "#6BC9AA",
          "#4AB0D2",
          "#2C7E7C",
          "#22765F",
          "#225751",
          "#173233"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#FAF5A3",
          "#40B07E"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#FFFFFE",
          "#F6D8EC",
          "#E1E1E7",
          "#CBCDD5",
          "#9C9CA4",
          "#000000"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/winter-true/style-0.jpg",
        "dot": "#F4F4F2",
        "label": "화이트 셔츠 셋업"
      },
      {
        "src": "/personal-color/winter-true/style-1.jpg",
        "dot": "#8E1A24",
        "label": "레드 레더 재킷"
      },
      {
        "src": "/personal-color/winter-true/style-2.jpg",
        "dot": "#8A1450",
        "label": "베리 카디건"
      },
      {
        "src": "/personal-color/winter-true/style-3.jpg",
        "dot": "#1E2240",
        "label": "네이비 블레이저"
      },
      {
        "src": "/personal-color/winter-true/style-4.jpg",
        "dot": "#141414",
        "label": "블랙 셋업"
      }
    ],
    "tip": "화이트·네이비 베이스에 베리·버건디로 포인트를 주세요.",
    "hair": [
      {
        "src": "/personal-color/winter-true/hair-0.jpg",
        "label": "버건디"
      },
      {
        "src": "/personal-color/winter-true/hair-1.jpg",
        "label": "플럼브라운"
      },
      {
        "src": "/personal-color/winter-true/hair-2.jpg",
        "label": "화이트실버"
      },
      {
        "src": "/personal-color/winter-true/hair-3.jpg",
        "label": "블루블랙"
      }
    ],
    "pick": "버건디",
    "pickDesc": "차가운 붉은 기가 혈색을 살리고 피부를 맑게 보이게 합니다."
  },
  {
    "key": "winter-dark",
    "season": "winter",
    "seasonKo": "겨울",
    "name": "Winter Dark",
    "subtitle": "겨울 다크 · 쿨 / 중채도 / 저명도",
    "desc": "깊고 무게감 있는 컬러가 선명한 이목구비와 카리스마를 살려주는 타입입니다. 밝은 파스텔보다 <b>블랙·네이비·딥 버건디 같은 어두운 색</b>이 잘 어울립니다.",
    "axes": [
      0.7,
      0.45,
      0.88
    ],
    "palette": [
      {
        "en": "BEIGE · BROWN",
        "ko": "베이지 · 브라운",
        "colors": [
          "#F3E7A5"
        ]
      },
      {
        "en": "RED · CORAL",
        "ko": "레드 · 코랄",
        "colors": [
          "#D56981",
          "#D4506E",
          "#B52A48"
        ]
      },
      {
        "en": "PINK · BERRY",
        "ko": "핑크 · 베리",
        "colors": [
          "#DE769E",
          "#DE7292",
          "#C577A3",
          "#D14C80",
          "#8B3C63",
          "#962D49",
          "#742940",
          "#51273B",
          "#44253C",
          "#30252F"
        ]
      },
      {
        "en": "PURPLE",
        "ko": "퍼플",
        "colors": [
          "#9A86B6",
          "#453157",
          "#29204A"
        ]
      },
      {
        "en": "BLUE",
        "ko": "블루",
        "colors": [
          "#BCD5EF",
          "#BCC1E2",
          "#6EB5DD",
          "#689CD5",
          "#2C74A7",
          "#27569D"
        ]
      },
      {
        "en": "MINT · TEAL",
        "ko": "민트 · 틸",
        "colors": [
          "#479F88",
          "#22647B",
          "#1D6052",
          "#204947",
          "#1B3D49"
        ]
      },
      {
        "en": "GREEN",
        "ko": "그린",
        "colors": [
          "#426036"
        ]
      },
      {
        "en": "NEUTRAL",
        "ko": "뉴트럴",
        "colors": [
          "#FFFFFF",
          "#EED7E7",
          "#D3D2D8",
          "#9FA1B0",
          "#2E2D34",
          "#23242B"
        ]
      }
    ],
    "style": [
      {
        "src": "/personal-color/winter-dark/style-0.jpg",
        "dot": "#5A1A22",
        "label": "버건디 니트"
      },
      {
        "src": "/personal-color/winter-dark/style-1.jpg",
        "dot": "#EEE8DC",
        "label": "아이보리 니트"
      },
      {
        "src": "/personal-color/winter-dark/style-2.jpg",
        "dot": "#3A2C26",
        "label": "다크 브라운 코트"
      },
      {
        "src": "/personal-color/winter-dark/style-3.jpg",
        "dot": "#22263A",
        "label": "네이비 드레스"
      },
      {
        "src": "/personal-color/winter-dark/style-4.jpg",
        "dot": "#1A1C26",
        "label": "핀스트라이프 수트"
      }
    ],
    "tip": "블랙·차콜 톤온톤에 아이보리나 버건디로 대비를 주세요.",
    "hair": [
      {
        "src": "/personal-color/winter-dark/hair-0.jpg",
        "label": "제트블랙"
      },
      {
        "src": "/personal-color/winter-dark/hair-1.jpg",
        "label": "네이비블랙"
      },
      {
        "src": "/personal-color/winter-dark/hair-2.jpg",
        "label": "퍼플블랙"
      },
      {
        "src": "/personal-color/winter-dark/hair-3.jpg",
        "label": "다크버건디"
      }
    ],
    "pick": "제트블랙",
    "pickDesc": "깊은 흑발이 또렷한 눈매와 대비를 살려 세련된 인상을 줍니다."
  }
];

export const TONE_BY_KEY: Record<string, ToneData> = Object.fromEntries(TONES.map(t => [t.key, t]));

/**
 * 남자 고객용 스타일링 무드 — 톤마다 5장 (메르시모몽 남자 패션 무드보드에서 한 명씩 잘라 400×600).
 * 이미지: public/personal-color/male/<key>/style-0~4.jpg
 */
export const MALE_STYLE: Record<ToneKey, ToneData['style']> = {
  'spring-light': [
    { src: '/personal-color/male/spring-light/style-0.jpg', dot: '#8DB24A', label: '그린 브이넥 니트' },
    { src: '/personal-color/male/spring-light/style-1.jpg', dot: '#4F7CA3', label: '스틸 블루 셔츠' },
    { src: '/personal-color/male/spring-light/style-2.jpg', dot: '#B5BE98', label: '세이지 팬츠' },
    { src: '/personal-color/male/spring-light/style-3.jpg', dot: '#B6C58E', label: '피스타치오 카디건' },
    { src: '/personal-color/male/spring-light/style-4.jpg', dot: '#9CC3EB', label: '스카이 블루 셔츠' },
  ],
  'spring-true': [
    { src: '/personal-color/male/spring-true/style-0.jpg', dot: '#C9A97A', label: '베이지 하프집 니트' },
    { src: '/personal-color/male/spring-true/style-1.jpg', dot: '#A7B27A', label: '피스타치오 니트' },
    { src: '/personal-color/male/spring-true/style-2.jpg', dot: '#D9A586', label: '피치 카디건' },
    { src: '/personal-color/male/spring-true/style-3.jpg', dot: '#5E6B3E', label: '카키 필드 재킷' },
    { src: '/personal-color/male/spring-true/style-4.jpg', dot: '#2E3E63', label: '데님 재킷' },
  ],
  'spring-bright': [
    { src: '/personal-color/male/spring-bright/style-0.jpg', dot: '#1E4DC8', label: '코발트 후디' },
    { src: '/personal-color/male/spring-bright/style-1.jpg', dot: '#F3D21C', label: '옐로 니트' },
    { src: '/personal-color/male/spring-bright/style-2.jpg', dot: '#D9201E', label: '레드 카디건' },
    { src: '/personal-color/male/spring-bright/style-3.jpg', dot: '#13924B', label: '그린 후디' },
    { src: '/personal-color/male/spring-bright/style-4.jpg', dot: '#1F5A3B', label: '포레스트 그린 니트' },
  ],
  'summer-light': [
    { src: '/personal-color/male/summer-light/style-0.jpg', dot: '#E8B4C4', label: '핑크 스트라이프 셔츠' },
    { src: '/personal-color/male/summer-light/style-1.jpg', dot: '#9DB2D8', label: '스카이 블루 니트' },
    { src: '/personal-color/male/summer-light/style-2.jpg', dot: '#F3E3A1', label: '버터 옐로 셔츠' },
    { src: '/personal-color/male/summer-light/style-3.jpg', dot: '#A9C2EC', label: '라이트 블루 셔츠' },
    { src: '/personal-color/male/summer-light/style-4.jpg', dot: '#8FB0D9', label: '블루 체크 셔츠' },
  ],
  'summer-true': [
    { src: '/personal-color/male/summer-true/style-0.jpg', dot: '#6E7684', label: '그레이 스트라이프 셔츠' },
    { src: '/personal-color/male/summer-true/style-1.jpg', dot: '#6C7A8F', label: '슬레이트 스웨이드 재킷' },
    { src: '/personal-color/male/summer-true/style-2.jpg', dot: '#7FB6EA', label: '스카이 블루 셔츠' },
    { src: '/personal-color/male/summer-true/style-3.jpg', dot: '#D9D8D2', label: '라이트 그레이 셋업' },
    { src: '/personal-color/male/summer-true/style-4.jpg', dot: '#8FA0E0', label: '페리윙클 셔츠' },
  ],
  'summer-mute': [
    { src: '/personal-color/male/summer-mute/style-0.jpg', dot: '#7D93A8', label: '블루 그레이 니트' },
    { src: '/personal-color/male/summer-mute/style-1.jpg', dot: '#5B8486', label: '틸 데님 셔츠' },
    { src: '/personal-color/male/summer-mute/style-2.jpg', dot: '#8E8F7A', label: '카키 셔츠' },
    { src: '/personal-color/male/summer-mute/style-3.jpg', dot: '#9C5552', label: '브릭 레드 재킷' },
    { src: '/personal-color/male/summer-mute/style-4.jpg', dot: '#CFC3D3', label: '라벤더 셔츠' },
  ],
  'autumn-true': [
    { src: '/personal-color/male/autumn-true/style-0.jpg', dot: '#C8B99A', label: '베이지 블루종' },
    { src: '/personal-color/male/autumn-true/style-1.jpg', dot: '#7FA25B', label: '그린 니트' },
    { src: '/personal-color/male/autumn-true/style-2.jpg', dot: '#9A5A33', label: '카멜 코트' },
    { src: '/personal-color/male/autumn-true/style-3.jpg', dot: '#EDE3CC', label: '크림 집업 니트' },
    { src: '/personal-color/male/autumn-true/style-4.jpg', dot: '#5A2E1C', label: '브라운 골지 니트' },
  ],
  'autumn-mute': [
    { src: '/personal-color/male/autumn-mute/style-0.jpg', dot: '#D8CFB4', label: '베이지 셔츠' },
    { src: '/personal-color/male/autumn-mute/style-1.jpg', dot: '#5E6066', label: '차콜 스웨트셔츠' },
    { src: '/personal-color/male/autumn-mute/style-2.jpg', dot: '#283A66', label: '네이비 케이블 니트' },
    { src: '/personal-color/male/autumn-mute/style-3.jpg', dot: '#6B5546', label: '브라운 후디' },
    { src: '/personal-color/male/autumn-mute/style-4.jpg', dot: '#6E1E24', label: '버건디 바시티 재킷' },
  ],
  'autumn-dark': [
    { src: '/personal-color/male/autumn-dark/style-0.jpg', dot: '#6A5A47', label: '브라운 스웨이드 재킷' },
    { src: '/personal-color/male/autumn-dark/style-1.jpg', dot: '#B3B08C', label: '세이지 니트' },
    { src: '/personal-color/male/autumn-dark/style-2.jpg', dot: '#C4A47A', label: '카멜 블레이저' },
    { src: '/personal-color/male/autumn-dark/style-3.jpg', dot: '#432A33', label: '플럼 셔츠 재킷' },
    { src: '/personal-color/male/autumn-dark/style-4.jpg', dot: '#8A5530', label: '브라운 린넨 셔츠' },
  ],
  'winter-bright': [
    { src: '/personal-color/male/winter-bright/style-0.jpg', dot: '#4B2486', label: '퍼플 후디' },
    { src: '/personal-color/male/winter-bright/style-1.jpg', dot: '#B0202E', label: '레드 브이넥 니트' },
    { src: '/personal-color/male/winter-bright/style-2.jpg', dot: '#1B2547', label: '네이비 재킷' },
    { src: '/personal-color/male/winter-bright/style-3.jpg', dot: '#9A9A96', label: '그레이 니트 재킷' },
    { src: '/personal-color/male/winter-bright/style-4.jpg', dot: '#8C8A86', label: '그레이 수트' },
  ],
  'winter-true': [
    { src: '/personal-color/male/winter-true/style-0.jpg', dot: '#A3231E', label: '레드 레더 재킷' },
    { src: '/personal-color/male/winter-true/style-1.jpg', dot: '#1D3FB0', label: '로열 블루 니트' },
    { src: '/personal-color/male/winter-true/style-2.jpg', dot: '#B9C0C8', label: '그레이 카디건' },
    { src: '/personal-color/male/winter-true/style-3.jpg', dot: '#22654E', label: '그린 셔츠 재킷' },
    { src: '/personal-color/male/winter-true/style-4.jpg', dot: '#1B2347', label: '네이비 니트' },
  ],
  'winter-dark': [
    { src: '/personal-color/male/winter-dark/style-0.jpg', dot: '#262B3A', label: '네이비 셔츠 재킷' },
    { src: '/personal-color/male/winter-dark/style-1.jpg', dot: '#4F2A8C', label: '퍼플 패딩' },
    { src: '/personal-color/male/winter-dark/style-2.jpg', dot: '#1C1D24', label: '블랙 롱코트' },
    { src: '/personal-color/male/winter-dark/style-3.jpg', dot: '#151515', label: '블랙 니트 레이어드' },
    { src: '/personal-color/male/winter-dark/style-4.jpg', dot: '#2B5458', label: '틸 그린 니트' },
  ],
};

/**
 * 남자 고객용 헤어 스타일 무드 — 톤마다 5장 (메르시모몽 남자 헤어 무드보드에서 한 명씩 잘라 400×400).
 * 이미지: public/personal-color/male/<key>/hair-0~4.jpg
 * 여름 트루 · 여름 뮤트는 아직 사진이 없다 → 그 두 톤은 헤어 스타일 무드 칸을 숨긴다.
 */
export const MALE_HAIR: Partial<Record<ToneKey, ToneData['style']>> = {
  'spring-light': [
    { src: '/personal-color/male/spring-light/hair-0.jpg', dot: '#6B4A35', label: '소프트 브라운 쉼표머리' },
    { src: '/personal-color/male/spring-light/hair-1.jpg', dot: '#8A7563', label: '애쉬 브라운 댄디컷' },
    { src: '/personal-color/male/spring-light/hair-2.jpg', dot: '#4A3426', label: '다크 브라운 가르마펌' },
    { src: '/personal-color/male/spring-light/hair-3.jpg', dot: '#6E4C34', label: '밀크 브라운 볼륨펌' },
    { src: '/personal-color/male/spring-light/hair-4.jpg', dot: '#4F3828', label: '초코 브라운 애즈펌' },
  ],
  'spring-true': [
    { src: '/personal-color/male/spring-true/hair-0.jpg', dot: '#8A6A4A', label: '라이트 브라운 시스루' },
    { src: '/personal-color/male/spring-true/hair-1.jpg', dot: '#4E3427', label: '모카 브라운 쉐도우펌' },
    { src: '/personal-color/male/spring-true/hair-2.jpg', dot: '#6B4029', label: '카퍼 브라운 장발' },
    { src: '/personal-color/male/spring-true/hair-3.jpg', dot: '#8A5A35', label: '골드 브라운 투블럭' },
    { src: '/personal-color/male/spring-true/hair-4.jpg', dot: '#A04E22', label: '오렌지 브라운 크롭' },
  ],
  'spring-bright': [
    { src: '/personal-color/male/spring-bright/hair-0.jpg', dot: '#3E2E24', label: '다크 브라운 리프컷' },
    { src: '/personal-color/male/spring-bright/hair-1.jpg', dot: '#6A4029', label: '웜 브라운 가르마' },
    { src: '/personal-color/male/spring-bright/hair-2.jpg', dot: '#2A2522', label: '내추럴 블랙 시스루' },
    { src: '/personal-color/male/spring-bright/hair-3.jpg', dot: '#9E1E1E', label: '레드 와인 리프컷' },
    { src: '/personal-color/male/spring-bright/hair-4.jpg', dot: '#C0652A', label: '오렌지 카퍼' },
  ],
  'summer-light': [
    { src: '/personal-color/male/summer-light/hair-0.jpg', dot: '#E3A0AE', label: '로즈 핑크' },
    { src: '/personal-color/male/summer-light/hair-1.jpg', dot: '#4B3A33', label: '애쉬 브라운 펌' },
    { src: '/personal-color/male/summer-light/hair-2.jpg', dot: '#1E1D22', label: '소프트 블랙 장발' },
    { src: '/personal-color/male/summer-light/hair-3.jpg', dot: '#DCD8CF', label: '화이트 블론드' },
    { src: '/personal-color/male/summer-light/hair-4.jpg', dot: '#3A2C25', label: '다크 브라운 투블럭' },
  ],
  'autumn-true': [
    { src: '/personal-color/male/autumn-true/hair-0.jpg', dot: '#9A3E1A', label: '카퍼 레드 컬리펌' },
    { src: '/personal-color/male/autumn-true/hair-1.jpg', dot: '#8A4A25', label: '오렌지 브라운 펌' },
    { src: '/personal-color/male/autumn-true/hair-2.jpg', dot: '#A89880', label: '애쉬 베이지' },
    { src: '/personal-color/male/autumn-true/hair-3.jpg', dot: '#7A5236', label: '라이트 브라운 포마드' },
    { src: '/personal-color/male/autumn-true/hair-4.jpg', dot: '#5E2E22', label: '레드 브라운 장발' },
  ],
  'autumn-mute': [
    { src: '/personal-color/male/autumn-mute/hair-0.jpg', dot: '#3F3029', label: '다크 브라운 댄디' },
    { src: '/personal-color/male/autumn-mute/hair-1.jpg', dot: '#6E3A22', label: '카퍼 브라운 가르마' },
    { src: '/personal-color/male/autumn-mute/hair-2.jpg', dot: '#7C6B5C', label: '애쉬 브라운 롱' },
    { src: '/personal-color/male/autumn-mute/hair-3.jpg', dot: '#3A2A22', label: '다크 초코 컬리펌' },
    { src: '/personal-color/male/autumn-mute/hair-4.jpg', dot: '#9A7A5A', label: '밀크티 브라운' },
  ],
  'autumn-dark': [
    { src: '/personal-color/male/autumn-dark/hair-0.jpg', dot: '#4E2A22', label: '마호가니 브라운' },
    { src: '/personal-color/male/autumn-dark/hair-1.jpg', dot: '#1C1A1A', label: '내추럴 블랙 댄디' },
    { src: '/personal-color/male/autumn-dark/hair-2.jpg', dot: '#3A2620', label: '다크 브라운 포마드' },
    { src: '/personal-color/male/autumn-dark/hair-3.jpg', dot: '#3B2C26', label: '다크 브라운 가르마펌' },
    { src: '/personal-color/male/autumn-dark/hair-4.jpg', dot: '#1A1919', label: '블랙 리젠트' },
  ],
  'winter-bright': [
    { src: '/personal-color/male/winter-bright/hair-0.jpg', dot: '#6E1A22', label: '버건디 슬릭백' },
    { src: '/personal-color/male/winter-bright/hair-1.jpg', dot: '#D9D3C7', label: '플래티넘 컬리' },
    { src: '/personal-color/male/winter-bright/hair-2.jpg', dot: '#111111', label: '제트 블랙 장발' },
    { src: '/personal-color/male/winter-bright/hair-3.jpg', dot: '#1A1A3A', label: '블루 블랙 가르마' },
    { src: '/personal-color/male/winter-bright/hair-4.jpg', dot: '#E3DCC8', label: '플래티넘 블론드' },
  ],
  'winter-true': [
    { src: '/personal-color/male/winter-true/hair-0.jpg', dot: '#D2231F', label: '비비드 레드' },
    { src: '/personal-color/male/winter-true/hair-1.jpg', dot: '#1F3550', label: '블루 블랙 펌' },
    { src: '/personal-color/male/winter-true/hair-2.jpg', dot: '#24376B', label: '네이비 블루' },
    { src: '/personal-color/male/winter-true/hair-3.jpg', dot: '#E4E4E2', label: '실버 화이트' },
    { src: '/personal-color/male/winter-true/hair-4.jpg', dot: '#5C7CA8', label: '블루 투톤' },
  ],
  'winter-dark': [
    { src: '/personal-color/male/winter-dark/hair-0.jpg', dot: '#1A2633', label: '블루 블랙' },
    { src: '/personal-color/male/winter-dark/hair-1.jpg', dot: '#3C1E5C', label: '퍼플 블랙' },
    { src: '/personal-color/male/winter-dark/hair-2.jpg', dot: '#2A2A2E', label: '블랙 + 실버 투톤' },
    { src: '/personal-color/male/winter-dark/hair-3.jpg', dot: '#BFBFC4', label: '실버 그레이 장발' },
    { src: '/personal-color/male/winter-dark/hair-4.jpg', dot: '#A7B7C8', label: '아이스 블루 그레이' },
  ],
};

/** 'male' · '남자' 둘 다 남자로 본다 */
export function isMaleGender(gender?: string | null): boolean {
  return gender === 'male' || gender === '남자';
}
