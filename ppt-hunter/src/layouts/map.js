// layouts/map.js — 지도 대분류 (G 지도 신설). 의존성 0·블록맵 방식(실제 지리 좌표 아님 — 타일/블록 추상화).
// 규약(합의): 시도명 라벨은 SVG <text> 골격(짧은 고정 텍스트 — 원칙① card는 가변 항목 전담),
//   거점·권역 항목은 공통 card()(원칙①). areaPx 명목치 + flex/뷰박스 균등. 폰트 11px+, onColor, lineOpts.
// 6 draw: tile(시도 타일맵)·heat(히트맵 농도)·bubble(거점 버블)·pin(핀 마커)·region(권역 카드)·flow(중앙→권역 확산).
import { S } from '../state.js';
import { card } from '../card.js';
import { tint, series, onColor, accentInk } from '../colors.js';
import { regionVals } from '../dummy.js';
import { svg, fo, connectV } from '../svg.js';
import { areaPx, bodyBox, lineOpts } from '../layout-core.js';

// 17개 시도 타일맵 좌표 — 실제 지리 위치를 7열×7행 격자에 근사(수도권 상단, 영·호남 하단, 제주 최하단).
// 블록맵: 정밀 외곽선 대신 같은 크기 타일로 시도를 배치(지하철 노선도식 단순화). col/row는 0-기준.
const KR_TILES = [
  { name: '서울', col: 2, row: 1 }, { name: '인천', col: 1, row: 1 }, { name: '경기', col: 2, row: 0 },
  { name: '강원', col: 4, row: 0 }, { name: '충북', col: 3, row: 2 }, { name: '충남', col: 2, row: 2 },
  { name: '대전', col: 3, row: 3 }, { name: '세종', col: 2, row: 3 }, { name: '경북', col: 4, row: 2 },
  { name: '대구', col: 4, row: 3 }, { name: '울산', col: 5, row: 4 }, { name: '부산', col: 5, row: 5 },
  { name: '경남', col: 4, row: 5 }, { name: '전북', col: 2, row: 4 }, { name: '전남', col: 2, row: 6 },
  { name: '광주', col: 1, row: 5 }, { name: '제주', col: 1, row: 7 },
];
const COLS = 6, ROWS = 8;

// 타일 라벨 폰트 — 뷰박스 좌표계. svg가 width:100%로 stage에 축소 렌더되므로(meet) 실제 px는
// viewBox fs × 렌더배율(<1)이라 작아진다. 게이트(SVG text도 11px 검사)·룰북 R3 충족 위해 하한을 높게.
// 실측: 하한 13 → 렌더 10.1px(FAIL). 배율 ≈0.78 역산해 하한 20으로 잡으면 ≥11px 보장.
function tileFs(side) {
  return Math.max(20, Math.min(side * 0.34, 28));
}

// ── 공통: 타일 격자 SVG (tile/heat 공유). shade(i)=타일 채움색, n=강조(진하게) 상위 개수 ──
function tileGridSvg(A, shadeOf, opts = {}) {
  const pad = 6;
  const side = Math.min((A.w - pad * 2) / COLS, (A.h - pad * 2) / ROWS);
  const gap = side * 0.08;
  const gw = COLS * side, gh = ROWS * side;
  const ox = (A.w - gw) / 2, oy = (A.h - gh) / 2;          // 격자 중앙 정렬
  const fs = tileFs(side);
  let inner = '';
  KR_TILES.forEach((t, k) => {
    const x = ox + t.col * side, y = oy + t.row * side;
    const fill = shadeOf(k, t);
    const ink = onColor(fill);
    inner += `<rect x="${(x + gap / 2).toFixed(1)}" y="${(y + gap / 2).toFixed(1)}" width="${(side - gap).toFixed(1)}" height="${(side - gap).toFixed(1)}" rx="${(side * 0.12).toFixed(1)}" fill="${fill}"/>`;
    inner += `<text x="${(x + side / 2).toFixed(1)}" y="${(y + side / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${fs.toFixed(1)}" font-weight="800" fill="${ink}">${t.name}</text>`;
    if (opts.showVal) {
      const v = opts.showVal(k);
      inner += `<text x="${(x + side / 2).toFixed(1)}" y="${(y + side / 2 + fs * 0.92).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${(fs * 0.72).toFixed(1)}" font-weight="700" fill="${ink}">${v}</text>`;
    }
  });
  return svg(A.w, A.h, inner, 'height:100%');
}

