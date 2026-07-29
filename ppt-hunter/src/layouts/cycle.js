// layouts/cycle.js — 순환 대분류. ring(원형 노드+곡선 화살표, 허브 옵션) / donut(분할, 부분전체와 공유).
import { S } from '../state.js';
import { card } from '../card.js';
import { tint, series, onColor } from '../colors.js';
import { ratios } from '../dummy.js';
import { svg, polarLayout, ringSeg, fo, arrowLine } from '../svg.js';
import { areaPx, bodyBox, lineOpts } from '../layout-core.js';
import { cyOrbit } from '../components/cycle/cyOrbit.js';
import { keyword, desc } from '../content.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[ch]));
const userKeyword = i => S.user?.[`kw:${i}`] ?? keyword(i, S.kwAmt, S.cat);

function untruncateCycleText(html) {
  return html.replace(/(<(?:div|span|ul)\b[^>]*class="[^"]*(?:kw|desc)[^"]*"[^>]*style=")([^"]*)(")/g,
    (_all, open, style, close) => open + style
      .replace(/overflow\s*:\s*hidden\s*;?/gi, '')
      .replace(/text-overflow\s*:\s*(?:ellipsis|clip)\s*;?/gi, '')
      .replace(/display\s*:\s*-webkit-box\s*;?/gi, '')
      .replace(/-webkit-line-clamp\s*:\s*\d+\s*;?/gi, '')
      .replace(/-webkit-box-orient\s*:\s*vertical\s*;?/gi, '') + close);
}

// card()는 전역 S를 읽는 공통 부품이다. 순환형의 고정 콘텐츠 계약(iconKw/desc/본문카드)을
// 다른 전역 패널 잔존값과 분리하되, 렌더 한 호출 안에서만 값을 빌리고 즉시 복원한다.
function cycleCard(i, opts, overrides = {}) {
  const prev = {};
  for (const key of Object.keys(overrides)) { prev[key] = S[key]; S[key] = overrides[key]; }
  try { return untruncateCycleText(card(i, opts)); }
  finally { for (const key of Object.keys(overrides)) S[key] = prev[key]; }
}

// Cycle families deliberately use denser cells than the generic card gallery. Keep the
// shared card/content/edit handles, but remove its gallery-only clamps and reclaim the
// padding needed for a genuine 11px reflow at n=8.
const cycleTextCss = `<style>
.cycle-root .kw,.cycle-root .desc{-webkit-line-clamp:unset!important;overflow:visible!important;text-overflow:clip!important}
.cycle-root .kw{white-space:normal!important;word-break:keep-all!important}
.cycle-root .cycle-compact-node>[data-node]{box-sizing:border-box!important;padding:4px!important}
.cycle-root .cycle-compact-node .kw{font-size:11px!important;line-height:1.08!important}
.cycle-root .cycle-desc-node>[data-node]{box-sizing:border-box!important;padding:3px!important}
.cycle-root .cycle-desc-node .celltext{justify-content:center!important;overflow:visible!important}
.cycle-root .cycle-desc-node .desc{font-size:11px!important;line-height:1.05!important}
.cycle-root .cycle-side-card{width:100%;height:100%;box-sizing:border-box;padding:3px 9px;border-radius:8px;display:flex;min-width:0}
.cycle-root .cycle-side-card>[data-node]{width:100%!important;height:100%!important;box-sizing:border-box;overflow:visible!important;gap:0!important}
.cycle-root .cycle-side-card .celltext{justify-content:center!important;overflow:visible!important}
.cycle-root .cycle-side-card .kw{font-size:11px!important;line-height:1.08!important}
.cycle-root .cycle-side-card .desc{font-size:11px!important;line-height:1.12!important;margin-top:2px!important}
</style>`;

function cycleFo(x, y, w, h, html, attrs = '') {
  return `<foreignObject ${attrs} x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%">${html}</div></foreignObject>`;
}

function cycleStartAngle(n) {
  return n % 2 === 0 ? -90 - 180 / n : -90;
}

