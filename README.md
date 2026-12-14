# 같이 시켜먹기 (Order Together)

> 링크 하나로 친구들을 초대 → 각자 메뉴를 담으면 **모두의 화면에 즉시 반영** → 결제 시 **자동 더치페이**.
> 외부 서비스 키 없이 `npm install && npm run dev` 만으로 바로 실행되는 실시간 공동 장바구니입니다.

| 핵심 기능 | 보여주는 역량 |
|---|---|
| 실시간 동기화 (SSE) | 서버 푸시, 구독/해제, 재연결, 하트비트 |
| 낙관적 업데이트 + 롤백 (TanStack Query) | 체감 속도 vs 데이터 정합성 트레이드오프 |
| 동시 삭제 충돌 처리 | 404를 "충돌"로 해석해 사용자에게 정직하게 알림 |
| URL = 상태 (`?budget=30000`) | 공유 가능한 상태 설계 |
| 정산 로직 분리 + 단위 테스트 (Vitest) | 순수 함수 설계, 1원 단위 나머지 규칙 |
| Streaming SSR + Suspense (App Router) | 서버/클라이언트 컴포넌트 경계 설계 |
| 접근성 (aria-live, 키보드, 포커스 링) | 낭독기 사용자도 "현수님이 치킨을 담았어요"를 들음 |
| Playwright 다중 컨텍스트 E2E | **친구 없이 혼자** 2인 실시간 시나리오 검증 |

---

## 1. 실행

```bash
npm install
npm run dev          # http://localhost:3000
```

혼자 실시간 기능 확인하기:
1. 방을 만들고 주소를 복사
2. **시크릿 창**(또는 다른 브라우저)에서 같은 주소를 열고 다른 닉네임으로 입장
3. 한쪽에서 메뉴를 담으면 다른 쪽에 즉시 나타나고, 정산표가 양쪽 모두 바뀝니다

> 시크릿 창은 localStorage가 분리되므로 "다른 사람"으로 인식됩니다. (`lib/store/me.ts`)

```bash
npm run typecheck    # tsc --noEmit
npm test             # Vitest 단위·컴포넌트 테스트 (정산 로직, 스토어, <Settlement/>)
npm run test:e2e     # Playwright E2E (dev 서버 자동 실행, 브라우저 컨텍스트 2개로 2인 시나리오)
npm run build        # 프로덕션 빌드
```

E2E를 처음 돌릴 땐 브라우저 설치가 필요합니다: `npx playwright install chromium`

---

## 2. 폴더 구조

```
app/
├── layout.tsx                 루트 레이아웃 (lang=ko, skip-link, Providers)
├── providers.tsx              QueryClientProvider (렌더 트리당 1개)
├── page.tsx                   홈: 방 만들기 (서버 컴포넌트)
├── room/[roomId]/
│   ├── page.tsx               방 페이지 (서버 컴포넌트, store 직접 읽어 SSR)
│   ├── loading.tsx            Streaming SSR fallback
│   └── not-found.tsx
└── api/rooms/
    ├── route.ts               POST 방 생성
    └── [roomId]/
        ├── route.ts           GET 방 상태
        ├── members/route.ts   POST 입장 (멱등)
        ├── items/route.ts     POST 담기
        ├── items/[itemId]/route.ts   PATCH 수량 / DELETE 삭제
        └── events/route.ts    GET SSE 스트림 ★
components/
├── RoomView.tsx               훅 조립 + 자식에 데이터 분배 (지휘자)
├── MenuList.tsx  Cart.tsx  Settlement.tsx  BudgetFilter.tsx
├── NicknameGate.tsx  ConnectionStatus.tsx  ShareLink.tsx
├── Toasts.tsx  LiveAnnouncer.tsx (aria-live)
└── Settlement.test.tsx        RTL 컴포넌트 테스트
lib/
├── types.ts                   서버·클라이언트 공용 타입
├── menu-data.ts               식당/메뉴 정적 데이터
├── settlement.ts (+ .test.ts) 정산 순수 함수 ★
├── api-client.ts              fetch 래퍼 + ApiError
├── query-keys.ts
├── store/me.ts                Zustand persist ("나" = memberId + 닉네임)
├── hooks/
│   ├── useRoom.ts             useQuery (initialData, staleTime: Infinity)
│   ├── useRoomEvents.ts       EventSource 구독 → 캐시 직접 갱신 ★
│   ├── useCartMutations.ts    낙관적 업데이트 4단계 ★
│   ├── useBudgetParam.ts      URL 쿼리 상태 ★
│   └── useMe.ts
└── server/
    ├── store.ts (+ .test.ts)  인메모리 스토어 + 이벤트 버스 ★
    ├── instance.ts            globalThis 싱글턴 (HMR 대응)
    └── api-helpers.ts         오류 → HTTP 응답 매핑
e2e/realtime.spec.ts           Playwright 2인 시나리오 ★
```

