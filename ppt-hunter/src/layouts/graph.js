// layouts/graph.js — 그래프 대분류 (실측 차트 5종).
// bar(세로막대)·hbar(가로막대)·line(꺾은선·영역 통합)·pie(파이·도넛 통합)·gauge(반원 게이지).
import { S } from '../state.js';
import { tint, series, onColor, accentInk } from '../colors.js';
import { svg, ringSeg, topBar, fo, bracket, arrowLine, arrowHead } from '../svg.js';
import { card } from '../card.js';
import { areaPx, bodyBox, legend } from '../layout-core.js';
import { dataValues, dataRatios, dataTrend, dataScatterX, dataScatterY } from '../chartdata.js';
import { keyword } from '../content.js';

const D2R = Math.PI / 180;

// 값 라벨 인라인 편집(개선계획 2-B1) — SVG <text>는 contenteditable이 실제 편집 불가(Playwright
// 실측 확인: 클릭+타이핑해도 텍스트 불변) → <text>를 아예 쓰지 않고, 같은 좌표에 fo()로 얹은
// HTML div(contenteditable)가 표시와 입력을 모두 담당한다.
// cx,cy = 라벨 중심 좌표(svg 좌표계). w,h = 오버레이 히트박스 크기.
function numOverlay(key, text, cx, cy, w, h, { fs = 12, weight = 800, color = '#000', align = 'center' } = {}) {
  const jc = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
  const div = `<div contenteditable="true" data-num="${key}" style="width:100%;height:100%;display:flex;align-items:center;justify-content:${jc};font-size:${fs}px;font-weight:${weight};color:${color};outline:none;white-space:nowrap;overflow:visible;line-height:1">${text}</div>`;
  return fo(cx - w / 2, cy - h / 2, w, h, div);
}

// 차트(좌) + 공통 범례(우) 공통 래퍼. 그래프는 미디어 무의미 → legend noMedia.
// inner(=chart+legend flex)만 반환 — 바깥 bodyBox/quotePanel 배치는 withQuotePanel이 담당.
function chartWithLegend(chart, chartW, n, cols, a, A, label) {
  const box = `<div style="flex:0 0 ${chartW.toFixed(0)}px;display:flex;align-items:stretch;min-width:0">${chart}</div>`;
  return `<div style="flex:1 1 0;min-width:0;display:flex;gap:18px;align-items:stretch">${box}${legend(n, cols, a, A, { noMedia: true, label })}</div>`;
}

// quotePanel이 켜졌을 때 그래프 폭 계수(좌측 ~55%). 각 draw가 chartWidth(A)로 chartW를 정한다.
function quoteOn() { return S.quotePanel === '2' || S.quotePanel === '3' || S.quotePanel === '4'; }
function chartWidth(A) { return A.w * (quoteOn() ? 0.30 : 0.5); }

// ── G-Q2 핵심설명 연결 화살표 3안 ── 등방 svg(W×W) 안, 0도(가로) 진행. R2: block=채움 폴리곤(stroke無),
//   line/dline=stroke이나 등방 좌표라 두께 균일(par=meet). 크기는 svg 박스(W=패널높이 비례)에 종속.
//   색=lineOpts 파생 팔레트(tint(a,-0.1)). arrowLine/arrowHead(svg.js 정삼각촉) 재사용.
function quoteArrowSvg(a, W) {
  const col = tint(a, -0.1);
  const style = S.quoteArrow || 'line';
  const cy = W / 2, x1 = 4, x2 = W - 5;
  if (style === 'block') {
    // PPT 블록화살표(통짜 폴리곤 — 몸통+넓은 삼각촉). 등방이라 두께 왜곡 없음.
    return arrowLine(x1, cy, x2, cy, { color: col, width: 4, headStyle: 'block' });
  }
  if (style === 'dline') {
    // 이중선: 평행 얇은 실선 2줄 + 정삼각촉 1개(촉은 몸통 끝에서 뒤로).
    const off = 3.2, w = 1.6;
    const seg = (y) => `<line x1="${x1}" y1="${y.toFixed(1)}" x2="${(x2 - 2).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="butt"/>`;
    return seg(cy - off) + seg(cy + off) + arrowHead(x2, cy, 0, { style: 'tri', color: col, width: 2.4 });
  }
  // line(기본): 가는 실선 + 정삼각촉(cap=butt로 이음새 없음).
  return `<line x1="${x1}" y1="${cy}" x2="${(x2 - 1).toFixed(1)}" y2="${cy}" stroke="${col}" stroke-width="2" stroke-linecap="butt"/>`
    + arrowHead(x2, cy, 0, { style: 'tri', color: col, width: 2.4 });
}

