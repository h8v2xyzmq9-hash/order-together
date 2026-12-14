"use client";
/**
 * =====================================================================
 *  useCartMutations — 담기 / 수량 변경 / 삭제 + 낙관적 업데이트(Optimistic Update)
 * =====================================================================
 *  낙관적 업데이트란?
 *   서버 응답을 기다리지 않고 "성공할 것으로 믿고" 화면을 먼저 바꾸는 기법.
 *   버튼을 누르자마자 반영되니 체감 속도가 압도적으로 좋아집니다.
 *   대신 실패하면 "되돌리기(rollback)"가 반드시 필요합니다.
 *
 *  TanStack Query의 4단계 패턴 (면접에서 순서대로 설명할 수 있어야 합니다)
 *   1. onMutate : 진행 중인 refetch 취소 → 현재 캐시 백업 → 캐시를 미리 수정
 *   2. onError  : 백업으로 되돌림 + 사용자에게 알림
 *   3. onSuccess: 서버가 돌려준 "진짜" 상태로 교체
 *   4. onSettled: 성공·실패와 무관하게 서버와 재동기화(invalidate)
 *
 *  충돌 시나리오(두 명이 같은 항목을 동시에 삭제):
 *   - 먼저 도착한 요청만 성공, 두 번째는 404(ITEM_NOT_FOUND)
 *   - 두 번째 사람의 화면은 이미 낙관적으로 지워져 있었으므로 "결과적으로는 맞음"
 *   - 하지만 사용자에게 "다른 사람이 이미 뺐어요"라고 알려주는 것이 정직한 UI입니다.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api-client";
import { queryKeys } from "../query-keys";
import type { CartItem, MenuItem, Room } from "../types";

interface Options {
  roomId: string;
  me: { id: string; name: string };
  notify: (message: string, kind?: "info" | "error") => void;
}

/** 낙관적으로 넣는 임시 항목인지 구분하는 접두사. UI에서 "전송 중" 표시에 사용 */
export const TEMP_ID_PREFIX = "temp_";
export const isTempItem = (item: CartItem) => item.id.startsWith(TEMP_ID_PREFIX);

export function useCartMutations({ roomId, me, notify }: Options) {
  const queryClient = useQueryClient();
  const key = queryKeys.room(roomId);

  /** 공통: 캐시를 백업하고, 변환 함수로 미리 수정 */
  async function optimisticUpdate(updater: (room: Room) => Room) {
    await queryClient.cancelQueries({ queryKey: key });
    const previous = queryClient.getQueryData<Room>(key);
    if (previous) queryClient.setQueryData<Room>(key, updater(previous));
    return { previous };
  }

  /** 공통: 서버가 돌려준 최신 Room을 캐시에 반영 (version 가드 포함) */
  function applyServerRoom(room: Room) {
    queryClient.setQueryData<Room>(key, (current) =>
      current && current.version > room.version ? current : room,
    );
  }

  const addItem = useMutation({
    mutationFn: (menuItem: MenuItem) =>
      api.addItem(roomId, { menuItemId: menuItem.id, memberId: me.id }),

    onMutate: (menuItem) =>
      optimisticUpdate((room) => {
        // 서버와 같은 규칙: 같은 사람·같은 메뉴면 수량 +1
        const existing = room.items.find(
          (it) => it.memberId === me.id && it.menuItemId === menuItem.id,
        );
        const items = existing
          ? room.items.map((it) => (it === existing ? { ...it, qty: it.qty + 1 } : it))
          : [
              ...room.items,
              {
                id: `${TEMP_ID_PREFIX}${Date.now()}`,
                menuItemId: menuItem.id,
                name: menuItem.name,
                price: menuItem.price,
                qty: 1,
                memberId: me.id,
                memberName: me.name,
                addedAt: Date.now(),
              } satisfies CartItem,
            ];
        return { ...room, items };
      }),

    onError: (err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      notify(err instanceof ApiError ? err.message : "담기에 실패했어요.", "error");
    },
    onSuccess: applyServerRoom,
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const updateQty = useMutation({
    mutationFn: ({ itemId, qty }: { itemId: string; qty: number }) =>
      api.updateItem(roomId, itemId, { qty, memberId: me.id }),

    onMutate: ({ itemId, qty }) =>
      optimisticUpdate((room) => ({
        ...room,
        items:
          qty === 0
            ? room.items.filter((it) => it.id !== itemId)
            : room.items.map((it) => (it.id === itemId ? { ...it, qty } : it)),
      })),

    onError: (err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      notify(err instanceof ApiError ? err.message : "수량 변경에 실패했어요.", "error");
    },
    onSuccess: applyServerRoom,
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const removeItem = useMutation({
    mutationFn: (itemId: string) => api.removeItem(roomId, itemId, me.id),

    onMutate: (itemId) =>
      optimisticUpdate((room) => ({ ...room, items: room.items.filter((it) => it.id !== itemId) })),

    onError: (err, _itemId, ctx) => {
      if (err instanceof ApiError && err.code === "ITEM_NOT_FOUND") {
        // 충돌: 다른 사람이 먼저 지움. 화면은 이미 지워져 있으니 되돌리지 않고 알림만.
        notify("다른 사람이 이미 뺀 항목이에요.", "info");
        return;
      }
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      notify(err instanceof ApiError ? err.message : "삭제에 실패했어요.", "error");
    },
    onSuccess: applyServerRoom,
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  return { addItem, updateQty, removeItem };
}
