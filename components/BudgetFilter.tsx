"use client";
/**
 * 예산 입력 + 사용량 바
 * 값은 부모(useBudgetParam)가 URL에 저장하므로 이 컴포넌트는 "제어 컴포넌트"입니다.
 * (입력값의 진실은 URL, 컴포넌트는 그걸 보여주고 바꿔달라고 요청만 함)
 */
import { useId } from "react";
import { formatKRW } from "@/lib/settlement";

interface Props {
  budget: number | null;
  spent: number;
  onChange: (next: number | null) => void;
}

export function BudgetFilter({ budget, spent, onChange }: Props) {
  const id = useId();
  const over = budget !== null && spent > budget;
  const ratio = budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0;

  return (
    <div>
      <label htmlFor={id}>내 예산 (원)</label>
      <div className="row">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          step={1000}
          placeholder="미설정"
          value={budget ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === "" ? null : Math.max(0, Math.floor(Number(v))));
          }}
          style={{ maxWidth: 160 }}
          aria-describedby={`${id}-desc`}
        />
        <span id={`${id}-desc`} className="muted">
          {budget === null
            ? "예산을 넣으면 넘는 메뉴를 흐리게 표시해요."
            : over
              ? `예산을 ${formatKRW(spent - budget)} 초과했어요.`
              : `남은 예산 ${formatKRW(budget - spent)}`}
        </span>
      </div>
      {budget !== null && (
        <div
          className={`budget-bar${over ? " over" : ""}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={budget}
          aria-valuenow={Math.min(spent, budget)}
          aria-label="예산 사용량"
          style={{ marginTop: 8 }}
        >
          <div style={{ width: `${ratio}%` }} />
        </div>
      )}
    </div>
  );
}
