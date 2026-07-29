// layouts/stat.js — 강조·수치 대분류. 빅넘버 그리드(보조 시각요소 옵션) / 히어로 / KPI 4분할 / 배지 / 인용구.
// 수치는 골격 소관, 키워드+설명은 공통 card(bare) — 원칙①. statViz 옵션으로 셀 보조 시각요소 분기.
import { S } from '../state.js';
import { photoBox } from '../card.js';
import { tint, accentInk, onColor } from '../colors.js';
import { statVals } from '../dummy.js';
import { keyword, desc } from '../content.js';
import { areaPx, bodyBox, vAlignFlex } from '../layout-core.js';
import { statCard, heroStat, statMiniRow, donutStat, gaugeStat, sparkStat, growthStat } from '../components/statCard.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function statBodyCard(i, cellH, a, { handle = '', photo = false } = {}) {
  const compact = cellH < 100;
  const handleAttr = handle ? ` data-handle="${handle}"` : '';
  const lower = photo ? `<div style="width:100%;height:${Math.max(28, Math.round(cellH * 0.38))}px;margin-top:auto;padding-top:6px;border-top:1px solid ${tint(a, 0.72)};box-sizing:border-box">${photoBox(i, 'width:100%;height:100%;border-radius:7px')}</div>` : '';
  return `<div data-node${handleAttr} style="flex:0 0 ${Math.round(cellH)}px;height:${Math.round(cellH)}px;min-width:0;min-height:0;width:100%;background:#fff;border:1px solid ${tint(a, 0.72)};border-radius:10px;padding:${compact ? 8 : 10}px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:5px;overflow:hidden">`
    + `<div class="kw" data-el="kw" contenteditable="true" style="font-size:12px;line-height:1.25;font-weight:750;color:#000;white-space:normal;overflow-wrap:anywhere">${keyword(i, 1, 'stat')}</div>`
    + `<div class="desc" data-el="desc" contenteditable="true" style="font-size:11px;line-height:1.32;color:#000;white-space:normal;overflow-wrap:anywhere">${desc(S.descAmt || 2, 'stat', photo ? (compact ? 12 : 20) : compact ? 22 : 32)}</div>${lower}</div>`;
}

// 빅넘버 셀: statViz 옵션에 따라 보조 시각요소 분기 (delta/bar/none/donut/gauge/spark)
function statGridCell(i, v, opts) {
  const viz = S.statViz || 'delta';
  const align = S.statAlign || 'left';
  if (viz === 'donut') return donutStat(i, v, opts);   // 그래픽 중앙형 — 정렬 옵션 무관
  if (viz === 'gauge') return gaugeStat(i, v, opts);
  if (viz === 'spark') return sparkStat(i, v, { ...opts, align });
  return statCard(i, v, { ...opts, mode: viz === 'bar' ? 'bar' : viz === 'none' ? 'none' : 'badge', align });
}

function drawBignum() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n);
  const gap = 12, photoW = A.w * 0.41, rightW = A.w - photoW - 18;
  const grid4 = n === 4 && (S.bignumLayout || 'grid') === 'grid';
  const cols = n > 4 ? 2 : grid4 ? 2 : 1, rows = Math.ceil(n / cols);
  const cellW = (rightW - gap * (cols - 1)) / cols, cellH = (A.h - gap * (rows - 1)) / rows;
  const cells = [...Array(n).keys()].map(i => statCard(i, vals[i], { cellW, cellH, accent: a, mode: 'badge', align: 'left' })).join('');
  const photo = `<div data-node style="min-width:0;min-height:0;overflow:hidden;border-radius:15px">${photoBox(0, 'width:100%;height:100%;border-radius:15px')}</div>`;
  return `<div style="${bodyBox()};display:grid;grid-template-columns:minmax(0,0.82fr) minmax(0,1.18fr);gap:18px;align-items:stretch">${photo}<div style="min-width:0;min-height:0;display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px">${cells}</div></div>`;
}

// KPI 카드 — 4열×최대 2행. 4개는 4×1, 5~8개는 4×2로 늘어난다.
function drawKpi() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n), cols = Math.min(4, n), rows = Math.ceil(n / cols), gap = 12;
  const cellW = (A.w - gap * (cols - 1)) / cols;
  const cellH = (A.h - gap * (rows - 1)) / rows;
  const cells = [...Array(n).keys()].map(i => statGridCell(i, vals[i], { cellW, cellH, accent: a })).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px">${cells}</div>`;
}

