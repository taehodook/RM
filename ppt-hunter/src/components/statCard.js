// components/statCard.js — 강조수치 전용 고퀄 KPI 카드 (토큰 소비, card() 미사용)
// card() 공통 부품 대신 강조수치에 특화: 라벨 + 큰 수치(단위 분리) + 변화 배지.
// 같은 디자인 토큰(tokens.js)을 먹으므로 다른 컴포넌트와 전체 일관성은 유지된다. (원칙① 개정)
import { space, radius, semantic, surface } from '../tokens.js';
import { keyword, desc } from '../content.js';
import { tint, onColor } from '../colors.js';
import { S } from '../state.js';

// 결정적 더미 변화 라벨 — 인덱스 기반(렌더마다 동일, dummy.js 규약과 동일 정신)
const DELTAS = [
  { t: '전년 대비 +28%p', dir: 'up' },
  { t: '업계 평균 대비',   dir: 'info' },
  { t: '최근 6개월 +40%',  dir: 'up' },
  { t: '목표 대비 달성',   dir: 'info' },
  { t: '전분기 −12%',      dir: 'down' },
  { t: '동종 1위',         dir: 'info' },
];
const PCTS = [0.92, 0.64, 0.78, 0.95, 0.5, 0.71]; // 진행바형 결정적 더미 비율
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 도넛·게이지는 그래픽과 숫자가 같은 상태를 읽는다. 직접 드래그 전에는 결정적 기본값을 쓴다.
export function statPctAt(i) {
  const saved = S.statPcts && S.statPcts[i];
  return clamp(saved != null && Number.isFinite(+saved) ? Math.round(+saved) : Math.round(PCTS[i % PCTS.length] * 100), 1, 100);
}

// PPT 변환에서 stroke-dasharray가 부분 호로 보존되지 않는 문제를 피하려고, 진행 호를 채움 polygon으로 만든다.
// 외곽을 정방향, 내곽을 역방향으로 이어 하나의 편집 가능한 띠 도형이 된다.
function annulusPath(cx, cy, ro, ri, startDeg, endDeg) {
  const span = Math.max(0.5, endDeg - startDeg);
  const steps = Math.max(3, Math.ceil(span / 9));
  const p = (r, d) => {
    const a = d * Math.PI / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  };
  const outer = Array.from({ length: steps + 1 }, (_, k) => p(ro, startDeg + span * k / steps));
  const inner = Array.from({ length: steps + 1 }, (_, k) => p(ri, endDeg - span * k / steps));
  const pts = outer.concat(inner);
  return `M ${pts.join(' L ')} Z`;
}

