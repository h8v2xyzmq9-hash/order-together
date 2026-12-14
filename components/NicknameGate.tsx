"use client";
/**
 * 닉네임 입력 → 방 입장
 * 입장 전에는 메뉴 담기가 비활성화됩니다 (서버도 MEMBER_NOT_FOUND로 거부).
 */
import { useId, useState } from "react";

interface Props {
  defaultName: string;
  isPending: boolean;
  onSubmit: (name: string) => void;
}

export function NicknameGate({ defaultName, isPending, onSubmit }: Props) {
  const [name, setName] = useState(defaultName);
  const inputId = useId(); // 같은 컴포넌트가 여러 개 있어도 id가 겹치지 않도록

  return (
    <form
      className="card row"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit(name.trim());
      }}
      aria-label="방 입장"
    >
      <label htmlFor={inputId} style={{ margin: 0 }}>
        닉네임
      </label>
      <input
        id={inputId}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={12}
        placeholder="예: 보미"
        autoComplete="nickname"
        style={{ flex: 1, minWidth: 160 }}
        autoFocus
      />
      <button type="submit" className="btn btn-primary" disabled={isPending || !name.trim()}>
        {isPending ? "입장 중…" : "입장하기"}
      </button>
    </form>
  );
}