// ── B5 공통 인용 패널 래퍼 ──
// off: inner(그래프+범례)를 bodyBox로 감싸 그대로 반환(기존 동작 보존).
// on : [그래프+범례 ~55%] → 화살표 → [우측 세로 인용카드 2~3(공통 card 경유)]. 카드는 data-node(겹침 게이트),
//      card()가 아이콘·번호·구분선 등 기존 카드 옵션을 자동 적용. 그래프 영역은 data-graph-region으로
//      감싸 export가 그 bbox만 네이티브 차트로 뽑고 인용카드는 walk로 트레이스(이미지 폴백 금지).
function withQuotePanel(inner, n, a, A) {
  if (!quoteOn()) {
    return `<div style="${bodyBox()};display:flex;align-items:stretch">${inner}</div>`;
  }
  const qn = S.quotePanel === '4' ? 4 : S.quotePanel === '3' ? 3 : 2;   // G-Q1: 4 추가
  const arrowW = S.quoteArrow === 'none' ? 18 : 52;
  // 좌: 그래프+범례(그대로) — data-graph-region으로 감싸 export bbox 기준점.
  const graphRegion = `<div data-graph-region style="flex:1 1 0;min-width:0;display:flex;align-items:stretch">${inner}</div>`;
  // 중앙 화살표(0도, 세로 중앙) — G-Q2 3안(line|block|dline). 등방 svg(meet)에서만 stroke(R2).
  // 색=팔레트 파생(tint(a,-0.1)) — 순검정·기본회색 게이트 회피. 크기=패널 높이 비례(과대 금지).
  const arrow = S.quoteArrow === 'none'
    ? `<div style="flex:0 0 ${arrowW}px;display:flex;align-items:center;justify-content:center"><div style="height:78%;width:1px;background:${tint(a, 0.72)}"></div></div>`
    : `<div style="flex:0 0 ${arrowW}px;display:flex;align-items:center;justify-content:center">`
      + `<div style="width:${arrowW}px;height:${arrowW}px">${svg(arrowW, arrowW, quoteArrowSvg(a, arrowW), 'height:100%;width:100%')}</div></div>`;
  // 우: 세로 인용카드 qn개(공통 card 경유). count가 항목수라 카드 텍스트는 0..qn-1 슬롯 재사용.
  const cardsW = A.w * 0.32;
  const cardH = (A.h - (qn - 1) * 12) / qn;
  const cards = [...Array(qn).keys()].map(i =>
    `<div data-node style="flex:1 1 0;min-height:0;display:flex">${card(i, { noMedia: true, extra: 'flex:1', cellW: cardsW, cellH: cardH })}</div>`
  ).join('');
  const cardCol = `<div style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:12px;justify-content:center">${cards}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:14px;align-items:stretch">${graphRegion}${arrow}${cardCol}</div>`;
}

// ── D4 축 컨트롤: Y축 시작/끝/눈금 오버라이드(문자열, ''=auto). 유효성 실패 시 자동 폴백(에러로 안 죽게). ──
// auto: 데이터가 정하는 [autoLo, autoHi]를 그대로 반환. 사용자 값이 유효하면 그 범위로 대체.
// step은 표시용(현재 렌더는 값축 눈금선을 그리지 않으므로 스케일에만 영향 없음) — 검증만 하고 무시.
function axisRange(autoLo, autoHi) {
  let lo = autoLo, hi = autoHi;
  const pMin = S.yMin, pMax = S.yMax, pStep = S.yStep;
  const nMin = pMin !== '' && pMin != null ? Number(pMin) : NaN;
  const nMax = pMax !== '' && pMax != null ? Number(pMax) : NaN;
  const nStep = pStep !== '' && pStep != null ? Number(pStep) : NaN;
  // min<max 아니면 폴백(둘 다 유효할 때만 사용자 범위 채택).
  if (Number.isFinite(nMin) && Number.isFinite(nMax) && nMin < nMax) { lo = nMin; hi = nMax; }
  else {
    // 한쪽만 유효 → 그 쪽만 덮어쓰되 여전히 lo<hi 보장.
    if (Number.isFinite(nMin) && nMin < hi) lo = nMin;
    if (Number.isFinite(nMax) && nMax > lo) hi = nMax;
  }
  if (!(hi > lo)) { lo = autoLo; hi = autoHi; }               // 최종 안전망
  // step>0 아니면 무시(현재 눈금선 미표시라 스케일 영향 없음).
  const step = Number.isFinite(nStep) && nStep > 0 ? nStep : null;
  return { lo, hi, step };
}