// 한 장의 강조수치 카드. mode='badge'(변화 배지) | 'bar'(진행바)
export function statCard(i, v, { cellW, cellH, accent, mode = 'badge', align = 'left' }) {
  const s = surface(accent);
  const cardScale = clamp(+S.statCardScale || 1, 0.72, 1);
  const AL = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  const TA = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
  const compact = cellH < 210, micro = cellH < 115;
  const numFs = Math.round(Math.max(22, Math.min(cellW * 0.30, cellH * (compact ? 0.28 : 0.36))) * clamp(+S.statNumScale || 1, 0.55, 1.8));
  const unitFs = Math.round(numFs * 0.48);
  const label = keyword(i, 1, 'stat');
  const descFs = Math.max(11, Math.round((compact ? 11 : 12) * clamp(+S.statDescScale || 1, 0.65, 1.55)));
  const deltaScale = clamp(+S.statDeltaScale || 1, 0.6, 1.6);

  const labelEl = `<div class="kw" data-el="kw" contenteditable="true" style="flex:0 0 auto;max-width:100%;text-align:${TA};font-size:${compact ? 11 : 13}px;font-weight:700;color:#000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${label}</div>`;
  const numEl = `<div data-handle="statNum:corner" data-el="stat" contenteditable="true" style="flex:0 0 auto;display:flex;align-items:baseline;gap:3px;white-space:nowrap;min-width:0">`
    + `<span contenteditable="true" style="flex:0 0 auto;font-weight:800;font-size:${numFs}px;line-height:1;color:${s.numInk};letter-spacing:-.02em;white-space:nowrap">${v.v}</span>`
    + `<span style="flex:0 0 auto;font-weight:700;font-size:${unitFs}px;color:${s.label};white-space:nowrap;word-break:keep-all">${v.u}</span></div>`;
  const descEl = `<div class="desc" data-el="desc" data-handle="statDesc:corner" contenteditable="true" style="width:100%;font-size:${descFs}px;line-height:1.32;color:#000;text-align:${TA};white-space:${micro ? 'nowrap' : 'normal'};overflow-wrap:anywhere">${desc(S.descAmt || 2, 'stat', micro ? 10 : compact ? 18 : 38)}</div>`;

  let footer;
  if (mode === 'none' || micro) {
    footer = '';
  } else if (mode === 'bar') {
    const pct = Math.round(PCTS[i % PCTS.length] * 100);
    footer = `<div style="flex:0 0 auto;margin-top:2px;height:7px;background:${s.track};border-radius:4px;overflow:hidden">`
      + `<span style="display:block;height:100%;width:${pct}%;background:${s.fill};border-radius:4px"></span></div>`;
  } else {
    const d = DELTAS[i % DELTAS.length];
    const sem = semantic[d.dir];
    const arrow = d.dir === 'up' ? '<i class="ti ti-arrow-up-right" style="font-size:13px"></i>'
      : d.dir === 'down' ? '<i class="ti ti-arrow-down-right" style="font-size:13px"></i>' : '';
    footer = `<div data-handle="statDelta:corner" data-el="badge" style="flex:0 0 auto;align-self:${AL};display:inline-flex;align-items:center;gap:${Math.round(3 * deltaScale)}px;`
      + `background:${sem.bg};color:${sem.fg};font-size:${Math.max(9, Math.round(12 * deltaScale))}px;font-weight:700;padding:${Math.max(2, Math.round(3 * deltaScale))}px ${Math.max(6, Math.round(9 * deltaScale))}px;border-radius:${radius.sm}px">${arrow}${d.t}</div>`;
  }

  return `<div data-node data-handle="statCardBox:corner" style="width:${Math.round(cardScale * 100)}%;height:${Math.round(cardScale * 100)}%;justify-self:center;align-self:center;min-width:0;min-height:0;background:#fff;border:1px solid ${s.cardBd};`
    + `border-radius:${radius.lg}px;padding:${micro ? 6 : compact ? 11 : space.lg}px ${micro ? 7 : compact ? 12 : space.lg + 2}px;display:flex;flex-direction:column;`
    + `justify-content:center;align-items:${AL};gap:${micro ? 2 : compact ? 5 : space.sm}px;overflow:hidden">${labelEl}${numEl}${descEl}${footer}</div>`;
}

// 히어로형 — 첫 수치를 진한 배경 대형 카드로 강조 (시안 C)
export function heroStat(i, v, { cellW, cellH, accent }) {
  const deep = tint(accent, -0.5), subc = tint(accent, 0.58), trend = tint(accent, 0.62);
  const numFs = Math.round(Math.max(44, Math.min(cellW * 0.30, cellH * 0.48)));
  const unitFs = Math.round(numFs * 0.42);
  const d = DELTAS[i % DELTAS.length];
  return `<div data-node style="min-width:0;min-height:0;background:${deep};border-radius:${radius.lg}px;`
    + `padding:${space.xl}px ${space.xxl}px;display:flex;flex-direction:column;justify-content:center;gap:${space.md}px;overflow:hidden">`
    + `<div style="font-size:14px;font-weight:600;color:${subc};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${keyword(i, 1, 'stat')}</div>`
    + `<div style="display:flex;align-items:baseline;gap:4px"><span contenteditable="true" style="font-weight:800;font-size:${numFs}px;line-height:.95;color:#fff;letter-spacing:-.02em">${v.v}</span>`
    + `<span style="font-size:${unitFs}px;font-weight:700;color:${subc}">${v.u}</span></div>`
    + `<div style="display:inline-flex;align-items:center;gap:4px;color:${trend};font-size:13px"><i class="ti ti-trending-up" style="font-size:15px"></i>${d.t}</div></div>`;
}

