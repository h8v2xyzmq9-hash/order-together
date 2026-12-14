/**
 * TanStack Query 키 모음
 * 문자열을 여기저기 흩뿌리면 오타 하나로 캐시가 안 맞는 버그가 생깁니다.
 * 키를 함수로 만들어 두면 "같은 방 = 같은 키"가 보장됩니다.
 */
export const queryKeys = {
  room: (roomId: string) => ["room", roomId] as const,
};