// 히어로형 — 첫 수치 대형 강조 + 나머지 보조 행
function drawBignumHero() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n);
  const hero = heroStat(0, vals[0], { cellW: A.w * 0.52, cellH: A.h, accent: a });
  const rows = [...Array(Math.max(0, n - 1)).keys()].map(k => statMiniRow(k + 1, vals[k + 1], a)).join('');
  const right = n > 1 ? `<div style="display:flex;flex-direction:column;gap:10px;min-height:0">${rows}</div>` : '';
  return `<div style="${bodyBox()};display:grid;grid-template-columns:${n > 1 ? '1.25fr 1fr' : '1fr'};gap:12px">${hero}${right}</div>`;
}

// ── 원형 결과 배지 (F-72) — 원 안 수치 = 골격 소관, 원 아래 키워드+설명 = card(bare) ──

// 글자폭 추정(em): 한글/전각 ≈ 1.0, 숫자·기호 ≈ 0.62
const wEst = s => [...s].reduce((t, ch) => t + (ch.charCodeAt(0) > 0x2000 ? 1 : 0.62), 0);

// 모든 원이 같은 수치 폰트를 쓰도록(원칙③) 가장 긴 값 기준으로 하나만 산출.
function badgeNumFs(vals, d) {
  let fs = d * 0.34;
  for (const v of vals) {
    const units = wEst(v.v) + 0.55 * wEst(v.u) + 0.1;
    fs = Math.min(fs, (d * 0.78) / units);
  }
  return Math.max(20, Math.round(fs));
}

function badgeCell(i, v, d, numFs, cellW, cellH, a) {
  const requestedStyle = S.resultBadgeStyle || 'fill';
  const style = ['fill', 'ring', 'soft'].includes(requestedStyle) ? requestedStyle : 'fill';
  const palette = style === 'ring' ? { bg: '#fff', bd: `4px solid ${a}`, ink: accentInk(a) }
    : style === 'soft' ? { bg: tint(a, 0.86), bd: `1.5px solid ${tint(a, 0.52)}`, ink: accentInk(a) }
    : { bg: a, bd: '0 solid transparent', ink: onColor(a) };
  const value = `<div data-handle="resultBadgeNum:corner" data-el="stat" contenteditable="true" style="display:flex;align-items:baseline;justify-content:center;font-weight:900;font-size:${numFs}px;line-height:1;color:${palette.ink};letter-spacing:-.01em">${v.v}<span style="font-size:${Math.max(10, Math.round(numFs * 0.55))}px;font-weight:800;margin-left:2px">${v.u}</span></div>`;
  const num = `<div data-handle="resultBadge:corner" style="flex:0 0 auto;width:${d}px;height:${d}px;border-radius:50%;background:${palette.bg};border:${palette.bd};box-sizing:border-box;display:flex;align-items:center;justify-content:center">${value}</div>`;
  const lineLen = Math.round(clamp(+S.resultBadgeLineLen || 0, 0, 42));
  const available = Math.max(36, cellH - d - lineLen - 4);
  const bodyH = Math.round(clamp(available * 0.78 * clamp(+S.resultBadgeBodyScale || 1, 0.65, 1.35), 36, available));
  const connector = lineLen ? `<div data-handle="resultBadgeLine:corner" data-el="line" style="flex:0 0 ${lineLen}px;width:1px;height:${lineLen}px;background:${tint(a, 0.42)}"></div>` : '';
  const body = statBodyCard(i, bodyH, a, { handle: 'resultBadgeBody:corner', photo: S.resultBadgeBody === 'photo' });
  return `<div data-node style="min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;overflow:hidden">${num}${connector}${body}</div>`;
}

function drawBadge() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n);
  const cols = Math.min(4, n), rows = Math.ceil(n / cols), gap = 12;
  const colW = (A.w - gap * (cols - 1)) / cols, rowH = (A.h - gap * (rows - 1)) / rows;
  const d0 = Math.max(48, Math.min(colW * 0.66, rowH * (rows > 1 ? 0.48 : 0.58)));
  const d = Math.round(d0 * clamp(+S.resultBadgeScale || 1, 0.55, 1.45));
  const numFs = Math.round(badgeNumFs(vals, d) * clamp(+S.resultBadgeNumScale || 1, 0.55, 1.7));
  const cells = [...Array(n).keys()].map(i => badgeCell(i, vals[i], d, numFs, colW, rowH, a)).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px;align-items:stretch">${cells}</div>`;
}

// ── 인용구 카드 (F-76) — 따옴표 글리프·구분선·출처 캡션 = 골격 소관, 인용문(키워드)+출처설명 = card(bare) ──

