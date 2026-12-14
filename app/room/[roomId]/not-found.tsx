import Link from "next/link";

/** notFound() 가 호출되면 이 세그먼트의 not-found.tsx가 렌더됩니다. */
export default function RoomNotFound() {
  return (
    <div className="card stack" style={{ maxWidth: 480, margin: "48px auto" }}>
      <h1>방을 찾을 수 없어요</h1>
      <p className="muted">
        링크가 잘못됐거나, 서버가 재시작되어 방이 사라졌을 수 있어요. (이 데모는 메모리에만 저장돼요)
      </p>
      <Link href="/" className="btn btn-primary">
        새 방 만들기
      </Link>
    </div>
  );
}