// 도넛형 — 원형 진행 링 + 중앙 수치 (시안 D)
export function donutStat(i, v, { cellW, cellH, accent }) {
  const s = surface(accent);
  const cardScale = clamp(+S.statCardScale || 1, 0.72, 1);
  const pct = statPctAt(i);
  const ro = 46, ri = 36, end = -90 + (pct === 100 ? 359.9 : pct * 3.6);
  const compact = cellH < 130;
  const sz = Math.round(Math.min(cellW * 0.66, cellH * (compact ? 0.42 : 0.5)));
  const ea = end * Math.PI / 180, capR = (ro - ri) / 2, midR = (ro + ri) / 2;
  const ring = `<svg data-stat-drag="donut" data-stat-idx="${i}" viewBox="0 0 100 100" width="${sz}" height="${sz}" style="flex:0 0 auto;overflow:visible;cursor:crosshair;touch-action:none">`
    + `<circle cx="50" cy="50" r="${midR}" fill="none" stroke="${s.track}" stroke-width="${ro - ri}"/>`
    + `<path d="${annulusPath(50, 50, ro, ri, -90, end)}" fill="${s.fill}"/>`
    + `<circle cx="50" cy="${50 - midR}" r="${capR}" fill="${s.fill}"/>`
    + `<circle cx="${(50 + midR * Math.cos(ea)).toFixed(2)}" cy="${(50 + midR * Math.sin(ea)).toFixed(2)}" r="${capR}" fill="${s.fill}"/>`
    + `<text data-stat-value data-stat-idx="${i}" x="50" y="50" text-anchor="middle" dominant-baseline="central" font-weight="800" fill="${s.numInk}" color="#000" font-family="inherit"><tspan font-size="24">${pct}</tspan><tspan font-size="12">%</tspan></text></svg>`;
  return `<div data-node data-handle="statCardBox:corner" style="width:${Math.round(cardScale * 100)}%;height:${Math.round(cardScale * 100)}%;justify-self:center;align-self:center;min-width:0;min-height:0;background:#fff;border:1px solid ${s.cardBd};`
    + `border-radius:${radius.lg}px;padding:${compact ? 6 : space.md}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${compact ? 3 : space.sm}px;overflow:hidden">`
    + `${ring}<div class="kw" data-el="kw" contenteditable="true" style="font-size:${compact ? 11 : 13}px;font-weight:650;color:#000;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">${keyword(i, 1, 'stat')}</div></div>`;
}

// 게이지형 — 반원 게이지 + 수치 (시안 E, 수치 그래픽화 계열)
export function gaugeStat(i, v, { cellW, cellH, accent }) {
  const s = surface(accent);
  const cardScale = clamp(+S.statCardScale || 1, 0.72, 1);
  const pct = statPctAt(i);
  const ro = 47, ri = 37, end = 180 + pct * 1.8;
  const compact = cellH < 130;
  const sz = Math.round(Math.min(cellW * 0.72, cellH * (compact ? 0.48 : 0.6)));
  const ea = end * Math.PI / 180, capR = (ro - ri) / 2, midR = (ro + ri) / 2;
  const gauge = `<svg data-stat-drag="gauge" data-stat-idx="${i}" viewBox="0 0 100 56" width="${sz}" height="${Math.round(sz * 0.56)}" style="flex:0 0 auto;overflow:visible;cursor:crosshair;touch-action:none">`
    + `<path d="${annulusPath(50, 50, ro, ri, 180, 360)}" fill="${s.track}"/>`
    + `<path d="${annulusPath(50, 50, ro, ri, 180, end)}" fill="${s.fill}"/>`
    + `<circle cx="${50 - midR}" cy="50" r="${capR}" fill="${s.fill}"/>`
    + `<circle cx="${(50 + midR * Math.cos(ea)).toFixed(2)}" cy="${(50 + midR * Math.sin(ea)).toFixed(2)}" r="${capR}" fill="${s.fill}"/></svg>`;
  const numFs = Math.round(Math.max(18, Math.min(cellW * 0.20, cellH * 0.22)));
  const numEl = `<div data-stat-value data-stat-idx="${i}" style="display:flex;align-items:baseline;gap:2px;margin-top:-6px"><span style="font-weight:800;font-size:${numFs}px;line-height:1;color:${s.numInk};letter-spacing:-.02em">${pct}</span>`
    + `<span style="font-weight:700;font-size:${Math.max(11, Math.round(numFs * 0.5))}px;color:${s.label}">%</span></div>`;
  return `<div data-node data-handle="statCardBox:corner" style="width:${Math.round(cardScale * 100)}%;height:${Math.round(cardScale * 100)}%;justify-self:center;align-self:center;min-width:0;min-height:0;background:#fff;border:1px solid ${s.cardBd};`
    + `border-radius:${radius.lg}px;padding:${compact ? 6 : space.md}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${compact ? 2 : space.xs}px;overflow:hidden">`
    + `${gauge}${numEl}<div class="kw" data-el="kw" contenteditable="true" style="font-size:${compact ? 11 : 13}px;font-weight:650;color:#000;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">${keyword(i, 1, 'stat')}</div></div>`;
}

