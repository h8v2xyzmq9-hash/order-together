"use client";
/**
 * =====================================================================
 *  RoomView — 방 화면의 "지휘자" 컴포넌트
 * =====================================================================
 *  하는 일: 훅들을 조립하고 자식 컴포넌트에 데이터·콜백을 내려보냅니다.
 *  하지 않는 일: 계산(정산은 lib/settlement), 네트워크(lib/hooks), 세부 UI(각 컴포넌트).
 *  → 컴포넌트가 "조립" 역할만 하면 각 부품을 따로 테스트·교체할 수 있습니다.
 *
 *  데이터 흐름 한눈에:
 *    서버 SSE ──▶ useRoomEvents ──▶ TanStack Query 캐시 ──▶ useRoom ──▶ 이 컴포넌트 ──▶ 자식들
 *    버튼 클릭 ──▶ useCartMutations(낙관적 업데이트) ──▶ 캐시 즉시 변경 + 서버 요청
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { useMe } from "@/lib/hooks/useMe";
import { useRoom } from "@/lib/hooks/useRoom";
import { useRoomEvents } from "@/lib/hooks/useRoomEvents";
import { useCartMutations } from "@/lib/hooks/useCartMutations";
import { useBudgetParam } from "@/lib/hooks/useBudgetParam";
import type { Restaurant, Room, RoomEvent } from "@/lib/types";
import { NicknameGate } from "./NicknameGate";
import { MenuList } from "./MenuList";
import { Cart } from "./Cart";
import { Settlement } from "./Settlement";
import { BudgetFilter } from "./BudgetFilter";
import { ConnectionStatus } from "./ConnectionStatus";
import { ShareLink } from "./ShareLink";
import { Toasts, type Toast } from "./Toasts";
import { LiveAnnouncer } from "./LiveAnnouncer";

interface Props {
  initialRoom: Room;
  restaurant: Restaurant;
}

export function RoomView({ initialRoom, restaurant }: Props) {
  const roomId = initialRoom.id;
  const queryClient = useQueryClient();
  const { id: myId, name: myName, setName, hydrated } = useMe();
  const { data: room } = useRoom(roomId, initialRoom);
  const [budget, setBudget] = useBudgetParam();

  // ---------- 알림 (토스트 + 화면 낭독기) ----------
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const toastSeq = useRef(0);

  const notify = useCallback((message: string, kind: "info" | "error" = "info") => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, message, kind }]);
    setAnnouncement(message);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  // 다른 사람의 변경이 도착하면 알림 (내 변경은 이미 화면에 반영됐으니 조용히)
  const onRemoteEvent = useCallback(
    (event: RoomEvent) => {
      if (event.message) notify(event.message);
    },
    [notify],
  );
  const connection = useRoomEvents(roomId, { myMemberId: myId, onRemoteEvent });

  // ---------- 참여 ----------
  const isMember = !!myId && (room?.members.some((m) => m.id === myId) ?? false);

  const join = useMutation({
    mutationFn: (name: string) => api.joinRoom(roomId, { memberId: myId!, name }),
    onSuccess: (updated, name) => {
      setName(name);
      queryClient.setQueryData<Room>(queryKeys.room(roomId), (cur) =>
        cur && cur.version > updated.version ? cur : updated,
      );
    },
    onError: (err) => notify(err instanceof ApiError ? err.message : "입장에 실패했어요.", "error"),
  });

  // 닉네임을 이미 알고 있는데(이전 방문) 이 방의 멤버가 아니면 자동 입장.
  // ref로 "한 번만" 보장 → 실패 시 무한 재시도 방지 (실패하면 입장 화면에서 수동 재시도)
  const autoJoinTried = useRef(false);
  useEffect(() => {
    if (!hydrated || !myId || !myName || isMember || autoJoinTried.current) return;
    autoJoinTried.current = true;
    join.mutate(myName);
    // join 객체는 렌더마다 새로 만들어지므로 의존성에 넣지 않습니다 (mutate는 안정적인 참조)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, myId, myName, isMember]);

  // ---------- 장바구니 변경 ----------
  const { addItem, updateQty, removeItem } = useCartMutations({
    roomId,
    me: { id: myId ?? "", name: myName },
    notify,
  });

  if (!room) return null; // initialData가 있어 실제로는 도달하지 않지만 타입 안정성을 위해

  const mySubtotal = room.items
    .filter((it) => it.memberId === myId)
    .reduce((sum, it) => sum + it.price * it.qty, 0);

  return (
    <div className="stack">
      <header className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <h1>{room.name}</h1>
            <p className="muted">
              {restaurant.name} · 참여 {room.members.length}명 · 방 코드{" "}
              <code data-testid="room-code">{room.id}</code>
            </p>
          </div>
          <div className="row">
            <ConnectionStatus status={connection} />
            <ShareLink />
          </div>
        </div>
      </header>

      {/* localStorage 복원 전에는 아무것도 결정하지 않음 → 깜빡임 방지 */}
      {hydrated && !isMember && (
        <NicknameGate
          defaultName={myName}
          isPending={join.isPending}
          onSubmit={(name) => join.mutate(name)}
        />
      )}

      <div className="grid-room">
        <section className="card stack" aria-labelledby="menu-heading">
          <h2 id="menu-heading">메뉴</h2>
          <BudgetFilter budget={budget} onChange={setBudget} spent={mySubtotal} />
          <MenuList
            menu={restaurant.menu}
            budget={budget}
            spent={mySubtotal}
            disabled={!isMember}
            isAdding={addItem.isPending}
            onAdd={(menuItem) => addItem.mutate(menuItem)}
          />
        </section>

        <div className="stack">
          <section className="card" aria-labelledby="cart-heading">
            <h2 id="cart-heading">공동 장바구니</h2>
            <Cart
              items={room.items}
              members={room.members}
              myId={myId}
              disabled={!isMember}
              onChangeQty={(itemId, qty) => updateQty.mutate({ itemId, qty })}
              onRemove={(itemId) => removeItem.mutate(itemId)}
            />
          </section>
          <section className="card" aria-labelledby="settlement-heading">
            <h2 id="settlement-heading">정산</h2>
            <Settlement room={room} myId={myId} />
          </section>
        </div>
      </div>

      <Toasts toasts={toasts} />
      <LiveAnnouncer message={announcement} />
    </div>
  );
}
