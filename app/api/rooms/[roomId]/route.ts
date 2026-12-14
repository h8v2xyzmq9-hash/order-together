/**
 * GET /api/rooms/:roomId — 방 상태 조회
 * TanStack Query의 queryFn이 호출합니다. (초기 로드·재검증용)
 */
import { NextResponse } from "next/server";
import { store } from "@/lib/server/instance";
import { errorResponse, withErrorHandling } from "@/lib/server/api-helpers";

export const dynamic = "force-dynamic";

// Next.js 15부터 params는 Promise입니다. (await 필요)
type Ctx = { params: Promise<{ roomId: string }> };

export const GET = withErrorHandling(async (_req: Request, { params }: Ctx) => {
  const { roomId } = await params;
  const room = store.getRoom(roomId);
  if (!room) return errorResponse("ROOM_NOT_FOUND", "방을 찾을 수 없습니다.", 404);
  return NextResponse.json(room, { headers: { "Cache-Control": "no-store" } });
});
