# OnTime Frontend

약속 멤버의 출발/도착을 공유하고, 늦은 멤버에게 미리 정한 벌금이나 벌칙을 자동으로 매기는 서비스 OnTime 의 프론트엔드입니다. 웹으로 먼저 만들고, 같은 코드를 Capacitor 로 감싸 iOS/Android 앱으로 냅니다.

- 백엔드: [dkegldh/OnTime](https://github.com/dkegldh/OnTime) (API 명세와 도메인 규칙의 기준)
- 작업 규칙: [`CLAUDE.md`](CLAUDE.md), 제품 정의: [`PRODUCT.md`](PRODUCT.md)

## 기술 스택

React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS, Vitest + React Testing Library + MSW

## 실행

```bash
npm install
cp .env.example .env.local   # 처음 한 번
npm run dev                  # http://localhost:5173
```

### 목업 모드 (백엔드 없이)

`.env.local` 의 `VITE_API_BASE_URL` 을 비워 두면 브라우저에서 [MSW](https://mswjs.io) 가 API 요청을 받아 목업 응답을 줍니다. 브라우저 콘솔에 `[MSW] Mocking enabled.` 가 보이면 목업 모드입니다.

- 목업 사용자(`지각대장`)로 로그인된 상태로 시작합니다. 새로고침하면 목업 데이터가 처음 상태로 돌아갑니다.
- 로그아웃하면 그 탭에서는 새로고침해도 로그아웃 상태가 이어집니다(실제 리프레시 쿠키처럼). 로그인 화면의 카카오·구글 버튼은 소셜 로그인 없이 바로 `/oauth/callback` 으로 넘어가 다시 로그인합니다.
- 로그인 실패 화면은 `/oauth/callback?error=login_failed`, 만료된 코드는 `/oauth/callback?code=invalid-code` 로 볼 수 있습니다.
- 첫 로그인 흐름(닉네임 설정)은 `/oauth/callback?code=mock-login-code&newUser=true` 로 볼 수 있습니다. 카카오·구글 버튼은 기존 사용자(`newUser=false`)로 로그인합니다.
- 핸들러와 목업 데이터는 `src/mocks/` 에 있고, 테스트도 같은 핸들러를 씁니다.

### 실제 백엔드 모드

백엔드를 로컬에서 실행한 뒤 `.env.local` 에 주소를 넣습니다.

```bash
# 백엔드 저장소에서
docker compose up -d && ./gradlew bootRun
```

```
VITE_API_BASE_URL=http://localhost:8080
```

프론트 주소는 `http://localhost:5173` 이어야 합니다(백엔드 CORS 와 로그인 후 돌아오는 주소가 이 값으로 설정됨). `127.0.0.1` 로 열면 안 됩니다.

백엔드를 켜려면 다음이 필요합니다. 값은 셸이나 IDE 실행 설정에만 두고 커밋하지 않습니다.

- Docker 실행. 6379 포트를 쓰는 다른 Redis 가 있으면 백엔드의 Docker Redis 와 충돌할 수 있습니다.
- 환경 변수 `JWT_SECRET_KEY`(32바이트 이상), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`

#### 소셜 로그인 확인

1. 구글·카카오 개발자 콘솔에 리다이렉트 주소를 등록합니다: `http://localhost:8080/login/oauth2/code/google`, `http://localhost:8080/login/oauth2/code/kakao`
2. http://localhost:5173 에서 각 버튼으로 로그인합니다. 처음이면 소셜 닉네임이 채워진 닉네임 설정 화면이, 다시 로그인하면 내 그룹이 나와야 합니다.
3. 주소에서 `code` 가 사라졌는지, 새로고침해도 로그인이 유지되는지 봅니다.
4. 동의 화면에서 취소하면 로그인 실패 화면이 나오는지 봅니다.
5. 로그아웃한 뒤 새로고침하면 로그인 화면이 나오는지 봅니다.

## 명령

```bash
npm run dev         # 개발 서버
npm run build       # 타입 검사 + 배포용 빌드 (dist/)
npm run lint
npm run test        # Vitest 1회 실행 (test:watch 는 파일 감시)
npm run gen:api     # 백엔드 /v3/api-docs → src/api/generated/schema.ts (백엔드 실행 중이어야 함)
```
