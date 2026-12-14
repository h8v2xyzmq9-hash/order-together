/**
 * 스토어 싱글턴
 *
 * Next.js 개발 서버는 파일이 바뀔 때마다 모듈을 다시 로드(HMR)합니다.
 * 그냥 `export const store = new RoomStore()` 로 두면 코드 수정마다 새 인스턴스가 생겨
 * "방금 만든 방이 사라지는" 황당한 현상이 생깁니다.
 * → globalThis에 붙여 두면 모듈이 다시 로드돼도 같은 인스턴스를 재사용합니다.
 *   (Prisma 공식 문서가 권장하는 것과 같은 패턴)
 */
import { RoomStore } from "./store";

const globalForStore = globalThis as unknown as { __orderTogetherStore?: RoomStore };

export const store: RoomStore = globalForStore.__orderTogetherStore ?? new RoomStore();

if (process.env.NODE_ENV !== "production") {
  globalForStore.__orderTogetherStore = store;
}