function cycleSplitMetrics(W, H, cardsOn) {
  const top = 6, height = Math.max(40, H - top * 2);
  if (!cardsOn) return { top, height, gx: 0, gw: W, cardsOn: false, cx: W / 2, cy: top + height / 2 };
  const gap = clamp(W * 0.025, 14, 22);
  const gw = clamp(Math.min(height, W * 0.46), W * 0.34, W * 0.5);
  const cardsX = gw + gap;
  return { top, height, gx: 0, gw, cardsX, cardsW: Math.max(80, W - cardsX), cardsOn: true, cx: gw / 2, cy: top + height / 2 };
}

function cycleRightCards(n, m, { gap = 3, noMedia = false, forceBoth = false } = {}) {
  if (!m.cardsOn) return '';
  const rowH = Math.max(20, (m.height - gap * (n - 1)) / n);
  let out = `<g data-cycle-cards="1" data-cycle-top="${m.top.toFixed(1)}" data-cycle-bottom="${(m.top + m.height).toFixed(1)}">`;
  for (let i = 0; i < n; i++) {
    const y = m.top + i * (rowH + gap);
    const overrides = forceBoth
      ? { cell: 'text', textMode: 'both', kwGap: 2, descLh: 1.12, divider: 'off' }
      : { kwGap: 2, descLh: 1.12, divider: 'off' };
    out += cycleFo(m.cardsX, y, m.cardsW, rowH,
      `<div class="cycle-side-card" style="background:${tint(S.accent, 0.88)};border:1px solid ${tint(S.accent, 0.6)}" data-handle="card:corner">${cycleCard(i, {
        bare: true, noMedia, cellW: m.cardsW - 18, cellH: rowH - 6,
        forceDescAmt: 1, forceDescLines: 1, extra: 'width:100%;height:100%',
      }, overrides)}</div>`,
      `data-cycle-card="${i}"`);
  }
  return out + '</g>';
}

function cycleMirrorLabel(i, { color = '#000', fs = 11, align = 'center' } = {}) {
  return `<div style="width:100%;height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding:3px 5px;text-align:${align};font-size:${Math.max(11, fs)}px;font-weight:700;line-height:1.15;color:${color};word-break:keep-all">${esc(userKeyword(i))}</div>`;
}

function cycleMarker(x, y, angleDeg, color, kind, scale, index) {
  if (kind === 'none') return '';
  const s = clamp(+scale || 1, 0.5, 1.6);
  const common = `data-cycle-marker="${index}" data-cycle-marker-kind="${kind}" data-cycle-marker-scale="${s.toFixed(2)}" data-cycle-marker-x="${x.toFixed(1)}" data-cycle-marker-y="${y.toFixed(1)}" data-handle="line:corner"`;
  if (kind === 'dot') return `<circle ${common} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3.6 * s).toFixed(1)}" fill="${color}"/>`;
  const r = 7 * s, c = 2.8 * s;
  return `<g ${common} transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)})"><circle cx="0" cy="0" r="${r.toFixed(1)}" fill="#fff" stroke="${color}" stroke-width="${Math.max(1, 1.1 * s).toFixed(1)}"/><path d="M${(-c * 0.55).toFixed(1)} ${(-c).toFixed(1)} L${(c * 0.55).toFixed(1)} 0 L${(-c * 0.55).toFixed(1)} ${c.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${Math.max(1.2, 1.45 * s).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

function cycleNodeMirror(i, x, y, w, h, shape, a) {
  const rx = shape === 'circle' ? Math.min(w, h) / 2 : shape === 'square' ? 5 : 10;
  const rect = shape === 'circle'
    ? `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(h / 2).toFixed(1)}" fill="${tint(a, 0.88)}" stroke="${tint(a, 0.5)}" stroke-width="1"/>`
    : `<rect x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${tint(a, 0.88)}" stroke="${tint(a, 0.5)}" stroke-width="1"/>`;
  return rect + cycleFo(x - w / 2, y - h / 2, w, h, cycleMirrorLabel(i), 'data-cycle-label-mirror="1"');
}

