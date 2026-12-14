/**
 * 정산 로직 단위 테스트 (Vitest)
 * 실행: npm test
 *
 * 테스트를 읽는 요령: "it('...')" 한 줄이 곧 요구사항 문장입니다.
 * 면접에서 "어떤 엣지 케이스를 테스트했나요?"라고 물으면 이 파일의 it 제목을 그대로 말하면 됩니다.
 */
import { describe, it, expect } from "vitest";
import { calculateSettlement, formatKRW } from "./settlement";
import type { CartItem, Member } from "./types";

// ---------- 테스트용 헬퍼: 매번 긴 객체를 쓰지 않도록 ----------
const member = (id: string, name: string): Member => ({ id, name, joinedAt: 0 });
const item = (memberId: string, name: string, price: number, qty = 1): CartItem => ({
  id: `${memberId}-${name}`,
  menuItemId: name,
  name,
  price,
  qty,
  memberId,
  memberName: memberId,
  addedAt: 0,
});

describe("calculateSettlement", () => {
  it("배달비가 참여자 수로 나누어떨어지면 균등 분배한다", () => {
    const result = calculateSettlement({
      members: [member("a", "보미"), member("b", "현수"), member("c", "송미")],
      items: [item("a", "후라이드", 18000), item("b", "간장", 19000), item("c", "콜라", 2500)],
      deliveryFee: 3000,
    });
    expect(result.perMember.map((m) => m.deliveryShare)).toEqual([1000, 1000, 1000]);
    expect(result.grandTotal).toBe(18000 + 19000 + 2500 + 3000);
  });

  it("1원 단위 나머지는 subtotal이 큰 사람부터 1원씩 더 낸다", () => {
    // 3,001원을 3명이 → 1,000원씩 + 나머지 1원 → 가장 많이 담은 "현수"가 1,001원
    const result = calculateSettlement({
      members: [member("a", "보미"), member("b", "현수"), member("c", "송미")],
      items: [item("a", "콜라", 2500), item("b", "후라이드", 18000), item("c", "치즈볼", 6000)],
      deliveryFee: 3001,
    });
    const byName = Object.fromEntries(result.perMember.map((m) => [m.name, m.deliveryShare]));
    expect(byName).toEqual({ 현수: 1001, 송미: 1000, 보미: 1000 });
  });

  it("subtotal이 같으면 이름 가나다순으로 나머지를 배분한다 (결정적 결과)", () => {
    const result = calculateSettlement({
      members: [member("a", "현수"), member("b", "보미")],
      items: [item("a", "콜라", 2500), item("b", "콜라", 2500)],
      deliveryFee: 3001,
    });
    const byName = Object.fromEntries(result.perMember.map((m) => [m.name, m.deliveryShare]));
    expect(byName).toEqual({ 보미: 1501, 현수: 1500 }); // ㅂ < ㅎ
  });

  it("메뉴를 담지 않은 사람은 배달비를 내지 않는다", () => {
    const result = calculateSettlement({
      members: [member("a", "보미"), member("b", "구경꾼")],
      items: [item("a", "후라이드", 18000)],
      deliveryFee: 3000,
    });
    const watcher = result.perMember.find((m) => m.name === "구경꾼")!;
    expect(watcher.isParticipant).toBe(false);
    expect(watcher.deliveryShare).toBe(0);
    expect(watcher.total).toBe(0);
    expect(result.perMember.find((m) => m.name === "보미")!.deliveryShare).toBe(3000);
  });

  it("참여자가 0명이면 배달비도 0원이고 총액은 0원이다", () => {
    const result = calculateSettlement({
      members: [member("a", "보미")],
      items: [],
      deliveryFee: 3000,
    });
    expect(result.participantCount).toBe(0);
    expect(result.grandTotal).toBe(0);
    expect(result.perMember[0]?.deliveryShare).toBe(0);
  });

  it("수량(qty)을 단가에 곱해 계산한다", () => {
    const result = calculateSettlement({
      members: [member("a", "보미")],
      items: [item("a", "치즈볼", 6000, 3)],
      deliveryFee: 0,
    });
    expect(result.perMember[0]?.subtotal).toBe(18000);
  });

  it("불변식: 각자 total의 합 = grandTotal (돈이 새거나 늘지 않는다)", () => {
    // 여러 조합을 돌려서 "합이 항상 맞는지"만 검사하는 속성 기반 테스트의 축소판
    for (let fee = 0; fee < 50; fee++) {
      for (let n = 1; n <= 5; n++) {
        const members = Array.from({ length: n }, (_, i) => member(`m${i}`, `사람${i}`));
        const items = members.map((m, i) => item(m.id, "메뉴", 1000 * (i + 1)));
        const result = calculateSettlement({ members, items, deliveryFee: fee });
        const sum = result.perMember.reduce((s, m) => s + m.total, 0);
        expect(sum).toBe(result.grandTotal);
      }
    }
  });

  it("배달비가 음수이거나 정수가 아니면 예외를 던진다", () => {
    const base = { members: [member("a", "보미")], items: [item("a", "콜라", 2500)] };
    expect(() => calculateSettlement({ ...base, deliveryFee: -1 })).toThrow(RangeError);
    expect(() => calculateSettlement({ ...base, deliveryFee: 10.5 })).toThrow(RangeError);
  });
});

describe("formatKRW", () => {
  it("천 단위 구분자와 '원'을 붙인다", () => {
    expect(formatKRW(0)).toBe("0원");
    expect(formatKRW(18000)).toBe("18,000원");
    expect(formatKRW(1234567)).toBe("1,234,567원");
  });
});
