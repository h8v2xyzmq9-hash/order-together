/**
 * App Router의 loading.tsx = 이 세그먼트가 준비되는 동안 자동으로 보여주는 Suspense fallback.
 * 서버 컴포넌트가 데이터를 읽는 동안(Streaming SSR) 사용자는 빈 화면 대신 이걸 봅니다.
 */
export default function RoomLoading() {
  return (
    <div className="card" role="status" aria-live="polite">
      방을 불러오는 중…
    </div>
  );
}