★ = 면접에서 설명할 수 있어야 하는 파일. 각 파일 상단 주석에 "왜 이렇게 했는지"가 적혀 있습니다.

---

## 3. 데이터 흐름

```
[브라우저 A]                         [서버]                          [브라우저 B]
 버튼 클릭
  └▶ useCartMutations.onMutate
      캐시 즉시 수정 (낙관적)  ─POST─▶ RoomStore.addItem()
                                       └▶ commit(): version++ ─SSE─▶ useRoomEvents.onmessage
      onSuccess: 서버 Room 반영 ◀─200─┘   구독자 전원에게 브로드캐스트    └▶ setQueryData(room)
      onSettled: invalidate                                              └▶ aria-live "A님이 치킨을 담았어요"
```

- **쓰기**는 일반 HTTP(POST/PATCH/DELETE), **읽기(실시간)**는 SSE 한 방향 → WebSocket이 필요 없음
- 모든 이벤트는 방 전체 스냅샷을 실어 보냄 → 이벤트 하나를 놓쳐도 다음 이벤트로 즉시 복구
- `version` 번호로 "늦게 도착한 옛 데이터가 최신을 덮어쓰는" 순서 역전 방지

---

## 4. 의사결정 기록 (ADR) — 면접관이 꼭 묻는 것들

### 4-1. WebSocket 대신 SSE
- 이 앱의 실시간 데이터는 서버→클라이언트 한 방향뿐. 쓰기는 REST로 충분.
- SSE는 그냥 HTTP라 Next.js Route Handler 하나로 끝나고, 브라우저 `EventSource`가 **끊기면 자동 재연결**.
- WebSocket은 양방향(채팅·게임)에 쓰는 도구. 필요 없는 복잡도는 더하지 않음.
- 한계: SSE는 브라우저당 동시 연결 수 제한(HTTP/1.1 기준 6개)이 있음. 탭을 아주 많이 열면 문제 → HTTP/2에서는 해소.

### 4-2. 전역 스토어(Zustand) 대신 URL에 예산 저장
- 링크를 복사하면 예산 설정까지 그대로 전달됨. 새로고침·뒤로가기에도 살아남음.
- 원칙: **URL로 표현 가능한 상태(필터·정렬·탭·페이지)는 URL에**.
- Zustand는 "이 브라우저가 누구인지(memberId·닉네임)"처럼 URL에 넣으면 안 되는 것에만 사용.
- 구현: `router.replace` 대신 `window.history.replaceState` → Next 14.1+는 이를 감지해 `useSearchParams`를 갱신하므로 서버 왕복 없이 가벼움.

### 4-3. 서버 상태(TanStack Query) vs 클라이언트 상태(Zustand)
- 서버가 진실의 원천인 데이터(방·장바구니)는 캐싱·재검증·낙관적 업데이트가 필요 → TanStack Query
- 브라우저에만 존재하는 데이터(내 ID·닉네임) → Zustand + persist
- 둘을 섞으면 "서버 데이터를 수동으로 동기화하는 코드"가 늘어나며 버그의 온상이 됨.

### 4-4. 낙관적 업데이트의 4단계
`onMutate`(취소·백업·미리 수정) → `onError`(백업 복원) → `onSuccess`(서버 결과 반영) → `onSettled`(재동기화).
동시 삭제 충돌(404)은 되돌리지 않고 알림만 — 화면은 이미 "결과적으로 맞는" 상태이므로.

