import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { store } from "@/lib/server/instance";
import { findRestaurant } from "@/lib/menu-data";
import { RoomView } from "@/components/RoomView";

/**
 * 방 페이지 (서버 컴포넌트)
 *
 * 흐름:
 *  1. 서버에서 store를 "직접" 읽어 방이 있는지 확인 → 없으면 404 페이지
 *     (API를 fetch로 다시 호출할 필요가 없습니다. 같은 프로세스니까요.)
 *  2. 방 데이터와 식당 데이터를 props로 클라이언트 컴포넌트(RoomView)에 넘김
 *     → 첫 HTML에 이미 장바구니가 그려져 있어 체감 로딩이 없습니다 (SSR).
 *  3. 이후의 실시간 갱신은 RoomView 안의 SSE가 담당.
 *
 * dynamic = "force-dynamic": 방 상태는 요청마다 다르므로 정적 캐시를 끕니다.
 */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ roomId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { roomId } = await params;
  const room = store.getRoom(roomId);
  return { title: room ? room.name : "방을 찾을 수 없어요" };
}

export default async function RoomPage({ params }: Props) {
  const { roomId } = await params;
  const room = store.getRoom(roomId);
  if (!room) notFound();

  const restaurant = findRestaurant(room.restaurantId);
  if (!restaurant) notFound();

  // structuredClone: 서버의 "살아있는" 객체 참조를 그대로 직렬화 경계로 넘기지 않기 위해 복제
  return (
    <Suspense fallback={<p className="muted">방을 불러오는 중…</p>}>
      <RoomView initialRoom={structuredClone(room)} restaurant={restaurant} />
    </Suspense>
  );
}