// ── 원형 순환: 노드 원형 배치 + 인접 곡선 화살표. center=가운데 허브(노드 뒤) ──
//   겹침 방지: 노드 크기를 인접 중심거리(2R·sin(π/n))에 연동 → 항목 수↑면 자동 축소.
//   모양: circle(키워드 전용) / round(둥근네모) / square. 허브는 항목 뒤, max=항목 중앙점.
function drawRing() {
  const n = clamp(S.count, 3, 8), a = S.accent, A = areaPx();
  const center = S.center === true || S.center === 'true';
  const mode = S.cycleNodeMode || 'iconKw';
  const cardsOn = mode === 'cards';
  const W = A.w, H = A.h, m = cycleSplitMetrics(W, H, cardsOn);
  const cx = m.cx, cy = m.cy;
  const shape = 'circle';
  const round = S.cycleRound == null ? 1 : +S.cycleRound;
  const isCircle = shape === 'circle';
  let R = Math.min(m.gw, m.height) * 0.38, gap, cap, nodeW, nodeH;
  const calc = () => {
    gap = 2 * R * Math.sin(Math.PI / n);
    cap = Math.min(gap * 0.68, Math.min(m.gw, m.height) * 0.32);
    nodeW = isCircle ? cap : Math.min(cap * 1.35, m.gw * 0.27);
    nodeH = isCircle ? cap : cap * 0.74;
  };
  calc();
  for (let t = 0; t < 2; t++) {
    const over = Math.max(R + nodeH / 2 - (m.height / 2 - 2), R + nodeW / 2 - (m.gw / 2 - 2), 0);
    if (over <= 0) break;
    R -= over; calc();
  }
  const pts = polarLayout(cx, cy, R, n, -90);
  let inner = `<g data-cycle-graphic="1" data-cycle-top="${m.top.toFixed(1)}" data-cycle-bottom="${(m.top + m.height).toFixed(1)}">`;
  const lo = lineOpts({ minW: 1 });
  inner += `<circle data-cycle-edge="ring" data-handle="line:corner" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" fill="none" stroke="${tint(a, 0.45)}" stroke-width="${Math.max(2, lo.width).toFixed(1)}"/>`;
  if (center) {
    const hr = R * clamp(+S.hubScale || 0.6, 0.3, 1);
    inner += `<circle cx="${cx}" cy="${cy}" r="${hr.toFixed(1)}" fill="${tint(a, 0.12)}" stroke="${a}" stroke-width="${lo.width}"/>`;
    inner += `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" fill="${tint(a, -0.35)}" font-size="${Math.max(11, Math.round(hr * 0.28))}" font-weight="800">핵심</text>`;
  }
  const mark = S.cycleFlowMark || 'arrow', markScale = clamp(+S.cycleFlowScale || 1, 0.5, 1.6);
  for (let i = 0; i < n; i++) {
    const mid = -90 + (i + 0.5) * 360 / n;
    const mr = mid * Math.PI / 180;
    inner += cycleMarker(cx + R * Math.cos(mr), cy + R * Math.sin(mr), mid + 90, lo.color, mark, markScale, i);
  }
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    inner += `<g data-cycle-vertex="${i}">`;
    if (cardsOn) inner += cycleNodeMirror(i, p.x, p.y, nodeW, nodeH, shape, a);
    else inner += cycleFo(p.x - nodeW / 2, p.y - nodeH / 2, nodeW, nodeH,
      `<div class="${mode === 'iconKw' ? 'cycle-icon-node' : 'cycle-desc-node'}" style="width:100%;height:100%">${cycleCard(i, {
        compact: mode !== 'desc', noMedia: mode === 'desc', shape, round,
        cellW: nodeW, cellH: nodeH, forceDescAmt: 1, forceDescLines: 2,
        extra: 'width:100%;height:100%',
      }, mode === 'desc'
        ? { cell: 'text', textMode: 'desc', descAmt: 1, descLh: 1.12, divider: 'off' }
        : { cell: 'icon', textMode: 'kw' })}</div>`,
      `data-cycle-card="${i}"`);
    inner += '</g>';
  }
  inner += '</g>' + cycleRightCards(n, m, { noMedia: true, forceBoth: true });
  const nodeCss = mode === 'iconKw' ? '<style>.cycle-icon-node>[data-node]{flex-direction:column!important;gap:2px!important;padding:4px!important}.cycle-icon-node .cellmedia{width:18px!important;height:18px!important}.cycle-icon-node .kw{width:100%!important;line-height:1.1!important}</style>' : '';
  return `<div class="cycle-root" data-cycle-family="a" data-cycle-count="${n}" style="${bodyBox()}">${cycleTextCss}${nodeCss}${svg(W, H, inner, 'height:100%')}</div>`;
}

