import { S } from '../state.js';
import { keyword, desc, icon, bulletItems } from '../content.js';
import { tint, onColor, accentInk } from '../colors.js';
import { bodyBox, bodyPx } from '../layout-core.js';

const QUAD = [
  { ko: '강점', en: 'STRENGTHS', t: 0.86 },
  { ko: '약점', en: 'WEAKNESSES', t: 0.72 },
  { ko: '기회', en: 'OPPORTUNITIES', t: 0.8 },
  { ko: '위협', en: 'THREATS', t: 0.6 },
];
const QCOL = ['#D84D67', '#8B5CF6', '#16A34A', '#F97316'];
const qColor = qi => QCOL[qi % QCOL.length] || S.accent;
// 분면별 더미 키워드/설명 풀 — 4분면이 서로 다른 맥락 세트를 써서 화면 내 중복(더미중복0 게이트)을 막는다.
//   'swot'은 content.js에 미등록이라 list로 폴백돼 8개 풀을 4분면×칩이 넘겨 중복이 났다 → 분면마다 disjoint 풀 배정.
const QCAT = ['list', 'matrix', 'process', 'parts'];

function head(q, a, { dot = true, size = 13 } = {}) {
  const ko = tint(a, -0.45);
  const en = accentInk(a);
  return `<div data-node data-el="label" contenteditable="true" style="flex:0 0 auto;display:flex;align-items:baseline;gap:6px">
      <span style="font-weight:800;font-size:${size}px;color:${ko};letter-spacing:.01em">${q.ko}</span>
      ${dot ? `<span style="font-weight:700;font-size:11px;color:${en};opacity:.6;letter-spacing:.06em">${q.en}</span>` : ''}
    </div>`;
}

function hubOverlay() {
  if ((S.swotHub || 'none') === 'none' && !S.quadHub) return '';
  const isLabel = S.swotHub === 'label';
  const a = S.accent;
  const d = isLabel ? 88 : 132;
  const fs = isLabel ? 14 : 18;
  return `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${d}px;height:${d}px;border-radius:50%;background:#fff;border:2.5px solid ${a};display:flex;align-items:center;justify-content:center;padding:${Math.round(d * 0.12)}px;text-align:center;overflow:hidden;z-index:2">
    <span contenteditable="true" style="font-weight:800;font-size:${fs}px;color:${tint(a, -0.4)};line-height:1.28;outline:none">${isLabel ? '핵심 주제' : '핵심 전략'}</span>
  </div>`;
}

// 분면 미니 키워드 칩. maxN(있으면) = 좁은 구역에서 높이 예산에 맞춘 칩 상한. 칩 폭이 좁아 글자가
//   세로로 무너지지 않게 열 수를 구역 폭(bodyPx)으로 상한(maxCols)한다(글자깨짐 게이트 대응).
function miniKeywordRow(qi, count, { compact = false, maxN } = {}) {
  const a = S.accent;
  const bg = tint(a, QUAD[qi].t + 0.05);
  const bd = tint(a, QUAD[qi].t - 0.1);
  const fs = compact ? 11 : 12;
  const A = bodyPx();
  const innerW = Math.max(40, (A.w - 11) / 2 - 30);   // 2열 골격 기준 분면 내폭 근사
  const maxCols = Math.max(1, Math.floor(innerW / 76)); // 칩 최소 ~76px → 좁으면 열 수 자동 감소
  let n = Math.max(2, Math.min(6, +(S.swotChipCount || count || 4)));
  if (maxN) n = Math.max(1, Math.min(n, maxN));
  const layout = S.swotChipLayout || 'auto';
  let cols = layout === 'grid' ? 3 : layout === 'split' ? 2 : Math.min(count || 4, n);
  cols = Math.max(1, Math.min(cols, maxCols, n));
  return `<div data-el="swotChip" style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${compact ? 6 : 7}px;width:100%">
    ${Array.from({ length: n }, (_, k) => `<div data-node data-el="swotChip" data-handle="swotChip:box" style="min-width:0;border-radius:${compact ? 8 : 10}px;background:${bg};border:1px solid ${bd};padding:${compact ? '8px 7px' : '9px 8px'};display:flex;align-items:center;justify-content:center;overflow:hidden">
      <span class="kw" data-el="kw" contenteditable="true" style="font-weight:800;font-size:${fs}px;line-height:1.18;color:#000;text-align:center;display:-webkit-box;-webkit-line-clamp:${compact ? 2 : 3};-webkit-box-orient:vertical;overflow:hidden">${keyword(k, 1, QCAT[qi])}</span>
    </div>`).join('')}
  </div>`;
}