// ── G-Y1 값축 수평 눈금선 ──
// yGrid on일 때만 그린다. 눈금 위치 = yStep 지정 시 lo..hi 사이 그 간격, 미지정 시 4등분.
// R2: 눈금선은 stroke 요소이므로 non-scaling-stroke 부여(비등방 svg=산점도에서 두께 균일).
//   등방 svg(막대·꺾은선)에도 무해. 색=팔레트(순검정·기본회색 게이트 회피).
// orient='h': 값축=세로 → 수평선(막대·꺾은선·산점도). orient='v': 값축=가로 → 수직선(가로막대).
function gridColor(a) {
  const c = S.yGridColor || 'gray';
  return c === 'ink' ? accentInk(a) : c === 'soft' ? tint(a, 0.55) : '#c9cdd2';
}
function yGridLines(a, { lo, hi, step }, geom, orient = 'h') {
  if (!S.yGrid) return '';
  const col = gridColor(a);
  const w = Number.isFinite(+S.yGridW) && +S.yGridW > 0 ? +S.yGridW : 0.5;
  const NSS = ' vector-effect="non-scaling-stroke"';
  const span = Math.max(1e-6, hi - lo);
  // 눈금 값 목록: step 유효(>0, 20칸 이하)면 그 간격, 아니면 4등분.
  const ticks = [];
  if (step && step > 0 && span / step <= 20) {
    const first = Math.ceil(lo / step) * step;
    for (let v = first; v <= hi + 1e-6; v += step) ticks.push(v);
  } else {
    for (let k = 0; k <= 4; k++) ticks.push(lo + (k / 4) * span);
  }
  let s = '';
  for (const v of ticks) {
    const t = (v - lo) / span;                                // 0(하/좌)..1(상/우)
    if (orient === 'v') {
      const x = (geom.x0 + t * geom.plotW).toFixed(1);
      s += `<line x1="${x}" y1="${geom.top.toFixed(1)}" x2="${x}" y2="${geom.bot.toFixed(1)}" stroke="${col}" stroke-width="${w}"${NSS}/>`;
    } else {
      const y = (geom.baseY - t * geom.plotH).toFixed(1);
      s += `<line x1="${geom.x0.toFixed(1)}" y1="${y}" x2="${geom.x1.toFixed(1)}" y2="${y}" stroke="${col}" stroke-width="${w}"${NSS}/>`;
    }
  }
  return s;
}

function growthSummary(vals) {
  if (!vals || vals.length < 2) return null;
  const start = Number(vals[0]), end = Number(vals[vals.length - 1]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0) return null;
  const multiple = end / start;
  const pct = (end - start) / start * 100;
  const years = Math.max(1, vals.length - 1);
  const cagr = (Math.pow(multiple, 1 / years) - 1) * 100;
  const up = pct >= 0;
  return {
    main: up
      ? `${multiple.toFixed(multiple >= 10 ? 1 : 2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}배 성장`
      : `${Math.abs(Math.round(pct))}% 감소`,
    sub: up
      ? `+${Math.round(pct)}% 상승 · CAGR ${Math.round(cagr)}%`
      : `${multiple.toFixed(2).replace(/(\.\d)0$/, '$1')}배 수준 · CAGR ${Math.round(cagr)}%`,
  };
}

