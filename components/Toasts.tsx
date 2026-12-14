"use client";
/**
 * 토스트 알림
 * - 오류는 role="alert"(즉시 읽음), 정보는 role="status"(여유 있을 때 읽음)
 * - 실제 "낭독"은 LiveAnnouncer가 담당하므로 여기서는 aria-live를 겹치지 않게 둡니다.
 */
export interface Toast {
  id: number;
  message: string;
  kind: "info" | "error";
}

export function Toasts({ toasts }: { toasts: Toast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-region" aria-hidden="true">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`} data-testid="toast">
          {t.message}
        </div>
      ))}
    </div>
  );
}