// ── 도넛 분할: 비율 세그먼트(자동 다색) + 외부 범례 card(원칙① 대안) + % ──
function drawDonut() {
  const n = S.count, a = S.accent, A = areaPx();
  const r = ratios(n), cols = series(a, n);
  // 좁은 구역(멀티도식, 폭<300): 도넛 직경을 줄여(0.5→0.34) 범례 폭을 확보한다 —
  //   기존 0.5면 250px 구역에서 범례 카드가 ~40px로 눌려 키워드가 nowrap 실잘림(글자깨짐).
  //   넓은 무대(≥300)에선 전부 기존값 수렴 → 844×385 룩 불변.
  const narrow = A.w < 300;
  const sz = Math.min(A.w * (narrow ? 0.34 : 0.5), A.h);
  const gap = narrow ? Math.min(+S.donutGap || 10, 10) : S.donutGap;
  const pctFs = narrow ? 12 : 14;
  const cx = sz / 2, cy = A.h / 2, R = sz * 0.42, rin = R * 0.56;
  let ang = -90, segs = '';
  r.forEach((rv, i) => { const a2 = ang + rv / 100 * 360; segs += ringSeg(cx, cy, R, rin, ang, a2, cols[i]); ang = a2; });
  const donutSvg = `<div style="flex:0 0 ${sz.toFixed(0)}px;display:flex;min-width:0">${svg(sz, A.h, segs, 'height:100%')}</div>`;
  const legend = `<div style="flex:1;display:flex;flex-direction:column;gap:6px;justify-content:center;min-width:0">${[...Array(n).keys()].map(i => `
      <div style="display:flex;align-items:center;gap:${narrow ? 6 : 9}px;min-height:0">
        <div style="flex:0 0 14px;height:14px;border-radius:4px;background:${cols[i]}"></div>
        <div style="flex:1;min-width:0;display:flex">${card(i, { compact: true, extra: 'flex:1', cellW: A.w * 0.4, cellH: A.h / n - 8 })}</div>
        <div style="flex:0 0 auto;font-weight:800;font-size:${pctFs}px;color:${tint(a, -0.3)}">${r[i]}%</div>
      </div>`).join('')}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:${gap}px;align-items:stretch">${donutSvg}${legend}</div>`;
}

// ── B. 균등 분할 링: 각 조각의 기준각은 정확히 360/N, 사이에는 고정 실각 gap만 둔다. ──
// 방향성 도형이 아니므로 화살표/끝단 표시는 절대 추가하지 않는다. 오른쪽 card가 편집 정본,
// 링 내부 키워드는 같은 내용을 보여주는 비편집 미러다(kw 슬롯 중복 방지).
function drawCySegments() {
  const n = clamp(S.count, 3, 8), a = S.accent, A = areaPx();
  const W = A.w, H = A.h, m = cycleSplitMetrics(W, H, true);
  const step = 360 / n, angularGap = 4;
  const R = Math.min(m.gw, m.height) * 0.45, rin = R * 0.54, rm = (R + rin) / 2;
  let inner = `<g data-cycle-graphic="1" data-cycle-top="${m.top.toFixed(1)}" data-cycle-bottom="${(m.top + m.height).toFixed(1)}">`;
  for (let i = 0; i < n; i++) {
    const base = -90 + i * step;
    const start = base + angularGap / 2, end = base + step - angularGap / 2;
    const attrs = `data-cycle-segment="${i}" data-cycle-start-angle="${start.toFixed(3)}" data-cycle-end-angle="${end.toFixed(3)}" data-handle="line:corner"`;
    inner += ringSeg(m.cx, m.cy, R, rin, start, end, a).replace('<path ', `<path ${attrs} `);
    const mid = (base + step / 2) * Math.PI / 180;
    const bw = clamp(rm * step * Math.PI / 180 * 0.72, 48, 86);
    const bh = clamp((R - rin) * 0.72, 28, 44);
    const tc = onColor(a);
    inner += cycleFo(m.cx + rm * Math.cos(mid) - bw / 2, m.cy + rm * Math.sin(mid) - bh / 2, bw, bh,
      cycleMirrorLabel(i, { color: tc, fs: 11 }), `data-cycle-label-mirror="1" data-cycle-segment-label="${i}"`);
  }
  inner += '</g>' + cycleRightCards(n, m, { noMedia: true, forceBoth: true });
  return `<div class="cycle-root" data-cycle-family="b" data-cycle-count="${n}" data-cycle-segment-step="${step.toFixed(3)}" data-cycle-segment-gap="${angularGap}" style="${bodyBox()}">${cycleTextCss}${svg(W, H, inner, 'height:100%')}</div>`;
}