function swotDescBlock(qi, { compact = false } = {}) {
  const scale = Math.max(0.6, Math.min(2, +S.descScale || 1));
  const fs = Math.max(11, (compact ? 11 : 11.5) * scale);
  const cat = QCAT[qi];
  if ((S.swotDescMode || 'desc') === 'bullet') {
    const items = bulletItems(qi, Math.max(2, Math.min(5, +(S.descAmt || 3)))).map(t => `<li contenteditable="true" style="margin:0 0 3px">${t}</li>`).join('');
    return `<ul data-el="desc" contenteditable="true" style="margin:0;padding-left:1.15em;font-size:${fs}px;font-weight:650;line-height:1.32;color:#000">${items}</ul>`;
  }
  return `<div data-el="desc" contenteditable="true" style="font-size:${fs}px;font-weight:600;line-height:1.35;color:#000;text-align:left">${desc(Math.max(1, Math.min(6, +S.descAmt || 2)), cat)}</div>`;
}

function sectionHeader(q, a, qi, { filled = false } = {}) {
  const qc = qColor(qi);
  const bg = filled ? qc : tint(qc, 0.83);
  const ink = filled ? onColor(qc) : tint(qc, -0.38);
  return `<div data-node data-el="label" contenteditable="true" style="height:28px;flex:0 0 auto;border-radius:9px;background:${bg};display:flex;align-items:center;gap:8px;padding:0 11px;box-sizing:border-box;overflow:hidden">
      <span style="font-weight:900;font-size:15px;color:${ink};line-height:1;white-space:nowrap">${q.ko}</span>
      <span style="font-weight:800;font-size:11px;color:${ink};opacity:.72;letter-spacing:.055em;white-space:nowrap">${q.en}</span>
    </div>`;
}

function swotInnerRow(i, qi, a, { iconMode = false, compact = false } = {}) {
  iconMode = (S.swotLeftMode || (iconMode ? 'icon' : 'kw')) === 'icon';
  const cat = QCAT[qi];
  const soft = tint(a, 0.9);
  const leftBg = iconMode ? tint(a, 0.82) : a;
  const leftInk = iconMode ? tint(a, -0.35) : onColor(a);
  const rightMode = iconMode ? (S.swotRightMode || 'desc') : 'desc';
  const hasBoth = rightMode === 'both';
  const h = compact ? 56 : 70;
  const leftW = Math.round((compact ? 62 : 96) * Math.max(0.6, Math.min(1.8, +S.swotLeftW || 1)));
  const scale = Math.max(0.6, Math.min(1.35, +S.descScale || 1));
  const fsKw = compact ? 11 : 12;
  const fsDesc = Math.max(11, (compact ? 11 : 11.5) * scale);
  const dAmt = Math.max(1, Math.min(6, (+S.descAmt || 2) + (i % 2)));  // 같은 분면 두 행이 같은 설명이 안 되게 행별로 양 오프셋
  const left = iconMode
    ? `<i class="ti ${icon(i)}" data-el="icon" data-icon-i="${i}" style="font-size:${compact ? 20 : 26}px;color:${leftInk};line-height:1"></i>`
    : `<span class="kw" data-el="kw" contenteditable="true" style="font-weight:850;font-size:${fsKw}px;line-height:1.18;color:${leftInk};text-align:center;display:-webkit-box;-webkit-line-clamp:${compact ? 2 : 3};-webkit-box-orient:vertical;overflow:hidden">${keyword(i, Math.max(1, S.kwAmt || 1), cat)}</span>`;
  const rightKw = rightMode === 'kw' || rightMode === 'both'
    ? `<span class="kw" data-el="kw" contenteditable="true" style="font-weight:850;font-size:${fsKw}px;line-height:1.18;color:#000;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden">${keyword(i, Math.max(1, S.kwAmt || 1), cat)}</span>` : '';
  const rightDesc = rightMode === 'desc' || rightMode === 'both'
    ? `<span class="desc" data-el="desc" contenteditable="true" style="font-weight:650;font-size:${fsDesc}px;line-height:1.28;color:#000;display:-webkit-box;-webkit-line-clamp:${hasBoth ? 2 : (compact ? 2 : 3)};-webkit-box-orient:vertical;overflow:hidden">${desc(dAmt, cat)}</span>` : '';
  return `<div data-node data-handle="card:corner" style="height:${h}px;min-height:0;display:flex;gap:${compact ? 6 : 8}px;align-items:stretch;overflow:hidden">
      <div data-node data-el="swotLeft" data-handle="swotLeft:box" data-left-kind="${iconMode ? 'icon' : 'kw'}" contenteditable="${iconMode ? 'false' : 'true'}" style="flex:0 0 ${leftW}px;border-radius:${compact ? 8 : 10}px;background:${leftBg};display:flex;align-items:center;justify-content:center;padding:${compact ? 6 : 7}px;box-sizing:border-box;overflow:hidden">${left}</div>
      <div data-node data-el="desc" contenteditable="true" style="flex:1;min-width:0;border-radius:${compact ? 8 : 10}px;background:${soft};display:flex;flex-direction:column;justify-content:center;gap:2px;padding:${compact ? '6px 9px' : '8px 11px'};box-sizing:border-box;overflow:hidden;color:#000">
        ${rightKw}${rightDesc}
      </div>
    </div>`;
}