// ── 1. 타일맵: 17시도 동일 타일. 상위 count개만 포인트색, 나머지 연한 중립 → 강조 지역 부각 ──
function drawTile() {
  const n = S.count, a = S.accent, A = areaPx();
  const muted = tint(a, 0.82);
  const cols = series(a, Math.max(2, n));
  const shadeOf = k => (k < n ? cols[k] : muted);
  return `<div style="${bodyBox()};display:flex;align-items:stretch"><div data-node style="flex:1;min-width:0;display:flex">${tileGridSvg(A, shadeOf)}</div></div>`;
}

// ── 2. 히트맵: 17시도 전체에 값 농도. regionVals를 0~1 정규화해 accent 농담으로. 값 라벨 동반 ──
function drawHeat() {
  const a = S.accent, A = areaPx();
  const vals = regionVals(17);
  const max = Math.max(...vals);
  // 농도: 0.86(연)~ -0.05(진) 사이를 값 비율로. 진할수록 큰 값.
  const shadeOf = k => tint(a, 0.86 - (vals[k] / max) * 0.91);
  const grid = tileGridSvg(A, shadeOf, { showVal: k => vals[k] });
  return `<div style="${bodyBox()};display:flex;align-items:stretch"><div data-node style="flex:1;min-width:0;display:flex">${grid}</div></div>`;
}

// ── 3. 거점 버블: 타일 격자 위 상위 count개 시도에 값 비례 원 + 시도명. 나머지 시도는 연한 베이스 타일 ──
function drawBubble() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = regionVals(n);
  const max = Math.max(...vals);
  const pad = 6;
  const side = Math.min((A.w - pad * 2) / COLS, (A.h - pad * 2) / ROWS);
  const gw = COLS * side, gh = ROWS * side;
  const ox = (A.w - gw) / 2, oy = (A.h - gh) / 2;
  const base = tint(a, 0.9);
  let inner = '';
  // 베이스: 전체 시도 연한 타일(맥락 유지)
  KR_TILES.forEach(t => {
    const x = ox + t.col * side, y = oy + t.row * side, g = side * 0.08;
    inner += `<rect x="${(x + g / 2).toFixed(1)}" y="${(y + g / 2).toFixed(1)}" width="${(side - g).toFixed(1)}" height="${(side - g).toFixed(1)}" rx="${(side * 0.12).toFixed(1)}" fill="${base}"/>`;
  });
  // 버블: 상위 n 시도 중심에 값 비례 원 + 라벨(원 위 onColor)
  // 값 대비를 위해 큰 값은 타일 거의 가득(0.48), 작은 값도 라벨이 들어갈 최소 반경(0.26) 보장.
  const rMax = side * 0.48, rMin = side * 0.26;
  for (let k = 0; k < n && k < KR_TILES.length; k++) {
    const t = KR_TILES[k];
    const cx = ox + t.col * side + side / 2, cy = oy + t.row * side + side / 2;
    const r = rMin + (vals[k] / max) * (rMax - rMin);
    const ink = onColor(a);
    inner += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${a}" fill-opacity="0.92"/>`;
    inner += `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${Math.max(13, side * 0.26).toFixed(1)}" font-weight="800" fill="${ink}">${t.name}</text>`;
  }
  return `<div style="${bodyBox()};display:flex;align-items:stretch"><div data-node style="flex:1;min-width:0;display:flex">${svg(A.w, A.h, inner, 'height:100%')}</div></div>`;
}