// ── 세로 막대 ──
function drawBar() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = dataValues(n), cols = series(a, n);
  const maxV = Math.max(...vals);
  const rng = axisRange(0, maxV);                             // D4: 값축 0..max → 사용자 지정 시 lo..hi
  const { lo, hi } = rng;
  const span = Math.max(1e-6, hi - lo);
  const cW = chartWidth(A);
  const chartW = cW, chartH = A.h;
  const padTop = S.growthNote && n >= 2 ? 54 : 22, padBot = 14;
  const plotH = chartH - padTop - padBot;
  const slot = chartW / n, barW = Math.min(64, slot * 0.6);
  const baseY = chartH - padBot;
  const hOf = v => Math.max(0, Math.min(1, (v - lo) / span)) * plotH;   // lo 아래는 0, hi 위는 풀
  // G-Y1: 눈금선을 축선·막대보다 먼저(뒤에) 깐다.
  let inner = yGridLines(a, rng, { x0: 0, x1: chartW, baseY, plotH });
  inner += `<line x1="0" y1="${baseY.toFixed(1)}" x2="${chartW.toFixed(1)}" y2="${baseY.toFixed(1)}" stroke="${tint(a, 0.55)}" stroke-width="1.2"/>`;
  for (let i = 0; i < n; i++) {
    const h = hOf(vals[i]), x = slot * i + (slot - barW) / 2, y = baseY - h;
    inner += S.barRound
      ? topBar(x, y, barW, Math.max(0, h), Math.min(barW / 2, 14), cols[i])
      : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="3" fill="${cols[i]}"/>`;
    inner += numOverlay(`num:val:${i}`, vals[i], x + barW / 2, y - 13, Math.max(barW, 34), 20, { fs: 12, color: accentInk(a) });
  }
  if (S.growthNote && n >= 2) {
    const msg = growthSummary(vals);
    if (msg) {
      const xA = (slot - barW) / 2 + barW / 2;
      const xB = slot * (n - 1) + (slot - barW) / 2 + barW / 2;
      const yA = baseY - hOf(vals[0]);
      const yB = baseY - hOf(vals[n - 1]);
      const y = Math.max(10, Math.min(yA, yB) - 32);
      const col = tint(a, -0.08);
      inner += `<path d="M${xA.toFixed(1)} ${y.toFixed(1)} V${(y + 8).toFixed(1)} M${xA.toFixed(1)} ${y.toFixed(1)} H${xB.toFixed(1)} M${xB.toFixed(1)} ${y.toFixed(1)} V${(y + 8).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      const tx = (xA + xB) / 2;
      inner += fo(tx - 108, y - 30, 216, 26,
        `<div style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:100%;white-space:nowrap;color:${accentInk(a)};line-height:1">
          <b style="font-size:14px;font-weight:900">${msg.main}</b><span style="font-size:10px;font-weight:700;color:${tint(a, -0.22)}">${msg.sub}</span>
        </div>`);
    }
  }
  const chart = svg(chartW, chartH, inner, 'height:100%');
  return withQuotePanel(chartWithLegend(chart, chartW, n, cols, a, A), n, a, A);
}

// ── 가로 막대 ──
function drawHBar() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = dataValues(n), cols = series(a, n);
  const maxV = Math.max(...vals);
  const rng = axisRange(0, maxV);                            // D4: 값축 lo..hi
  const { lo, hi } = rng;
  const span = Math.max(1e-6, hi - lo);
  const chartW = chartWidth(A) * (quoteOn() ? 1 : 0.92), chartH = A.h;
  const padRight = 30;
  const plotW = chartW - padRight;
  const slot = chartH / n, barH = Math.min(46, slot * 0.62);
  const rx = S.barRound ? Math.min(barH / 2, 12) : 3;
  const wOf = v => Math.max(0, Math.min(1, (v - lo) / span)) * plotW;
  // G-Y1: 가로막대는 값축이 가로 → 수직 눈금선(막대보다 먼저).
  let inner = yGridLines(a, rng, { x0: 0, plotW, top: 0, bot: chartH }, 'v');
  for (let i = 0; i < n; i++) {
    const w = wOf(vals[i]), y = slot * i + (slot - barH) / 2;
    inner += `<rect x="0" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${barH.toFixed(1)}" rx="${rx}" fill="${cols[i]}"/>`;
    inner += numOverlay(`num:val:${i}`, vals[i], w + 7 + 14, y + barH / 2, 32, Math.min(barH, 20), { fs: 12, color: accentInk(a), align: 'left' });
  }
  const chart = svg(chartW, chartH, inner, 'height:100%');
  return withQuotePanel(chartWithLegend(chart, chartW, n, cols, a, A), n, a, A);
}