function draw_cyOrbit() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${cyOrbit(a, n, A)}</div>`; }

function lineWrap(s) {
  return s.replace(/<(line|path|polygon)\b/g, '<$1 data-handle="line:corner"');
}

function cycleCardsEnabled() {
  return S.cycleSideCards === true || S.cycleSideCards === 'true' || S.cycleSideCards === 'right' || S.cycleSideCards === 'on';
}

function cyclePolygonGeometry(n, m, shape) {
  const base = clamp(m.height * (n >= 7 ? 0.13 : n >= 5 ? 0.15 : 0.18), 42, 76);
  const nodeW = shape === 'circle' ? base : clamp(base * 1.42, 58, m.cardsOn ? 96 : 132);
  const nodeH = shape === 'circle' ? base : clamp(base * 0.78, 38, 62);
  const R = Math.max(28, Math.min((m.gw - nodeW) / 2, (m.height - nodeH) / 2) * 0.96);
  const pts = polarLayout(m.cx, m.cy, R, n, cycleStartAngle(n));
  const bboxTop = Math.min(...pts.map(p => p.y - nodeH / 2));
  const bboxBottom = Math.max(...pts.map(p => p.y + nodeH / 2));
  return { nodeW, nodeH, R, pts, bboxTop, bboxBottom };
}

function cyclePolygonNodes(n, geo, m, shape, a) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const p = geo.pts[i];
    out += `<g data-cycle-vertex="${i}" data-cycle-vertex-x="${p.x.toFixed(1)}" data-cycle-vertex-y="${p.y.toFixed(1)}">`;
    if (m.cardsOn) out += cycleNodeMirror(i, p.x, p.y, geo.nodeW, geo.nodeH, shape, a);
    else out += cycleFo(p.x - geo.nodeW / 2, p.y - geo.nodeH / 2, geo.nodeW, geo.nodeH,
      `<div class="cycle-compact-node" style="width:100%;height:100%">${cycleCard(i, { compact: true, shape, round: 1, cellW: geo.nodeW, cellH: geo.nodeH, extra: 'width:100%;height:100%' }, { cell: 'text', textMode: 'kw' })}</div>`,
      `data-cycle-card="${i}"`);
    out += '</g>';
  }
  return out;
}

function drawCyPolygon() {
  const n = Math.max(3, Math.min(8, S.count));
  const a = S.accent, A = areaPx();
  const W = A.w, H = A.h, m = cycleSplitMetrics(W, H, cycleCardsEnabled());
  const lo = lineOpts({ minW: 1.2 });
  const shape = 'round';
  const geo = cyclePolygonGeometry(n, m, shape);
  const aligned = m.cardsOn ? { ...m, top: geo.bboxTop, height: geo.bboxBottom - geo.bboxTop } : m;
  const mark = S.cycleFlowMark || 'arrow', markScale = clamp(+S.cycleFlowScale || 1, 0.5, 1.6);
  let inner = `<g data-cycle-graphic="1" data-cycle-top="${aligned.top.toFixed(1)}" data-cycle-bottom="${(aligned.top + aligned.height).toFixed(1)}">`;
  for (let i = 0; i < n; i++) {
    const p = geo.pts[i], q = geo.pts[(i + 1) % n];
    inner += `<line data-cycle-edge="${i}" data-handle="line:corner" x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" stroke="${lo.color}" stroke-width="${lo.width}"${lo.dash === 'dash' ? ` stroke-dasharray="${(lo.width * 3.2).toFixed(1)} ${(lo.width * 2.2).toFixed(1)}"` : lo.dash === 'dot' ? ` stroke-dasharray="0.1 ${(lo.width * 2.4).toFixed(1)}" stroke-linecap="round"` : ''}/>`;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    inner += cycleMarker(mx, my, Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, lo.color, mark, markScale, i);
  }
  inner += cyclePolygonNodes(n, geo, aligned, shape, a) + '</g>' + cycleRightCards(n, aligned, { noMedia: true, forceBoth: true });
  return `<div class="cycle-root" data-cycle-family="c" data-cycle-count="${n}" style="${bodyBox()}">${cycleTextCss}${svg(W, H, inner, 'height:100%')}</div>`;
}

