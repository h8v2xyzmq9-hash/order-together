/**
 * =====================================================================
 *  API 클라이언트 (브라우저 → 서버)
 * =====================================================================
 *  fetch를 컴포넌트 안에 직접 쓰지 않고 여기로 모읍니다.
 *   - URL·HTTP 메서드·오류 처리 방식을 한 곳에서 관리
 *   - 응답 타입을 제네릭으로 보장 → 호출부에서 as 캐스팅이 사라짐
 *   - 테스트에서 이 모듈만 mock 하면 네트워크 없이 컴포넌트를 검증 가능
 */
import type {
  AddItemRequest,
  ApiErrorBody,
  CreateRoomRequest,
  JoinRoomRequest,
  Room,
  UpdateItemRequest,
} from "./types";

/** 서버가 보낸 오류를 status·code와 함께 들고 다니는 Error */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    // fetch 자체가 실패 = 네트워크 끊김(오프라인) 등. status 0으로 구분합니다.
    throw new ApiError(0, "NETWORK", "네트워크에 연결할 수 없어요. 연결을 확인해 주세요.");
  }

  if (!res.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {
      /* 본문이 JSON이 아닐 수 있음 */
    }
    throw new ApiError(
      res.status,
      body?.error.code ?? "UNKNOWN",
      body?.error.message ?? `요청 실패 (${res.status})`,
    );
  }
  return (await res.json()) as T;
}

export const api = {
  createRoom: (body: CreateRoomRequest) =>
    request<Room>("/api/rooms", { method: "POST", body: JSON.stringify(body) }),

  getRoom: (roomId: string) => request<Room>(`/api/rooms/${roomId}`),

  joinRoom: (roomId: string, body: JoinRoomRequest) =>
    request<Room>(`/api/rooms/${roomId}/members`, { method: "POST", body: JSON.stringify(body) }),

  addItem: (roomId: string, body: AddItemRequest) =>
    request<Room>(`/api/rooms/${roomId}/items`, { method: "POST", body: JSON.stringify(body) }),

  updateItem: (roomId: string, itemId: string, body: UpdateItemRequest) =>
    request<Room>(`/api/rooms/${roomId}/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  removeItem: (roomId: string, itemId: string, memberId: string) =>
    request<Room>(`/api/rooms/${roomId}/items/${itemId}`, {
      method: "DELETE",
      body: JSON.stringify({ memberId }),
    }),
};
