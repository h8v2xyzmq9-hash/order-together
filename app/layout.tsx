import type { Metadata, Viewport } from "next";
import { Providers } from "./providers";
import "./globals.css";

/**
 * 루트 레이아웃 (서버 컴포넌트)
 * - lang="ko": 화면 낭독기가 한국어 발음 규칙으로 읽습니다. (접근성 기본)
 * - Providers: TanStack Query 같은 클라이언트 전용 컨텍스트는 별도 클라이언트 컴포넌트로 분리
 */
export const metadata: Metadata = {
  title: { default: "같이 시켜먹기", template: "%s · 같이 시켜먹기" },
  description: "링크 하나로 친구들과 실시간 공동 장바구니, 자동 더치페이까지",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f6feb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        {/* 키보드 사용자가 Tab 한 번으로 본문으로 건너뛸 수 있는 링크 (접근성) */}
        <a href="#main" className="skip-link">
          본문으로 건너뛰기
        </a>
        <Providers>
          <main id="main" className="container">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
