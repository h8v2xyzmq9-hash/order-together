/**
 * PATCH  /api/rooms/:roomId/items/:itemId — 수량 변경 { qty, memberId }
 * DELETE /api/rooms/:roomId/items/:itemId — 삭제 (본문: { memberId })
 *
 * DELETE에 본문을 쓰는 이유: "누가 지웠는지"를 알림 메시지에 넣기 위해.
 * (HTTP 스펙상 DELETE 본문은 허용되지만 일부 프록시가 버리므로, 실서비스라면 헤더/쿼리로 옮기는 편이 안전합니다.)
 */
import { NextResponse } from "next/server";
import { store } from "@/lib/server/instance";
import { errorResponse, readJson, withErrorHandling } from "@/lib/server/api-helpers";
import type { UpdateItemRequest } from "@/lib/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ roomId: string; itemId: string }> };

export const PATCH = withErrorHandling(async (req: Request, { params }: Ctx) => {
  const { roomId, itemId } = await params;
  const body = await readJson<UpdateItemRequest>(req);
  if (!body || typeof body.qty !== "number" || typeof body.memberId !== "string") {
    return errorResponse("INVALID_INPUT", "qty, memberId는 필수입니다.", 400);
  }
  const room = store.updateItemQty(roomId, itemId, body);
  return NextResponse.json(room);
});

export const DELETE = withErrorHandling(async (req: Request, { params }: Ctx) => {
  const { roomId, itemId } = await params;
  const body = await readJson<{ memberId: string }>(req);
  if (!body || typeof body.memberId !== "string") {
    return errorResponse("INVALID_INPUT", "memberId는 필수입니다.", 400);
  }
  const room = store.removeItem(roomId, itemId, body);
  return NextResponse.json(room);
});
