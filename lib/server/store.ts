/**
 * =====================================================================
 *  서버 인메모리 스토어 + 이벤트 버스
 * =====================================================================
 *  역할: 방(Room) 데이터를 메모리에 보관하고, 변경될 때마다 구독자(SSE 연결)에게 알립니다.
 *
 *  왜 DB 대신 메모리인가?
 *   - 포트폴리오의 핵심은 "실시간 동기화 + 낙관적 업데이트 + 정산"이지 영속성이 아닙니다.
 *   - 외부 서비스 키 없이 `npm run dev` 만으로 누구나(면접관 포함) 바로 실행할 수 있습니다.
 *   - 이 클래스는 순수 TS라 Vitest로 바로 테스트됩니다. (store.test.ts)
 *   - 나중에 Supabase/Redis로 바꿀 때는 이 파일만 교체하면 됩니다. (의존성 역전)
 *
 *  한계(README에도 명시): 서버 재시작 시 데이터 소멸, 서버 인스턴스 여러 개(서버리스)에선 공유 불가.
 *  → Vercel 서버리스가 아니라 Node 서버(Railway/Render/로컬)에서 실행해야 합니다.
 */
import type { CartItem, Member, Room, RoomEvent, RoomEventType } from "../types";
import { findMenuItem, findRestaurant } from "../menu-data";

/** 스토어가 던지는 오류. code로 HTTP 상태를 매핑합니다. (api-helpers.ts) */
export class StoreError extends Error {
  constructor(
    public readonly code: "ROOM_NOT_FOUND" | "ITEM_NOT_FOUND" | "MEMBER_NOT_FOUND" | "INVALID_INPUT",
    message: string,
  ) {
    super(message);
    this.name = "StoreError";
  }
}

type Listener = (event: RoomEvent) => void;

/** 6자리 영숫자 방 코드. 충돌 시 재시도 (36^6 ≈ 21억 가지라 실제로는 거의 없음) */
function generateRoomId(exists: (id: string) => boolean): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  for (let attempt = 0; attempt < 10; attempt++) {
    let id = "";
    for (let i = 0; i < 6; i++) id += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!exists(id)) return id;
  }
  throw new Error("방 코드 생성에 실패했습니다.");
}

export interface CreateRoomInput {
  name: string;
  restaurantId: string;
  deliveryFee?: number;
}

export class RoomStore {
  private rooms = new Map<string, Room>();
  private listeners = new Map<string, Set<Listener>>();
  private itemSeq = 0;

  // ---------- 조회 ----------

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  /** 없으면 예외. "있어야만 하는" 상황에서 사용해 분기 코드를 줄입니다. */
  private mustGetRoom(roomId: string): Room {
    const room = this.rooms.get(roomId);
    if (!room) throw new StoreError("ROOM_NOT_FOUND", `방(${roomId})을 찾을 수 없습니다.`);
    return room;
  }

  // ---------- 생성 / 참여 ----------

  createRoom(input: CreateRoomInput): Room {
    const name = input.name.trim();
    if (name.length === 0 || name.length > 30) {
      throw new StoreError("INVALID_INPUT", "방 이름은 1~30자여야 합니다.");
    }
    const restaurant = findRestaurant(input.restaurantId);
    if (!restaurant) throw new StoreError("INVALID_INPUT", "존재하지 않는 식당입니다.");

    const deliveryFee = input.deliveryFee ?? restaurant.deliveryFee;
    if (!Number.isInteger(deliveryFee) || deliveryFee < 0 || deliveryFee > 100_000) {
      throw new StoreError("INVALID_INPUT", "배달비는 0~100,000원 사이의 정수여야 합니다.");
    }

    const room: Room = {
      id: generateRoomId((id) => this.rooms.has(id)),
      name,
      restaurantId: restaurant.id,
      deliveryFee,
      members: [],
      items: [],
      version: 0,
      createdAt: Date.now(),
    };
    this.rooms.set(room.id, room);
    return room;
  }

  /**
   * 참여는 "멱등(idempotent)"합니다 — 같은 memberId로 여러 번 호출해도 멤버가 중복되지 않고,
   * 닉네임만 갱신됩니다. (새로고침·재접속 때마다 호출되기 때문)
   */
  joinRoom(roomId: string, member: { id: string; name: string }): Room {
    const room = this.mustGetRoom(roomId);
    const name = member.name.trim();
    if (!member.id || name.length === 0 || name.length > 12) {
      throw new StoreError("INVALID_INPUT", "닉네임은 1~12자여야 합니다.");
    }

    const existing = room.members.find((m) => m.id === member.id);
    if (existing) {
      if (existing.name === name) return room; // 변화 없음 → 이벤트도 보내지 않음
      existing.name = name;
      // 이미 담은 항목의 표시 이름도 함께 갱신
      for (const item of room.items) if (item.memberId === member.id) item.memberName = name;
    } else {
      const newMember: Member = { id: member.id, name, joinedAt: Date.now() };
      room.members.push(newMember);
    }
    return this.commit(room, "member_joined", `${name}님이 입장했어요`, member.id);
  }

