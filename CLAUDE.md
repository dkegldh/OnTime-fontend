# CLAUDE.md

OnTime(약속 지각 벌금 서비스)의 **프론트엔드** 저장소입니다. 웹으로 먼저 만들고, 같은 코드를 Capacitor로 감싸 iOS/Android 앱으로 냅니다.

- 백엔드: `ontime-backend` (Spring Boot, REST API). 로컬 실행: `docker compose up -d && ./gradlew bootRun`
- **API 명세와 도메인 규칙의 기준은 백엔드 `README.md` 와 Swagger(http://localhost:8080/swagger-ui.html)입니다.** 이 파일과 다르면 백엔드가 맞습니다. 명세를 이 저장소에 복사하지 않습니다.

## 기술 스택

- React 19 + TypeScript(strict) + Vite. 정적 빌드만 씁니다(SSR, Next.js 금지).
- React Router, TanStack Query, Tailwind CSS(`@tailwindcss/vite`)
- 테스트: Vitest + React Testing Library + MSW / 린트: ESLint
- 앱: Capacitor (F6 단계)

요청받지 않은 패키지를 설치하지 않습니다. 필요하면 이유와 함께 먼저 제안합니다.

## 자주 쓰는 명령

```bash
npm run dev       # http://localhost:5173 (백엔드 local 프로필의 app.frontend-url 과 같아야 함)
npm run build     # 타입 검사 + 배포용 빌드 (dist/)
npm run lint
npm run test      # Vitest
npm run gen:api   # 백엔드 /v3/api-docs → src/api/generated/schema.ts (백엔드 실행 중이어야 함)
npx cap sync      # 웹 빌드를 iOS/Android 프로젝트에 반영 (F6 이후)
```

`gen:api` 스크립트(`openapi-typescript` 를 devDependency로 설치):

```json
"gen:api": "openapi-typescript http://localhost:8080/v3/api-docs -o src/api/generated/schema.ts"
```

작업을 마치기 전에 `npm run lint` 와 `npm run build` 가 통과해야 합니다.

## 폴더 구조

```
src/
├── api/          # API 클라이언트, 엔드포인트별 함수. generated/ 는 gen:api 결과(손으로 수정 금지)
├── mocks/        # MSW 핸들러와 목업 데이터
├── platform/     # 웹/앱에 따라 다르게 동작하는 기능 (위치, 로그인 복귀 딥링크)
├── pages/        # 화면 단위 컴포넌트 (라우트 1개 = 파일 1개)
├── components/   # 여러 화면에서 쓰는 공통 컴포넌트
├── hooks/        # TanStack Query 훅 (useMeeting, useGroups 등)
└── lib/          # 시간·금액 포맷 같은 순수 함수
```

## API 사용 규칙

- 주소는 `import.meta.env.VITE_API_BASE_URL` 로만 받습니다. 비어 있으면 MSW 목업으로 동작합니다.
- 서버 데이터는 TanStack Query 훅으로만 가져옵니다. 컴포넌트에서 `fetch` 를 직접 부르지 않습니다.
- 요청/응답 타입은 `src/api/generated` 의 타입을 씁니다. 같은 타입을 손으로 다시 정의하지 않습니다. MSW 응답도 이 타입에 맞춥니다.
- 에러 응답은 `{ code, message }` 입니다. 분기는 `code` 로 하고, 사용자에게는 `message` 를 그대로 보여줍니다(이미 사용자용 문장).
- 목록은 커서 페이지네이션입니다: 요청 `cursor`, `size` / 응답 `items`, `nextCursor`, `hasNext`.
- 생성 API(`201`)의 새 리소스 주소는 `Location` 헤더로 옵니다.

### 인증

- 로그인: 브라우저를 `{API}/oauth2/authorization/{google|kakao}` 로 이동시킵니다. 성공하면 `/oauth/callback?code=...&newUser=...`, 실패하면 `/oauth/callback?error=login_failed` 로 돌아옵니다.
  - `code` 는 60초짜리 1회용입니다. 받는 즉시 `POST /api/v1/auth/token` 으로 바꾸고 URL에서 지웁니다(`history.replaceState`).
  - `newUser=true` 면 `GET /api/v1/users/me` 의 소셜 닉네임을 닉네임 설정 화면에 채우고 `PATCH` 로 저장합니다.
- **액세스 토큰은 메모리에만 둡니다.** `localStorage`, `sessionStorage`, 쿠키에 저장하지 않습니다. 요청마다 `Authorization: Bearer {토큰}` 으로 보냅니다.
- 리프레시 토큰은 `HttpOnly` 쿠키라 JS가 만지지 않습니다. `/api/v1/auth/**` 호출은 `credentials: 'include'` 로 합니다.
- 앱 시작 시 `POST /api/v1/auth/reissue` 를 먼저 부릅니다(새로고침하면 메모리 토큰이 사라짐).
- `401` 을 받으면 재발급을 **한 번** 시도하고 원래 요청을 다시 보냅니다. 동시에 여러 요청이 `401` 이어도 재발급 요청은 하나만 보내고 나머지는 그 결과를 기다립니다.
- 재발급은 Web Locks 로 **탭끼리 차례로** 합니다. 백엔드가 재발급 `401` 에 쿠키 삭제를 함께 보내므로, 동시에 재발급하면 진 탭의 응답이 이긴 탭의 새 쿠키까지 지웁니다.
- 재발급 `401` 은 **한 번만** 다시 시도합니다. **그래도 실패하면 더 시도하지 않고** 메모리 토큰을 지우고 로그인 화면으로 보냅니다.
- 재발급 뒤 다시 보낸 원래 요청이 또 `401` 이면 더 재발급하지 않고 에러로 돌려줍니다.
- 로그아웃: `POST /api/v1/auth/logout` 후 메모리 토큰을 버립니다.
- 앱(Capacitor)은 웹과 출처가 달라 쿠키 방식이 그대로 동작하지 않습니다. 백엔드 이슈로 방식이 정해지기 전까지 앱 전용 인증 코드를 만들지 않습니다.

## 도메인 표시 규칙

- **판정은 서버가 합니다.** 지각/결석/벌금, 버튼 허용 여부를 클라이언트 시각으로 확정하지 않습니다. 클라이언트 시계는 카운트다운이나 버튼 활성화 "힌트"에만 쓰고, 결과는 응답의 `status` 와 에러 코드로 보여줍니다.
- 출발/도착 요청에 시각을 보내지 않습니다. 도착은 현재 위치(`latitude`, `longitude`)만 보냅니다. 위치를 꾸며 보내는 코드(테스트 외)를 쓰지 않습니다.
- 참석 상태와 색상: `READY` 회색, `MOVING` 파랑, `ARRIVED` 초록, `LATE`·`LATE_ARRIVED`·`ABSENT` 빨강, `EXCUSED` 회색 점선. 색만으로 구분하지 않고 글자나 아이콘을 함께 씁니다.
- `myStatus` 가 `null` 이면 회차 시작 뒤 참여한 사람이므로 출발/도착 버튼을 숨깁니다.
- 경계는 **정각부터 다음 구간**입니다: 버튼은 약속 3시간 전 정각부터, 유예 끝 정각부터 지각, 결석 시각 정각부터 도착 불가, 빠지기는 약속 24시간 전 정각부터 마감.
- 주요 에러 코드: `MEETING_NOT_OPEN`(아직 열리지 않음), `ARRIVE_TOO_FAR`(반경 밖, 거리 안내), `INVALID_STATE`(이미 처리됨 → 회차 상세를 다시 불러옴), `EXCUSE_DEADLINE_PASSED`.
- 빠지기 신청의 `EXPIRED` 는 서버가 계산한 값을 그대로 씁니다.
- 회차의 장소/규칙은 시작 전에 바뀔 수 있으므로, 출발/도착 전후에 회차 상세를 다시 받습니다.

### 시간

- 서버 시각은 UTC ISO-8601(`2026-12-04T10:00:00Z`)이고, 화면에는 `Asia/Seoul` 로 보여줍니다.
- 포맷은 `src/lib` 의 함수 한 곳에서 합니다. 컴포넌트에서 `toLocaleString` 을 직접 쓰지 않습니다.
- 정기 모임의 시작일(`LocalDate`)과 만나는 시각(`LocalTime`)은 KST 값입니다. UTC로 바꾸지 않고 그대로 보내고 보여줍니다.

### 금액

- 원 단위 정수입니다. 소수 계산을 하지 않고 `Intl.NumberFormat('ko-KR')` + "원"(예: `3,000원`)으로 표시합니다.
- 벌칙(TEXT) 그룹은 금액 대신 서버 요약의 횟수를 그대로 보여줍니다.
- 잔액은 서버 요약 응답을 씁니다. 원장 내역을 더해 다시 계산하지 않습니다.

## 웹/앱 공통 코드

- 위치, 딥링크처럼 웹과 앱이 다른 기능은 `src/platform/` 의 함수로만 씁니다. 화면 코드에서 `navigator.geolocation` 을 직접 쓰거나 `Capacitor.isNativePlatform()` 으로 분기하지 않습니다.
- 위치 권한 거부, 정확도 부족, 타임아웃을 각각 다른 안내로 보여줍니다.

## 디자인 (Impeccable)

- 화면을 새로 만들거나 크게 바꿀 때 Impeccable 스킬을 따르고, 끝나면 `critique` 로 점검한 뒤 `polish` 로 다듬습니다.
- 모바일(375px) 우선. 데스크톱은 가운데 정렬된 모바일 폭으로 보여줍니다.
- 출발/도착 버튼은 한 손으로 누를 수 있는 위치에 둡니다. 누르는 영역은 최소 44px 높이입니다.
- 접근성(대비, 포커스, 스크린 리더 이름)을 지킵니다.
- 무거운 애니메이션·UI 라이브러리를 추가하지 않습니다(앱에서도 가볍게).
- 화면 문구는 한국어 해요체입니다.

## 테스트

- 인증 흐름(401 → 재발급 → 재요청, 재발급 실패 → 로그인 화면), 시간·금액 포맷, 에러 코드별 화면 처리는 테스트를 같이 씁니다.
- 테스트를 통과시키려고 기존 테스트를 지우거나 검증을 약하게 바꾸지 않습니다.

## 작업 방식

- 작업은 `/work-issue <작업 내용 | 브랜치명 | #이슈번호>` 로 시작합니다. 자세한 절차는 그 스킬(`.claude/skills/work-issue`)에 있습니다.
- 이슈 → `develop` 에서 `{type}/{이슈번호}-{요약}` 브랜치 → 구현 → 셀프 리뷰 → lint/build → PR(`--base develop`)
- 이슈는 `.github/ISSUE_TEMPLATE/` 의 템플릿(제목 접두어 `[FEAT]`, `[BUG]` 등), PR은 `.github/PULL_REQUEST_TEMPLATE.md` 로 씁니다.
- 이슈를 만들기 전에 제목과 본문을 먼저 보여주고 확인을 받습니다.
- 커밋 메시지와 PR 제목: Conventional Commits, 설명은 한국어 (예: `feat: 회차 상세 화면 추가 (#5)`)

## 하지 말 것

- 비밀값을 코드나 커밋에 넣지 않습니다. **`VITE_` 환경 변수는 번들에 그대로 들어가 공개됩니다.** API 주소 같은 공개 값만 둡니다.
- `.env`, `.env.local` 을 커밋하지 않습니다(`.env.example` 만 커밋).
- 백엔드 API에 없는 필드·동작을 가정하지 않습니다. 부족하거나 이상하면 먼저 알리고 백엔드 저장소에 이슈로 제안합니다.
- `main`, `develop` 에 직접 커밋/push하지 않고, PR을 머지하지 않고, force push하지 않습니다.

## 현재 진행 상황

**현재 단계: F5**

- [x] F0. 세팅: 라이브러리 설치, 폴더 구조, API 클라이언트, MSW, 라우팅, 공통 레이아웃
- [x] F1. 소셜 로그인 (백엔드 Phase 4). 백엔드의 모든 API가 로그인을 요구해 그룹 작업보다 먼저 합니다.
- [x] F2. 그룹: 목록, 생성(일회성), 상세, 초대 코드 참여 (백엔드 Phase 1)
- [x] F3. 회차 상세, 출발/도착, 실시간 상태(SSE) (백엔드 Phase 2)
- [x] F4. 정기 모임 생성, 벌금 요약/내역 (백엔드 Phase 3)
- [ ] F5. PWA, 웹 배포 (Vercel)
- [ ] F6. Capacitor 앱 포장
