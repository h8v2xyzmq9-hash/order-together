/**
 * GET /api/rooms/:roomId/events — 실시간 이벤트 스트림 (SSE, Server-Sent Events)
 *
 * ── 왜 WebSocket이 아니라 SSE인가? (면접 단골)
 *  - 이 앱의 실시간 데이터는 "서버 → 클라이언트" 한 방향뿐입니다. (쓰기는 일반 POST/DELETE)
 *  - SSE는 그냥 HTTP라서 Next.js Route Handler 하나로 끝나고, 프록시/방화벽 호환성이 좋고,
 *    브라우저 EventSource가 "끊기면 자동 재연결"까지 해 줍니다.
 *  - WebSocket은 양방향이 필요할 때(채팅, 게임) 쓰는 도구입니다. 필요 없는 복잡도는 더하지 않습니다.
 *
 * ── 프로토콜
 *  text/event-stream 형식: "data: {JSON}\n\n" 한 덩어리가 메시지 하나.
 *  ": ping" 처럼 콜론으로 시작하는 줄은 주석 → 프록시가 유휴 연결을 끊지 않도록 15초마다 보냅니다.
 */
import { store } from "@/lib/server/instance";
import type { RoomEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ roomId: string }> };

const HEARTBEAT_MS = 15_000;

export async function GET(req: Request, { params }: Ctx) {
  const { roomId } = await params;
  const room = store.getRoom(roomId);
  if (!room) return new Response("room not found", { status: 404 });

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const send = (event: RoomEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          cleanup();
        }
      };

      // 1) 연결 직후 현재 상태를 통째로 보냅니다 → 재연결 시에도 즉시 최신 상태로 복구
      send({ type: "snapshot", room: structuredClone(store.getRoom(roomId)!) });

      // 2) 이후 변경 사항 구독
      const unsubscribe = store.subscribe(roomId, send);

      // 3) 하트비트
      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          cleanup();
        }
      }, HEARTBEAT_MS);

      // 4) 클라이언트가 떠나면(탭 닫기, 새로고침) 반드시 정리 → 리스너·타이머 누수 방지
      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* 이미 닫힘 */
        }
      };
      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // nginx 등이 응답을 버퍼링하지 않도록
    },
  });
}