// 결정적 추세 더미 (스파크라인용)
const SPARKS = [[8, 11, 9, 14, 13, 19], [6, 9, 8, 12, 16, 15], [10, 8, 12, 11, 15, 18], [7, 10, 9, 13, 12, 17], [9, 7, 11, 10, 14, 16], [8, 12, 10, 13, 17, 20]];

// 스파크라인형 — 미니 추세선 + 수치 (시안 F, 수치 그래픽화 계열)
export function sparkStat(i, v, { cellW, cellH, accent, align = 'left' }) {
  const s = surface(accent);
  const AL = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  const TA = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
  const pts = SPARKS[i % SPARKS.length];
  const mx = Math.max(...pts), mn = Math.min(...pts), rng = mx - mn || 1;
  const poly = pts.map((p, k) => `${(k / (pts.length - 1) * 100).toFixed(1)},${(26 - (p - mn) / rng * 22).toFixed(1)}`).join(' ');
  const w = Math.round(cellW * 0.66);
  const spark = `<svg viewBox="0 0 100 30" width="${w}" height="${Math.round(w * 0.3)}" preserveAspectRatio="none" style="flex:0 0 auto">`
    + `<polyline points="${poly}" fill="none" stroke="${s.fill}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  const numFs = Math.round(Math.max(28, Math.min(cellW * 0.26, cellH * 0.34)));
  const numEl = `<div style="display:flex;align-items:baseline;gap:2px"><span contenteditable="true" style="font-weight:800;font-size:${numFs}px;line-height:1;color:${s.numInk};letter-spacing:-.02em">${v.v}</span>`
    + `<span style="font-weight:700;font-size:${Math.round(numFs * 0.48)}px;color:${s.label}">${v.u}</span></div>`;
  return `<div data-node style="flex:1;min-width:0;min-height:0;background:#fff;border:1px solid ${s.cardBd};`
    + `border-radius:${radius.lg}px;padding:${space.lg}px ${space.lg + 2}px;display:flex;flex-direction:column;justify-content:center;align-items:${AL};gap:${space.sm}px;overflow:hidden">`
    + `<div style="max-width:100%;text-align:${TA};font-size:13px;font-weight:600;color:${s.label};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${keyword(i, 1, 'stat')}</div>${numEl}${spark}</div>`;
}

// 히어로형 보조 행 — 나머지 수치를 작은 가로 행으로
export function statMiniRow(i, v, accent) {
  const s = surface(accent);
  return `<div data-node style="flex:1;min-height:0;background:${tint(accent, 0.93)};border-radius:${radius.md}px;`
    + `padding:10px 14px;display:flex;align-items:baseline;justify-content:space-between;overflow:hidden">`
    + `<span style="font-size:13px;font-weight:600;color:${s.label};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${keyword(i, 1, 'stat')}</span>`
    + `<span style="font-weight:800;font-size:20px;color:${s.numInk};margin-left:8px;white-space:nowrap">${v.v}<span style="font-size:13px;font-weight:700;color:${s.label}">${v.u}</span></span></div>`;
}