// ── 4. 핀 마커: 좌측 블록맵(상위 시도에 핀) + 우측 공통 card 목록(거점 설명). 핀↔card 색칩 번호 일치 ──
function drawPin() {
  const n = S.count, a = S.accent, A = areaPx();
  const mapW = A.w * 0.5;
  const pad = 6;
  const side = Math.min((mapW - pad * 2) / COLS, (A.h - pad * 2) / ROWS);
  const gw = COLS * side, gh = ROWS * side;
  const ox = (mapW - gw) / 2, oy = (A.h - gh) / 2;
  const base = tint(a, 0.9);
  let inner = '';
  KR_TILES.forEach(t => {
    const x = ox + t.col * side, y = oy + t.row * side, g = side * 0.08;
    inner += `<rect x="${(x + g / 2).toFixed(1)}" y="${(y + g / 2).toFixed(1)}" width="${(side - g).toFixed(1)}" height="${(side - g).toFixed(1)}" rx="${(side * 0.12).toFixed(1)}" fill="${base}"/>`;
  });
  // 핀: 물방울 모양 + 번호. 상위 n 시도.
  const pinR = Math.max(9, side * 0.3);
  for (let k = 0; k < n && k < KR_TILES.length; k++) {
    const t = KR_TILES[k];
    const cx = ox + t.col * side + side / 2, cy = oy + t.row * side + side * 0.42;
    const tipY = cy + pinR * 1.9;
    const ink = onColor(a);
    inner += `<path d="M${cx.toFixed(1)} ${tipY.toFixed(1)} C${(cx - pinR).toFixed(1)} ${(cy + pinR * 0.4).toFixed(1)} ${(cx - pinR).toFixed(1)} ${(cy - pinR * 0.7).toFixed(1)} ${cx.toFixed(1)} ${(cy - pinR * 0.7).toFixed(1)} C${(cx + pinR).toFixed(1)} ${(cy - pinR * 0.7).toFixed(1)} ${(cx + pinR).toFixed(1)} ${(cy + pinR * 0.4).toFixed(1)} ${cx.toFixed(1)} ${tipY.toFixed(1)} Z" fill="${a}"/>`;
    inner += `<circle cx="${cx.toFixed(1)}" cy="${(cy - pinR * 0.05).toFixed(1)}" r="${(pinR * 0.42).toFixed(1)}" fill="#fff"/>`;
    inner += `<text x="${cx.toFixed(1)}" y="${(cy - pinR * 0.05).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${Math.max(11, pinR * 0.56).toFixed(1)}" font-weight="900" fill="${accentInk(a)}">${k + 1}</text>`;
  }
  const map = `<div data-node style="flex:0 0 ${mapW.toFixed(0)}px;display:flex;min-width:0">${svg(mapW, A.h, inner, 'height:100%')}</div>`;
  // 우측: 번호칩 + 공통 card(거점 설명). 지도는 미디어 무의미 → noMedia.
  const cols = series(a, Math.max(2, n));
  const listW = A.w - mapW;
  const rowH = Math.max(40, A.h / n - 8);
  const rows = [...Array(n).keys()].map(i => {
    const chipBg = cols[i % cols.length];
    const chip = `<div style="flex:0 0 24px;height:24px;border-radius:50%;background:${a};color:${onColor(a)};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px">${i + 1}</div>`;
    return `<div data-node style="flex:1 1 0;display:flex;align-items:center;gap:10px;min-height:0;overflow:hidden">${chip}<div style="flex:1;min-width:0;display:flex;min-height:0">${card(i, { bare: true, noMedia: true, extra: 'flex:1', cellW: listW - 40, cellH: rowH })}</div></div>`;
  }).join('');
  const list = `<div style="flex:1;display:flex;flex-direction:column;gap:8px;justify-content:center;min-width:0;min-height:0;padding-left:18px">${rows}</div>`;
  return `<div style="${bodyBox()};display:flex;align-items:stretch;gap:0">${map}${list}</div>`;
}

