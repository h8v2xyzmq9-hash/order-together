/**
 * API Route 공통 헬퍼
 *  - JSON 파싱 실패, 스토어 오류를 "일관된 오류 응답"으로 바꿉니다.
 *  - 모든 라우트가 같은 형태 { error: { code, message } } 를 반환하므로
 *    클라이언트(api-client.ts)는 한 가지 방식으로만 오류를 처리하면 됩니다.
 */
import { NextResponse } from "next/server";
import type { ApiErrorBody } from "../types";
import { StoreError } from "./store";

const STATUS_BY_CODE: Record<StoreError["code"], number> = {
  ROOM_NOT_FOUND: 404,
  ITEM_NOT_FOUND: 404,
  MEMBER_NOT_FOUND: 403,
  INVALID_INPUT: 400,
};

export function errorResponse(code: string, message: string, status: number) {
  const body: ApiErrorBody = { error: { code, message } };
  return NextResponse.json(body, { status });
}

/** 요청 본문을 JSON으로 읽되, 깨진 JSON이면 null */
export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

/**
 * 라우트 핸들러를 감싸서 예외를 HTTP 응답으로 변환합니다.
 * 사용 예: export const POST = withErrorHandling(async (req, ctx) => { ... });
 */
export function withErrorHandling<Ctx>(
  handler: (req: Request, ctx: Ctx) => Promise<Response>,
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      // if (err instanceof StoreError) {
      if (isStoreError(err)) {
        return errorResponse(err.code, err.message, STATUS_BY_CODE[err.code]);
      }
      console.error("[api] unexpected error", err);
      return errorResponse("INTERNAL", "서버 오류가 발생했습니다.", 500);
    }
  };
}


/**
 * instanceof 대신 "모양"으로 판별합니다.
 * Next.js dev 서버는 라우트마다 번들을 따로 만들어 같은 클래스가 여러 개 존재할 수 있고,
 * 그 경우 instanceof가 false를 반환합니다. (덕 타이핑으로 해결)
 */
// function isStoreError(err: unknown): err is StoreError {
//   return (
//     err instanceof Error &&
//     err.name === "StoreError" &&
//     typeof (err as { code?: unknown }).code === "string" &&
//     (err as { code: string }).code in STATUS_BY_CODE
//   );
// }

function isStoreError(err: unknown): err is StoreError {
  if (!(err instanceof Error) || err.name !== "StoreError") return false;
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" && code in STATUS_BY_CODE;
}