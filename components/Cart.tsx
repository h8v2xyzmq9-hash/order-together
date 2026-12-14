"use client";
/**
 * 공동 장바구니 — 사람별로 묶어서 표시
 * - 낙관적(임시) 항목은 aria-busy=true → 흐리게 보이고, 낭독기도 "사용 중"으로 알립니다.
 * - 수량 +/- 와 빼기 버튼은 누구나 조작 가능 (총무가 정리할 수 있도록) — 서버 규칙과 동일
 */
import { formatKRW } from "@/lib/settlement";
import { isTempItem } from "@/lib/hooks/useCartMutations";
import type { CartItem, Member } from "@/lib/types";

interface Props {
  items: CartItem[];
  members: Member[];
  myId: string | null;
  disabled: boolean;
  onChangeQty: (itemId: string, qty: number) => void;
  onRemove: (itemId: string) => void;
}

export function Cart({ items, members, myId, disabled, onChangeQty, onRemove }: Props) {
  if (items.length === 0) {
    return <p className="muted">아직 담긴 메뉴가 없어요. 왼쪽에서 메뉴를 담아보세요.</p>;
  }

  // 멤버 입장 순서대로 그룹핑 (members 배열 순서 유지)
  const groups = members
    .map((m) => ({ member: m, items: items.filter((it) => it.memberId === m.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div>
      {groups.map(({ member, items: memberItems }) => (
        <section key={member.id} className="cart-group" aria-label={`${member.name}의 메뉴`}>
          <h3>
            {member.name}
            {member.id === myId && <span className="muted"> (나)</span>}
          </h3>
          <ul className="cart-list">
            {memberItems.map((item) => {
              const pending = isTempItem(item);
              return (
                <li
                  key={item.id}
                  className="cart-item"
                  aria-busy={pending}
                  data-testid={`cart-item-${item.menuItemId}-${item.memberId}`}
                >
                  <span>
                    {item.name} <span className="muted">× {item.qty}</span>
                  </span>
                  <span className="row" style={{ gap: 4 }}>
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>
                      {formatKRW(item.price * item.qty)}
                    </span>
                    <span className="qty" role="group" aria-label={`${item.name} 수량`}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onChangeQty(item.id, item.qty - 1)}
                        disabled={disabled || pending}
                        aria-label={`${item.name} 수량 줄이기`}
                      >
                        −
                      </button>
                      <output aria-live="off">{item.qty}</output>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onChangeQty(item.id, item.qty + 1)}
                        disabled={disabled || pending || item.qty >= 99}
                        aria-label={`${item.name} 수량 늘리기`}
                      >
                        +
                      </button>
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onRemove(item.id)}
                      disabled={disabled || pending}
                      aria-label={`${item.name} 빼기`}
                      data-testid={`remove-${item.menuItemId}-${item.memberId}`}
                    >
                      빼기
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