// ── 5. 권역 카드: 전국을 count개 권역으로 묶어 카드 그리드. 각 권역 = 색 헤더(권역명=card 키워드) + 설명 ──
//   타일맵 추상화의 '묶음' 버전 — 시도 17개를 권역으로 집계해 보여줄 때. 항목=권역(card 공통).
function drawRegion() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = regionVals(n);
  const max = Math.max(...vals);
  const cols = series(a, Math.max(2, n));
  // 그리드: 한 줄 최대 4
  const perRow = n <= 4 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const gap = 12;
  const cellW = A.w / perRow - gap, cellH = A.h / rows - (rows > 1 ? gap : 0);
  const cells = [...Array(n).keys()].map(i => {
    const c = cols[i % cols.length];
    const ink = onColor(c);
    // 권역 헤더: 값 막대(점유 비율 시각화) — 골격 소관. 권역명+설명 = card(bare, noMedia).
    const bar = `<div style="flex:0 0 auto;display:flex;align-items:center;gap:8px"><div style="flex:1;height:7px;border-radius:4px;background:${tint(a, 0.85)};overflow:hidden"><div style="width:${(vals[i] / max * 100).toFixed(0)}%;height:100%;background:${a}"></div></div><span style="flex:0 0 auto;font-weight:800;font-size:13px;color:${accentInk(a)}">${vals[i]}</span></div>`;
    const body = card(i, { bare: true, noMedia: true, extra: 'flex:1 1 0;min-height:0;width:100%', cellW: cellW - 28, cellH: Math.max(30, cellH - 60) });
    return `<div data-node style="min-width:0;min-height:0;background:${tint(a, 0.93)};border:1px solid ${tint(a, 0.7)};border-radius:12px;border-left:5px solid ${c};padding:14px;display:flex;flex-direction:column;gap:10px;overflow:hidden">${bar}${body}</div>`;
  }).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${perRow},1fr);grid-auto-rows:1fr;gap:${gap}px;align-content:center">${cells}</div>`;
}

// ── 6. 확산 흐름: 상단 중앙 본사 허브 → 직각 분기선(connectV) → 하단 권역 card들. 전국 확산 도식 ──
function drawFlow() {
  const n = S.count, a = S.accent, A = areaPx();
  const lo = lineOpts({ minW: 1 });
  const HUB_H = 52, BAND = 44, GAP = 10;
  const rowH = Math.max(56, A.h - HUB_H - BAND);
  // 본사 허브(알약) — 골격 소관, 라벨 클릭 수정(data-node). relation funnel과 동일 규약.
  const hub = `<div style="flex:0 0 ${HUB_H}px;display:flex;align-items:center;justify-content:center">
      <div data-node contenteditable="true" style="width:42%;height:100%;border-radius:${HUB_H}px;background:${a};color:${onColor(a)};display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:15px;padding:6px 20px;overflow:hidden">본사 거점</div>
    </div>`;
  // 분기 밴드: 허브(위중앙) → 권역 card 중앙들. preserveAspectRatio none — 명목폭 비율 좌표.
  const W = Math.max(200, Math.round(A.w));
  const cw = (W - (n - 1) * GAP) / n;
  const cxs = [...Array(n).keys()].map(k => k * (cw + GAP) + cw / 2);
  const band = `<div style="flex:0 0 ${BAND}px;display:flex">${svg(W, BAND, connectV(W / 2, 0, cxs, BAND, lo), 'width:100%;height:100%', 'none')}</div>`;
  // 하단 권역 card들(공통). noMedia.
  const row = `<div style="flex:1 1 0;display:flex;gap:${GAP}px;min-height:0">${[...Array(n).keys()].map(i =>
    card(i, { extra: 'flex:1 1 0;min-width:0;min-height:0', cellW: A.w / n - GAP, cellH: rowH, noMedia: true, bare: false })).join('')}</div>`;
  return `<div style="${bodyBox()};display:flex;flex-direction:column;min-height:0">${hub}${band}${row}</div>`;
}

export const layouts = {
  'mp-tile': drawTile, 'mp-heat': drawHeat, 'mp-bubble': drawBubble,
  'mp-pin': drawPin, 'mp-region': drawRegion, 'mp-flow': drawFlow,
};