function drawQuad() {
  const a = S.accent;
  const A = bodyPx();
  const qh = (A.h - 11) / 2;                    // 2×2 분면 명목 높이(구역 렌더 시 실치수 = paneDim)
  const innerH = Math.max(30, qh - 26);         // 분면 상하 패딩(12×2) 제외
  const mode = S.swotBodyMode || 'both';
  const HEAD = 22, DESC = 34, CHIProw = 32, GAP = 10;
  let showDesc = mode !== 'chips';
  let avail = innerH - HEAD - GAP;
  if (showDesc && mode === 'both' && avail < DESC + GAP + CHIProw) showDesc = false; // 좁으면 설명 생략(칩 우선)
  if (showDesc) avail -= (mode === 'desc' ? 0 : DESC + GAP);
  let maxN;
  if (mode !== 'desc') {
    const innerW = Math.max(40, (A.w - 11) / 2 - 30);
    const maxCols = Math.max(1, Math.floor(innerW / 76));
    const maxRows = Math.max(1, Math.floor(avail / CHIProw));
    maxN = Math.max(1, maxCols * maxRows);
  }
  const cell = qi => `<div data-node data-handle="card:corner" style="background:${tint(a, QUAD[qi].t)};border-radius:11px;padding:12px 14px;display:flex;flex-direction:column;gap:${GAP}px;overflow:hidden;min-height:0;min-width:0">
      ${head(QUAD[qi], a)}
      ${showDesc ? swotDescBlock(qi) : ''}
      ${mode === 'desc' ? '' : miniKeywordRow(qi, 4, { maxN })}
    </div>`;
  return `<div style="${bodyBox()};position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:11px">${[0, 1, 2, 3].map(cell).join('')}${hubOverlay()}</div>`;
}

function drawCross() {
  const a = S.accent, br = tint(a, 0.5);
  const axis = (txt, vert) => `<div data-node data-el="label" contenteditable="true" style="${vert ? 'writing-mode:vertical-rl;transform:rotate(180deg);' : ''}display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;letter-spacing:.06em;color:var(--gray)">${txt}</div>`;
  const cell = qi => `<div data-node data-handle="card:corner" style="padding:11px 13px;display:flex;flex-direction:column;gap:9px;overflow:hidden;min-height:0;min-width:0;background:${tint(a, QUAD[qi].t)}">
      ${head(QUAD[qi], a, { dot: false })}
      ${miniKeywordRow(qi, 3, { compact: true })}
    </div>`;
  const grid = `<div style="display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;flex:1;min-height:0;border:2px solid ${br};border-radius:12px;overflow:hidden;gap:2px;background:${br}">
      ${cell(0)}${cell(1)}${cell(2)}${cell(3)}
    </div>`;
  return `<div style="${bodyBox()};display:grid;grid-template-columns:18px 1fr;grid-template-rows:1fr 18px;gap:5px">
      ${axis('내부 요인', true)}${grid}
      <div></div>${axis('긍정 영향 요소', false)}
    </div>`;
}

