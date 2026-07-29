// colors.js — 포인트색 1개 → 팔레트 자동 생성 (지령서 5절, 원칙: 색 하나만 주면 됨)

// hex 색을 a만큼 밝게(a>0) 또는 어둡게(a<0) 조정
// a>0: 흰색 쪽으로 a 비율만큼 섞음 (연한 배경/톤)
// a<0: 검정 쪽으로 |a| 비율만큼 (진한 글자색)
export function tint(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (a > 0) { r += (255 - r) * a; g += (255 - g) * a; b += (255 - b) * a; }
  else { r *= (1 + a); g *= (1 + a); b *= (1 + a); }
  return '#' + [r, g, b]
    .map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'))
    .join('');
}

// 수치형(도넛·누적막대·트리맵 등) 조각 N개의 색 — 같은 계열 명도 변주(hue 회전 안 함, 의뢰인 결정).
// 진한 쪽(-0.12)부터 연한 쪽(0.58)까지 분포해 조각이 구분되면서 한 톤으로 묶인다.
export function series(accent, n) {
  if (n <= 1) return [accent];
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = -0.12 + (i / (n - 1)) * 0.70;
    out.push(tint(accent, t));
  }
  return out;
}

// 상대 명도 0~1 (WCAG). 색칠된 도형 위 글자색 자동 선택용 — 0.35↑(흰 글자 대비 3:1 미달)이면 어두운 글자.
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

// 색칠된 면 위 글자색 자동 — 밝은 액센트(마키나 라임 등)에서 흰 글자가 안 보이는 결함 방지.
// "라임 위 글씨는 어두운색" (designs/makinarocks·navy-lime 운영 규칙의 일반화)
export function onColor(c) {
  return luminance(c) > 0.3 ? tint(c, -0.62) : '#fff';
}

// 흰/밝은 캔버스 위 "액센트색 글자" 자동 — 어두운 액센트는 원색 그대로, 밝은 액센트는 어둡게.
// 임계 0.18: 코발트·라벤더·버밀리언 등 "중간 밝기"(lum 0.2~0.3) 액센트가 연틴트 배경 위에서
//   대비 3:1 미달(원색 유지 시 2.6:1)하는 결함 방지. 더 어두운 액센트(네이비·마젠타·와인)는 원색 유지.
export function accentInk(a) {
  return luminance(a) > 0.18 ? tint(a, -0.45) : a;
}

// 포인트색에서 자주 쓰는 톤들을 한 번에 — 형태 코드가 직접 tint를 부르는 대신 의미 이름으로 쓰게
export function palette(accent) {
  return {
    accent,
    bgSoft: tint(accent, 0.88),  // 칸 연한 배경
    bgMid: tint(accent, 0.5),    // 중간 톤
    border: tint(accent, 0.6),   // 칸 테두리
    inkStrong: tint(accent, -0.35), // 진한 글자색
    iconBg: tint(accent, 0.82),  // 아이콘 칩 배경
  };
}

// 대분류 기본 포인트색. 사용자가 색을 직접 고르기 전까지 대분류 전환 시 자동 적용한다.
// "랜덤처럼 보이지만 저장/복원 때 흔들리지 않는" 고정 팔레트로 둔다.
export const CATEGORY_ACCENTS = {
  list: '#4C7EF3',
  clist: '#7A43D1',
  process: '#F5871F',
  cproc: '#F0B429',
  compare: '#2B8A7E',
  swot: '#D9485F',
  relation: '#1FA8B8',
  contrast: '#E0322C',
  pyramid: '#8A63D2',
  tree: '#2F9E44',
  timeline: '#2F80ED',
  timelinev: '#6C5CE7',
  cycle: '#00A86B',
  stat: '#E8590C',
  graph: '#00704A',
  table: '#5C677D',
  parts: '#9B6A3D',
};

export function categoryAccent(cat, fallback = '#00704A') {
  return CATEGORY_ACCENTS[cat] || fallback;
}
