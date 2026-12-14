/**
 * POST /api/rooms/:roomId/items — 메뉴 담기
 * 요청: { menuItemId, memberId }
 */
import { NextResponse } from "next/server";
import { store } from "@/lib/server/instance";
import { errorResponse, readJson, withErrorHandling } from "@/lib/server/api-helpers";
import type { AddItemRequest } from "@/lib/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ roomId: string }> };

export const POST = withErrorHandling(async (req: Request, { params }: Ctx) => {
  const { roomId } = await params;
  const body = await readJson<AddItemRequest>(req);
  if (!body || typeof body.menuItemId !== "string" || typeof body.memberId !== "string") {
    return errorResponse("INVALID_INPUT", "menuItemId, memberId는 필수입니다.", 400);
  }
  const room = store.addItem(roomId, body);
  return NextResponse.json(room, { status: 201 });
});
