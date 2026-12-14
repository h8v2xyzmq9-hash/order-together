import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ESM 환경에서는 __dirname이 없으므로 import.meta.url로 현재 파일 경로를 구합니다.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Vitest 설정
 * - environment: jsdom → React 컴포넌트 테스트도 가능하게 함
 * - include: *.test.ts(x)만 단위 테스트로 수집 (Playwright의 e2e/*.spec.ts 는 제외)
 * - alias: tsconfig의 "@/..." 경로와 동일하게 맞춤
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules", ".next", "e2e"],
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});
