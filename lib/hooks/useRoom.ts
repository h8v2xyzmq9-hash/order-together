"use client";
/**
 * useRoom — 방 데이터 조회 (TanStack Query)
 *
 * initialData: 서버 컴포넌트가 렌더 시점에 넣어준 값. 첫 화면이 "로딩 중" 없이 바로 뜹니다.
 * staleTime: Infinity → 폴링으로 새로고침하지 않습니다. 최신화는 SSE(useRoomEvents)가 담당.
 *            (SSE가 있으니 refetch를 돌리는 건 서버 자원 낭비)
 * refetchOnWindowFocus: 탭을 다시 열었을 때 한 번은 동기화 — SSE가 잠깐 끊겼을 수 있으니 안전장치.
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "../api-client";
import { queryKeys } from "../query-keys";
import type { Room } from "../types";

export function useRoom(roomId: string, initialData?: Room) {
  return useQuery({
    queryKey: queryKeys.room(roomId),
    queryFn: () => api.getRoom(roomId),
    initialData,
    staleTime: Infinity,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}
