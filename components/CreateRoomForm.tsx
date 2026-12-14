"use client";
/**
 * 방 생성 폼
 * - 서버 컴포넌트(page.tsx)에서 받은 식당 목록으로 select를 구성
 * - 생성 성공 시 /room/:id?budget=... 로 이동 (예산은 URL 상태로 바로 전달)
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { formatKRW } from "@/lib/settlement";
import type { Restaurant } from "@/lib/types";

export function CreateRoomForm({ restaurants }: { restaurants: Restaurant[] }) {
  const router = useRouter();
  const first = restaurants[0];
  const [name, setName] = useState("");
  const [restaurantId, setRestaurantId] = useState(first?.id ?? "");
  const [deliveryFee, setDeliveryFee] = useState(String(first?.deliveryFee ?? 0));
  const [budget, setBudget] = useState("");

  const selected = restaurants.find((r) => r.id === restaurantId);

  const create = useMutation({
    mutationFn: () =>
      api.createRoom({ name, restaurantId, deliveryFee: Number(deliveryFee) }),
    onSuccess: (room) => {
      const qs = budget ? `?budget=${Number(budget)}` : "";
      router.push(`/room/${room.id}${qs}`);
    },
  });

  const errorMessage =
    create.error instanceof ApiError ? create.error.message : create.error ? "방 생성에 실패했어요." : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
      noValidate
    >
      <div className="field">
        <label htmlFor="room-name">방 이름</label>
        <input
          id="room-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 금요일 야식"
          maxLength={30}
          required
          autoComplete="off"
        />
      </div>

      <div className="field">
        <label htmlFor="restaurant">식당</label>
        <select
          id="restaurant"
          value={restaurantId}
          onChange={(e) => {
            const r = restaurants.find((x) => x.id === e.target.value);
            setRestaurantId(e.target.value);
            if (r) setDeliveryFee(String(r.deliveryFee)); // 식당 바꾸면 기본 배달비로 리셋
          }}
        >
          {restaurants.map((r) => (
            <option key={r.id} value={r.id}>
              [{r.category}] {r.name}
            </option>
          ))}
        </select>
        {selected && (
          <span className="hint">
            메뉴 {selected.menu.length}개 · 기본 배달비 {formatKRW(selected.deliveryFee)}
          </span>
        )}
      </div>

      <div className="field">
        <label htmlFor="delivery-fee">배달비 (원)</label>
        <input
          id="delivery-fee"
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          step={100}
          value={deliveryFee}
          onChange={(e) => setDeliveryFee(e.target.value)}
        />
        <span className="hint">메뉴를 담은 사람끼리 균등하게 나눠요.</span>
      </div>

      <div className="field">
        <label htmlFor="budget">내 예산 (선택)</label>
        <input
          id="budget"
          type="number"
          inputMode="numeric"
          min={0}
          step={1000}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          placeholder="예: 30000"
        />
        <span className="hint">예산을 넘는 메뉴는 흐리게 표시돼요. 방에서 언제든 바꿀 수 있어요.</span>
      </div>

      {errorMessage && (
        <p className="error-text" role="alert">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        className="btn btn-primary btn-block"
        disabled={create.isPending || name.trim().length === 0}
      >
        {create.isPending ? "만드는 중…" : "방 만들기"}
      </button>
    </form>
  );
}