  // ---------- 장바구니 ----------

  addItem(roomId: string, input: { menuItemId: string; memberId: string }): Room {
    const room = this.mustGetRoom(roomId);
    const member = room.members.find((m) => m.id === input.memberId);
    if (!member) throw new StoreError("MEMBER_NOT_FOUND", "먼저 방에 참여해야 합니다.");

    const menuItem = findMenuItem(room.restaurantId, input.menuItemId);
    if (!menuItem) throw new StoreError("INVALID_INPUT", "존재하지 않는 메뉴입니다.");

    // 같은 사람이 같은 메뉴를 또 담으면 새 줄을 만들지 않고 수량만 +1 (UX 상 자연스러움)
    const existing = room.items.find(
      (it) => it.memberId === member.id && it.menuItemId === menuItem.id,
    );
    if (existing) {
      existing.qty += 1;
      return this.commit(room, "item_updated", `${member.name}님이 ${menuItem.name} 수량을 ${existing.qty}개로 바꿨어요`, member.id);
    }

    const item: CartItem = {
      id: `it_${++this.itemSeq}_${Date.now().toString(36)}`,
      menuItemId: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      qty: 1,
      memberId: member.id,
      memberName: member.name,
      addedAt: Date.now(),
    };
    room.items.push(item);
    return this.commit(room, "item_added", `${member.name}님이 ${menuItem.name}을(를) 담았어요`, member.id);
  }

  updateItemQty(roomId: string, itemId: string, input: { qty: number; memberId: string }): Room {
    const room = this.mustGetRoom(roomId);
    const actor = room.members.find((m) => m.id === input.memberId);
    if (!actor) throw new StoreError("MEMBER_NOT_FOUND", "먼저 방에 참여해야 합니다.");
    if (!Number.isInteger(input.qty) || input.qty < 0 || input.qty > 99) {
      throw new StoreError("INVALID_INPUT", "수량은 0~99 사이의 정수여야 합니다.");
    }

    const item = room.items.find((it) => it.id === itemId);
    // 다른 사람이 먼저 지웠을 수 있음 → 404. 클라이언트는 이걸 "충돌"로 처리합니다.
    if (!item) throw new StoreError("ITEM_NOT_FOUND", "이미 삭제된 항목입니다.");

    if (input.qty === 0) return this.removeItem(roomId, itemId, { memberId: input.memberId });

    item.qty = input.qty;
    return this.commit(room, "item_updated", `${actor.name}님이 ${item.name} 수량을 ${item.qty}개로 바꿨어요`, actor.id);
  }

  /**
   * 공동 장바구니이므로 누구나 삭제할 수 있게 했습니다 (실제 단체 주문처럼 총무가 정리 가능).
   * 대신 "누가 지웠는지"를 메시지로 모두에게 알립니다.
   */
  removeItem(roomId: string, itemId: string, input: { memberId: string }): Room {
    const room = this.mustGetRoom(roomId);
    const actor = room.members.find((m) => m.id === input.memberId);
    if (!actor) throw new StoreError("MEMBER_NOT_FOUND", "먼저 방에 참여해야 합니다.");

    const index = room.items.findIndex((it) => it.id === itemId);
    if (index === -1) throw new StoreError("ITEM_NOT_FOUND", "이미 삭제된 항목입니다.");

    const [removed] = room.items.splice(index, 1);
    return this.commit(room, "item_removed", `${actor.name}님이 ${removed!.name}을(를) 뺐어요`, actor.id);
  }

  // ---------- 구독 (SSE가 사용) ----------

  /** 반환값은 "구독 해제 함수". useEffect cleanup과 같은 패턴입니다. */
  subscribe(roomId: string, listener: Listener): () => void {
    let set = this.listeners.get(roomId);
    if (!set) {
      set = new Set();
      this.listeners.set(roomId, set);
    }
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (set!.size === 0) this.listeners.delete(roomId); // 메모리 누수 방지
    };
  }

  /** 테스트·디버깅용: 현재 구독자 수 */
  listenerCount(roomId: string): number {
    return this.listeners.get(roomId)?.size ?? 0;
  }

  // ---------- 내부 ----------

  /**
   * 모든 변경은 반드시 commit을 거칩니다:
   *  version 증가 → 스냅샷 복제 → 구독자에게 브로드캐스트.
   * "변경 경로를 하나로 모으면" 이벤트 누락 버그가 생길 틈이 없습니다.
   */
  private commit(room: Room, type: RoomEventType, message: string, actorId: string): Room {
    room.version += 1;
    const snapshot = structuredClone(room); // 구독자가 원본을 수정하지 못하도록 복제
    const event: RoomEvent = { type, room: snapshot, message, actorId };
    for (const listener of this.listeners.get(room.id) ?? []) {
      try {
        listener(event);
      } catch {
        // 구독자 하나가 죽어도(연결 끊김 등) 나머지 전송은 계속되어야 합니다.
      }
    }
    return snapshot;
  }
}
