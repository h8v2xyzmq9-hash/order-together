import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E 설정
 * - webServer: 테스트 시작 전에 `npm run dev`를 자동으로 띄우고, 끝나면 내립니다.
 * - 실시간 기능은 "브라우저 컨텍스트 2개 = 사용자 2명" 으로 혼자서도 검증합니다.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: false, // 인메모리 서버를 공유하므로 직렬 실행
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
  {
    name: "chromium",
    // Windows에서 chrome-headless-shell이 spawn UNKNOWN으로 실행 거부되는 경우가 있어
    // 완전한 Chromium 빌드(새 헤드리스 모드)를 사용합니다.
    // use: { ...devices["Desktop Chrome"], channel: "chromium" },
    use: { ...devices["Desktop Chrome"], channel: "chrome" },
  }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});



// 

// projects: [
//   {
//     name: "chromium",
//     // Windows에서 chrome-headless-shell이 spawn UNKNOWN으로 실행 거부되는 경우가 있어
//     // 완전한 Chromium 빌드(새 헤드리스 모드)를 사용합니다.
//     use: { ...devices["Desktop Chrome"], channel: "chromium" },
//   },
// ],