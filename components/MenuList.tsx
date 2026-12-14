"use client";
/**
 * 메뉴 목록
 * - 예산이 설정돼 있으면 "남은 예산(budget - spent)"을 넘는 메뉴는 흐리게 + 담기 비활성
 * - 버튼마다 aria-label로 "무엇을 담는지"를 명시 → 낭독기가 "담기 담기 담기"가 아니라
 *   "후라이드 치킨 18,000원 담기"로 읽습니다.
 */
import { formatKRW } from "@/lib/settlement";
import type { MenuItem } from "@/lib/types";

interface Props {
  menu: MenuItem[];
  budget: number | null;
  spent: number;
  disabled: boolean;
  isAdding: boolean;
  onAdd: (item: MenuItem) => void;
}

export function MenuList({ menu, budget, spent, disabled, isAdding, onAdd }: Props) {
  const remaining = budget === null ? null : budget - spent;

  return (
    <ul className="menu-list" aria-label="메뉴 목록">
      {menu.map((item) => {
        const overBudget = remaining !== null && item.price > remaining;
        const blocked = disabled || overBudget;
        return (
          <li key={item.id} className={`menu-item${overBudget ? " over-budget" : ""}`}>
            <div>
              <div className="name">{item.name}</div>
              {item.description && <div className="muted">{item.description}</div>}
              <div className="price">
                {formatKRW(item.price)}
                {overBudget && (
                  <span className="muted" style={{ marginLeft: 6 }}>
                    · 예산 초과
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => !blocked && onAdd(item)}
              aria-disabled={blocked}
              aria-label={`${item.name} ${formatKRW(item.price)} 담기${
                overBudget ? " (예산 초과)" : ""
              }`}
              title={
                disabled ? "먼저 닉네임을 입력하고 입장하세요" : overBudget ? "남은 예산을 넘어요" : undefined
              }
              data-testid={`add-${item.id}`}
              aria-busy={isAdding || undefined}
            >
              담기
            </button>
          </li>
        );
      })}
    </ul>
  );
}
