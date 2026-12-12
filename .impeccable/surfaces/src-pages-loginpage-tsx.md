---
version: 1
slug: "src-pages-loginpage-tsx"
primary_target: "src/pages/LoginPage.tsx"
related_targets: ["src/pages/OAuthCallbackPage.tsx","src/components/AppLayout.tsx"]
---

## Scope

- Surface: 로그인 화면(`/login`)과 로그인 콜백(`/oauth/callback`), 그리고 모든 화면이 쓰는 공통 레이아웃·상태 화면(확인 중, 연결 실패, 404, 에러).
- Mode: operate. 첫 방문자(친구 초대·직접 방문 비슷한 비율)가 무엇인지 한 줄로 알고 바로 로그인한다.
- Confirmed answers: 버튼 말고는 한 줄 소개만. 피할 것: 게임처럼 가벼움, 금융 앱처럼 딱딱함.
- Constraints: 구글·카카오 공식 로그인 버튼 가이드, 375px 우선, 누르는 영역 44px 이상, 해요체, 무거운 애니메이션 금지.

## Direction contract

THESIS: 약속까지의 이동을 지하철 노선으로 읽는다. 멤버는 노선 위의 점이고, 약속 장소는 종착역이다. 흔한 로그인(가운데 로고 + 버튼 두 개)과 금융 앱의 카드 더미를 거부한다.

OWN-WORLD: 흰 바탕, 먹색 글자(#222428), 2호선 초록(#00a84d) 노선을 브랜드 선으로, 역은 흰 속에 굵은 테를 두른 원, 종착역은 먹색 테. 이동 중은 파랑 점(#2f6fe4)에 옅은 번짐. 시각·역 번호는 표지판 계열 라틴 서체(Barlow)와 고정폭 숫자, 한글은 시스템 고딕. 모서리 12px, 그림자는 거의 없음.

STORY: 처음 온 사람은 노선 위의 점들을 보고 "누가 어디쯤인지 같이 보는 서비스"임을 알고, 한 줄 소개로 "늦으면 벌금이 자동"임을 이해한 뒤, 엄지가 닿는 아래쪽 버튼으로 로그인한다.

FIRST VIEWPORT: 위쪽 절반에 세로 노선 하나(초록 굵은 선)와 역 네 개: 출발한 멤버, 이동 중 점, 도착한 멤버, 맨 아래 종착역(약속 장소·시각). 각 역 오른쪽에 이름과 상태·시각. 노선 아래 OnTime 워드마크(크게)와 한 줄 소개. 화면 아래쪽에 카카오, Google 로그인 버튼(각 52px)과 "처음이면 로그인하면서 가입돼요" 안내. 노선 예시에는 '예시' 표시. Signature move: 상태 = 노선 위 위치(출발 전 역 → 이동 중 점 → 종착역 도착). 이후 회차 화면도 같은 노선으로 멤버를 그린다.

FORM: 내 목록 1순위(지하철 노선도), seed:02c6caadb6727e6d.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
