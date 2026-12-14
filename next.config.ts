import type { NextConfig } from "next";

/**
 * Next.js 설정
 * - reactStrictMode: 개발 중 useEffect가 2번 실행되어 "구독 해제(cleanup)를 제대로 했는지"를
 *   강제로 검증해 줍니다. SSE(EventSource) 같은 외부 연결을 다루는 앱에서는 켜두는 것이 좋습니다.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
