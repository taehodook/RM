// dummy.js — 결정적 더미 수치 생성 (수치형·구조형 형태용).
// 같은 입력이면 같은 출력 → 슬라이더 움직여도 깜빡임/요동 없음(랜덤 안 씀).
// 라벨 텍스트는 content.js(keyword), 숫자는 여기. "키워드 42%" 식으로 결합.

// 고정 시드 가중치를 n개 슬라이스 → 합 100% 비율. 항목수 바뀌면 자동 재분배.
const SEED = [8, 6.5, 5, 4, 3.2, 2.6, 2, 1.6];

export function ratios(n) {
  const w = SEED.slice(0, Math.max(1, n));
  const s = w.reduce((a, b) => a + b, 0);
  const r = w.map(x => Math.round(x / s * 100));
  const diff = 100 - r.reduce((a, b) => a + b, 0); // 반올림 합 보정
  r[0] += diff;
  return r;
}

// 임의 정수값(게이지·막대 높이·간트 기간 등). 결정적.
const VALS = [72, 58, 64, 45, 51, 38, 30, 22];
export function values(n) {
  return VALS.slice(0, Math.max(1, n));
}

// 빅넘버/KPI(F-67·68): 수치+단위. 결정적, 실무 IR 빈출 수치 형태 혼합.
const STATS = [
  { v: '128', u: '%' }, { v: '3.2', u: '배' }, { v: '1.8', u: '만 명' }, { v: '95.2', u: '%' },
  { v: '24', u: '시간' }, { v: 'No.1', u: '' }, { v: '42', u: '%↓' }, { v: '120', u: '억' },
];
export function statVals(n) {
  return STATS.slice(0, Math.max(1, Math.min(8, n)));
}

// 스택컬럼(B-18): 다년 누적 시리즈. years개 컬럼 × n시리즈 값. 성장 추세 내장(마지막 연도 합=100).
const GROWTH = [0.52, 0.66, 0.82, 1];
export function stackSeries(n, years) {
  const y = Math.max(2, Math.min(4, years));
  const base = ratios(n);
  return GROWTH.slice(4 - y).map(g => base.map(b => Math.max(1, Math.round(b * g))));
}

// 그래프 꺾은선/영역(시계열): n개 시점의 우상향 추세값(0~100 정규화). 결정적, 약한 변동 포함.
// IR 자연스러운 성장 곡선 — 단조증가는 아니되 전반 상승. line/area 공유.
const TREND = [22, 35, 30, 48, 56, 52, 68, 80];
export function trendSeries(n) {
  return TREND.slice(0, Math.max(2, Math.min(8, n)));
}

// 피라미드/깔때기 층 폭 비율(위 좁고 아래 넓음) 0.4→1.0
export function levels(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(0.4 + (i / Math.max(1, n - 1)) * 0.6);
  return out;
}

// 워터폴: 첫 칸=시작값(바닥부터), 중간=증감(±), 누적 y 위치까지 계산해 반환.
export function waterfallSteps(n) {
  const deltas = [60, 18, -12, 22, -8, 14, -6, 10].slice(0, Math.max(2, n));
  const steps = [];
  let acc = 0;
  deltas.forEach((d, i) => {
    const y0 = i === 0 ? 0 : acc;
    acc += d;
    steps.push({ i, delta: d, y0, y1: acc, total: i === 0 });
  });
  const max = Math.max(...steps.map(s => Math.max(s.y0, s.y1)), 1);
  return { steps, max };
}

// 지도 권역/거점 수치(G 지도): n개 지역의 결정적 값(매출·점유·인구 등 명목). 0~100 분포.
// 타일맵/히트맵 색농도·버블 크기·핀 라벨에 공유. 큰 값부터(수도권·광역시 우선 직관).
const REGION = [92, 78, 64, 55, 48, 41, 35, 30, 26, 22, 19, 16, 13, 11, 9, 7, 5];
export function regionVals(n) {
  return REGION.slice(0, Math.max(1, Math.min(REGION.length, n)));
}

// 산점도(scatter): n개 점의 결정적 (x, y). x=가로축 지표(예: 영업이익률), y=세로축 지표(예: 매출).
// 상관은 약한 양(우상향)이되 완전 직선은 아님 — 실무 산점 느낌. 0~100 정규화 값(축·라벨은 layout이 스케일).
const SCAT_X = [18, 34, 52, 61, 27, 44, 73, 39, 58, 30];
const SCAT_Y = [22, 46, 63, 55, 31, 40, 82, 50, 70, 36];
export function scatterX(n) { return SCAT_X.slice(0, Math.max(2, Math.min(10, n))); }
export function scatterY(n) { return SCAT_Y.slice(0, Math.max(2, Math.min(10, n))); }

// 자동 균형 트리: n개 노드를 1루트 + 균등 분배(2~3단 자동).
// 반환: { root, children:{id:[childIds]}, depthOf:{id:depth}, nodes:[ids], maxDepth }
export function tree(n) {
  if (n <= 1) return { root: 0, children: { 0: [] }, depthOf: { 0: 0 }, nodes: [0], maxDepth: 0 };
  const children = { 0: [] };
  const depthOf = { 0: 0 };
  const nodes = [0];
  let next = 1;
  // 1차 분기 수 ≈ √(n-1), 최소 2
  const firstLevel = Math.min(n - 1, Math.max(2, Math.round(Math.sqrt(n - 1))));
  const firstKids = [];
  for (let k = 0; k < firstLevel && next < n; k++) {
    children[next] = []; depthOf[next] = 1; children[0].push(next); firstKids.push(next); nodes.push(next); next++;
  }
  // 나머지를 1차 자식들에 라운드로빈 2차 배치
  let p = 0;
  while (next < n) {
    const parent = firstKids[p % firstKids.length];
    children[next] = []; depthOf[next] = 2; children[parent].push(next); nodes.push(next); next++;
    p++;
  }
  const maxDepth = Math.max(...nodes.map(id => depthOf[id]));
  return { root: 0, children, depthOf, nodes, maxDepth };
}
