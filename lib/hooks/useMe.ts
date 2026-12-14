"use client";
/**
 * useMe — "나" 정보 + localStorage 복원 완료 여부
 *
 * hydrated가 false인 동안은 아직 localStorage를 읽기 전이므로
 * "닉네임 입력창을 보여줄지" 같은 판단을 보류해야 깜빡임이 없습니다.
 */
import { useEffect, useState } from "react";
import { useMeStore } from "../store/me";

export function useMe() {
  const id = useMeStore((s) => s.id);
  const name = useMeStore((s) => s.name);
  const ensureId = useMeStore((s) => s.ensureId);
  const setName = useMeStore((s) => s.setName);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // persist 미들웨어가 제공하는 수동 복원 API. skipHydration: true 와 짝을 이룹니다.
    // localStorage는 동기지만 API가 Promise를 돌려주므로 await 후 진행합니다.
    void Promise.resolve(useMeStore.persist.rehydrate()).then(() => {
      if (cancelled) return;
      ensureId(); // 복원 결과에 id가 없으면(첫 방문) 여기서 발급
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ensureId]);

  return { id, name, setName, hydrated };
}
