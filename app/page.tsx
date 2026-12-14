import { CreateRoomForm } from "@/components/CreateRoomForm";
import { RESTAURANTS } from "@/lib/menu-data";

/**
 * 홈 — 방 만들기
 * 서버 컴포넌트입니다. 식당 목록(정적 데이터)을 서버에서 읽어 폼에 넘깁니다.
 * 폼 자체는 입력 상태가 필요하므로 클라이언트 컴포넌트(CreateRoomForm)로 분리했습니다.
 *
 * 면접 포인트: "서버/클라이언트 컴포넌트 경계를 어디에 두나요?"
 *  → 상호작용(useState, onClick)이 필요한 "잎(leaf)"만 클라이언트로, 나머지는 서버로.
 *    클라이언트 번들이 작아지고, 데이터 접근은 서버에서 안전하게 할 수 있습니다.
 */
export default function HomePage() {
  return (
    <div className="stack" style={{ maxWidth: 520, margin: "32px auto" }}>
      <header>
        <h1>같이 시켜먹기</h1>
        <p className="muted">
          방을 만들고 링크를 공유하세요. 친구들이 담는 메뉴가 실시간으로 보이고, 정산은 자동으로
          계산돼요.
        </p>
      </header>
      <section className="card" aria-labelledby="create-room-heading">
        <h2 id="create-room-heading">새 방 만들기</h2>
        <CreateRoomForm restaurants={RESTAURANTS} />
      </section>
    </div>
  );
}