// 점점 크게 — 두 원의 아래 끝을 같은 기준선에 정렬. 원·텍스트는 각각 직접 조절 가능하다.
// 영역 한 장 SVG로 자족 렌더(card 미사용). vals=[과거, 현재] 2개 고정.
export function growthStat(A, accent, vals) {
  const W = A.w, H = A.h;
  const baseY = H * 0.84;
  const baseR = Math.min(H * 0.34, W * 0.2);
  const r2 = baseR * clamp(+S.growthRightScale || 1, 0.7, 1.35);
  const r1 = baseR * 0.52 * clamp(+S.growthLeftScale || 1, 0.55, 1.45);
  const cx1 = W * 0.25 + clamp(+S.growthLeftX || 0, -140, 140);
  const cx2 = W * 0.7 + clamp(+S.growthRightX || 0, -140, 140);
  const centerMode = (S.growthAlign || 'bottom') === 'center';
  const cy1 = centerMode ? H * 0.5 : baseY - r1;
  const cy2 = centerMode ? H * 0.5 : baseY - r2;
  const textScale = clamp(+S.growthTextScale || 1, 0.55, 1.65);
  const kwScale = clamp(+S.growthKeywordScale || 1, 0.55, 1.65);
  const round = clamp(S.growthRound == null ? 1 : +S.growthRound, 0, 1);
  const bridgeScale = clamp(+S.growthBridgeScale || 1, 0.5, 1.6);
  const grayBd = '#D7DBE3', grayInk = tint(accent, -0.15), sub = tint(accent, 0.6), oc = onColor(accent);
  const v0 = vals[0], v1 = vals[1];
  const shape = (cx, cy, r, fill, stroke = 'none', sw = 0) => `<rect x="${(cx - r).toFixed(1)}" y="${(cy - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" rx="${(r * round).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const bx1 = Math.min(cx1 + r1 * 0.7, cx2 - r2 * 0.7), bx2 = Math.max(cx1 + r1 * 0.7, cx2 - r2 * 0.7);
  const bridgeH = Math.max(18, Math.min(H * 0.13, Math.min(r1, r2) * 0.72) * bridgeScale);
  const bridgeY = (cy1 + cy2) / 2 - bridgeH / 2;
  const gradId = 'growthBridgeGradient';
  const defs = `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${tint(accent, 0.86)}"/><stop offset="1" stop-color="${tint(accent, 0.18)}"/></linearGradient></defs>`;
  const bridge = `<rect data-handle="growthBridge:corner" x="${bx1.toFixed(1)}" y="${bridgeY.toFixed(1)}" width="${Math.max(8, bx2 - bx1).toFixed(1)}" height="${bridgeH.toFixed(1)}" rx="${(bridgeH / 2).toFixed(1)}" fill="url(#${gradId})"/>`;
  // 작은 원(과거) — 흰 바탕 + 회색 테두리, 중립 회색 글자
  const f1 = Math.round(r1 * 0.36 * textScale), l1 = Math.round(r1 * 0.25 * kwScale);
  const small = `<g data-handle="growthLeft:all">${shape(cx1, cy1, r1, '#fff', grayBd, 2)}`
    + `<text data-handle="growthKeyword:corner" data-el="label" x="${cx1}" y="${(cy1 - r1 * 0.16).toFixed(1)}" text-anchor="middle" font-size="${l1}" font-weight="600" fill="${grayInk}">${keyword(0, 1, 'stat')}</text>`
    + `<text data-handle="growthText:corner" data-el="stat" x="${cx1}" y="${(cy1 + r1 * 0.4).toFixed(1)}" text-anchor="middle" font-size="${f1}" font-weight="800" fill="${grayInk}">${v0.v}<tspan font-size="${Math.round(f1 * 0.6)}">${v0.u}</tspan></text></g>`;
  // 큰 원(현재) — accent 채움, 면 위 글자 자동
  const f2 = Math.round(r2 * 0.32 * textScale), l2 = Math.round(r2 * 0.18 * kwScale);
  const big = `<g data-handle="growthRight:all">${shape(cx2, cy2, r2, accent)}`
    + `<text data-handle="growthKeyword:corner" data-el="label" x="${cx2}" y="${(cy2 - r2 * 0.2).toFixed(1)}" text-anchor="middle" font-size="${l2}" font-weight="600" fill="${sub}">${keyword(1, 1, 'stat')}</text>`
    + `<text data-handle="growthText:corner" data-el="stat" x="${cx2}" y="${(cy2 + r2 * 0.18).toFixed(1)}" text-anchor="middle" font-size="${f2}" font-weight="900" fill="${oc}">${v1.v}<tspan font-size="${Math.round(f2 * 0.55)}" dx="2">${v1.u}</tspan></text></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="display:block;overflow:visible">${defs}${bridge}${small}${big}</svg>`;
}