function ribbonPoints(p, q, width, trim) {
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len, uy = dy / len, px = -uy * width / 2, py = ux * width / 2;
  const ax = p.x + ux * trim, ay = p.y + uy * trim, bx = q.x - ux * trim, by = q.y - uy * trim;
  return `${(ax + px).toFixed(1)},${(ay + py).toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)} ${(ax - px).toFixed(1)},${(ay - py).toFixed(1)}`;
}

function drawCyRibbon() {
  const n = clamp(S.count, 3, 8), a = S.accent, A = areaPx();
  const W = A.w, H = A.h, m = cycleSplitMetrics(W, H, cycleCardsEnabled());
  const shape = 'round', geo = cyclePolygonGeometry(n, m, shape);
  const aligned = m.cardsOn ? { ...m, top: geo.bboxTop, height: geo.bboxBottom - geo.bboxTop } : m;
  const ribbonW = clamp(m.height * 0.055, 14, 26), trim = Math.min(geo.nodeW, geo.nodeH) * 0.42;
  const mark = S.cycleFlowMark || 'arrow', markScale = clamp(+S.cycleFlowScale || 1, 0.5, 1.6);
  const cols = series(a, n);
  let inner = `<g data-cycle-graphic="1" data-cycle-top="${aligned.top.toFixed(1)}" data-cycle-bottom="${(aligned.top + aligned.height).toFixed(1)}">`;
  for (let i = 0; i < n; i++) {
    const p = geo.pts[i], q = geo.pts[(i + 1) % n];
    inner += `<polygon data-cycle-edge="${i}" data-handle="line:corner" points="${ribbonPoints(p, q, ribbonW, trim)}" fill="${cols[i]}"/>`;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    inner += cycleMarker(mx, my, Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, a, mark, markScale, i);
  }
  inner += cyclePolygonNodes(n, geo, aligned, shape, a) + '</g>' + cycleRightCards(n, aligned, { noMedia: true, forceBoth: true });
  return `<div class="cycle-root" data-cycle-family="d" data-cycle-count="${n}" style="${bodyBox()}">${cycleTextCss}${svg(W, H, inner, 'height:100%')}</div>`;
}

function drawCyHubSide() {
  const n = Math.max(3, Math.min(8, S.count));
  const a = S.accent, A = areaPx(), W = A.w, H = A.h;
  const lo = lineOpts({ minW: 1 });
  const hub = Math.min(H * 0.42, W * 0.22) * Math.max(0.45, Math.min(1, +S.hubScale || 0.6));
  const cx = W * 0.5, cy = H * 0.5;
  const cols = n > 5 ? 2 : 1;
  const rows = Math.ceil(n / cols);
  const gap = 12;
  const cardW = cols === 1 ? Math.min(230, W * 0.28) : Math.min(190, W * 0.22);
  const cardH = Math.min(76, (H - gap * (rows - 1)) / rows);
  let inner = `<circle cx="${cx}" cy="${cy}" r="${hub}" fill="${tint(a, 0.86)}" stroke="${a}" stroke-width="${Math.max(2, lo.width)}" data-handle="line:corner"/>`;
  inner += `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="${Math.max(14, hub * 0.22)}" font-weight="850" fill="${tint(a, -0.35)}">Loop</text>`;
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? 'L' : 'R';
    const sideIdx = Math.floor(i / 2);
    const perSide = Math.ceil(n / 2);
    const y = (H - cardH * perSide - gap * (perSide - 1)) / 2 + sideIdx * (cardH + gap);
    const x = side === 'L' ? 8 : W - cardW - 8;
    const tx = side === 'L' ? x + cardW : x;
    const hx = side === 'L' ? cx - hub : cx + hub;
    inner += lineWrap(arrowLine(hx, cy, tx, y + cardH / 2, { color: tint(a, 0.2), width: lo.width, dash: lo.dash, head: false }));
    inner += fo(x, y, cardW, cardH, card(i, { compact: false, cellW: cardW, cellH: cardH, extra: 'width:100%;height:100%' }));
  }
  return `<div style="${bodyBox()}">${svg(W, H, inner, 'height:100%')}</div>`;
}

