<img width="648" height="683" alt="제목 없음" src="https://github.com/user-attachments/assets/21ef463b-f9e1-4ccc-a9ae-6a02592b6759" />


# 같이 시켜먹기 (Order Together)

> 링크 하나로 친구들을 초대 → 각자 메뉴를 담으면 **모두의 화면에 즉시 반영** → 결제 시 **자동 더치페이**.
> 외부 서비스 키 없이 `npm install && npm run dev` 만으로 바로 실행되는 실시간 공동 장바구니입니다.

> **EN** — Real-time shared cart with automatic bill splitting. Built with Next.js 15 (App Router), TanStack Query, Server-Sent Events, optimistic updates with rollback, and a Playwright multi-context E2E suite that simulates two users on one machine.

**Demo**: https://order-together-ll2p.onrender.com *(Render 무료 플랜 — 15분 유휴 시 잠들어 첫 접속이 30~50초 걸릴 수 있습니다)*
**Repo**: https://github.com/h8v2xyzmq9-hash/order-together
**검증**: 단위·컴포넌트 테스트 23개 · E2E 5개 · `next build` 통과

| 핵심 기능 | 보여주는 역량 |
|---|---|
| 실시간 동기화 (SSE) | 서버 푸시, 구독/해제, 재연결(지수 백오프), 하트비트, 오프라인 감지 |
| 낙관적 업데이트 + 롤백 (TanStack Query) | 체감 속도 vs 데이터 정합성 트레이드오프, `networkMode` 선택 근거 |
| 동시 삭제 충돌 처리 | 404를 "충돌"로 해석해 사용자에게 정직하게 알림 |
| URL = 상태 (`?budget=30000`) | 공유 가능한 상태 설계 |
| 정산 로직 분리 + 단위 테스트 (Vitest) | 순수 함수 설계, 1원 단위 나머지 규칙, 불변식 테스트 |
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
1. 방을 만들고 「초대 링크 복사」
2. **시크릿 창**(Ctrl+Shift+N, 또는 다른 브라우저)에서 같은 주소를 열고 다른 닉네임으로 입장
3. 한쪽에서 메뉴를 담으면 다른 쪽에 즉시 나타나고, 정산표가 양쪽 모두 바뀝니다

> 로그인이 없는 익명 세션 구조라 **브라우저 저장소(localStorage) 하나 = 사용자 한 명**입니다. 시크릿 창은 저장소가 분리되므로 "다른 사람"으로 인식됩니다. (`lib/store/me.ts`)

```bash
npm run typecheck    # tsc --noEmit
npm test             # Vitest: 정산 9 · 스토어 12 · 컴포넌트 2
npm run test:e2e     # Playwright: dev 서버 자동 실행, 브라우저 컨텍스트 2개로 2인 시나리오 5개
npm run build        # 프로덕션 빌드
```

E2E를 처음 돌릴 땐 브라우저 설치가 필요합니다: `npx playwright install chromium`
(Windows에서 실행이 차단되면 §5-9 참고)

---

## 2. 폴더 구조