function quoteCell(i, v, qFs, cellW, cellH, a) {
  const glyphScale = clamp(+S.quoteGlyphScale || 1, 0.6, 1.5), statScale = clamp(+S.quoteStatScale || 1, 0.6, 1.6);
  const glyphFs = Math.round(qFs * glyphScale);
  const glyph = `<div data-handle="quoteGlyph:corner" aria-hidden="true" style="flex:0 0 auto;font-family:Georgia,'Times New Roman',serif;font-weight:900;font-size:${glyphFs}px;line-height:.62;color:${accentInk(a)}">&ldquo;</div>`;
  const bodyAvail = Math.max(30, cellH - glyphFs * 0.62 - 80);
  const bodyH = Math.round(clamp(bodyAvail * 0.78 * clamp(+S.quoteBodyScale || 1, 0.6, 1.4), 30, bodyAvail));
  const body = statBodyCard(i, bodyH, a, { handle: 'quoteBody:corner' });
  const stat = `<div data-handle="quoteStat:corner" data-el="stat" contenteditable="true" style="display:flex;align-items:baseline;gap:3px;color:${accentInk(a)};white-space:nowrap"><strong style="font-size:${Math.round(24 * statScale)}px;line-height:1">${v.v}</strong><span style="font-size:${Math.max(11, Math.round(12 * statScale))}px;font-weight:700">${v.u}</span></div>`;
  const foot = `<div data-handle="quoteSource:corner" style="flex:0 0 auto;border-top:1px solid ${tint(a, 0.7)};padding-top:7px;display:flex;justify-content:flex-end"><span contenteditable="true" style="font-size:${Math.max(11, Math.round(11 * clamp(+S.quoteSourceScale || 1, 0.7, 1.5)))}px;color:#000">&mdash; 출처</span></div>`;
  const top = S.quoteStatPos === 'top';
  return `<div data-node data-handle="quoteOuter:corner" style="height:${Math.round(cellH)}px;min-width:0;min-height:0;background:${tint(a, 0.93)};border-radius:12px;padding:14px;box-sizing:border-box;display:flex;flex-direction:column;gap:7px;overflow:hidden">${glyph}${top ? stat + body : body + stat}${foot}</div>`;
}

function drawQuote() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n), gap = 12, cols = n > 4 ? 4 : n, rows = Math.ceil(n / cols);
  const cellW = (A.w - gap * (cols - 1)) / cols;
  const rowH = (A.h - gap * (rows - 1)) / rows;
  // The regression matrix intentionally injects more than the UI maximum (4).
  // Keep a small rounding-safe gap between the defensive fallback rows.
  const cellH = n > 4 ? Math.max(90, rowH - 16) : A.h * clamp(+S.quoteCardScale || 0.7, 0.52, 0.9);
  const qFs = Math.round(Math.min(52, Math.max(38, cellH * 0.13)));
  const cells = [...Array(n).keys()].map(i => quoteCell(i, vals[i], qFs, cellW, cellH, a)).join('');
  return n > 4
    ? `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px;align-items:center">${cells}</div>`
    : `<div style="${bodyBox()};display:flex;gap:${gap}px;align-items:center">${cells}</div>`;
}

// 실무형 추가안: 현재값·목표값·달성률을 한 카드에 묶은 스코어보드.
// 점점 크게 — 두 시점 비교 빅넘버(과거→현재). 2개 고정.
function drawGrowth() {
  const a = S.accent, A = areaPx();
  const vals = statVals(2);
  return `<div style="${bodyBox()}">${growthStat(A, a, vals)}</div>`;
}

// 도넛 강조 — O/X 3R 확정형(수치를 감싸는 닫힌 링). 단일·소수 수치 임팩트에 최적.
function drawDonutStat() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n);
  const cols = A.w < 520 && n > 2 ? 2 : n, rows = Math.ceil(n / cols), gap = 12;
  const cellW = (A.w - gap * (cols - 1)) / cols, cellH = (A.h - gap * (rows - 1)) / rows;
  const cells = [...Array(n).keys()].map(i => donutStat(i, vals[i], { cellW, cellH, accent: a })).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px;align-items:${vAlignFlex()}">${cells}</div>`;
}

function drawGaugeStat() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = statVals(n), cols = A.w < 520 && n > 2 ? 2 : n, rows = Math.ceil(n / cols), gap = 12;
  const cellW = (A.w - gap * (cols - 1)) / cols, cellH = (A.h - gap * (rows - 1)) / rows;
  const cells = [...Array(n).keys()].map(i => gaugeStat(i, vals[i], { cellW, cellH, accent: a })).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px;align-items:${vAlignFlex()}">${cells}</div>`;
}

export const layouts = { 'st-donut': drawDonutStat, 'st-gauge': drawGaugeStat, 'st-bignum': drawBignum, 'st-bignum-hero': drawBignumHero, 'st-kpi': drawKpi, 'st-growth': drawGrowth, 'st-badge': drawBadge, 'st-quote': drawQuote };
