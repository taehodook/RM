// layouts/parts.js — 부분전체 대분류. donut(cycle.js 공유) + stacked(누적막대) + pictogram(와플) + ringSeg(링 세그먼트).
// 비율 더미(dummy.ratios) + 자동 다색(series). 조각엔 card 못 넣어 외부 범례 card로 원칙① 충족.
import { S } from '../state.js';
import { tint, series, onColor } from '../colors.js';
import { ratios, stackSeries } from '../dummy.js';
import { svg, arrowLine, fo } from '../svg.js';
import { areaPx, bodyBox, lineOpts, legend, vAlignFlex } from '../layout-core.js';
import { card, photoBox } from '../card.js';
import { icon, iconOverride } from '../content.js';

// pct(비율 배열) → 공통 legend의 % 라벨 옵션. 부분전체는 미디어 허용(noMedia 미지정).
const pctLabel = r => ({ label: i => r[i] + '%' });

// ── 누적 막대 100% (가로/세로) + 범례 ──
function drawStacked() {
  const n = S.count, a = S.accent, A = areaPx();
  const r = ratios(n), cols = series(a, n);
  const horiz = (S.partOrient || 'h') === 'h';
  const bar = horiz
    ? `<div style="display:flex;width:100%;height:62px;border-radius:9px;overflow:hidden;flex:0 0 auto">${r.map((rv, i) => `<div style="width:${rv}%;background:${cols[i]};display:flex;align-items:center;justify-content:center"><span style="color:${onColor(cols[i])};font-weight:800;font-size:12px">${rv >= 8 ? rv + '%' : ''}</span></div>`).join('')}</div>`
    : `<div style="display:flex;flex-direction:column;width:74px;height:100%;border-radius:9px;overflow:hidden;flex:0 0 auto">${r.map((rv, i) => `<div style="height:${rv}%;background:${cols[i]};display:flex;align-items:center;justify-content:center"><span style="color:${onColor(cols[i])};font-weight:800;font-size:12px">${rv >= 8 ? rv + '%' : ''}</span></div>`).join('')}</div>`;
  if (horiz) return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:16px;justify-content:${vAlignFlex()}">${bar}${legend(n, cols, a, A, { availH: A.h - 78, ...pctLabel(r) })}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:18px;align-items:stretch">${bar}${legend(n, cols, a, A, pctLabel(r))}</div>`;
}

// ── 픽토그램 와플 (10×10, 비율대로 색 채움) + 범례 ──
function drawPictogram() {
  const n = S.count, a = S.accent, A = areaPx();
  const r = ratios(n), cols = series(a, n);
  const dot = (S.pictoStyle || 'waffle') === 'dot';
  const alloc = [];
  r.forEach((rv, i) => { for (let k = 0; k < rv; k++) alloc.push(i); });
  while (alloc.length < 100) alloc.push(n - 1);
  const sz = Math.min(A.w * 0.48, A.h), cell = sz / 10;
  let cells = '';
  for (let k = 0; k < 100; k++) {
    const row = Math.floor(k / 10), col = k % 10, ci = alloc[k];
    cells += dot
      ? `<circle cx="${(col * cell + cell / 2).toFixed(1)}" cy="${(row * cell + cell / 2).toFixed(1)}" r="${(cell * 0.36).toFixed(1)}" fill="${cols[ci]}"/>`
      : `<rect x="${(col * cell + 1.5).toFixed(1)}" y="${(row * cell + 1.5).toFixed(1)}" width="${(cell - 3).toFixed(1)}" height="${(cell - 3).toFixed(1)}" rx="2" fill="${cols[ci]}"/>`;
  }
  const grid = `<div style="flex:0 0 ${sz.toFixed(0)}px;display:flex;align-items:center">${svg(sz, sz, cells, 'height:auto;width:100%')}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:18px;align-items:${vAlignFlex()}">${grid}${legend(n, cols, a, A, pctLabel(r))}</div>`;
}