function drawKpiBar() {
  const n = Math.min(S.count, 6), a = S.accent, A = areaPx();
  const vals = dataValues(n), cols = series(a, n);
  const maxV = Math.max(...vals, 1);
  const stats = [
    { k: 'MAX', v: Math.max(...vals), s: '최고값' },
    { k: 'AVG', v: Math.round(vals.reduce((x, y) => x + y, 0) / n), s: '평균' },
    { k: 'MIN', v: Math.min(...vals), s: '최저값' },
  ];
  const statCards = stats.map((x, i) => `<div data-node style="flex:1 1 0;min-width:0;border-left:${i ? `1px solid ${tint(a, 0.76)}` : '0'};padding:0 18px;display:flex;flex-direction:column;justify-content:center;gap:5px">
    <div style="font-size:11px;font-weight:850;color:${tint(accentInk(a), -0.22)};letter-spacing:0">${x.k}</div>
    <div style="font-size:28px;font-weight:900;color:${i === 0 ? accentInk(a) : '#202936'};line-height:1">${x.v}</div>
    <div style="font-size:12px;font-weight:650;color:#69727d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${x.s}</div>
  </div>`).join('');
  const rows = vals.map((v, i) => {
    const pct = Math.max(2, Math.round(v / maxV * 100));
    return `<div data-node style="display:grid;grid-template-columns:minmax(96px,.7fr) minmax(0,2.2fr) 54px;align-items:center;gap:14px;min-height:0">
      <div class="kw" contenteditable="true" style="outline:none;font-size:13px;font-weight:800;color:#000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${keyword(i, 1, 'graph')}</div>
      <div style="height:18px;background:${tint(a, 0.91)};border-radius:999px;overflow:hidden;position:relative">
        <div style="width:${pct}%;height:100%;border-radius:999px;background:${cols[i]}"></div>
      </div>
      <div contenteditable="true" data-num="num:val:${i}" style="outline:none;text-align:right;font-size:15px;font-weight:900;color:${tint(accentInk(a), -0.36)}">${v}</div>
    </div>`;
  }).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:18px;min-height:0">
    <div style="flex:0 0 96px;display:flex;border:1px solid ${tint(a, 0.72)};border-radius:8px;background:${tint(a, 0.965)};overflow:hidden">${statCards}</div>
    <div style="flex:1 1 0;display:flex;flex-direction:column;justify-content:center;gap:${Math.max(10, Math.min(18, A.h / n * 0.12))}px;min-height:0">${rows}</div>
  </div>`;
}

// ── 꺾은선 (영역 채움·표식·선 옵션 통합) ──
function drawLine() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = dataTrend(n), cols = series(a, n);
  const maxV = Math.max(...vals), minV = Math.min(...vals);
  const rng = axisRange(minV, maxV);                         // D4: 값축 min..max → 사용자 지정 시 lo..hi
  const { lo, hi } = rng;
  const span = Math.max(1e-6, hi - lo);
  const chartW = chartWidth(A) * (quoteOn() ? 1 : 1.04), chartH = A.h;
  const padTop = 22, padBot = 14, padX = 14;
  const plotH = chartH - padTop - padBot, plotW = chartW - padX * 2;
  const baseY = chartH - padBot;
  const pxFn = i => padX + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const pyFn = v => padTop + (1 - Math.max(0, Math.min(1, (v - lo) / span))) * plotH;
  const pts = vals.map((v, i) => [pxFn(i), pyFn(v)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');

  const markerType = S.lineMarkerType || 'fill';
  const markerSize = S.lineMarkerSize ?? 4;
  const strokeType = S.lineStrokeType || 'solid';
  const strokeW = S.lineStrokeW ?? 2.4;
  const showArea = !!S.lineArea;

  let dashStr = '';
  if (strokeType === 'dash') dashStr = ` stroke-dasharray="${(strokeW * 3.2).toFixed(1)} ${(strokeW * 2.2).toFixed(1)}"`;
  else if (strokeType === 'dot') dashStr = ` stroke-dasharray="0.1 ${(strokeW * 2.4).toFixed(1)}"`;

  let defs = '', areaSvg = '';
  if (showArea) {
    const gid = `la${a.replace(/#/g, '')}`;
    defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}" stop-opacity="0.38"/><stop offset="1" stop-color="${a}" stop-opacity="0.03"/></linearGradient></defs>`;
    const fillD = `${d} L${pts[pts.length - 1][0].toFixed(1)} ${baseY.toFixed(1)} L${pts[0][0].toFixed(1)} ${baseY.toFixed(1)} Z`;
    areaSvg = `<path d="${fillD}" fill="url(#${gid})" stroke="none"/>`;
  }

  const axisLine = `<line x1="0" y1="${baseY.toFixed(1)}" x2="${chartW.toFixed(1)}" y2="${baseY.toFixed(1)}" stroke="${tint(a, 0.55)}" stroke-width="1.2"/>`;
  const linePath = `<path d="${d}" fill="none" stroke="${a}" stroke-width="${strokeW}"${dashStr} stroke-linejoin="round" stroke-linecap="round"/>`;

  let markers = '';
  const labelOff = markerType !== 'none' ? markerSize + 5 : 8;
  pts.forEach(([x, y], i) => {
    if (markerType === 'fill') {
      markers += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${markerSize}" fill="${a}"/>`;
    } else if (markerType === 'open') {
      const sw2 = Math.max(1.5, strokeW * 0.7).toFixed(1);
      markers += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${markerSize}" fill="white" stroke="${a}" stroke-width="${sw2}"/>`;
    }
    markers += numOverlay(`num:trend:${i}`, vals[i], x, y - labelOff - 8, 34, 18, { fs: 11, color: accentInk(a) });
  });

  // G-Y1: 눈금선은 축선·영역·선보다 먼저(뒤에).
  const gridSvg = yGridLines(a, rng, { x0: 0, x1: chartW, baseY, plotH });
  const chart = svg(chartW, chartH, defs + gridSvg + axisLine + areaSvg + linePath + markers, 'height:100%');
  return withQuotePanel(chartWithLegend(chart, chartW, n, cols, a, A), n, a, A);
}

