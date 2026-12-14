/**
 * =====================================================================
 *  도메인 타입 정의 (서버·클라이언트 공용)
 * =====================================================================
 *  이 파일은 "우리 앱이 다루는 데이터의 모양"을 한 곳에 모아둔 것입니다.
 *  서버(API Route)와 클라이언트(React)가 같은 타입을 import 하므로
 *  양쪽의 데이터 형태가 어긋날 일이 없습니다. (TypeScript를 쓰는 가장 큰 이유)
 *
 *  면접 포인트:
 *  - "타입을 서버/클라이언트가 공유하면 어떤 이점이 있나요?"
 *    → API 응답 형태가 바뀌면 컴파일 단계에서 즉시 오류가 나므로 런타임 버그를 예방합니다.
 */

/** 식당 메뉴 한 개 (정적 데이터, menu-data.ts 참고) */
export interface MenuItem {
  id: string;
  name: string;
  price: number; // 원 단위 정수. 소수점 금액은 다루지 않습니다.
  description?: string;
}

/** 식당 (정적 데이터) */
export interface Restaurant {
  id: string;
  name: string;
  category: string; // 예: "치킨", "피자"
  deliveryFee: number; // 기본 배달비 (방 생성 시 변경 가능)
  menu: MenuItem[];
}

/** 방에 참여한 사람 */
export interface Member {
  id: string; // 브라우저마다 생성되는 UUID (lib/store/me.ts 참고)
  name: string; // 닉네임
  joinedAt: number; // Date.now()
}

/** 공동 장바구니에 담긴 항목 */
export interface CartItem {
  id: string; // 장바구니 항목 고유 ID (서버가 발급)
  menuItemId: string;
  name: string; // 메뉴 이름을 복사해 둠 → 메뉴 데이터가 바뀌어도 장바구니 표시가 안정적
  price: number; // 단가
  qty: number;
  memberId: string; // 누가 담았는지
  memberName: string;
  addedAt: number;
}

/** 방(세션) 전체 상태 */
export interface Room {
  id: string; // URL에 들어가는 짧은 코드 (예: "k3x9ab")
  name: string; // 방 이름 (예: "점심 치킨")
  restaurantId: string;
  deliveryFee: number;
  members: Member[];
  items: CartItem[];
  /**
   * 변경될 때마다 1씩 증가하는 버전 번호.
   * 클라이언트는 "내가 가진 version보다 낮은 스냅샷"은 무시해서,
   * 네트워크 순서가 뒤바뀌어 오래된 데이터가 최신 데이터를 덮어쓰는 사고를 막습니다.
   */
  version: number;
  createdAt: number;
}

/**
 * 서버 → 클라이언트 실시간 이벤트 (SSE로 전달)
 * 모든 이벤트에 "방 전체 스냅샷(room)"을 실어 보냅니다.
 *
 * 왜 diff(변경분)가 아니라 전체 스냅샷인가?
 *  - 방 하나의 데이터는 수 KB 수준으로 작습니다.
 *  - 클라이언트가 이벤트 하나를 놓쳐도(재연결 등) 다음 이벤트로 즉시 복구됩니다.
 *  - diff 방식은 "순서 보장 + 누락 복구" 로직이 필요해 복잡도가 훨씬 높습니다.
 *  → 규모가 작을 땐 단순한 쪽이 버그가 적습니다. (YAGNI)
 */
export type RoomEventType =
  | "snapshot" // 연결 직후 현재 상태
  | "member_joined"
  | "item_added"
  | "item_updated"
  | "item_removed";

export interface RoomEvent {
  type: RoomEventType;
  room: Room;
  /** 화면 낭독기(aria-live)용 한 줄 설명. 예: "보미님이 후라이드 치킨을 담았어요" */
  message?: string;
  /** 이벤트를 발생시킨 사람 (본인 이벤트는 토스트를 띄우지 않기 위해 사용) */
  actorId?: string;
}

/* ---------- API 요청/응답 타입 ---------- */

export interface CreateRoomRequest {
  name: string;
  restaurantId: string;
  deliveryFee?: number; // 생략 시 식당 기본 배달비
}

export interface JoinRoomRequest {
  memberId: string;
  name: string;
}

export interface AddItemRequest {
  menuItemId: string;
  memberId: string;
}

export interface UpdateItemRequest {
  qty: number;
  memberId: string;
}

/** API 오류 응답의 공통 형태 */
export interface ApiErrorBody {
  error: {
    code: string; // 예: "ITEM_NOT_FOUND"
    message: string; // 사람이 읽는 메시지
  };
}
