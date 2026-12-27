---
name: OnTime
description: 약속까지의 이동을 지하철 노선으로 읽는, 지각 벌금 자동 판정 서비스
colors:
  paper: "#ffffff"
  wash: "#f3f4f2"
  rule: "#dcdedb"
  ink: "#222428"
  ink-soft: "#565a60"
  line: "#00a84d"
  line-ink: "#00703a"
  ready: "#8a8f95"
  moving: "#2a62d4"
  arrived: "#00a84d"
  late: "#cc3329"
  focus: "#2a62d4"
typography:
  wordmark:
    fontFamily: "Barlow, system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  lead:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "1.125rem"
    fontWeight: 500
    lineHeight: 1.625
  title:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  time:
    fontFamily: "Barlow, system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
    fontFeature: "tnum"
rounded:
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "10px"
  sm: "12px"
  md: "20px"
  lg: "24px"
  xl: "32px"
  xxl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 24px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.wash}"
  button-login-kakao:
    backgroundColor: "#FEE500"
    textColor: "#000000"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "52px"
  button-login-google:
    backgroundColor: "#FFFFFF"
    textColor: "#1F1F1F"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "52px"
  chip-example:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  route-station-ready:
    backgroundColor: "{colors.paper}"
    size: "24px"
    rounded: "{rounded.full}"
  route-dot-moving:
    backgroundColor: "{colors.moving}"
    size: "16px"
    rounded: "{rounded.full}"
  route-terminal:
    backgroundColor: "{colors.paper}"
    size: "32px"
    rounded: "{rounded.full}"
---

# Design System: OnTime

## Overview

**Creative North Star: "약속행 노선도"**

OnTime은 약속까지의 이동을 지하철 노선도로 읽습니다. 초록 노선 한 줄이 위에서 아래로 흐르고, 멤버는 그 위의 역(출발 전·도착)이나 두 역 사이의 점(이동 중)이며, 맨 아래 먹색 테의 큰 원이 약속 장소인 종착역입니다. 상태는 색 이름이 아니라 **노선 위의 위치**로 먼저 읽히고, 글자와 시각이 그 옆에서 사실을 확인해 줍니다.

화면은 흰 종이 위의 표지판처럼 담백합니다. 그림자와 카드 더미 대신 굵은 선, 흰 속에 굵은 테를 두른 원, 고정폭 숫자로 질서를 만듭니다. 돈이 걸린 판정을 다루므로 게임처럼 들뜨지도, 금융 앱처럼 딱딱하지도 않게, 시각·상태·장소만 차분히 놓습니다. 모바일 한 손 사용이 기준이라 자주 누르는 동작은 화면 아래 엄지 영역에 둡니다.

움직임은 하나뿐입니다. 이동 중 점이 숨 쉬듯 번지는 맥박이며, 동작 줄이기 설정에서는 멈추고 정지된 번짐 고리만 남습니다.

**Key Characteristics:**
- 세로 노선(10px 초록 선) 위의 역과 점으로 멤버 상태를 그린다.
- 흰 종이(paper) 한 장, 바깥은 옅은 회녹색(wash). 그림자 없는 평면.
- 한글은 시스템 고딕, 워드마크·시각·숫자만 표지판 계열 Barlow.
- 모서리는 12px 하나로 통일, 역·점·칩은 완전한 원.
- 상태는 항상 위치 + 글자 + 색 세 겹으로 전한다.

## Colors

흰 종이와 먹색 글자 위에 2호선 초록 노선 하나가 브랜드를 지고, 참석 상태 색은 상태를 가리킬 때만 나옵니다.

### Primary
- **2호선 초록 (line)**: 노선 자체의 색. 노선 막대, 도착 역 테, 텍스트 선택 배경(22% 섞음), 체크박스 등 `accent-color`. 흰 바탕 대비가 3:1 수준이라 **글자에는 쓰지 않습니다.**
- **짙은 노선 초록 (line-ink)**: 초록을 글자로 써야 할 때(도착 상태 문구, 입력 커서). 흰 바탕에서 본문 대비를 만족합니다.