// ── 파이 (도넛 옵션 통합) ──
function drawPie() {
  const n = S.count, a = S.accent, A = areaPx();
  const r = dataRatios(n), cols = series(a, n);
  // 오버라이드로 합이 100이 아니게 될 수 있으므로 각도는 실제 합 기준으로 재정규화(100 고정 금지).
  // 표시값(%)은 오버라이드된 값 그대로 노출 — 정규화는 각도 계산에만 적용.
  const sum = r.reduce((x, y) => x + y, 0) || 1;
  const sz = Math.min(chartWidth(A), A.h);
  const cx = sz / 2, cy = A.h / 2, R = sz * 0.46;
  const donut = !!S.pieDonut;
  const style = S.donutStyle || 'classic';
  const hole = style === 'slim' ? Math.max(S.pieDonutSize ?? 50, 72)
    : style === 'center' ? Math.max(S.pieDonutSize ?? 50, 58)
    : (S.pieDonutSize ?? 50);
  const rInner = donut ? R * (hole / 100) : 0.01;
  const lR = donut ? (R + rInner) / 2 : R * 0.6;
  let inner = '', acc = -90;
  for (let i = 0; i < n; i++) {
    const a1 = acc + r[i] / sum * 360;
    inner += n === 1
      ? (donut
          ? ringSeg(cx, cy, R, rInner, 0, 359.99, cols[i])
          : `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="${cols[i]}"/>`)
      : ringSeg(cx, cy, R, rInner, acc, a1, cols[i]);
    if (r[i] / sum * 100 >= 8) {
      const mid = (acc + a1) / 2 * D2R;
      const lx = cx + lR * Math.cos(mid), ly = cy + lR * Math.sin(mid);
      inner += numOverlay(`num:ratio:${i}`, r[i] + '%', lx, ly, 40, 18, { fs: 12, color: onColor(cols[i]) });
    }
    acc = a1;
  }
  if (donut && style === 'center') {
    const topIdx = r.reduce((best, v, i) => v > r[best] ? i : best, 0);
    inner += `<circle cx="${cx}" cy="${cy}" r="${(rInner * 0.88).toFixed(1)}" fill="#fff" stroke="${tint(a, 0.82)}" stroke-width="1"/>`;
    inner += fo(cx - rInner * 0.72, cy - 25, rInner * 1.44, 50,
      `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1">
        <div style="font-size:22px;font-weight:900;color:${accentInk(a)}">${r[topIdx]}%</div>
        <div style="margin-top:5px;font-size:10px;font-weight:800;color:#69727d;white-space:nowrap">최대 비중</div>
      </div>`);
  }
  const chart = `<div style="flex:0 0 ${sz.toFixed(0)}px;display:flex;align-items:center">${svg(sz, A.h, inner, 'height:100%')}</div>`;
  const pieGap = style === 'slim' ? 24 : 18;
  const pieInner = `<div style="flex:1 1 0;min-width:0;display:flex;gap:${pieGap}px;align-items:center">${chart}${legend(n, cols, a, A, { noMedia: true, label: i => r[i] + '%' })}</div>`;
  return withQuotePanel(pieInner, n, a, A);
}

