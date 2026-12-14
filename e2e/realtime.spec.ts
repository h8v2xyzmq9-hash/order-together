/**
 * =====================================================================
 *  E2E 테스트 — "친구 없이" 실시간 기능 검증하기
 * =====================================================================
 *  핵심 아이디어: browser.newContext() 하나 = 쿠키·localStorage가 완전히 분리된 사용자 한 명.
 *  컨텍스트를 2개 만들면 "두 사람이 같은 방에 들어온 상황"을 혼자서 재현할 수 있습니다.
 *
 *  실행: npm run test:e2e  (playwright.config.ts가 dev 서버를 자동으로 띄웁니다)
 */
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

async function createRoom(request: APIRequestContext): Promise<string> {
  const res = await request.post("/api/rooms", {
    data: { name: "E2E 치킨", restaurantId: "chicken-house", deliveryFee: 3000 },
  });
  expect(res.status()).toBe(201);
  const room = (await res.json()) as { id: string };
  return room.id;
}

async function joinAs(page: Page, roomId: string, name: string, query = "") {
  await page.goto(`/room/${roomId}${query}`);
  await page.getByLabel("닉네임").fill(name);
  await page.getByRole("button", { name: "입장하기" }).click();
  await expect(page.getByRole("button", { name: "입장하기" })).toBeHidden();
  await expect(page.getByTestId("connection-status")).toHaveText("실시간 연결됨");
}

test.describe("실시간 공동 장바구니", () => {
  test("A가 담으면 B 화면에 즉시 나타나고, 정산표가 양쪽 모두 갱신된다", async ({ browser, request }) => {
    const roomId = await createRoom(request);
    const [ctxA, ctxB] = await Promise.all([browser.newContext(), browser.newContext()]);
    const [a, b] = await Promise.all([ctxA.newPage(), ctxB.newPage()]);

    await joinAs(a, roomId, "보미");
    await joinAs(b, roomId, "현수");
    await expect(a.getByText("참여 2명")).toBeVisible(); // B의 입장이 A에게 실시간 반영

    // A: 후라이드(18,000) 담기 → B에 보여야 함
    await a.getByTestId("add-fried").click();
    await expect(b.getByTestId(/^cart-item-fried-/)).toBeVisible();
    await expect(b.getByTestId("toast").first()).toContainText("보미님이 후라이드 치킨을(를) 담았어요");

    // 정산: 18,000 + 배달비 3,000 (참여자 1명이 전액)
    await expect(b.getByTestId("grand-total")).toHaveText("21,000원");

    // B: 콜라(2,500) 담기 → 참여자 2명 → 배달비 1,500씩
    await b.getByTestId("add-cola").click();
    await expect(a.getByTestId("grand-total")).toHaveText("23,500원");
    await expect(a.getByTestId(/^cart-item-cola-/)).toBeVisible();

    // B가 A의 치킨을 빼면 A 화면에서도 사라짐 (공동 장바구니)
    await b.getByTestId(/^remove-fried-/).click();
    await expect(a.getByTestId(/^cart-item-fried-/)).toBeHidden();
    await expect(a.getByTestId("grand-total")).toHaveText("5,500원"); // 2,500 + 3,000

    await Promise.all([ctxA.close(), ctxB.close()]);
  });

  test("동시 삭제 충돌: 먼저 온 요청만 성공하고 나머지는 404", async ({ request }) => {
    const roomId = await createRoom(request);
    await request.post(`/api/rooms/${roomId}/members`, { data: { memberId: "u1", name: "보미" } });
    await request.post(`/api/rooms/${roomId}/members`, { data: { memberId: "u2", name: "현수" } });
    const added = await request.post(`/api/rooms/${roomId}/items`, {
      data: { menuItemId: "fried", memberId: "u1" },
    });
    const { items } = (await added.json()) as { items: { id: string }[] };
    const itemId = items[0]!.id;

    // 두 사람이 "동시에" 같은 항목 삭제
    const [r1, r2] = await Promise.all([
      request.delete(`/api/rooms/${roomId}/items/${itemId}`, { data: { memberId: "u1" } }),
      request.delete(`/api/rooms/${roomId}/items/${itemId}`, { data: { memberId: "u2" } }),
    ]);
    const statuses = [r1.status(), r2.status()].sort();
    expect(statuses).toEqual([200, 404]);
  });

  test("오프라인에서 담으면 낙관적 업데이트가 롤백되고 오류를 알린다", async ({ browser, request }) => {
    const roomId = await createRoom(request);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await joinAs(page, roomId, "보미");

    await ctx.setOffline(true);
    await page.getByTestId("add-fried").click();
    // 낙관적으로 잠깐 보였다가 → 요청 실패 → 롤백되어 사라져야 함
    await expect(page.getByTestId("toast").first()).toContainText("네트워크");
    await expect(page.getByTestId(/^cart-item-fried-/)).toHaveCount(0);
    // await expect(page.getByTestId("connection-status")).toHaveText("재연결 중…");
    await expect(page.getByTestId("connection-status")).toHaveText("오프라인");

    await ctx.setOffline(false);
    // 네트워크 복구 → EventSource 자동 재연결
    await expect(page.getByTestId("connection-status")).toHaveText("실시간 연결됨", { timeout: 15_000 });
    await page.getByTestId("add-fried").click();
    await expect(page.getByTestId(/^cart-item-fried-/)).toBeVisible();

    await ctx.close();
  });

  test("예산(URL 쿼리)을 넘는 메뉴는 담을 수 없다", async ({ browser, request }) => {
    const roomId = await createRoom(request);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await joinAs(page, roomId, "보미", "?budget=5000");

    await expect(page.getByTestId("add-fried")).toHaveAttribute("aria-disabled", "true"); // 18,000 > 5,000
    await expect(page.getByTestId("add-cola")).toHaveAttribute("aria-disabled", "false"); // 2,500

    await page.getByTestId("add-cola").click();
    await expect(page.getByText("남은 예산 2,500원")).toBeVisible();
    await expect(page.getByTestId("add-cola")).toHaveAttribute("aria-disabled", "false"); // 2,500 == 남은 2,500
    await page.getByTestId("add-cola").click(); // qty 2 → 남은 0
    await expect(page.getByText("남은 예산 0원")).toBeVisible();
    await expect(page.getByTestId("add-cola")).toHaveAttribute("aria-disabled", "true");

    // URL이 상태를 보존하는지
    expect(page.url()).toContain("budget=5000");
    await ctx.close();
  });

  test("새로고침해도 같은 사람으로 인식된다 (localStorage persist)", async ({ browser, request }) => {
    const roomId = await createRoom(request);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await joinAs(page, roomId, "보미");
    await page.getByTestId("add-fried").click();
    await expect(page.getByTestId(/^cart-item-fried-/)).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: "입장하기" })).toBeHidden(); // 자동 입장
    // await expect(page.getByText("보미 (나)")).toBeVisible();
    // await expect(page.getByText("보미 (나)")).toBeVisible();

    await expect(page.getByRole("heading", { name: "보미 (나)" })).toBeVisible();
    await expect(page.getByText("참여 1명")).toBeVisible(); // 멤버 중복 없음
    await ctx.close();
  });
});
