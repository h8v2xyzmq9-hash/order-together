# 검증 기록

## 전달 시점에 완료된 검증 (2026-12-12)

| 항목 | 방법 | 결과 |
|---|---|---|
| 정산 로직 `lib/settlement.test.ts` | 실제 테스트 파일 실행 (node:test 러너) | 9/9 통과 |
| 스토어 `lib/server/store.test.ts` | 실제 테스트 파일 실행 | 12/12 통과 |
| API Route 핸들러 6개 + SSE | 실제 `route.ts` 핸들러를 Node HTTP 서버에 연결해 호출 | 16개 시나리오 통과 (방 생성, 입장, 담기, 403/404/400, SSE 스냅샷·이벤트 순서·메시지, 동시 삭제 200+404) |
| 타입 일관성 | tsc strict (라이브러리 타입은 스텁) | 프로젝트 자체 코드 오류 0 |

## 사용자 PC에서 반드시 실행할 것

작업 환경에서 npm 레지스트리 접근이 차단되어 `npm install` 이후 단계는 로컬에서 확인해야 합니다.

```bash
npm install
npm run typecheck     # 라이브러리 실제 타입으로 재검증
npm test              # Vitest: 23개 (정산 9 + 스토어 12 + 컴포넌트 2)
npm run build
npx playwright install chromium
npm run test:e2e      # 5개 시나리오
```

오류가 나면 **전체 오류 메시지**를 그대로 복사해 두세요. 대부분 라이브러리 버전 차이로 인한 타입 경고이며 한두 줄 수정으로 해결됩니다.
