<p align="center">
  <img src="docs/readme/cover.png" width="1120" alt="Book해도. 날씨가 바뀌면 대안 일정을 제안하는 홋카이도 여행 계획 서비스. 2026년 SKALA 4기, 2인 프로젝트, 맡은 역할은 이동 경로 계산과 날씨 기반 일정 추천.">
</p>

홋카이도 여행을 직접 계획하다가 만들었습니다. 지도, 날씨, 일정이 전부 다른 앱에 있었고, 눈이 오면 야외 일정은 그날 다시 짜야 했습니다.

Book해도는 이 셋을 한 화면에 모읍니다. 날씨가 나쁜 날에는 근처 실내 장소를 찾아 주고, 바꾸면 이동 시간이 얼마나 달라지는지 먼저 보여 줍니다. SKALA 4기에서 둘이 만들었고, 저는 이동 경로 계산과 날씨 기반 추천을 맡았습니다.

## 무엇을 풀었나

<p align="center">
  <img src="docs/readme/story.png" width="1120" alt="01 왜 생긴 문제인가: 지도, 날씨, 일정이 여러 앱에 흩어져 있음. 02 풀어야 했던 문제: 날씨가 바뀌면 여행자가 그 자리에서 일정을 다시 짜야 함. 03 어떻게 풀었나: 장소, 경로, 날씨를 한 화면에, 악천후 기준을 정하고 대안을 제안, 기간과 비용 안에서 수단 선택, 날씨 데이터를 바꿔 추천을 동작시킴. 04 운영하며 고친 문제: 예보 조회 3회에서 1회, 경로 조회 9회에서 5회, 같은 일정을 다시 여는 시간 3.3초에서 0.9초.">
</p>

### 처음 고른 날씨로는 추천이 동작하지 않았습니다

처음에는 Google Weather를 붙였는데, 일본 좌표를 넣으면 404가 돌아왔습니다. 당시에는 일본의 날짜별 예보를 받을 수 없어 Open-Meteo로 바꿨습니다.

그다음은 언제를 '나쁜 날씨'로 볼지였습니다. 비나 눈이 오거나, 강수확률이 70%를 넘거나, 바람이 시속 40km를 넘으면 대안을 찾도록 정했습니다. 기상특보가 아니라 이 서비스가 정한 기준입니다.

### 같은 걸 여러 번 묻고 있었습니다

배포하고 약 15명이 쓰는 동안 서버 기록을 보니, 오늘·내일·모레 날씨를 볼 때마다 똑같은 10일 예보를 세 번 받고 있었습니다. 한 번 받아 10분 동안 나눠 쓰게 바꿨습니다. 경로도 바뀌지 않은 구간은 다시 묻지 않습니다.

같은 일정을 다시 여는 시간은 3.3초에서 0.9초로, 순서를 바꾼 뒤 다시 그리는 시간은 3.3초에서 1.5초로 줄었습니다. 처음 여는 시간은 3초 그대로입니다. 로컬 빌드에서 세 번씩 잰 중앙값이고, 재는 방법은 [기록](docs/browser-performance.md)에 남겨 두었습니다.

### 둘이 동시에 고치면

동행자가 있는 서비스라 추천을 보는 사이에 일정이 바뀔 수 있습니다. 저장할 때 일정의 버전을 함께 보내고, 그사이 바뀌었으면 덮어쓰지 않고 바뀐 일정을 다시 보여 줍니다.

## 화면

여행의 모든 날짜가 한 장의 시간표로 보입니다.

<p align="center">
  <img src="docs/readme/screens/planner.webp" width="100%" alt="플래너. 사흘 일정이 날짜별 시간표에 놓여 있다">
</p>

야외 장소가 있는 날에 눈이 오면 가까운 실내 장소를 제안합니다. 고르기 전에 앞뒤 이동이 어떻게 달라지는지 비교할 수 있습니다.

<p align="center">
  <img src="docs/readme/screens/alternatives.webp" width="40%" alt="대안 추천. 모에레누마 공원 대신 갈 수 있는 실내 장소 두 곳">
  <img src="docs/readme/screens/compare.webp" width="52%" alt="변경 미리보기. 바꾸기 전과 후의 거리와 이동 시간을 비교한다">
</p>

첫 화면에는 눈이 내립니다.

<p align="center">
  <img src="docs/readme/screens/landing.webp" width="100%" alt="첫 화면. 홋카이도 지도와 '가고 싶은 곳을 하나의 여행으로'라는 문구">
</p>

화면 속 일정과 날씨, 이동 시간은 예시입니다.

## 어떻게 이어져 있나

<p align="center">
  <img src="docs/readme/flow.png" width="1120" alt="눈이 오면 일정이 바뀌기까지. Open-Meteo에서 예보를 확인하고, 서버가 악천후인지 판단해 20km 안의 실내 장소를 최대 3곳 찾는다. Valhalla로 앞뒤 길을 비교하고, 여행자가 고르면 PostgreSQL에 저장한다.">
</p>

화면은 Vue 3, 서버는 Express, 저장은 PostgreSQL과 PostGIS입니다. 경로는 도보·차량·자전거를 Valhalla가 계산하고 대중교통만 Google에 묻습니다. 경로를 볼 때마다 돈이 드는 문제를 이렇게 줄였습니다.

화면 코드는 [`frontend/src/`](frontend/src), 서버는 [`server/`](server), 장소 데이터를 준비하는 코드는 [`scripts/`](scripts)에 있습니다.

## 실행

Node.js 22.13 이상과 Docker가 필요합니다. `.env`에 브라우저용 Google Maps 키를 먼저 넣어 주세요.

```bash
cp .env.example .env
npm install
npm run db:up
npm run db:init
npm run dev
```

화면은 `localhost:5173`에서 열립니다. 장소를 넣지 않으면 검색 결과가 비어 있습니다. 홋카이도 장소 데이터를 넣는 방법과 Valhalla를 직접 돌리는 방법은 [자세한 설명](docs/how-it-works.md)에 있습니다.

```bash
npm run typecheck && npm run test:ci   # PostgreSQL 필요
npm run test:e2e
```

## 더 볼 것

- [자세한 설명](docs/how-it-works.md): 저장 구조, 추천 순서, 환경 변수, 운영
- [날씨를 바꾼 이유와 호출을 줄인 과정](docs/weather-provider-and-performance.md)
- [동시에 고칠 때 확인한 상황들](docs/concurrency-scenarios.md)
- [API 명세](docs/openapi-rest.json), [데이터 모델](docs/erd.dbml)
