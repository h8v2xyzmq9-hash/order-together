/**
 * POST /api/rooms/:roomId/members — 방 참여(닉네임 등록). 멱등.
 * 요청: { memberId, name }
 */
import { NextResponse } from "next/server";
import { store } from "@/lib/server/instance";
import { errorResponse, readJson, withErrorHandling } from "@/lib/server/api-helpers";
import type { JoinRoomRequest } from "@/lib/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ roomId: string }> };

export const POST = withErrorHandling(async (req: Request, { params }: Ctx) => {
  const { roomId } = await params;
  const body = await readJson<JoinRoomRequest>(req);
  if (!body || typeof body.memberId !== "string" || typeof body.name !== "string") {
    return errorResponse("INVALID_INPUT", "memberId, name은 필수입니다.", 400);
  }
  const room = store.joinRoom(roomId, { id: body.memberId, name: body.name });
  return NextResponse.json(room);
});
