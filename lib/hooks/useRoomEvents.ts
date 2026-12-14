"use client";
/**
 * =====================================================================
 *  useRoomEvents — SSE 구독 훅
 * =====================================================================
 *  서버의 /events 스트림을 EventSource로 열고, 이벤트가 오면 TanStack Query 캐시를 직접 갱신합니다.
 *  (refetch를 호출하는 게 아니라 setQueryData로 "서버가 보내준 최신 상태"를 그대로 넣음 → 요청 0회)
 *
 *  다루는 문제들:
 *   1. 순서 역전: 늦게 도착한 옛 스냅샷이 최신을 덮어쓰지 않도록 version 비교
 *   2. 재연결: 브라우저 자동 재시도 + 포기(CLOSED) 시 지수 백오프 수동 재연결 + online 이벤트 즉시 재연결
 *   3. 오프라인 감지: 열려 있던 TCP는 한참 뒤에야 끊기므로 window.offline 이벤트로 즉시 표시
 *   4. 정리: 언마운트 시 연결·타이머·리스너 모두 해제 (StrictMode가 이걸 검증해 줌)
 */
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys";
import type { Room, RoomEvent } from "../types";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "offline";

interface Options {
  /** 본인이 아닌 사람의 변경이 도착했을 때 호출 (토스트·aria-live용) */
  onRemoteEvent?: (event: RoomEvent) => void;
  myMemberId: string | null;
}

export function useRoomEvents(roomId: string, { onRemoteEvent, myMemberId }: Options) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ConnectionStatus>("connecting");

  // 콜백을 ref에 담아 두면 콜백이 바뀌어도 EventSource를 다시 열지 않아도 됩니다.
  // (useEffect 의존성에 함수를 넣으면 렌더마다 재연결되는 흔한 실수를 피하는 패턴)
  const onRemoteEventRef = useRef(onRemoteEvent);
  const myIdRef = useRef(myMemberId);
  useEffect(() => {
    onRemoteEventRef.current = onRemoteEvent;
    myIdRef.current = myMemberId;
  });

  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: number | null = null;
    let attempt = 0;
    let disposed = false;

    const handleMessage = (msg: MessageEvent<string>) => {
      let event: RoomEvent;
      try {
        event = JSON.parse(msg.data) as RoomEvent;
      } catch {
        return; // 깨진 메시지는 무시
      }
      queryClient.setQueryData<Room>(queryKeys.room(roomId), (current) => {
        // version 가드: 이미 더 새로운 데이터를 갖고 있으면 무시
        if (current && current.version > event.room.version) return current;
        return event.room;
      });
      if (event.type !== "snapshot" && event.actorId !== myIdRef.current) {
        onRemoteEventRef.current?.(event);
      }
    };

    const connect = () => {
      if (disposed) return;
      es?.close();
      es = new EventSource(`/api/rooms/${roomId}/events`);
      es.onopen = () => {
        attempt = 0;
        setStatus("connected");
      };
      es.onmessage = handleMessage;
      es.onerror = () => {
        setStatus("reconnecting");
        // 브라우저는 보통 알아서 재시도하지만, 오프라인 등으로 "포기(CLOSED)"하면
        // 다시 붙지 않습니다. 그 경우 우리가 지수 백오프로 수동 재연결합니다.
        if (es?.readyState === EventSource.CLOSED) {
          const delay = Math.min(1000 * 2 ** attempt, 10_000); // 1s, 2s, 4s … 최대 10s
          attempt += 1;
          retryTimer = window.setTimeout(connect, delay);
        }
      };
    };

    // 브라우저가 오프라인을 감지하면 즉시 표시 (열려 있던 TCP 연결은 한참 뒤에야 끊기므로)
    const onOffline = () => setStatus("offline");
    // 네트워크가 돌아오면 백오프를 기다리지 않고 즉시 재연결
    const onOnline = () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      connect();
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    connect();

    return () => {
      disposed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      es?.close();
    };
  }, [roomId, queryClient]);

  return status;
}