// ── 스택 컬럼 (매칭표 B-18: 다년 누적막대 + 증감 화살표, IR 빈출) ──
//    컬럼·화살표는 SVG, 항목 내용은 공통 범례 card(원칙①, stacked와 동일 패턴).
function drawStackCol() {
  const n = S.count, a = S.accent, A = areaPx();
  const years = Math.max(2, Math.min(4, +(S.stackYears || 3)));
  const data = stackSeries(n, years);            // [연도][시리즈], 마지막 연도 합 ≈ 100
  const totals = data.map(yr => yr.reduce((s, v) => s + v, 0));
  const maxT = Math.max(...totals);
  const cols = series(a, n);
  const YEARS = ['FY22', 'FY23', 'FY24', 'FY25'].slice(4 - years);
  const chartW = A.w * 0.52, chartH = A.h;
  const padTop = 30, padBot = 20;                // 증감 라벨/연도 라벨 영역
  const plotH = chartH - padTop - padBot;
  const colW = Math.min(86, chartW / years * 0.52);
  const slot = chartW / years;
  let inner = '';
  for (let y = 0; y < years; y++) {
    const x = slot * y + (slot - colW) / 2;
    const colH = totals[y] / maxT * plotH;
    let yy = padTop + (plotH - colH);
    // 세그먼트: 아래(첫 항목)→위 누적
    for (let i = n - 1; i >= 0; i--) {
      const segH = data[y][i] / maxT * plotH;
      inner += `<rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${colW.toFixed(1)}" height="${Math.max(0, segH - 1).toFixed(1)}" rx="2" fill="${cols[i]}"/>`;
      if (segH >= 19) inner += `<text x="${(x + colW / 2).toFixed(1)}" y="${(yy + segH / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="${onColor(cols[i])}">${data[y][i]}</text>`;
      yy += segH;
    }
    const topY = padTop + (plotH - colH);
    // 합계(컬럼 위) + 연도(아래)
    inner += `<text x="${(x + colW / 2).toFixed(1)}" y="${(topY - 9).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="${tint(a, -0.3)}">${totals[y]}</text>`;
    inner += `<text x="${(x + colW / 2).toFixed(1)}" y="${(chartH - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--gray)">${YEARS[y]}</text>`;
    // 증감 화살표(이전 컬럼 꼭대기 → 현재 꼭대기) + +x%
    if (y > 0) {
      const px = slot * (y - 1) + (slot - colW) / 2 + colW;
      const pTop = padTop + (plotH - totals[y - 1] / maxT * plotH);
      const growth = Math.round((totals[y] / totals[y - 1] - 1) * 100);
      inner += arrowLine(px + 4, pTop - 14, x - 4, topY - 14, lineOpts({ minW: 1.5, extra: { color: tint(a, -0.1) } }));
      inner += `<text x="${((px + x) / 2).toFixed(1)}" y="${(Math.min(pTop, topY) - 20).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="${tint(a, -0.3)}">+${growth}%</text>`;
    }
  }
  const chart = `<div style="flex:0 0 ${chartW.toFixed(0)}px;display:flex;align-items:stretch">${svg(chartW, chartH, inner, 'height:100%')}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:18px;align-items:stretch">${chart}${legend(n, cols, a, A, pctLabel(ratios(n)))}</div>`;
}

// ── 링 세그먼트 (D2a·D2b, 부분전체) ──
//   도넛 링을 분할수(=항목수 count, 2~8)로 나눈다. 각 세그 안=흰 아이콘, 중앙=흰 원+핵심 주제(편집).
//   짝수(2/4/6/8): 요인 카드를 링 좌우로 분배(D2a). 홀수(3/5): 우측 세로 1열, 아이콘 든 사각 탭+텍스트(D2b).
//   세그↔요인 대응은 순서(시계방향 12시부터)로 자연 대응. 세그 틴트 = 포인트색 단계 틴트(진→연), 텍스트 #000.
//   링·세그·중앙원은 등방(meet) SVG에서만 그려 선 품질 유지(R2). 아이콘·요인 텍스트는 fo()+HTML/card(원칙①).