### 4-5. 배달비 1원 단위 나머지
참여자(메뉴 1개 이상)끼리 균등 분배 → 나머지는 **많이 담은 사람부터 1원씩**, 동률이면 이름 가나다순.
규칙이 결정적(deterministic)이어야 모든 사용자 화면에서 같은 숫자가 나옴. (`lib/settlement.ts`)

### 4-6. 인메모리 스토어
- 포트폴리오의 핵심은 실시간·정합성·정산이지 영속성이 아님. 키 없이 즉시 실행 가능한 것이 더 중요.
- 한계: 서버 재시작 시 소멸, 서버리스(Vercel) 다중 인스턴스에선 공유 불가 → **Node 서버(Railway/Render)로 배포**.
- 교체 경로: `lib/server/store.ts` 인터페이스를 유지한 채 Redis(pub/sub) 또는 Supabase Realtime으로 교체.

### 4-7. Tailwind 대신 일반 CSS
의존성 최소화 + CSS 변수로 다크 모드 한 번에 처리 + 퍼블리셔 출신으로서 CSS 기본기 자체를 보여주기 위함.

---

## 5. 혼자서 검증한 방법 (트러블슈팅 기록)

| 검증 | 방법 | 확인한 것 |
|---|---|---|
| 2인 실시간 | 일반 창 + 시크릿 창 / Playwright `browser.newContext()` ×2 | A가 담으면 B에 즉시 표시, 정산표 양쪽 갱신 |
| 동시 삭제 충돌 | `Promise.all([DELETE, DELETE])` | 하나만 200, 나머지 404 → "다른 사람이 이미 뺀 항목이에요" |
| 오프라인 롤백 | `context.setOffline(true)` 후 담기 | 낙관적 항목이 사라지고 오류 토스트, 배지 "재연결 중…" → 복구 후 "실시간 연결됨" |
| 새로고침 정체성 | `page.reload()` | 자동 입장, 멤버 중복 없음 (입장 API 멱등) |
| 예산 URL 상태 | `?budget=5000` 으로 접속 | 초과 메뉴 `aria-disabled`, 남은 예산 문구 |
| 구독 누수 | `store.listenerCount()` + React StrictMode | 언마운트 시 리스너 0 |

### 겪었던 문제와 해결
1. **HMR 때마다 방이 사라짐** — 개발 서버가 모듈을 다시 로드하며 스토어가 새로 생성됨 → `globalThis` 싱글턴 (`lib/server/instance.ts`)
2. **Hydration mismatch 경고** — Zustand persist가 SSR 시점엔 localStorage를 못 읽음 → `skipHydration: true` + 마운트 후 `rehydrate()` (`lib/hooks/useMe.ts`)
3. **같은 문장이 연속으로 오면 낭독기가 읽지 않음** — DOM이 바뀌지 않아서 → `key`를 바꿔 요소를 새로 생성 (`LiveAnnouncer.tsx`)
4. **콜백 때문에 SSE가 렌더마다 재연결** — useEffect 의존성에 함수를 넣은 실수 → 콜백을 `useRef`에 보관 (`useRoomEvents.ts`)
5. **프록시가 유휴 SSE 연결을 끊음** — 15초마다 `: ping` 주석 라인 전송 (`events/route.ts`)

---

## 6. 알려진 한계 / 다음 단계
- [ ] 영속 저장소(Redis pub/sub)로 교체 → 서버리스 배포 가능
- [ ] 낙관적 항목이 다른 사람의 스냅샷에 잠깐 가려지는 깜빡임 → pending 항목을 스냅샷에 재병합
- [ ] 방 만료(TTL)·멤버 퇴장 처리
- [ ] 메뉴 옵션(사이즈·토핑), 실제 식당 API 연동 (기존 '예산별 배달 가게' 프로젝트와 통합)
- [ ] Lighthouse 측정 결과 첨부 (목표: 접근성 100, 성능 90+)

---

## 7. 기술 스택
Next.js 15 (App Router) · React 19 · TypeScript (strict) · TanStack Query 5 · Zustand 5 · Vitest + Testing Library · Playwright
