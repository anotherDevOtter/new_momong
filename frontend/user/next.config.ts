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
  // 사전설문 짧은 링크: 주소창은 /p/... 그대로 두고 /pre-survey/... 화면을 보여준다 (예전 링크도 계속 열림)
  async rewrites() {
    return [{ source: "/p/:token", destination: "/pre-survey/:token" }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