// 세그·행 공통 틴트 계단(진→연). series()와 같은 계열 명도 변주라 도넛/누적막대와 톤 일관.
function ringTints(a, n) { return series(a, n); }

// 세그 안 흰 아이콘 한 조각(원칙①: media.js icon:i 오버라이드와 정합). fo() 안 HTML — 사용자 교체 SVG는 currentColor=흰.
//   sz=아이콘 박스 px. 배경 없음(세그 자체가 배경) + 흰색 강제.
function segIconFO(i, cx, cy, sz) {
  const ov = iconOverride(i);
  const inner = ov
    ? `<span data-usericon style="display:flex;align-items:center;justify-content:center;width:${sz}px;height:${sz}px;color:#fff">${ov}</span>`
    : `<i class="ti ${icon(i)}" style="font-size:${Math.round(sz * 0.92)}px;color:#fff;line-height:1"></i>`;
  return fo(cx - sz / 2, cy - sz / 2, sz, sz,
    `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center">${inner}</div>`);
}

// 링 SVG(세그먼트 + 흰 갭 + 세그 아이콘 + 중앙 흰 원). 등방 좌표(cx=cy 중심, meet). 반환 = svg inner 문자열.
//   a0 시작 -90(12시), 시계방향. seg 사이 흰 stroke=3(구분). 중앙 흰 원 + 핵심 주제 fo(편집 슬롯).
function ringSvgInner(cx, cy, r0, r1, n, cols, iconSz) {
  const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  let s = '';
  const rm = (r0 + r1) / 2;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + i * 2 * Math.PI / n, a1 = a0 + 2 * Math.PI / n;
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    const large = (a1 - a0) > Math.PI ? 1 : 0;
    s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r1} ${r1} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r0} ${r0} 0 ${large} 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z" fill="${cols[i]}" stroke="#fff" stroke-width="3"/>`;
    const am = (a0 + a1) / 2;
    s += segIconFO(i, cx + rm * Math.cos(am), cy + rm * Math.sin(am), iconSz);
  }
  // 중앙 흰 원 + 핵심 주제(편집 슬롯 — contenteditable → edit.js가 t:parts:ringSeg:0 부여).
  const cr = r0 - 3;
  s += `<circle cx="${cx}" cy="${cy}" r="${cr.toFixed(1)}" fill="#fff"/>`;
  const tFs = Math.max(11, Math.round(cr * 0.32));
  s += fo(cx - cr, cy - cr, cr * 2, cr * 2,
    `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:6px;text-align:center"><span contenteditable="true" style="font-weight:800;font-size:${tFs}px;color:#000;line-height:1.2;outline:none">핵심 주제</span></div>`);
  return s;
}

// 짝수(D2a): 링 좌우로 요인 카드 분배. 좌=ceil(n/2), 우=나머지. 카드=공통 card(원칙①).
function drawRingEven(n, a, A, cols) {
  const W = A.w, H = A.h;
  const ringW = Math.min(W * 0.42, H);              // 링이 차지할 정사각 폭
  const cx = ringW / 2, cy = H / 2;
  const r1 = Math.min(ringW, H) * 0.42, r0 = r1 * 0.5;
  const iconSz = Math.max(16, Math.round((r1 - r0) * 0.5));
  const ring = `<div style="flex:0 0 ${ringW.toFixed(0)}px;display:flex;align-items:center;min-width:0">${svg(ringW, H, ringSvgInner(cx, cy, r0, r1, n, cols, iconSz), 'height:100%')}</div>`;
  // 좌우 카드 열(세로 균등). 인덱스: 좌 0..left-1, 우 left..n-1. 순서=시계방향 대응.
  const left = Math.ceil(n / 2);
  const colOf = (idxs) => `<div style="flex:1;display:flex;flex-direction:column;gap:10px;justify-content:center;min-width:0;min-height:0">${idxs.map(i => `<div style="flex:1 1 0;min-height:0;display:flex">${card(i, { extra: 'flex:1', cellW: W * 0.26, cellH: Math.max(40, (H - (Math.max(1, idxs.length) - 1) * 10) / Math.max(1, idxs.length)) })}</div>`).join('')}</div>`;
  const L = [...Array(left).keys()];
  const R = [...Array(n - left).keys()].map(x => x + left);
  const Rcol = R.length ? colOf(R) : '';
  return `<div style="${bodyBox()};display:flex;gap:16px;align-items:stretch">${colOf(L)}${ring}${Rcol}</div>`;
}