```
app/
├── layout.tsx                 루트 레이아웃 (lang=ko, skip-link, Providers)
├── providers.tsx              QueryClientProvider (렌더 트리당 1개, mutations.networkMode: "always")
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
│   ├── useRoomEvents.ts       EventSource 구독 → 캐시 직접 갱신, 재연결·오프라인 처리 ★
│   ├── useCartMutations.ts    낙관적 업데이트 4단계 ★
│   ├── useBudgetParam.ts      URL 쿼리 상태 ★
│   └── useMe.ts
└── server/
    ├── store.ts (+ .test.ts)  인메모리 스토어 + 이벤트 버스 ★
    ├── instance.ts            globalThis 싱글턴 (HMR 대응)
    └── api-helpers.ts         오류 → HTTP 응답 매핑 (번들 경계 대응 isStoreError)
e2e/realtime.spec.ts           Playwright 2인 시나리오 ★
docs/INTERVIEW.md              면접 예상 질문·답변 스크립트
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

## 4. 의사결정 기록 (ADR)

### 4-1. WebSocket 대신 SSE
- 이 앱의 실시간 데이터는 서버→클라이언트 한 방향뿐. 쓰기는 REST로 충분.
- SSE는 그냥 HTTP라 Next.js Route Handler 하나로 끝나고, 브라우저 `EventSource`가 **끊기면 자동 재연결**.
- WebSocket은 양방향(채팅·게임)에 쓰는 도구. 필요 없는 복잡도는 더하지 않음.
- 한계: HTTP/1.1에서는 브라우저당 동시 연결 6개 제한 → HTTP/2에서 해소.

### 4-2. 전역 스토어 대신 URL에 예산 저장
- 링크를 복사하면 예산 설정까지 그대로 전달됨. 새로고침·뒤로가기에도 살아남음.
- 원칙: **URL로 표현 가능한 상태(필터·정렬·탭·페이지)는 URL에**.
- `router.replace` 대신 `window.history.replaceState` → Next 14.1+는 이를 감지해 `useSearchParams`를 갱신하므로 서버 왕복 없이 가벼움.

### 4-3. 서버 상태(TanStack Query) vs 클라이언트 상태(Zustand)
- 서버가 진실의 원천인 데이터(방·장바구니)는 캐싱·재검증·낙관적 업데이트가 필요 → TanStack Query
- 브라우저에만 존재하는 데이터(내 ID·닉네임) → Zustand + persist
- 둘을 섞으면 "서버 데이터를 수동으로 동기화하는 코드"가 늘어나며 버그의 온상이 됨.

### 4-4. 낙관적 업데이트의 4단계와 `networkMode: "always"`
`onMutate`(취소·백업·미리 수정) → `onError`(백업 복원) → `onSuccess`(서버 결과 반영) → `onSettled`(재동기화).
동시 삭제 충돌(404)은 되돌리지 않고 알림만 — 화면은 이미 "결과적으로 맞는" 상태이므로.

TanStack Query의 기본 `networkMode: "online"`은 오프라인이면 요청을 **보류했다가 복구 시 자동 재전송**합니다. 혼자 쓰는 메모 앱엔 좋지만, 공동 장바구니는 오프라인인 동안 다른 사람이 상태를 바꾸므로 뒤늦은 재전송이 "이미 마감된 주문에 메뉴 추가" 같은 사고를 냅니다. → `"always"`로 즉시 시도·즉시 실패·롤백·알림.

### 4-5. 배달비 1원 단위 나머지
참여자(메뉴 1개 이상)끼리 균등 분배 → 나머지는 **많이 담은 사람부터 1원씩**, 동률이면 이름 가나다순.
규칙이 결정적(deterministic)이어야 모든 사용자 화면에서 같은 숫자가 나옴. (`lib/settlement.ts`)

### 4-6. 인메모리 스토어 + Render(PaaS) 배포
- 포트폴리오의 핵심은 실시간·정합성·정산이지 영속성이 아님. 키 없이 즉시 실행 가능한 것이 더 중요.
- 상태를 서버 메모리에 두고 SSE 장기 연결을 유지하므로 **서버리스(Vercel)에는 맞지 않음** — 요청마다 다른 인스턴스가 응답해 방이 사라지고, 함수 실행 시간 제한에 연결이 끊김.
- → 프로세스가 유지되는 **Render(Node Web Service)** 에 배포. 수평 확장이 필요해지면 `store.ts` 인터페이스를 유지한 채 Redis pub/sub으로 교체하면 Vercel도 가능.

### 4-7. Tailwind 대신 일반 CSS
의존성 최소화 + CSS 변수로 다크 모드 한 번에 처리 + 퍼블리셔 출신으로서 CSS 기본기 자체를 보여주기 위함.

---

## 5. 트러블슈팅 기록

> 형식: **문제 → 원인 → 해결 → 배운 점**

### 5-1. HMR 때마다 방이 사라짐
- 원인: 개발 서버가 모듈을 다시 로드하며 스토어 인스턴스가 새로 생성됨
- 해결: `globalThis`에 싱글턴으로 보관 (`lib/server/instance.ts`, Prisma 권장 패턴)
- 배운 점: 개발 서버의 모듈 수명은 프로세스 수명과 다르다

### 5-2. Hydration mismatch 경고
- 원인: Zustand persist가 SSR 시점엔 localStorage를 못 읽어 서버 HTML ≠ 클라이언트 첫 렌더
- 해결: `skipHydration: true` + 마운트 후 `rehydrate()`, 복원 전엔 닉네임 입력창을 렌더하지 않음 (`useMe.ts`)

### 5-3. 같은 문장이 연속으로 오면 낭독기가 읽지 않음
- 원인: DOM이 바뀌지 않아 aria-live가 변화를 감지하지 못함
- 해결: `key`를 바꿔 요소를 새로 생성 (`LiveAnnouncer.tsx`)

### 5-4. 콜백 때문에 SSE가 렌더마다 재연결
- 원인: useEffect 의존성에 매 렌더 새로 만들어지는 함수를 넣음
- 해결: 콜백을 `useRef`에 보관하고 effect 의존성에서 제외 (`useRoomEvents.ts`)

### 5-5. 프록시가 유휴 SSE 연결을 끊음
- 해결: 15초마다 `: ping` 주석 라인 전송 (`events/route.ts`)

### 5-6. Next.js dev 서버에서 `instanceof StoreError`가 false → 500 오류
- 문제: 단위 테스트는 통과하는데 dev 서버에서 동시 삭제가 404 대신 500
- 원인: Next.js dev는 **API 라우트마다 번들을 따로** 만들어 `store.ts`가 복수 복사됨. 스토어 인스턴스(globalThis)는 A 번들의 `StoreError`를 던지고, B 번들의 `withErrorHandling`은 B의 클래스로 `instanceof` 검사 → 다른 클래스
- 해결: 클래스 대신 **모양(덕 타이핑)** 으로 판별 — `err.name === "StoreError" && typeof err.code === "string"` (`api-helpers.ts`의 `isStoreError`)
- 배운 점: `instanceof`는 번들·iframe·중복 설치 패키지 경계를 넘으면 깨진다. 오류 판별은 구조로

### 5-7. TanStack Query `networkMode` 기본값 때문에 오프라인 롤백이 동작하지 않음
- 문제: 오프라인에서 담기 → 낙관적 항목이 사라지지 않고 토스트도 없음
- 원인: 기본 `networkMode: "online"`은 오프라인 mutation을 보류(paused)하므로 `mutationFn`이 호출조차 안 됨
- 해결: 공유 데이터 특성상 `"always"`로 변경 (§4-4)
- 배운 점: 라이브러리 기본값은 "일반적인 앱"에 맞춰져 있다. 내 앱의 데이터 특성에 맞는지 확인할 것

### 5-8. 오프라인인데 연결 배지가 "연결됨"으로 남음
- 원인: 이미 열린 SSE(TCP)는 네트워크가 끊겨도 OS가 한참 뒤에야 끊음. Playwright `setOffline`도 열린 연결은 유지
- 해결: `window.offline/online` 이벤트를 직접 수신해 즉시 "오프라인" 표시, 복구 시 즉시 재연결. 브라우저가 재시도를 포기(`readyState === CLOSED`)하면 지수 백오프(1→2→4…10초)로 수동 재연결 (`useRoomEvents.ts`)

### 5-9. Windows에서 Playwright 브라우저 실행 거부 (`spawn UNKNOWN`)
- 원인: Windows **AppLocker(애플리케이션 제어 정책)** 이 사용자 폴더(`AppData\Local\ms-playwright`)의 exe 실행을 차단
- 해결: `playwright.config.ts`에 `channel: "chrome"` 지정 → `Program Files`의 시스템 Chrome 사용
- 대안: `PLAYWRIGHT_BROWSERS_PATH`를 허용된 경로로 지정 후 재설치

### 5-10. Playwright strict mode 위반
- 문제: `getByText("보미 (나)")`가 장바구니 제목(h3)과 정산표(th) 2곳에 매칭
- 해결: `getByRole("heading", { name: ... })`로 역할을 좁힘
- 배운 점: 접근성 역할(role) 기반 셀렉터가 텍스트 셀렉터보다 안정적

### 5-11. 기타 환경 이슈
- PowerShell 5.x는 `&&` 미지원 → 명령을 한 줄씩 실행하거나 `;` 사용
- `next@15.1.6` 보안 취약점 경고 → `npm install next@15.1`로 패치 버전 적용 (`audit fix --force`는 메이저 버전을 강제로 올리므로 사용하지 않음)
- `(err as { code: string })` 캐스팅이 TS2352로 거부 → `{ code?: unknown }`로 캐스팅 후 `typeof`로 좁히기

### 5-12. `git push` 거부 (fetch first)
- 원인: GitHub 웹 편집기로 README를 직접 수정해 원격에 로컬이 모르는 커밋이 생김
- 해결: `git pull --rebase origin main` 후 push
- 배운 점: 파일은 **한 곳(로컬)에서만** 수정하고 항상 커밋 → push 흐름을 지킨다

### 5-13. rebase 충돌 + detached HEAD
- 문제: README를 양쪽에서 수정해 충돌, 커밋 메시지 편집기를 기다리던 터미널이 닫혀 rebase가 중간에 멈춤
- 해결: `git checkout --theirs README.md` → `git add README.md` → `GIT_EDITOR=true git rebase --continue` → `git push`
- 배운 점: **rebase 중에는 `--theirs`가 내 커밋**, `--ours`가 원격 (merge와 반대). Git이 원격 위에 서서 내 커밋을 "손님"으로 얹기 때문

### 5-14. Vercel에 배포할 수 없음
- 원인: 서버리스는 요청마다 다른 인스턴스가 응답해 인메모리 스토어가 유지되지 않고, 함수 실행 시간 제한으로 SSE 장기 연결이 끊김
- 해결: 프로세스가 유지되는 **Render Web Service(Node, Free)** 에 배포. Build `npm install && npm run build`, Start `npm start`, Region Singapore
- 배운 점: 배포 환경은 앱 특성(상태 보유 여부, 장기 연결 여부)으로 결정한다. PaaS vs FaaS

---

## 6. 혼자서 검증한 방법

| 검증 | 방법 | 확인한 것 |
|---|---|---|
| 2인 실시간 | 일반 창 + 시크릿 창 / Playwright `browser.newContext()` ×2 | A가 담으면 B에 즉시 표시, 정산표 양쪽 갱신 |
| 동시 삭제 충돌 | `Promise.all([DELETE, DELETE])` | 하나만 200, 나머지 404 → "다른 사람이 이미 뺀 항목이에요" |
| 오프라인 롤백 | `context.setOffline(true)` 후 담기 | 낙관적 항목이 사라지고 오류 토스트, 배지 "오프라인" → 복구 후 "실시간 연결됨" |
| 새로고침 정체성 | `page.reload()` | 자동 입장, 멤버 중복 없음 (입장 API 멱등) |
| 예산 URL 상태 | `?budget=5000` 으로 접속 | 초과 메뉴 `aria-disabled`, 남은 예산 문구 |
| 구독 누수 | `store.listenerCount()` + React StrictMode | 언마운트 시 리스너 0 |

---

## 7. 알려진 한계 / 다음 단계
- 익명 세션: 브라우저 저장소 = 사용자. 같은 사람이 PC·폰으로 들어오면 2명으로 보임 → OAuth(카카오 로그인)로 memberId를 계정에 묶기
- 인메모리 스토어: 서버 재시작 시 소멸. Render 무료 플랜은 15분 유휴 시 잠들며(첫 접속 30~50초 지연) 깨어날 때 초기화됨 → Redis pub/sub로 교체하면 서버리스·수평 확장 가능
- [ ] 낙관적 항목이 다른 사람의 스냅샷에 잠깐 가려지는 깜빡임 → pending 항목을 스냅샷에 재병합
- [ ] 방 만료(TTL)·멤버 퇴장 처리
- [ ] 메뉴 옵션(사이즈·토핑), 실제 식당 API 연동 (기존 '예산별 배달 가게' 프로젝트와 통합)
- [ ] GitHub Actions로 typecheck·test·build 자동화, Lighthouse 측정 결과 첨부

---

## 8. 기술 스택
Next.js 15 (App Router) · React 19 · TypeScript (strict) · TanStack Query 5 · Zustand 5 · Vitest + Testing Library · Playwright · Render