function drawCySpiral() {
  const n = Math.max(3, Math.min(8, S.count));
  const a = S.accent, A = areaPx(), W = A.w, H = A.h;
  const cx = W / 2, cy = H / 2;
  const lo = lineOpts({ minW: 1.2 });
  const shape = S.cycleShape || 'circle';
  const node = Math.min(84, Math.max(48, Math.min(W, H) * 0.14));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    const ang = (-120 + t * 520) * Math.PI / 180;
    const r = Math.min(W, H) * (0.12 + t * 0.30);  // 안쪽 노드가 중심에 몰려 겹치지 않게 시작 반경↑(바깥 반경은 유지)
    pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
  }
  let path = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    path += ` Q${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2 - 24).toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
  }
  let inner = `<path data-handle="line:corner" d="${path}" fill="none" stroke="${tint(a, 0.38)}" stroke-width="${Math.max(2, lo.width)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  pts.forEach((p, i) => {
    const w = shape === 'circle' ? node : Math.min(132, node * 1.7);
    const h = shape === 'circle' ? node : Math.max(46, node * 0.78);
    inner += fo(p.x - w / 2, p.y - h / 2, w, h, card(i, { compact: true, shape, cellW: w, cellH: h, extra: 'width:100%;height:100%' }));
  });
  return `<div style="${bodyBox()}">${svg(W, H, inner, 'height:100%')}</div>`;
}