// 홀수(D2b): 우측 세로 1열. 행 = 아이콘 든 사각 탭 + 요인·보조설명 텍스트(SWOT 세로밴드 문법, 색점 없음).
//   탭 = 포인트색 세그 대응 틴트 채움 정사각 + 흰 아이콘. 텍스트 = 공통 card(bare, 배경 없이 텍스트만).
function drawRingOdd(n, a, A, cols) {
  const W = A.w, H = A.h;
  const ringW = Math.min(W * 0.42, H);
  const cx = ringW / 2, cy = H / 2;
  const r1 = Math.min(ringW, H) * 0.42, r0 = r1 * 0.5;
  const iconSz = Math.max(16, Math.round((r1 - r0) * 0.5));
  const ring = `<div style="flex:0 0 ${ringW.toFixed(0)}px;display:flex;align-items:center;min-width:0">${svg(ringW, H, ringSvgInner(cx, cy, r0, r1, n, cols, iconSz), 'height:100%')}</div>`;
  const rowH = Math.max(44, (H - (n - 1) * 12) / n);
  const tabSz = Math.round(Math.min(rowH * 0.66, 56));
  // 탭 = 세그 대응 틴트 채움 정사각 + 미디어. 기본=흰 아이콘(D2b 스펙). cell=photo면 사진 탭(미디어 파이프라인 정합).
  const rowTab = i => {
    if (S.cell === 'photo') return `<div style="flex:0 0 auto;width:${tabSz}px;height:${tabSz}px;display:flex">${photoBox(i, `width:${tabSz}px;height:${tabSz}px`)}</div>`;
    const ov = iconOverride(i);
    const inner = ov
      ? `<span data-usericon style="display:flex;align-items:center;justify-content:center;width:${Math.round(tabSz * 0.56)}px;height:${Math.round(tabSz * 0.56)}px;color:#fff">${ov}</span>`
      : `<i class="ti ${icon(i)}" style="font-size:${Math.round(tabSz * 0.5)}px;color:#fff;line-height:1"></i>`;
    return `<div data-el="icon" style="flex:0 0 auto;width:${tabSz}px;height:${tabSz}px;border-radius:8px;background:${cols[i]};display:flex;align-items:center;justify-content:center">${inner}</div>`;
  };
  const row = i => `<div style="flex:1 1 0;min-height:0;display:flex;align-items:center;gap:12px">${rowTab(i)}<div style="flex:1;min-width:0;display:flex;min-height:0">${card(i, { bare: true, noMedia: true, extra: 'flex:1', cellW: W * 0.4, cellH: rowH })}</div></div>`;
  const list = `<div style="flex:1;display:flex;flex-direction:column;gap:12px;justify-content:center;min-width:0;min-height:0">${[...Array(n).keys()].map(row).join('')}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:18px;align-items:stretch">${ring}${list}</div>`;
}

function drawRingSeg() {
  const n = Math.max(2, Math.min(8, S.count)), a = S.accent, A = areaPx();
  const cols = ringTints(a, n);
  return (n % 2 === 0) ? drawRingEven(n, a, A, cols) : drawRingOdd(n, a, A, cols);
}

export const layouts = { 'pt-stacked': drawStacked, 'pt-picto': drawPictogram, 'pt-stackcol': drawStackCol, 'pt-ring': drawRingSeg };
