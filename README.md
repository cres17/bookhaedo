<p align="center">
  <img src="frontend/public/bookhaedo-crystal.png" alt="Book해도. 로고" width="160">
</p>

<h1 align="center">Book해도.</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Vue%203-4FC08D?style=flat&amp;logoColor=black&amp;logo=vuedotjs" alt="Vue 3" height="20">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&amp;logoColor=white&amp;logo=typescript" alt="TypeScript" height="20">
  <img src="https://img.shields.io/badge/Google%20Maps-4285F4?style=flat&amp;logoColor=white&amp;logo=googlemaps" alt="Google Maps" height="20">
  <img src="https://img.shields.io/badge/Node.js-5FA04E?style=flat&amp;logoColor=white&amp;logo=nodedotjs" alt="Node.js" height="20">
  <br>
  <img src="https://img.shields.io/badge/Express%205-0A0A0A?style=flat&amp;logoColor=white&amp;logo=express" alt="Express 5" height="20">
  <img src="https://img.shields.io/badge/LangGraph.js-7FC8FF?style=flat&amp;logoColor=black&amp;logo=langgraph" alt="LangGraph.js" height="20">
  <img src="https://img.shields.io/badge/PostgreSQL%2017-4169E1?style=flat&amp;logoColor=white&amp;logo=postgresql" alt="PostgreSQL 17" height="20">
  <br>
  <img src="https://img.shields.io/badge/PostGIS-336791?style=flat&amp;logoColor=white" alt="PostGIS" height="20">
  <img src="https://img.shields.io/badge/Valhalla-1F7A5C?style=flat&amp;logoColor=white" alt="Valhalla" height="20">
  <img src="https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat&amp;logoColor=white&amp;logo=githubactions" alt="GitHub Actions" height="20">
</p>

홋카이도 여행 일정을 동행자와 함께 짜는 웹 서비스입니다. 장소와 이동 경로, 날씨를 한 화면에 모으고, 날씨가 나쁜 날에는 가까운 실내 장소로 바꿨을 때 이동 시간이 어떻게 달라지는지 먼저 보여 줍니다.

2026년 SKALA 4기에서 둘이 만들었고, 저는 이동 경로 계산과 날씨 기반 일정 추천을 맡았습니다.

