"use client";
/**
 * =====================================================================
 *  useBudgetParam — "예산"을 URL 쿼리(?budget=30000)에 저장하는 훅
 * =====================================================================
 *  왜 useState/Zustand가 아니라 URL인가? (면접 단골: "상태를 어디에 둘지 어떻게 정하나요?")
 *   - 공유 가능: 링크를 복사하면 예산 설정까지 그대로 전달됩니다.
 *   - 새로고침·뒤로가기에 살아남습니다.
 *   - 서버 컴포넌트에서도 searchParams로 읽을 수 있습니다.
 *   → "URL로 표현 가능한 상태는 URL에" 가 원칙입니다. (필터·정렬·페이지·탭 등)
 *
 *  구현 디테일:
 *   - router.replace 대신 window.history.replaceState 를 씁니다.
 *     Next.js 14.1+ 는 history API 호출을 감지해 useSearchParams를 갱신하므로
 *     서버 왕복·리렌더 비용 없이 URL만 바꿀 수 있습니다. (입력할 때마다 호출돼도 가볍습니다)
 */
import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

const PARAM = "budget";
const MAX_BUDGET = 1_000_000;

export function parseBudget(raw: string | null): number | null {
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > MAX_BUDGET) return null; // 이상한 값은 "미설정" 취급
  return n;
}

export function useBudgetParam(): [number | null, (next: number | null) => void] {
  const searchParams = useSearchParams();
  const budget = parseBudget(searchParams.get(PARAM));

  const setBudget = useCallback(
    (next: number | null) => {
      const params = new URLSearchParams(window.location.search);
      if (next === null) params.delete(PARAM);
      else params.set(PARAM, String(next));
      const qs = params.toString();
      window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
    },
    [],
  );

  return [budget, setBudget];
}
