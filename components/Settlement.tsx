"use client";
/**
 * 정산표 — 계산은 전부 lib/settlement.ts에 위임하고 여기선 "표시"만 합니다.
 * useMemo: items/members/deliveryFee가 바뀔 때만 다시 계산 (매 렌더 재계산 방지)
 */
import { useMemo } from "react";
import { calculateSettlement, formatKRW } from "@/lib/settlement";
import type { Room } from "@/lib/types";

export function Settlement({ room, myId }: { room: Room; myId: string | null }) {
  const result = useMemo(
    () =>
      calculateSettlement({
        items: room.items,
        members: room.members,
        deliveryFee: room.deliveryFee,
      }),
    [room.items, room.members, room.deliveryFee],
  );

  if (room.members.length === 0) return <p className="muted">아직 참여한 사람이 없어요.</p>;

  return (
    <div>
      <p className="muted">
        배달비 {formatKRW(room.deliveryFee)}는 메뉴를 담은 {result.participantCount}명이 나눠요.
        {result.participantCount > 1 && " 1원 단위 나머지는 많이 담은 사람부터 1원씩 더 내요."}
      </p>
      <table className="table" data-testid="settlement-table">
        <caption className="sr-only">사람별 정산 금액</caption>
        <thead>
          <tr>
            <th scope="col">이름</th>
            <th scope="col">메뉴</th>
            <th scope="col">배달비</th>
            <th scope="col">합계</th>
          </tr>
        </thead>
        <tbody>
          {result.perMember.map((m) => (
            <tr key={m.memberId} data-testid={`settlement-${m.memberId}`}>
              <th scope="row">
                {m.name}
                {m.memberId === myId && <span className="muted"> (나)</span>}
              </th>
              <td>{formatKRW(m.subtotal)}</td>
              <td>{formatKRW(m.deliveryShare)}</td>
              <td>
                <strong>{formatKRW(m.total)}</strong>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>총합</td>
            <td>{formatKRW(result.itemsTotal)}</td>
            <td>{formatKRW(result.participantCount > 0 ? result.deliveryFee : 0)}</td>
            <td data-testid="grand-total">{formatKRW(result.grandTotal)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}