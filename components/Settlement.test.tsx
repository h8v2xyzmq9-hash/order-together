/**
 * 컴포넌트 테스트 예시 (Vitest + React Testing Library)
 * "사용자가 보는 것"을 기준으로 검증합니다. (내부 state가 아니라 화면의 텍스트)
 */
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Settlement } from "./Settlement";
import type { Room } from "@/lib/types";

const room: Room = {
  id: "abc123",
  name: "테스트",
  restaurantId: "chicken-house",
  deliveryFee: 3000,
  version: 1,
  createdAt: 0,
  members: [
    { id: "u1", name: "보미", joinedAt: 0 },
    { id: "u2", name: "현수", joinedAt: 0 },
    { id: "u3", name: "구경꾼", joinedAt: 0 },
  ],
  items: [
    { id: "i1", menuItemId: "fried", name: "후라이드 치킨", price: 18000, qty: 1, memberId: "u1", memberName: "보미", addedAt: 0 },
    { id: "i2", menuItemId: "cola", name: "콜라", price: 2500, qty: 2, memberId: "u2", memberName: "현수", addedAt: 0 },
  ],
};

describe("<Settlement />", () => {
  it("사람별 합계와 총합을 표시하고, 나에게 '(나)' 표시를 붙인다", () => {
    render(<Settlement room={room} myId="u1" />);

    const me = within(screen.getByTestId("settlement-u1"));
    expect(me.getByText("보미")).toBeInTheDocument();
    expect(me.getByText("(나)")).toBeInTheDocument();
    expect(me.getByText("19,500원")).toBeInTheDocument(); // 18,000 + 배달비 1,500

    const watcher = within(screen.getByTestId("settlement-u3"));
    expect(watcher.getAllByText("0원")).toHaveLength(3); // 메뉴·배달비·합계 모두 0

    expect(screen.getByTestId("grand-total")).toHaveTextContent("26,000원"); // 18,000+5,000+3,000
  });

  it("참여자가 없으면 안내 문구를 보여준다", () => {
    render(<Settlement room={{ ...room, members: [], items: [] }} myId={null} />);
    expect(screen.getByText("아직 참여한 사람이 없어요.")).toBeInTheDocument();
  });
});
