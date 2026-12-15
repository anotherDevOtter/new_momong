import type { NextConfig } from "next";

// 보안 헤더 (TODO S9, 2026-10-11). 다른 사이트 안에 넣어 쓰는 화면이 없으므로 프레임은 막는다
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  // www 없는 주소(merci-momong.com)로 들어오면 www 로 보낸다.
  // 서버(API)와 사진 저장소가 www 주소에서 온 요청만 받아서, www 없이 열면 사전설문이 '불러올 수 없습니다' 로 멈췄다 (2026-12-15).
  // 문자에는 짧게 'merci-momong.com/p/...' 로 보내고, 열 때 여기서 www 로 옮긴다.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "merci-momong.com" }],
        destination: "https://www.merci-momong.com/:path*",
        permanent: true,
      },
    ];
  },
  // 사전설문 짧은 링크: 주소창은 /p/... 그대로 두고 /pre-survey/... 화면을 보여준다 (예전 링크도 계속 열림)
  async rewrites() {
    return [{ source: "/p/:token", destination: "/pre-survey/:token" }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
