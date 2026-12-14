/**
 * RoomStore 단위 테스트
 * 네트워크 없이 "방 생성 → 참여 → 담기 → 삭제 → 충돌" 전체 흐름을 검증합니다.
 */
import { describe, it, expect } from "vitest";
import { RoomStore, StoreError } from "./store";
import type { RoomEvent } from "../types";

function setup() {
  const store = new RoomStore();
  const room = store.createRoom({ name: "점심 치킨", restaurantId: "chicken-house" });
  return { store, roomId: room.id };
}

describe("RoomStore", () => {
  it("방을 만들면 식당 기본 배달비가 적용되고 version은 0이다", () => {
    const { store, roomId } = setup();
    const room = store.getRoom(roomId)!;
    expect(room.deliveryFee).toBe(3000);
    expect(room.version).toBe(0);
    expect(room.id).toMatch(/^[a-z0-9]{6}$/);
  });

  it("잘못된 입력은 INVALID_INPUT 오류를 던진다", () => {
    const store = new RoomStore();
    expect(() => store.createRoom({ name: "", restaurantId: "chicken-house" })).toThrow(StoreError);
    expect(() => store.createRoom({ name: "x", restaurantId: "없는식당" })).toThrow(StoreError);
    expect(() => store.createRoom({ name: "x", restaurantId: "chicken-house", deliveryFee: -1 })).toThrow(StoreError);
  });

  it("참여는 멱등이다: 같은 id로 두 번 들어와도 멤버는 1명", () => {
    const { store, roomId } = setup();
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    const room = store.joinRoom(roomId, { id: "u1", name: "보미" });
    expect(room.members).toHaveLength(1);
  });

  it("닉네임을 바꾸면 이미 담은 항목의 표시 이름도 바뀐다", () => {
    const { store, roomId } = setup();
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    store.addItem(roomId, { menuItemId: "fried", memberId: "u1" });
    const room = store.joinRoom(roomId, { id: "u1", name: "김보미" });
    expect(room.items[0]?.memberName).toBe("김보미");
  });

  it("참여하지 않은 사람은 담을 수 없다 (MEMBER_NOT_FOUND)", () => {
    const { store, roomId } = setup();
    expect(() => store.addItem(roomId, { menuItemId: "fried", memberId: "ghost" })).toThrowError(
      expect.objectContaining({ code: "MEMBER_NOT_FOUND" }),
    );
  });

  it("같은 사람이 같은 메뉴를 또 담으면 수량만 증가한다", () => {
    const { store, roomId } = setup();
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    store.addItem(roomId, { menuItemId: "fried", memberId: "u1" });
    const room = store.addItem(roomId, { menuItemId: "fried", memberId: "u1" });
    expect(room.items).toHaveLength(1);
    expect(room.items[0]?.qty).toBe(2);
  });

  it("다른 사람이 같은 메뉴를 담으면 별도 항목이 된다", () => {
    const { store, roomId } = setup();
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    store.joinRoom(roomId, { id: "u2", name: "현수" });
    store.addItem(roomId, { menuItemId: "fried", memberId: "u1" });
    const room = store.addItem(roomId, { menuItemId: "fried", memberId: "u2" });
    expect(room.items).toHaveLength(2);
  });

  it("동시 삭제 충돌: 두 번째 삭제는 ITEM_NOT_FOUND", () => {
    const { store, roomId } = setup();
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    store.joinRoom(roomId, { id: "u2", name: "현수" });
    const room = store.addItem(roomId, { menuItemId: "fried", memberId: "u1" });
    const itemId = room.items[0]!.id;

    store.removeItem(roomId, itemId, { memberId: "u2" }); // 현수가 먼저 삭제
    expect(() => store.removeItem(roomId, itemId, { memberId: "u1" })).toThrowError(
      expect.objectContaining({ code: "ITEM_NOT_FOUND" }),
    );
  });

  it("수량을 0으로 바꾸면 삭제된다", () => {
    const { store, roomId } = setup();
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    const room = store.addItem(roomId, { menuItemId: "fried", memberId: "u1" });
    const after = store.updateItemQty(roomId, room.items[0]!.id, { qty: 0, memberId: "u1" });
    expect(after.items).toHaveLength(0);
  });

  it("모든 변경은 version을 1씩 올리고 구독자에게 브로드캐스트된다", () => {
    const { store, roomId } = setup();
    const received: RoomEvent[] = [];
    const unsubscribe = store.subscribe(roomId, (e) => received.push(e));

    store.joinRoom(roomId, { id: "u1", name: "보미" }); // v1
    store.addItem(roomId, { menuItemId: "fried", memberId: "u1" }); // v2
    store.removeItem(roomId, store.getRoom(roomId)!.items[0]!.id, { memberId: "u1" }); // v3

    expect(received.map((e) => e.type)).toEqual(["member_joined", "item_added", "item_removed"]);
    expect(received.map((e) => e.room.version)).toEqual([1, 2, 3]);
    expect(received[1]?.message).toContain("후라이드 치킨");

    unsubscribe();
    expect(store.listenerCount(roomId)).toBe(0);
    store.joinRoom(roomId, { id: "u2", name: "현수" });
    expect(received).toHaveLength(3); // 구독 해제 후엔 받지 않음
  });

  it("브로드캐스트된 스냅샷은 복제본이라 수정해도 원본에 영향이 없다", () => {
    const { store, roomId } = setup();
    let snapshot: RoomEvent["room"] | undefined;
    store.subscribe(roomId, (e) => (snapshot = e.room));
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    snapshot!.members[0]!.name = "해커";
    expect(store.getRoom(roomId)!.members[0]!.name).toBe("보미");
  });

  it("구독자 하나가 예외를 던져도 다른 구독자는 이벤트를 받는다", () => {
    const { store, roomId } = setup();
    let count = 0;
    store.subscribe(roomId, () => {
      throw new Error("끊긴 연결");
    });
    store.subscribe(roomId, () => count++);
    store.joinRoom(roomId, { id: "u1", name: "보미" });
    expect(count).toBe(1);
  });
});
