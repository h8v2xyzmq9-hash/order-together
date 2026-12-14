/**
 * POST /api/rooms — 방 생성
 * 요청: { name, restaurantId, deliveryFee? }
 * 응답: Room (201)
 */
import { NextResponse } from "next/server";
import { store } from "@/lib/server/instance";
import { errorResponse, readJson, withErrorHandling } from "@/lib/server/api-helpers";
import type { CreateRoomRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export const POST = withErrorHandling(async (req: Request) => {
  const body = await readJson<CreateRoomRequest>(req);
  if (!body || typeof body.name !== "string" || typeof body.restaurantId !== "string") {
    return errorResponse("INVALID_INPUT", "name, restaurantId는 필수입니다.", 400);
  }
  const room = store.createRoom({
    name: body.name,
    restaurantId: body.restaurantId,
    deliveryFee: body.deliveryFee,
  });
  return NextResponse.json(room, { status: 201 });
});