[화면](#화면) · [아키텍처](#아키텍처) · [문제 해결](#문제-해결) · [실행](#실행) · [자세한 설명](docs/how-it-works.md)

## 화면

<p align="center">
  <img src="docs/readme/screens/planner.webp" width="100%" alt="플래너. 나흘 일정이 날짜별 시간표에 색으로 나뉘어 있고, 위쪽에 준비, 지출, 초대, 채팅이 모여 있다">
</p>

<p align="center">
  <img src="docs/readme/screens/weather.webp" width="49%" alt="눈이 오면 실내로. 모에레누마 공원 대신 갈 실내 장소와, 바꿨을 때 이동 시간이 66분에서 19분으로 줄어드는 비교">
  <img src="docs/readme/screens/course.webp" width="49%" alt="하루 코스를 다시 짜 줌. 날씨 맞춤 실내 코스와 가까운 곳 중심 코스">
</p>
<p align="center">
  <img src="docs/readme/screens/route.webp" width="49%" alt="이동 시간까지 이어지는 하루. 장소 사이의 거리와 시간, 자동차와 도보와 자전거 비교">
  <img src="docs/readme/screens/expense.webp" width="49%" alt="같이 쓴 돈은 바로 정산. 함께 쓴 돈 138,000엔과 내 몫, 주고받을 금액">
</p>
<p align="center">
  <img src="docs/readme/screens/together.webp" width="49%" alt="준비도 대화도 한곳에서. 준비물 목록과 동행자 채팅">
  <img src="docs/readme/screens/explore.webp" width="49%" alt="지역부터 둘러보기. 오타루 소개 카드와 홋카이도 지도">
</p>

화면 속 여행과 날씨, 이동 시간, 지출은 예시입니다.

## 아키텍처

<p align="center">
  <img src="docs/readme/architecture.png" width="1120" alt="Book해도. 아키텍처. Vue 3 브라우저가 expectedRevision을 담아 Express 5 서버에 저장을 요청하고, 버전이 다르면 409를 받는다. 서버의 날씨 대안 추천과 LangGraph.js 관광 추천은 ProviderCache를 거쳐 Open-Meteo, Valhalla, Google에 묻는다. 일정과 장소는 PostgreSQL 17과 PostGIS에 있다. 번호 1은 날씨 대안, 2는 외부 API 호출 줄이기, 3은 동시 수정, 4는 목록 쿼리.">
</p>

도보, 자동차, 자전거 경로는 Valhalla가 계산하고 대중교통만 Google에 묻습니다. 관광 추천에 쓰는 LangGraph.js는 LLM을 부르지 않습니다. 후보 검색, 날씨 확인, 경로 비교, 출처 재확인을 정해진 순서로 잇는 데만 씁니다.

<p align="center">
  <img src="docs/readme/flow.png" width="1120" alt="눈이 오면 일정이 바뀌기까지. Open-Meteo의 10일 예보를 캐시하고, adverseWeather 조건에 걸리면 PostGIS로 20km 안의 실내 장소를 최대 3곳 찾는다. 앞뒤 구간만 Valhalla로 다시 계산해 비교하고, 고르면 버전을 확인한 뒤 PostgreSQL에 저장한다.">
</p>

| 위치 | 내용 |
|---|---|
| [`frontend/src/`](frontend/src) | Vue 3 화면과 저장 복구 |
| [`server/`](server) | API, 추천, 캐시, 트랜잭션 |
| [`shared/`](shared) | 화면과 서버가 함께 쓰는 날씨 기준 |
| [`scripts/`](scripts) | 홋카이도 장소 데이터 준비 |

## 문제 해결

<p align="center">
  <img src="docs/readme/story.png" width="1120" alt="01 왜 생긴 문제인가: 지도, 날씨, 일정이 여러 앱에 흩어져 있음. 02 풀어야 했던 문제: 외부 API에 기대는 만큼 느리고, 비싸고, 자주 겹침. 03 어떻게 풀었나: 악천후를 규칙으로 판정하고 대안을 검색, 요청 단위를 바꾸고 진행 중인 요청을 공유, 버전 번호로 동시 수정을 막음, 인덱스를 타도록 목록 쿼리를 다시 씀. 04 측정한 결과: 예보 호출 3회에서 1회, 경로 호출 9회에서 5회, 다시 여는 시간 3.3초에서 0.9초, 목록 쿼리 69.5밀리초에서 0.42밀리초.">
</p>

### 1. 일본 날씨가 404로 돌아왔습니다

처음 붙인 Google Weather는 일본 좌표를 넣으면 404를 돌려줬습니다. 당시에는 일본의 일별 예보를 지원하지 않는 것으로 확인돼 Open-Meteo로 바꿨습니다.

그다음은 무엇을 나쁜 날씨로 볼지였습니다. 화면과 서버가 다르게 판단하지 않도록 기준을 [`weather-policy.ts`](shared/weather-policy.ts) 함수 하나에 두고 양쪽에서 같이 씁니다.

```ts
export function adverseWeather(w: any): boolean {
  return (
    w?.available === true &&
    (['비', '눈', '이슬비', '뇌우'].includes(w.description) ||
      w.precipitationMm >= 5 ||
      w.snowfallCm >= 1 ||
      w.precipitationProbability >= 70 ||
      w.windSpeedKmh >= 40)
  );
}
```

조건에 걸리면 PostGIS `ST_DWithin`으로 20km 안의 장소를 찾습니다. 실내라는 근거(OSM `indoor=yes`, 박물관·미술관·수족관 분류)가 있는 곳만 남기고, 앞뒤 장소와의 경로를 비교해 최대 3곳을 보여 줍니다. 기상특보가 아니라 이 서비스가 정한 기준입니다.

### 2. 같은 것을 여러 번 묻고 있었습니다

배포하고 약 15명이 쓰는 동안 서버 기록을 보니, 오늘·내일·모레 날씨를 볼 때마다 똑같은 10일 예보를 세 번 받고 있었습니다. 일정 순서를 하나만 바꿔도 모든 구간의 경로를 다시 계산했습니다.

캐시의 단위를 바꿨습니다. 날씨는 날짜를 키에서 빼고 좌표별로 저장한 뒤 날짜만 꺼내 씁니다. 경로는 일정 전체가 아니라 구간마다 저장해, 가운데 장소를 바꾸면 양옆 두 구간만 다시 묻습니다. 같은 요청이 동시에 들어오면 진행 중인 Promise 하나를 함께 기다립니다.

```ts
const pending = deduplicate ? this.pending.get(key) : undefined;
if (pending) {
  this.stats.joined++;
  return structuredClone(await pending);
}
```

| 실제 API로 잰 상황 | 호출 | 걸린 시간 |
|---|---|---|
| 같은 좌표의 사흘 치 예보 | 3회 → 1회 | 1,604ms → 985ms |
| 장소 4곳의 경로를 열고, 다시 열고, 하나 바꾸기 | 9회 → 5회 | 9,058ms → 4,652ms |
| 브라우저에서 같은 일정 다시 열기 | | 3,295ms → 896ms |

로컬에서 3번씩 잰 중앙값입니다. 처음 여는 시간은 약 3초로 그대로입니다. 측정 조건은 [API 호출 기록](docs/weather-provider-and-performance.md)과 [브라우저 기록](docs/browser-performance.md)에 있습니다. 구현은 [`provider-cache.ts`](server/provider-cache.ts)입니다.

### 3. 둘이 동시에 고칠 때

동행자와 함께 쓰는 일정이라, 한 사람이 추천을 보는 사이 다른 사람이 순서를 바꿀 수 있습니다. 하루 일정마다 `revision`을 두고, 저장할 때 화면이 알고 있던 번호를 함께 보냅니다. 서버는 행을 잠근 뒤 번호를 비교하고, 다르면 저장하지 않고 409를 돌려줍니다.

```ts
const day = await db.query(
  'SELECT id,revision FROM planner.trip_day WHERE trip_id=$1 AND visit_date=$2 FOR UPDATE',
  [req.params.id, date],
);
if (!requireRevision(req.body, day.rows[0].revision, res)) { /* 409 STALE_ITINERARY */ }
```

저장은 됐는데 응답만 끊기는 경우도 있습니다. 이때 같은 요청을 자동으로 다시 보내면 두 번 반영될 수 있어서, 일정을 다시 읽어 저장됐는지 먼저 확인합니다([`write-recovery.ts`](frontend/src/write-recovery.ts)). 확인한 상황 목록은 [동시 수정 시나리오](docs/concurrency-scenarios.md)에 있습니다.

### 4. 여행이 늘수록 느려지는 목록

내 여행과 초대받은 여행을 함께 보여 주는 쿼리가 `OR EXISTS` 때문에 인덱스를 쓰지 못하고 여행 테이블 전체를 읽고 있었습니다. 두 조건을 따로 찾아 합치도록 다시 썼습니다. 새 인덱스는 만들지 않았습니다.

```sql
FROM (SELECT id FROM planner.trip WHERE user_id=$1
      UNION SELECT trip_id FROM planner.trip_member WHERE user_id=$1) mine
JOIN planner.trip t ON t.id=mine.id
```

| | 실행 시간 p50 | shared buffers |
|---|---|---|
| 기존 | 69.5ms | 1,875 |
| 변경 | 0.42ms | 50 |

여행 5만 건을 넣은 합성 데이터에서 `EXPLAIN ANALYZE`로 잰 값이며 운영 트래픽의 결과는 아닙니다. 실행 계획은 [쿼리 기록](docs/query-plans.md)에 있습니다.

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

[API 명세](docs/openapi-rest.json)와 [데이터 모델](docs/erd.dbml)도 함께 두었습니다.