function drawCards() {
  const a = S.accent;
  const cell = qi => `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;border-radius:11px;overflow:hidden;border:1.5px solid ${tint(a, 0.55)};min-height:0;min-width:0;background:#fff">
      <div data-el="label" contenteditable="true" style="flex:0 0 auto;background:${a};padding:8px 13px;display:flex;align-items:center;gap:7px">
        <span style="font-weight:800;font-size:13px;color:${onColor(a)}">${QUAD[qi].ko}</span>
        <span style="font-weight:700;font-size:11px;color:${onColor(a)};opacity:.78;letter-spacing:.06em">${QUAD[qi].en}</span>
      </div>
      <div style="flex:1;min-height:0;padding:10px 12px;display:flex;flex-direction:column;gap:8px">
        ${(S.swotBodyMode || 'both') === 'desc' ? '' : miniKeywordRow(qi, 3, { compact: true })}
        ${(S.swotBodyMode || 'both') === 'chips' ? '' : swotDescBlock(qi, { compact: true })}
      </div>
    </div>`;
  return `<div style="${bodyBox()};position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:11px">${[0, 1, 2, 3].map(cell).join('')}${hubOverlay()}</div>`;
}

function drawRows() {
  const a = S.accent;
  const row = qi => `<div style="flex:1;min-height:0;display:flex;gap:10px;align-items:stretch">
      <div data-node data-el="label" contenteditable="true" style="flex:0 0 110px;background:${a};border-radius:9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6px">
        <span style="font-weight:800;font-size:14px;color:${onColor(a)}">${QUAD[qi].ko}</span>
        <span style="font-weight:700;font-size:11px;color:${onColor(a)};opacity:.8;letter-spacing:.05em">${QUAD[qi].en}</span>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;justify-content:flex-start;align-self:flex-start">
        ${(S.swotBodyMode || 'both') === 'desc' ? '' : miniKeywordRow(qi, 3)}
        ${(S.swotBodyMode || 'both') === 'chips' ? '' : swotDescBlock(qi)}
      </div>
    </div>`;
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:9px">${[0, 1, 2, 3].map(row).join('')}</div>`;
}

function diagCell(qi, { iconMode = false } = {}) {
  const q = QUAD[qi], a = qColor(qi);
  return `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;gap:6px;border-radius:15px;background:${tint(a, 0.82)};padding:8px;overflow:hidden;min-height:0;min-width:0">
      ${sectionHeader(q, a, qi)}
      <div style="flex:1;min-height:0;border-radius:12px;background:#fff;border:1px solid ${tint(a, 0.62)};padding:8px;display:flex;flex-direction:column;justify-content:center;gap:6px;overflow:hidden">
        ${swotInnerRow(qi * 2, qi, a, { iconMode, compact: false })}
      </div>
    </div>`;
}

function drawDiag() {
  return `<div style="${bodyBox()};position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px">${[0, 1, 2, 3].map(qi => diagCell(qi, { iconMode: false })).join('')}${hubOverlay()}</div>`;
}

function labelCell(qi) {
  const q = QUAD[qi], a = qColor(qi);
  return `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;gap:6px;border-radius:15px;background:${tint(a, 0.82)};padding:8px;overflow:hidden;min-height:0;min-width:0">
      ${sectionHeader(q, a, qi)}
      <div style="flex:1;min-height:0;border-radius:12px;background:#fff;border:1px solid ${tint(a, 0.62)};padding:8px;display:flex;flex-direction:column;justify-content:center;gap:6px;overflow:hidden">
        ${swotInnerRow(qi * 2, qi, a, { iconMode: true, compact: true })}
        ${swotInnerRow(qi * 2 + 1, qi, a, { iconMode: false, compact: true })}
      </div>
    </div>`;
}

function drawLabel() {
  return `<div style="${bodyBox()};position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px">${[0, 1, 2, 3].map(labelCell).join('')}${hubOverlay()}</div>`;
}

export const layouts = {
  'swot-quad': drawQuad,
  'swot-cross': drawCross,
  'swot-cards': drawCards,
  'swot-rows': drawRows,
  'swot-diag': drawDiag,
  'swot-label': drawLabel,
};