// ── 반원 게이지(격자 배치) — 각 항목 % 독립. 원칙①: 게이지 아래 키워드는 card(bare, noMedia) ──
function gaugeCell(i, v, cols, a, cellW, cellH) {
  const W = 100, H = 58, cx = 50, cy = 52, R = 42, sw = 12;
  const a1 = 180 + Math.max(0, Math.min(100, v)) / 100 * 180;

  let track, valArc;
  if (S.gaugeRound) {
    const Rm = R - sw / 2;
    const arcSeg = (d0, d1, col) => {
      const x1 = (cx + Rm * Math.cos(d0 * D2R)).toFixed(1), y1 = (cy + Rm * Math.sin(d0 * D2R)).toFixed(1);
      const x2 = (cx + Rm * Math.cos(d1 * D2R)).toFixed(1), y2 = (cy + Rm * Math.sin(d1 * D2R)).toFixed(1);
      const lg = Math.abs(d1 - d0) >= 180 ? 1 : 0;
      return `<path d="M${x1} ${y1} A${Rm.toFixed(1)} ${Rm.toFixed(1)} 0 ${lg} 1 ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
    };
    track = arcSeg(180, 360, tint(a, 0.78));
    valArc = v > 0 ? arcSeg(180, a1, cols[i]) : '';
  } else {
    track = ringSeg(cx, cy, R, R - sw, 180, 360, tint(a, 0.78));
    valArc = v > 0 ? ringSeg(cx, cy, R, R - sw, 180, a1, cols[i]) : '';
  }

  const pctFs = 18;
  const pct = `<text x="${cx}" y="${(cy - 4).toFixed(1)}" text-anchor="middle" font-size="${pctFs}" font-weight="900" fill="${accentInk(a)}">${v}<tspan font-size="${Math.round(pctFs * 0.6)}" font-weight="800">%</tspan></text>`;
  const gap = 8;
  const gH = Math.max(44, Math.min(92, cellH * 0.42));
  const gW = Math.min(cellW, gH / (H / W));
  const gauge = `<div style="flex:0 0 ${gH.toFixed(0)}px;height:${gH.toFixed(0)}px;width:${gW.toFixed(0)}px">${svg(W, H, track + valArc + pct, 'height:100%;width:100%')}</div>`;
  const bodyH = Math.max(30, cellH - gH - gap);
  const body = card(i, { bare: true, noMedia: true, extra: `flex:1 1 0;min-height:0;width:100%`, cellW, cellH: bodyH });
  return `<div data-node style="min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${gap}px;overflow:hidden">${gauge}${body}</div>`;
}

function drawGauge() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = dataValues(n), cols = series(a, n); // 막대에서 고친 값(num:val:i)이 게이지에도 반영
  const perRow = n <= 4 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const gap = 14;
  const cellW = A.w / perRow - gap, cellH = A.h / rows - (rows > 1 ? gap : 0);
  const cells = [...Array(n).keys()].map(i => gaugeCell(i, vals[i], cols, a, cellW, cellH)).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${perRow},1fr);grid-auto-rows:1fr;gap:${gap}px;align-content:center">${cells}</div>`;
}

// ── 산점도 (#30, 레퍼 IR 105760 p17) — 두 축 지표의 상관 분포. 점 4~10 ──
// x=가로축 지표, y=세로축 지표. 축은 좌·하 직선 2개(90도), 라벨은 점 우상단 직교 배치(사선 지시선 금지).
// growthNote 옵션: 상관을 대표하는 두 점(최저x·최고x) 사이에 ㄱ자 브래킷 + 증가율% 주석(90도만).
function drawScatter() {
  const n = S.count, a = S.accent, A = areaPx();
  const xs = dataScatterX(n), ys = dataScatterY(n), cols = series(a, n);
  const chartW = chartWidth(A), chartH = A.h;
  // B2: growthNote는 플롯 우측에 세로 브래킷+% 라벨을 놓는다 → 라벨 폭만큼 우측 마진 확보(잘림 방지).
  const noteRoom = S.growthNote ? 48 : 0;
  const padL = 26, padR = 22 + noteRoom, padTop = 20, padBot = 24;
  const plotW = chartW - padL - padR, plotH = chartH - padTop - padBot;
  const x0 = padL, y0 = chartH - padBot;                     // 원점(좌하)
  // X는 0~100 정규화 고정(더미 0~100 분포). Y는 D4 축 컨트롤로 lo..hi 조정 가능(기본 0~100).
  const SX = 100;
  const { lo: yLoS, hi: yHiS } = axisRange(0, 100);
  const ySpan = Math.max(1e-6, yHiS - yLoS);
  const px = v => x0 + Math.max(0, Math.min(SX, v)) / SX * plotW;
  const py = v => y0 - Math.max(0, Math.min(1, (v - yLoS) / ySpan)) * plotH;

  const axisCol = tint(a, 0.5), gridCol = tint(a, 0.82);
  const NSS = ' vector-effect="non-scaling-stroke"';
  // 세로 격자선(X축, 옅음 4등분) — 항상. non-scaling-stroke(게이트13·R2).
  let grid = '';
  for (let k = 1; k <= 4; k++) {
    const gx = x0 + k / 4 * plotW;
    grid += `<line x1="${gx.toFixed(1)}" y1="${padTop}" x2="${gx.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="${gridCol}" stroke-width="1"${NSS}/>`;
  }
  // 가로 격자선(값축) — G-Y1: yGrid on이면 사용자 색·굵기·yStep 반영, off면 기존 옅은 4등분 유지.
  if (S.yGrid) {
    grid += yGridLines(a, { lo: yLoS, hi: yHiS, step: axisRange(0, 100).step },
      { x0, x1: x0 + plotW, baseY: y0, plotH });
  } else {
    for (let k = 1; k <= 4; k++) {
      const gy = y0 - k / 4 * plotH;
      grid += `<line x1="${x0}" y1="${gy.toFixed(1)}" x2="${(x0 + plotW).toFixed(1)}" y2="${gy.toFixed(1)}" stroke="${gridCol}" stroke-width="1"${NSS}/>`;
    }
  }
  // 축(좌·하 직선 2개, 90도만) — 굵게.
  const axes = `<line x1="${x0}" y1="${padTop}" x2="${x0}" y2="${y0.toFixed(1)}" stroke="${axisCol}" stroke-width="1.4"${NSS}/>`
    + `<line x1="${x0}" y1="${y0.toFixed(1)}" x2="${(x0 + plotW).toFixed(1)}" y2="${y0.toFixed(1)}" stroke="${axisCol}" stroke-width="1.4"${NSS}/>`;

  // 점 + 직교 라벨(점 우상단). 라벨=값 (x,y)를 인라인 편집(num:sx:i / num:sy:i) 연동.
  // G-S1: scatterDotR(0.5~3.5)로 점 반지름 배율, scatterLabelFs(9~18px)로 라벨 폰트.
  let dots = '';
  const R = 5.5 * (Number.isFinite(+S.scatterDotR) && +S.scatterDotR > 0 ? +S.scatterDotR : 1);
  const lfs = Number.isFinite(+S.scatterLabelFs) && +S.scatterLabelFs > 0 ? +S.scatterLabelFs : 11;
  for (let i = 0; i < n; i++) {
    const cx = px(xs[i]), cy = py(ys[i]);
    dots += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" fill="${cols[i]}"/>`;
    // 우상단 직교(수직 위) — 겹침 방지로 라벨은 점 바로 위. 값은 y지표(주지표) 표시. 폰트에 맞춰 오버레이 높이·오프셋 확대.
    dots += numOverlay(`num:sy:${i}`, ys[i], cx, cy - R - lfs + 2, Math.max(30, lfs * 2.6), lfs + 6, { fs: lfs, color: accentInk(a) });
  }

  // growthNote(선택): x 최소→최대 두 점 사이 ㄱ자 브래킷 + 증가율%. bracket()은 직선 3획(90도).
  let note = '';
  if (S.growthNote && n >= 2) {
    let lo = 0, hi = 0;
    for (let i = 1; i < n; i++) { if (xs[i] < xs[lo]) lo = i; if (xs[i] > xs[hi]) hi = i; }
    if (lo !== hi) {
      const yLo = ys[lo], yHi = ys[hi];
      const pct = yLo > 0 ? Math.round((yHi - yLo) / yLo * 100) : 0;
      const topY = py(Math.max(yLo, yHi)), botY = py(Math.min(yLo, yHi));
      const bx = x0 + plotW + 8;                              // 우측 여백에 세로 브래킷(팔=왼쪽=점 쪽)
      const len = Math.max(6, botY - topY);
      note += bracket(bx, topY, len, 'left', { color: tint(a, -0.1), width: 1.4, arm: 7 });
      const sign = pct >= 0 ? '+' : '';
      note += fo(bx + 3, (topY + botY) / 2 - 9, 40, 18,
        `<div style="font-size:11px;font-weight:800;color:${accentInk(a)};white-space:nowrap;line-height:1">${sign}${pct}%</div>`);
    }
  }

  const chart = svg(chartW, chartH, grid + axes + dots + note, 'height:100%', 'none');
  return withQuotePanel(chartWithLegend(chart, chartW, n, cols, a, A), n, a, A);
}

// (구 drawGraphQuote 폐지 — B5) 좌그래프→화살표→우인용 배치는 전 그래프 variant 공통 옵션
// quotePanel/quoteArrow(withQuotePanel)로 승격. 인용카드 스택 로직은 withQuotePanel이 재사용한다.

export const layouts = {
  'gr-bar': drawBar, 'gr-hbar': drawHBar, 'gr-line': drawLine,
  'gr-pie': drawPie, 'gr-gauge': drawGauge, 'gr-kpibar': drawKpiBar,
  'gr-scatter': drawScatter,
};