// ── 대비 순환(H3, 레퍼 475430 p13): 관통 트랙 원 + 좌반 AS-IS(회색)·우반 TO-BE(포인트색) 반분할 ──
//   ring 규약 그대로: 곡선 호 화살표 금지. 노드 중심을 관통하는 원(circle) 1개 + 불투명 노드가 위를 덮는다.
//   노드=card(filled,circle) 재사용(흰 글자). 외부 라벨=card(noMedia) 재사용(틴트채움/테두리 카드로 감쌈, 쌩검정 글자).
//   항목수 짝수만(홀수 입력 시 내림) — 좌우 반분할 대칭. 노드는 ±30°/90°/150°(12시·6시 회피)로 좌우 균등.
const GRAY = '#5b636b'; // AS-IS 노드 채움(중립 회색 계열, 흰 글자 대비 확보). tint()로 라벨 카드 틴트 파생.
function drawCyContrast() {
  const nRaw = S.count, a = S.accent, A = areaPx();
  const n = Math.max(4, nRaw - (nRaw % 2)); // 짝수 강제(홀수 내림), 최소 4
  const half = n / 2;
  const W = A.w, H = A.h, cx = W / 2;
  const tagL = S.tagL || 'AS-IS', tagR = S.tagR || 'TO-BE';
  const seg = S.labelSeg || 'tint';
  const topPad = 30;                            // 상단 헤더(AS-IS/TO-BE) 띠 높이

  // 라벨 카드 좌/우 세로 균등 슬롯. 겹침 방지의 핵심: 라벨 y는 노드 y가 아니라 이 슬롯을 따른다.
  const labelW = Math.min(W * 0.27, 220);
  const rowGap = 10;
  const slotH = (H - topPad) / half;            // half행 균등 분배
  const labelH = Math.min(slotH - rowGap, 88);
  const slotY = k => topPad + slotH * k + slotH / 2; // k번째 슬롯 세로 중심

  // 트랙 원: 라벨 카드가 좌우를 먹으므로 남는 중앙 폭·세로에 맞춰 반지름 결정.
  const cy = topPad + (H - topPad) / 2;
  let R = Math.min((H - topPad) * 0.40, (W / 2 - labelW - 22));
  R = Math.max(R, 60);
  const nodeR = Math.min(R * 0.42, slotH * 0.42, 40);

  const rad = d => d * Math.PI / 180;
  // 노드 각도: 반원을 half등분(끝단 0.5 오프셋 → 12시·6시 회피). 우반=오른쪽, 좌반=왼쪽.
  const nodeAt = (k, side) => {
    const frac = (k + 0.5) / half;
    const ang = side === 'R' ? -90 + frac * 180 : -90 - frac * 180;
    return { x: cx + R * Math.cos(rad(ang)), y: cy + R * Math.sin(rad(ang)) };
  };

  let inner = '';
  // 상단 좌우 헤더 텍스트(AS-IS 회색 / TO-BE 포인트색).
  const hFs = Math.max(13, Math.round(Math.min(W, H) * 0.048));
  inner += `<text x="${(cx - R * 0.5).toFixed(1)}" y="20" text-anchor="middle" fill="${GRAY}" font-size="${hFs}" font-weight="800">${tagL}</text>`;
  inner += `<text x="${(cx + R * 0.5).toFixed(1)}" y="20" text-anchor="middle" fill="${a}" font-size="${hFs}" font-weight="800">${tagR}</text>`;
  // 관통 트랙 원(검정 스트로크, 화살표 없음) — 노드 뒤. (중앙 분할선 없음: 사용자 기각)
  inner += `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="none" stroke="#000" stroke-width="1.5"/>`;

  // 좌·우 각 half개: 라벨 카드(세로 슬롯) + 번호 노드(원 위). 인덱스는 우반 0..half-1, 좌반 half..n-1.
  //   노드는 번호 디스크(자족 그래픽) — 콘텐츠(키워드+설명)는 라벨 카드가 담아 더미중복·폰트편차를 원천 차단.
  const numFs = Math.max(12, Math.round(nodeR * 0.78));
  for (const side of ['R', 'L']) {
    for (let k = 0; k < half; k++) {
      const idx = side === 'R' ? k : half + k;
      const right = side === 'R';
      const nc = right ? a : GRAY;
      // 노드(번호 디스크): 관통 원 위 불투명 채움 + 흰 번호.
      const p = nodeAt(k, side);
      const nn = String(idx + 1).padStart(2, '0');
      inner += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${nodeR.toFixed(1)}" fill="${nc}"/>`;
      inner += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="#fff" font-size="${numFs}" font-weight="800">${nn}</text>`;
      // 라벨 카드: 좌/우 세로 균등 슬롯. 우반=오른쪽 가장자리, 좌반=왼쪽 가장자리.
      const lx = right ? W - labelW - 4 : 4;
      const ly = slotY(k) - labelH / 2;
      inner += fo(lx, ly, labelW, labelH, labelCard(idx, nc, seg, labelH, right));
    }
  }
  return `<div style="${bodyBox()}">${svg(W, H, inner, 'height:100%')}</div>`;
}

// 외부 라벨 카드 — card() 부품 재사용은 색·테두리 커스텀이 어려워, 같은 어휘(키워드+설명, 쌩검정)를
//   직접 조립하되 배경/테두리만 seg로 스위치. 텍스트 자체는 content.js 소스(keyword/desc)를 쓴다.
function labelCard(i, nc, seg, h, right) {
  const bg = seg === 'line' ? '#fff' : tint(nc, 0.86);
  const bd = seg === 'line' ? tint(nc, 0.45) : tint(nc, 0.62);
  const al = right ? 'left' : 'right';
  const kwFs = Math.max(11, Math.min(14, Math.round(h * 0.26)));
  const dcFs = Math.max(11, Math.round(kwFs * 0.82));
  const kw = (S.textMode === 'desc' || S.textMode === 'none') ? '' : `<div class="kw" style="font-weight:700;font-size:${kwFs}px;color:#000;text-align:${al};line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical">${keyword(i, S.kwAmt, S.cat)}</div>`;
  const dc = (S.textMode !== 'kw' && S.textMode !== 'none')
    ? `<div class="desc" style="font-size:${dcFs}px;color:#000;text-align:${al};line-height:1.3;margin-top:3px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${desc(S.descAmt, S.cat, 40)}</div>`
    : '';
  return `<div data-node style="width:100%;height:100%;box-sizing:border-box;background:${bg};border:1px solid ${bd};border-radius:9px;padding:6px 11px;display:flex;flex-direction:column;justify-content:center;overflow:hidden">${kw}${dc}</div>`;
}

export const layouts = {
  'cy-ring': drawRing,
  'cy-segments': drawCySegments,
  'cy-ribbon': drawCyRibbon,
  donut: drawDonut,
  'cy-orbit': draw_cyOrbit,
  'cy-polygon': drawCyPolygon,
  'cy-hubside': drawCyHubSide,
  'cy-spiral': drawCySpiral,
  'cy-contrast': drawCyContrast,
};
