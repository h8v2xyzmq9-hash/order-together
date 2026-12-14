"use client";
/**
 * 클라이언트 Provider 모음
 *
 * QueryClient를 useState로 만드는 이유:
 *  모듈 최상단에 `const client = new QueryClient()` 로 두면 서버에서 모든 요청이
 *  하나의 캐시를 공유해 "A 사용자의 데이터가 B에게 보이는" 사고가 날 수 있습니다.
 *  useState 초기화 함수로 만들면 "렌더 트리당 하나"가 보장됩니다. (TanStack 공식 권장)
 */
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // 실시간 앱이라 기본 refetch는 끄고, 필요한 곳(useRoom)에서 명시적으로 켭니다.
            refetchOnWindowFocus: false,
            retry: 1,
          },
          mutations: {
            // 기본값 "online"은 오프라인이면 요청을 보류했다가 복구 시 자동 재전송합니다.
            // 공동 장바구니는 그 사이 다른 사람이 상태를 바꾸므로, 뒤늦은 재전송은 위험합니다.
            // → 즉시 시도하고 실패하면 롤백 + 알림 ("always")
            networkMode: "always",
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}