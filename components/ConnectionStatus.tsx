"use client";
/**
 * 실시간 연결 상태 배지
 * role="status": 상태가 바뀌면 낭독기가 조용히(polite) 알려줍니다.
 */
import type { ConnectionStatus as Status } from "@/lib/hooks/useRoomEvents";

const LABEL: Record<Status, string> = {
  connecting: "연결 중",
    offline: "오프라인",
  connected: "실시간 연결됨",
  reconnecting: "재연결 중…",
};

export function ConnectionStatus({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`} role="status" data-testid="connection-status">
      {LABEL[status]}
    </span>
  );
}
