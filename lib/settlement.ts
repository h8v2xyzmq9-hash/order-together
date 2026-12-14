/**
 * =====================================================================
 *  정산(더치페이) 계산 — 순수 함수
 * =====================================================================
 *  "순수 함수"란: 같은 입력 → 항상 같은 출력, 외부 상태(네트워크·DOM·전역변수)를 건드리지 않음.
 *  순수 함수로 만들면
 *    1) 단위 테스트가 아주 쉽고 (settlement.test.ts)
 *    2) 서버·클라이언트 어디서든 재사용 가능하며
 *    3) UI 컴포넌트가 "계산"이 아니라 "표시"에만 집중할 수 있습니다.
 *
 *  면접 단골 질문: "배달비를 사람 수로 나누면 1원 단위 나머지는 누가 내나요?"
 *  → 이 파일의 규칙 3번을 설명하면 됩니다.
 *
 *  정산 규칙
 *   1. 각자 자기가 담은 메뉴 금액(subtotal)은 본인이 냅니다.
 *   2. 배달비는 "메뉴를 1개 이상 담은 사람(참여자)"끼리 균등 분배합니다.
 *      → 구경만 한 사람에게 배달비를 물리지 않습니다.
 *   3. 균등 분배 후 남는 나머지(최대 참여자 수 - 1 원)는
 *      subtotal이 큰 사람부터 1원씩 더 냅니다. (동률이면 이름 가나다순)
 *      → 규칙이 "결정적(deterministic)"이어야 모든 사용자의 화면에서 같은 결과가 나옵니다.
 *   4. 참여자가 0명이면 배달비는 아무도 내지 않습니다. (주문 자체가 없으니까)
 */
import type { CartItem, Member } from "./types";

export interface SettlementInput {
  items: CartItem[];
  members: Member[];
  deliveryFee: number;
}

export interface MemberSettlement {
  memberId: string;
  name: string;
  /** 본인이 담은 메뉴 합계 */
  subtotal: number;
  /** 배달비 분담액 */
  deliveryShare: number;
  /** subtotal + deliveryShare */
  total: number;
  /** 메뉴를 1개 이상 담았는지 (배달비 분담 대상 여부) */
  isParticipant: boolean;
}

export interface SettlementResult {
  perMember: MemberSettlement[];
  itemsTotal: number;
  deliveryFee: number;
  grandTotal: number;
  participantCount: number;
}

/** 금액이 "0 이상 정수"인지 검사. 아니면 예외 → 잘못된 입력을 조용히 넘기지 않습니다. */
function assertNonNegativeInt(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${label}은(는) 0 이상의 정수여야 합니다. 받은 값: ${value}`);
  }
}

export function calculateSettlement(input: SettlementInput): SettlementResult {
  const { items, members, deliveryFee } = input;
  assertNonNegativeInt(deliveryFee, "deliveryFee");

  // 1) 멤버별 subtotal 집계 — Map을 쓰면 O(n)으로 끝납니다.
  const subtotalByMember = new Map<string, number>();
  for (const item of items) {
    assertNonNegativeInt(item.price, `item(${item.name}).price`);
    assertNonNegativeInt(item.qty, `item(${item.name}).qty`);
    const prev = subtotalByMember.get(item.memberId) ?? 0;
    subtotalByMember.set(item.memberId, prev + item.price * item.qty);
  }

  // 2) 참여자(메뉴 1개 이상) 추출 후, 나머지 배분 순서대로 정렬
  //    - subtotal 내림차순 → 동률이면 이름 오름차순(localeCompare: 한글 가나다순 지원)
  const participants = members
    .filter((m) => (subtotalByMember.get(m.id) ?? 0) > 0)
    .sort((a, b) => {
      const diff = (subtotalByMember.get(b.id) ?? 0) - (subtotalByMember.get(a.id) ?? 0);
      return diff !== 0 ? diff : a.name.localeCompare(b.name, "ko");
    });

  const n = participants.length;
  const baseShare = n === 0 ? 0 : Math.floor(deliveryFee / n);
  const remainder = n === 0 ? 0 : deliveryFee - baseShare * n; // 0 ≤ remainder < n

  // 3) 참여자 순서대로 "앞에서 remainder명"은 1원씩 더 냅니다.
  const deliveryShareByMember = new Map<string, number>();
  participants.forEach((m, index) => {
    deliveryShareByMember.set(m.id, baseShare + (index < remainder ? 1 : 0));
  });

  // 4) 모든 멤버(구경꾼 포함)에 대한 결과 생성 — 화면에 "0원"으로라도 보여주기 위함
  const perMember: MemberSettlement[] = members.map((m) => {
    const subtotal = subtotalByMember.get(m.id) ?? 0;
    const deliveryShare = deliveryShareByMember.get(m.id) ?? 0;
    return {
      memberId: m.id,
      name: m.name,
      subtotal,
      deliveryShare,
      total: subtotal + deliveryShare,
      isParticipant: subtotal > 0,
    };
  });

  const itemsTotal = perMember.reduce((sum, m) => sum + m.subtotal, 0);
  const grandTotal = itemsTotal + (n === 0 ? 0 : deliveryFee);

  return { perMember, itemsTotal, deliveryFee, grandTotal, participantCount: n };
}

/** 숫자를 "18,000원" 형태로. Intl을 쓰면 로케일별 구분자를 알아서 처리합니다. */
export function formatKRW(amount: number): string {
  return `${new Intl.NumberFormat("ko-KR").format(amount)}원`;
}
