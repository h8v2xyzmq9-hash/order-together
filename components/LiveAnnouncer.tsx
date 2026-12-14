"use client";
/**
 * =====================================================================
 *  LiveAnnouncer — 화면 낭독기용 실시간 안내 영역
 * =====================================================================
 *  시각 사용자는 토스트로, 낭독기 사용자는 이 영역으로 "현수님이 치킨을 담았어요"를 듣습니다.
 *
 *  aria-live="polite": 지금 읽고 있는 걸 끊지 않고 끝난 뒤 읽음 (알림은 polite, 오류는 assertive)
 *  aria-atomic="true": 바뀐 글자만이 아니라 영역 전체를 읽음
 *
 *  같은 문장이 연속으로 오면 DOM이 안 바뀌어 낭독기가 무시합니다.
 *  → key를 매번 바꿔 요소를 새로 만들면 항상 읽힙니다.
 */
import { useEffect, useState } from "react";

export function LiveAnnouncer({ message }: { message: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (message) setTick((t) => t + 1);
  }, [message]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      <span key={tick}>{message}</span>
    </div>
  );
}