### Secondary
- **이동 중 파랑 (moving)**: `MOVING` 상태 전용. (방향 문서의 #2f6fe4 가 아니라 빌드된 값이 기준입니다.) 이동 중 점, 그 상태 문구와 시각, 점 둘레의 20% 번짐.
- **포커스 파랑 (focus)**: 키보드 포커스 테두리(2px, 2px 띄움). 값은 이동 중 파랑과 같지만 역할이 다른 토큰입니다.

### Tertiary
- **지각 빨강 (late)**: `LATE`·`LATE_ARRIVED`·`ABSENT` 공용. 역 테와 상태 문구.
- **도착 초록 (arrived)**: `ARRIVED` 역 테. 노선 초록과 같은 값이라, 도착한 사람은 노선과 한 몸이 된 것처럼 보입니다. 글자는 line-ink로 씁니다.
- **출발 전 회색 (ready)**: `READY` 역 테. 장식 테 전용이며 글자는 ink-soft로 씁니다.

### Neutral
- **종이 (paper)**: 앱 틀(모바일 폭 기둥)의 바탕, 역 원의 속, 보조 버튼 바탕.
- **바깥 회녹 (wash)**: `body` 바탕. 데스크톱에서 모바일 폭 기둥 바깥을 채우고, 보조 버튼 hover 바탕으로도 씁니다.
- **가는 선 (rule)**: 보조 버튼·칩 테두리, 데스크톱 기둥 좌우 경계(`md` 이상).
- **먹색 (ink)**: 본문·제목 글자, 주 버튼 바탕, 종착역 테.
- **연먹 (ink-soft)**: 보조 문장, 상태 문구(출발 전·약속), 칩 글자.

### Named Rules
**The Status-Only Color Rule.** moving·late·ready·arrived 는 참석 상태를 가리킬 때만 씁니다. 장식이나 강조, 일반 링크 색으로 빌려 쓰지 않습니다.

**The Three Layers Rule.** 상태는 노선 위 위치, 글자(출발 전·이동 중·도착…), 색을 함께 써서 전합니다. 색 하나만으로 상태를 구분하는 표시는 만들지 않습니다.

**The Ink-For-Text Rule.** 초록을 글자에 쓸 때는 line 이 아니라 line-ink 를 씁니다.

## Typography

**Display Font:** Barlow 500/600/700 (라틴 글자만 `unicode-range` 로 자체 호스팅, 없으면 시스템 고딕)
**Body Font:** 시스템 고딕 (system-ui, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic)

**Character:** 역 안내 표지판처럼 좁고 단단한 Barlow가 이름(OnTime)과 시각·숫자만 맡고, 나머지 한글은 기기 기본 고딕이 담백하게 받칩니다.

### Hierarchy
- **Wordmark** (Barlow 700, 2.75rem, 행간 1, 자간 -0.02em): 로그인 화면의 OnTime. 홈 같은 내부 화면에서는 화면 제목(h1)이 주인공이므로 작은 표지로 낮춥니다(Barlow 600, 0.875rem, ink-soft).
- **Headline** (700, 1.25rem): 상태 화면(로그인 실패, 404, 오류)의 제목.
- **Lead** (500, 1.125rem, 행간 1.625, ink-soft): 한 줄 소개. `text-wrap: pretty`.
- **Title** (600, 15px): 노선 위 멤버 이름. 종착역 이름은 700, 16px.
- **Body** (400, 1rem): 일반 문장.
- **Label** (500, 0.875rem): 상태 문구, 가입 안내. 칩은 600, 0.75rem.
- **Time** (Barlow 600, 0.875rem, 고정폭 숫자): 상태 문구 옆의 HH:mm. 줄이 세로로 맞습니다.

### Named Rules
**The Sign-Face Rule.** Barlow는 워드마크와 시각·숫자에만 씁니다. 한글 제목이나 본문을 Barlow로 지정하지 않습니다(한글 글리프가 없어 결국 시스템 고딕으로 떨어집니다).

**The Tabular Time Rule.** 화면에 나오는 시각은 모두 Barlow 고정폭 숫자(`tabular-nums`)로 씁니다.

**The Keep-All Rule.** 한글은 어절 단위로 줄을 바꿉니다(`word-break: keep-all`, 넘치면 `overflow-wrap: anywhere`).

## Layout

모바일 폭 기둥 하나가 전부입니다. 기둥은 최대 28rem(448px)으로 가운데 정렬되고, 데스크톱(768px 이상)에서도 같은 폭으로 가운데에 서서 좌우에 rule 색 1px 경계를 둡니다. 기둥 바깥은 wash.

- 본문 여백: 좌우 20px(노치 안전 영역이 더 크면 그만큼), 위아래 24px. 기둥 자체가 `safe-area-inset` 위아래를 받습니다.
- 높이는 `100dvh` 기둥을 세로 flex로 채우고, 주 동작 묶음은 `margin-top: auto` 로 화면 아래(엄지 영역)에 붙입니다.
- 상태 화면(확인 중, 실패, 404, 오류)은 내용을 세로 가운데(`my-auto`)에 가운데 정렬로 둡니다.
- 리듬: 노선 역 사이 32px, 노선→워드마크 36px, 워드마크→소개 12px, 로그인 버튼 사이 10px, 버튼 묶음 위 최소 40px.
- 화면 전환 시 포커스를 `main` 으로 옮기고, 첫 Tab 에 "본문 바로가기" 링크가 나타납니다.
- **미완:** 상태 화면(로그인 실패, 404, 오류)은 아직 노선 세계를 싣지 않은 가운데 정렬 글자 + 버튼뿐입니다. 이것은 현재 상태일 뿐 규칙이 아니며, 다음 손질에서 노선 문법을 들여와야 합니다.

## Elevation & Depth

평면 시스템입니다. 카드 그림자나 떠 있는 표면이 없고, 깊이는 종이(paper)와 바깥(wash)의 두 단 색 차이, 그리고 rule 1px 선으로만 나눕니다.

### Shadow Vocabulary
- **이동 중 고리** (`box-shadow: 0 0 0 4px var(--color-paper), 0 0 0 9px color-mix(in srgb, var(--color-moving) 20%, transparent)`): 이동 중 점이 노선 위에 얹혀 보이도록 흰 테와 옅은 파랑 번짐을 두릅니다. 늘 보이는 정적인 층입니다.
- **이동 중 맥박** (`box-shadow 0 → 10px` 퍼짐, 45% → 0%): 위 고리 위에 겹친 층에만 주는 움직임. 아래 Components 참고.

### Named Rules
**The Halo-Only Rule.** 그림자 표현은 이동 중 점의 번짐에만 씁니다. 버튼·카드·칩에는 그림자를 주지 않습니다.

## Shapes

모서리 언어는 두 가지뿐입니다. 누르는 면(버튼)은 12px 둥근 사각형, 노선의 부품(역, 점, 노선 끝, 칩)은 완전한 원 또는 알약 모양. 본문 바로가기 링크만 8px.

노선은 10px 굵기의 끝이 둥근 세로 막대입니다. 역은 흰 속에 굵은 테를 두른 원(지름 24px, 테 5px)이고, 종착역은 한 단계 크고 테가 두꺼운 먹색 원(32px, 테 6px)입니다. 이동 중 점은 속이 찬 16px 원입니다.

## Components

### Buttons
담백하고 단단한 면. 꾸밈 없이 색 면과 굵은 글자만.
- **Shape:** 둥근 사각형 (12px), 최소 높이 48px, 좌우 24px, 600 굵기.
- **Primary:** 먹색 바탕에 흰 글자. 상태 화면의 다음 행동(다시 로그인하기, 홈으로 가기). hover 시 먹색 90%.
- **Secondary:** 흰 바탕, rule 1px 테두리, 먹색 글자. hover 시 wash 바탕. 다시 시도, 로그아웃 같은 보조 행동.
- **Disabled:** 불투명도 50%.
- **Focus:** 전역 포커스 링(focus 파랑 2px, 2px 띄움). 개별 버튼이 따로 바꾸지 않습니다.
- **소셜 로그인 (Kakao / Google):** 높이 52px, 12px 모서리, 15px 600. 색과 심볼은 각 사 공식 가이드 값을 그대로 씁니다(카카오 #FEE500 바탕·검정 심볼·글자 85%, Google 흰 바탕·#747775 테두리·#1F1F1F 글자·공식 G 로고). 시스템 팔레트에 섞지 않으며, 다른 버튼에 이 색을 쓰지 않습니다. 출처는 `src/assets/brand/SOURCES.md`.

### Chips
- **예시 칩:** 흰 바탕, rule 1px 테두리, 알약 모양, ink-soft 12px 600. 실제 데이터가 아닌 예시 노선임을 밝힐 때만 씁니다. 화면 장식용 머리말로 쓰지 않습니다.

### Navigation
- 아직 탭바·헤더가 없습니다. 모든 화면은 공통 틀(AppLayout) 안에서 단일 열로 그려지고, 첫 포커스 대상은 "본문 바로가기" 링크(먹색 바탕, 흰 글자, 8px 모서리, 포커스 시에만 보임)입니다.

### Group List Row
홈의 내 그룹 목록 한 줄. 노선 문법을 목록 크기로 줄여 그룹 종류를 모양으로도 알려줍니다.
- **표식:** 흰 속 + 먹색 3px 테의 20px 원, 그 위로 줄 위쪽 경계에서 내려오는 6px 초록 노선. 이름보다 약하게 둡니다.
  - 일회성(`ONE_TIME`): 노선이 원에서 끝나는 종착역.
  - 정기(`RECURRING`): 노선이 원을 지나 줄 아래 끝까지 이어지는 경유역.
  - 종류는 글자(일회성·정기)로도 함께 씁니다. 표식은 `aria-hidden` 입니다.
- **글자:** 이름(16px 700, 최대 2줄) + 방장이면 오른쪽에 "방장"(ink-soft), 장소(15px ink-soft, 1줄), 일정 줄(14px).
- **일정 줄:** 일회성은 `[오늘|내일|N일 뒤] 날짜 시각`, 정기는 `시각 · [상대 날짜] 시작일 시작`. 날짜는 시스템 고딕 600, 시각만 Barlow 고정폭 숫자. 상대 날짜는 기기 시계로 계산한 힌트이고 판정이 아닙니다.
- 줄 사이는 rule 1px 선. 카드·그림자 없음.

### Fine Summary & Ledger
벌금 화면. 돈이 걸린 정보라 금액 옆에 늘 근거(횟수, 약속 날짜, 면제, 납부)를 둡니다.
- **순서:** 내 몫(24px 700) → 멤버별 → 내역(최신순). 셀 것도 낼 것도 없는 멤버가 5명을 넘으면 접고, 내 줄은 늘 보입니다.
- **줄:** 왼쪽에 이름·사유(15px 600)와 근거(14px ink-soft), 오른쪽에 금액(15px 600, 고정폭 숫자). 다른 화면으로 가는 줄만 꺾쇠를 두고, 없는 줄도 그 자리를 비워 금액을 맞춥니다.
- **색:** 지각·결석이라는 말이 나와도 상태 색을 쓰지 않습니다. 참석 상태가 아니라 돈의 기록이므로 먹색과 연먹만 씁니다.
- **면제·납부:** 줄어든 금액은 `−3,000원`. 면제된 부과는 "(면제됨)" 글자와 취소선을 함께 씁니다.
- **벌칙:** 금액 자리에 "벌칙 2회"를 씁니다. "0원"으로 보여주지 않습니다.
- **방장의 면제·납부 기록:** 멤버별 화면에만 둡니다. 되돌릴 수 없으므로 그 자리에서 누구의 얼마인지 문장으로 다시 묻고, 왼쪽에 그만두기(Secondary), 오른쪽에 실행(Primary)을 둡니다. 한 번에 하나만 열어 주 버튼을 하나만 둡니다. 결과는 누른 자리에 먹색 600 글자로 남기고 포커스를 옮깁니다.

### Form
약속 만들기(`src/pages/CreateGroupPage.tsx`)에서 정한 입력 화면의 모양입니다.
- **구성:** 카드 없이 한 열. 항목 제목 16px 700, 그 안의 작은 라벨 14px 500, 항목 사이 36px. 제출 버튼은 맨 아래 Primary.
- **입력칸:** 높이 48px, 12px 모서리, rule 1px 테두리(`src/components/fieldStyles.ts`). 숫자 규칙은 rule 선으로 나눈 줄에 이름·설명과 80px 숫자 칸(Barlow 600, 오른쪽 정렬)을 둡니다.
- **약속 종류:** 맨 위에서 "한 번"과 "정기"를 라디오로 고릅니다. 아래에 고른 종류의 뜻과 나중에 바꿀 수 없음을 씁니다. 일정 칸만 바뀌고 나머지 입력은 남습니다.
- **요일:** 월요일부터 일곱 칸을 한 줄에 둡니다. 고른 요일은 먹색 바탕에 흰 700 글자입니다. 노선 색과 상태 색은 쓰지 않습니다.
- **일정 미리보기:** 요일, 시각, 기간을 모두 고르면 횟수와 첫·마지막 날짜를 문장으로 풀어 보여줍니다. 만들 수 없는 기간이면 횟수 대신 까닭을 씁니다. 나중에 바꿀 수 없으므로 만들기 버튼 바로 위에도 한 줄로 다시 보여줍니다.
- **결과로 풀어 쓰기:** 적은 규칙은 "19:05부터 지각, 20:00부터 결석이에요"처럼 실제 시각과 금액으로 바로 보여줍니다.
- **에러:** 처음 제출한 뒤부터 항목 아래에 먹색 600 14px 글자와 먹색 테두리로 알리고, 첫 항목으로 포커스를 옮깁니다. 상태 색(late)은 쓰지 않습니다.

### Place Picker
약속 장소 고르기(`src/components/PlacePicker.tsx`). 검색 → 결과 고르기 → 이름 고치기를 한 자리에서 합니다.
- **결과 줄:** 이름(16px 600) + 주소(15px ink-soft), 오른쪽에 꺾쇠. 라디오처럼 보이는 원은 붙이지 않습니다. 줄 사이는 rule 1px 선이고, 목록 아래에 서버가 준 출처 문구(12px)를 그대로 둡니다. 다시 고르는 중에는 지금 장소인 줄에 꺾쇠 대신 "지금 장소"를 씁니다.
- **고른 장소:** 초록 노선(6px)이 위에서 내려와 종착역(32px 먹색 원)에서 끝납니다. 이름을 고쳐도 여기에는 검색에서 고른 원래 장소와 주소를 보여줘, 도착을 확인하는 위치가 그대로임을 알립니다.
- **에러:** 상태 색(late)을 빌리지 않고 먹색 600 글자와 먹색 입력칸 테두리로 보여줍니다.

### Group Detail
그룹 상세(`src/pages/GroupDetailPage.tsx`). 일정과 장소 → 회차 → 친구 초대(방장) → 지각 규칙 → 멤버 순서로, 카드 없이 rule 선으로 나눕니다.
- **일정과 장소:** 홈 목록과 같은 문법을 크게 씁니다. 일회성은 노선이 종착역에서 끝나고, 정기는 역을 지나 계속 이어집니다.
- **지각 규칙:** 분 대신 실제 시각과 금액(벌칙은 횟수)을 한 줄에 둡니다.
- **초대 코드:** Barlow 600 28px, 넓은 자간. 이 크기는 초대 코드(표시와 입력)에만 씁니다. 되돌릴 수 없는 "새로 만들기"는 그 자리에서 한 번 더 확인하고, 확인하는 동안 "복사"는 Secondary 로 낮춰 주 버튼을 하나만 둡니다.

### Meeting Detail
회차 상세(`src/pages/MeetingDetailPage.tsx`). 일정과 장소 → 내 상태 → 멤버 현황 → 지각 규칙 순서입니다.
- **멤버 현황:** 맨 위에 인원 요약("도착 2명, 이동 중 1명")을 한 줄로 씁니다. 노선 위에 출발 전 → 이동 중 → 도착 순(같으면 먼저 온 사람이 장소에 가깝게)으로 놓고 약속 장소에서 끝납니다. 결석·빠짐은 오지 않으므로 노선에서 떼어 선 없이 아래에 둡니다.
- **출발·도착 버튼:** 화면 아래에 고정하고 위에 rule 선을 둡니다. 출발 전이면 출발이 Primary, 도착이 Secondary 이고, 이동 중이거나 지각이면 도착 하나만 Primary 로 둡니다. 결과와 에러는 버튼 바로 위에 먹색 600 글자로 보여줍니다. 열리기 전에는 버튼 대신 누를 수 있는 시각을 씁니다. 버튼 위에는 다음 경계("19:05부터 지각이에요.")를 늘 두고, 에러가 있으면 도움말을 숨깁니다. 처리 중인 버튼은 흐리게 하지 않습니다.
- **기준 시각:** 상태를 언제 받았는지("18:40 기준")를 새로고침 옆에 늘 보여줍니다. 실시간으로 받는 동안은 "실시간 연결됨"으로 바꾸고, 다시 연결이 거듭 실패할 때만 인원 요약 위에 먹색 600 글자로 알립니다.

### Join Group
초대 코드로 참여(`src/pages/JoinGroupPage.tsx`). 할 일이 하나뿐인 화면이라 입력칸, 규칙 안내, 버튼만 둡니다.
- **코드 입력칸:** 그룹 상세의 초대 코드와 같은 Barlow 600 28px, 넓은 자간, 높이 64px. 방장이 보는 모양 그대로 입력합니다.
- **버튼 위치:** 화면 아래가 아니라 안내 바로 아래에 둡니다. 키보드가 올라와도 가리지 않게 하려는 것입니다.

### Route Line (Signature)
약속까지의 이동을 세로 지하철 노선으로 그립니다. 이후 회차 화면도 같은 노선으로 멤버를 그립니다.
- **노선:** line 초록 10px 막대, 끝이 둥글고 첫 역 중심에서 종착역까지 이어집니다. 목록(`ol`)으로 마크업하고 노선 전체에 `aria-label` 을 답니다.
- **역 (READY / ARRIVED / LATE):** 흰 속 + 5px 테. 출발 전 ready 회색, 도착 arrived 초록, 지각·결석 late 빨강.
- **이동 중 점 (MOVING):** 역이 아니라 두 역 사이 선분 가운데에 놓입니다(행 위아래 간격을 줄여 앉힘). 속이 찬 moving 파랑 16px, 흰 4px 테와 20% 번짐 고리. 위에 겹친 층만 2.4초 주기로 번집니다(`cubic-bezier(0.16, 1, 0.3, 1)`, 무한 반복, `prefers-reduced-motion` 이면 멈춤).
- **종착역:** 먹색 6px 테의 32px 원. 이름은 16px 700, 상태 자리에 "약속"과 시각.
- **오른쪽 글자:** 이름(15px 600, 넘치면 말줄임)과 상태 문구 + 시각. 상태 문구 색은 출발 전 ink-soft, 이동 중 moving, 도착 line-ink, 지각 late, 종착역 ink-soft.
- **지각했지만 오는 중:** 이동 중과 같은 16px 점을 late 빨강으로. 움직임은 없습니다. 글자는 "지각, 이동 중", 출발하지 않았으면 역 모양과 "지각, 출발 전"입니다. 출발 시각이 있는지로만 나눕니다.
- **빠짐 (EXCUSED):** ready 회색 3px 점선 테의 24px 원 + "빠짐" 글자.
- **촘촘한 노선 (`dense`):** 멤버가 많은 회차 화면에서 역 사이를 20px 로 줄이고, 출발 시각을 이름 아래 14px 로 둡니다. 내 줄에는 이름 옆에 "나"를 붙입니다.

## Do's and Don'ts

### Do:
- **Do** 멤버 상태를 그릴 때 Route Line 을 씁니다. 상태 = 노선 위 위치(출발 전 역 → 이동 중 점 → 종착역 도착).
- **Do** 상태마다 글자 문구를 함께 둡니다(The Three Layers Rule).
- **Do** 시각은 Barlow 600 고정폭 숫자로 상태 문구 옆에 둡니다.
- **Do** 자주 누르는 동작은 화면 아래 엄지 영역에, 최소 48px(로그인은 52px) 높이로 둡니다.
- **Do** 초록 글자는 line-ink(#00703a)로 씁니다.
- **Do** 예시 데이터에는 "예시" 칩을 달아 실제 데이터와 구분합니다.
- **Do** 움직임은 `motion-safe` 안에서만, 정적인 상태로도 뜻이 통하게 만듭니다.

### Don't:
- **Don't** 상태 색(moving·late·ready·arrived)을 장식이나 강조에 빌려 쓰지 않습니다.
- **Don't** 버튼·카드·칩에 그림자를 주지 않습니다. 깊이는 paper/wash 두 단과 rule 선으로 냅니다.
- **Don't** 한글 제목·본문을 Barlow로 지정하지 않습니다.
- **Don't** 카카오 노랑·Google 테두리 색을 소셜 로그인 버튼 밖에서 쓰지 않고, 공식 로고·심볼의 색과 모양을 바꾸지 않습니다.
- **Don't** 12px 외의 버튼 모서리를 새로 만들지 않습니다.
- **Don't** 이동 중 맥박 외의 반복 애니메이션을 추가하지 않습니다.
