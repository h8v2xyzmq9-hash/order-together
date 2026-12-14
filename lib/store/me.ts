/**
 * =====================================================================
 *  "나" 상태 (Zustand + persist)
 * =====================================================================
 *  서버 데이터(방·장바구니)는 TanStack Query가, "이 브라우저의 사용자가 누구인지"는 Zustand가 맡습니다.
 *
 *  왜 둘을 나누나? (면접 단골: "서버 상태 vs 클라이언트 상태")
 *   - 서버 상태: 서버가 진실의 원천. 캐싱·재검증·낙관적 업데이트가 필요 → TanStack Query
 *   - 클라이언트 상태: 브라우저에만 존재. 닉네임·내 ID 같은 것 → Zustand(persist로 localStorage 저장)
 *
 *  memberId는 브라우저마다 한 번 생성되어 localStorage에 저장됩니다.
 *  → 새로고침해도 "같은 사람"으로 인식되어 내 장바구니가 유지됩니다.
 *  → 시크릿 창은 localStorage가 분리되므로 "다른 사람"이 됩니다. (혼자 테스트할 때 이걸 이용!)
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface MeState {
  id: string | null;
  name: string;
  /** 처음 호출 시 id를 발급합니다. 이미 있으면 그대로 반환. */
  ensureId: () => string;
  setName: (name: string) => void;
}

function createId(): string {
  // crypto.randomUUID는 HTTPS 또는 localhost에서만 동작 → 폴백 준비
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `u_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export const useMeStore = create<MeState>()(
  persist(
    (set, get) => ({
      id: null,
      name: "",
      ensureId: () => {
        const current = get().id;
        if (current) return current;
        const id = createId();
        set({ id });
        return id;
      },
      setName: (name) => set({ name: name.trim() }),
    }),
    {
      name: "order-together:me",
      /**
       * SSR 주의: 서버에는 localStorage가 없습니다.
       * 기본 설정은 스토어 생성 시 즉시 localStorage를 읽어 서버 HTML과 클라이언트 첫 렌더가 달라지는
       * "hydration mismatch" 경고를 냅니다. skipHydration으로 끄고, 컴포넌트 마운트 후 수동으로
       * rehydrate() 합니다. (useMe 훅 참고)
       */
      skipHydration: true,
    },
  ),
);
