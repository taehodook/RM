// layouts/compare.js — 비교 대분류 draw. MECE 4골격: split-vs / cmp-cols / cmp-table / cmp-quad.
// 형태만 다른 변주(체크리스트·하베이볼·카드강조·SWOT)는 옵션(cellStyle/emphasize/quadMode)으로 흡수.
// 모든 항목 내용은 공통 card 경유(원칙①). 마리메코·벤다이어그램은 보류(defer2).
import { S } from '../state.js';
import { card, photoBox } from '../card.js';
import { tint, onColor, accentInk } from '../colors.js';
import { values } from '../dummy.js';
import { areaPx, bodyBox } from '../layout-core.js';
import { compareTable } from '../components/comparePanel.js';
import { cmpBand } from '../components/compare/cmpBand.js';
import { cmpScore } from '../components/compare/cmpScore.js';
import { cmpCard } from '../components/compare/cmpCard.js';
import { cmpCheck } from '../components/compare/cmpCheck.js';
import { cmpMetric } from '../components/compare/cmpMetric.js';
import { cmpStripe } from '../components/compare/cmpStripe.js';
import { cmpDual } from '../components/compare/cmpDual.js';
import { cmpBarSym } from '../components/compare/cmpBarSym.js';
import { cmpDot } from '../components/compare/cmpDot.js';
import { cmpRow } from '../components/compare/cmpRow.js';
import { cmpBadgeSym } from '../components/compare/cmpBadgeSym.js';
import { cmpSplit } from '../components/compare/cmpSplit.js';

const ATTRS = ['가격', '성능', '지원', '확장성', '보안', '디자인'];
const TBL_VALS = ['우수', '보통', '높음', '낮음', '지원', '제한적', '빠름', '안정적'];
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ── 2분할 (비교 vs — 중앙 모양 mode로 대등/전후/우위 통합. 구 대비 ab 흡수) ──
//   mode: vs(VS·대등·좌강조) / arrow(→·전후·우강조·AS-IS→TO-BE) / chev(◁·우위·우강조) / plain(중앙없음)
function drawSplit2() {
  const n = S.count, a = S.accent, A = areaPx();
  const mode = S.mode || 'vs';
  const isVs = mode === 'vs';
  const rival = !!S.rival;
  const RIVAL = '#C2384A';                          // 경쟁/부정 대비색(pros·table과 동일 관용색)
  const half = Math.ceil(n / 2);
  const L = [...Array(half).keys()];
  const R = [...Array(n - half).keys()].map(x => x + half);
  const cellW = A.w * 0.45, cellH = A.h / Math.max(1, half);
  const column = (idxs, filled, tag, dim, col) =>
    `<div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;${dim ? 'opacity:.5' : ''}">
       <div style="font-size:12px;font-weight:800;letter-spacing:.08em;color:${filled ? accentInk(col) : 'var(--gray)'};text-align:center">${tag}</div>
       <div style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">${idxs.map(i => card(i, { filled, accent: col, extra: 'flex:1', cellW, cellH })).join('')}</div>
     </div>`;
  // 채움/색: 대결(rival)=양쪽 대등 채움+색대비 / 대등(vs)=좌강조 / 전후·우위=우강조(결과)
  const lFill = rival ? true : isVs;
  const rFill = rival ? true : !isVs;
  const lCol = a, rCol = rival ? RIVAL : a;
  const tagL = S.tagL || (isVs ? 'A' : 'AS-IS'), tagR = S.tagR || (isVs ? 'B' : 'TO-BE');
  // v15.4 0-9: 중앙 장식(VS/화살표/셰브론)을 카드 영역 세로 중앙에 맞춘다. 좌우 컬럼은 상단에 태그 라벨이
  //   있어 카드 시작이 아래로 내려가는데, 중앙 장식만 전체 높이 중앙이라 태그 높이 절반만큼 위로 떴다.
  //   → 중앙 장식도 좌우와 동일하게 [태그 높이 스페이서][카드 영역 중앙] 구조로 감싼다.
  let centerIcon = '', centerW = 46;
  if (isVs) { centerW = 46; centerIcon = `<div style="width:42px;height:42px;border-radius:50%;background:#fff;border:3px solid ${a};color:${accentInk(a)};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px">VS</div>`; }
  else if (mode === 'arrow') { centerW = 50; centerIcon = `<svg width="40" height="30" viewBox="0 0 40 30"><path d="M2 15 H30 M24 7 l8 8 l-8 8" fill="none" stroke="${accentInk(a)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`; }
  // 셰브론 우위(매칭표 A-11): 가운데 큰 ◁ — "왼쪽(업계) < 오른쪽(자사)" 우위 표현
  else if (mode === 'chev') { centerW = 54; centerIcon = `<svg width="40" height="52" viewBox="0 0 40 52"><path d="M34 5 L10 26 L34 47" fill="none" stroke="${accentInk(a)}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`; }
  // mode==='plain' → 중앙 비움
  const center = centerIcon
    ? `<div style="flex:0 0 ${centerW}px;display:flex;flex-direction:column;gap:8px;min-height:0"><div style="font-size:12px;font-weight:800;line-height:1.2;visibility:hidden">&nbsp;</div><div style="flex:1;display:flex;align-items:center;justify-content:center;min-height:0">${centerIcon}</div></div>`
    : '';
  const Lcol = column(L, lFill, tagL, !isVs && S.fade && !rival, lCol);
  const Rcol = R.length ? column(R, rFill, tagR, false, rCol) : '';
  return `<div style="${bodyBox()};display:flex;gap:13px">${Lcol}${center}${Rcol}</div>`;
}

// vsSteps(2열 병렬 세로 프로세스 비교)는 v10.1에서 폐기 — 사용자 판정 "기존 A vs B 2분할과 차이 없음"(2026-07-03).
// 원본 레퍼(488900 p20)는 '공통 시작→비대칭 경로 분기' 구조라 별개 형태 — 재작업도 기각(제거 확정). git 이력에서 복구 가능.

// ── 다열 비교 (emphasize 옵션: none/center/idx — 강조는 색만, 크기 동일 → 폰트 통일 유지) ──
function drawCols() {
  const n = S.count, a = S.accent, A = areaPx();
  const emp = S.emphasize || 'none';
  const hi = emp === 'center' ? Math.floor(n / 2) : emp === 'idx' ? Math.min(S.empIdx || 0, n - 1) : -1;
  const gap = 12;
  // 좁은 구역(멀티도식): 열이 너무 얇아(≈50px) 키워드 세로낙하·설명 잘림 → 2×2 접기(원칙② —
  //   process drawPrcArrowFolded와 동형). 넓은 무대에선 열폭이 커 발동 안 함(기존 룩 불변).
  if (n >= 3 && (A.w - gap * (n - 1)) / n < 70) return drawColsFolded(hi, A);
  const cellW = A.w / n, cellH = A.h;
  // v15.4 자투리: 카드 좌상단 순번 배지. 강조 카드는 반전(흰 바탕 + 포인트색).
  const br = Math.round(9 * (S.cardRound == null ? 1 : +S.cardRound));
  const numBadge = (i, on) => `<div style="position:absolute;left:0;top:0;z-index:2;background:${on ? '#fff' : a};color:${on ? a : onColor(a)};font-weight:800;font-size:13px;line-height:1;padding:4px 9px;border-radius:${br}px 0 ${br}px 0">${String(i + 1).padStart(2, '0')}</div>`;
  // v15.4 2-4: 각 카드를 data-emph-idx 래퍼로 감싼다 → resize.js가 카드 클릭 시 그 카드를 강조 지정.
  // v15.4: 번호는 카드 좌상단 모서리에 딱(래퍼 여백 0), 카드 '내부' 컨텐츠만 번호 높이만큼 아래로(card insetTop).
  const cards = [...Array(n).keys()].map(i => `<div data-emph-idx="${i}" style="position:relative;flex:1;display:flex;min-width:0">${numBadge(i, i === hi)}${card(i, { filled: i === hi, extra: 'flex:1', cellW, cellH, insetTop: 26 })}</div>`).join('');
  return `<div style="${bodyBox()};display:flex;gap:${gap}px;align-items:stretch">${cards}</div>`;
}
// 다열 비교 2줄 접기(좁은 구역 전용) — perRow=ceil(n/2)×2행. 배지·강조·data-emph-idx 유지.
function drawColsFolded(hi, A) {
  const n = S.count, a = S.accent;
  const gap = 12, perRow = Math.ceil(n / 2), rows = 2;
  const cellW = (A.w - gap * (perRow - 1)) / perRow;
  const cellH = (A.h - gap * (rows - 1)) / rows;
  const br = Math.round(9 * (S.cardRound == null ? 1 : +S.cardRound));
  const numBadge = (i, on) => `<div style="position:absolute;left:0;top:0;z-index:2;background:${on ? '#fff' : a};color:${on ? a : onColor(a)};font-weight:800;font-size:13px;line-height:1;padding:4px 9px;border-radius:${br}px 0 ${br}px 0">${String(i + 1).padStart(2, '0')}</div>`;
  const cell = i => `<div data-emph-idx="${i}" style="position:relative;flex:1;display:flex;min-width:0">${numBadge(i, i === hi)}${card(i, { filled: i === hi, extra: 'flex:1', cellW, cellH, insetTop: 26 })}</div>`;
  const rowHtml = r => {
    const start = r * perRow, end = Math.min(start + perRow, n);
    if (end <= start) return '';
    const cells = [];
    for (let k = start; k < end; k++) cells.push(cell(k));
    return `<div style="flex:1 1 0;display:flex;gap:${gap}px;align-items:stretch;min-height:0">${cells.join('')}</div>`;
  };
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:${gap}px">${[...Array(rows).keys()].map(rowHtml).join('')}</div>`;
}

// ── 표 비교 (cellStyle 옵션: text/oxd/harvey — 대상 셀은 공통 card, 속성 셀만 표시 분기) ──
function harveyBall(level, color) {
  const r = 8, cx = 9, cy = 9;
  let fill = '';
  if (level >= 4) fill = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
  else if (level > 0) {
    const frac = level / 4, a2 = -90 + frac * 360;
    const p = ang => [cx + r * Math.cos(ang * Math.PI / 180), cy + r * Math.sin(ang * Math.PI / 180)];
    const large = frac > 0.5 ? 1 : 0; const [x0, y0] = p(-90), [x1, y1] = p(a2);
    fill = `<path d="M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1} Z" fill="${color}"/>`;
  }
  return `<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="${color}" stroke-width="1.4"/>${fill}</svg>`;
}
function drawTable() {
  const n = S.count, a = S.accent, A = areaPx();
  const style = S.cellStyle || 'text';
  const m = Math.min(Math.max(S.attrCount || 3, 2), ATTRS.length);
  const headFill = S.headerFill !== false;
  const cols = `minmax(0,1.6fr) repeat(${m}, minmax(0,1fr))`;
  const rowH = Math.max(38, (A.h - 40) / n);
  const cellFn = style === 'oxd'
    ? (i, c) => { const sym = [['○', a], ['✕', '#C2384A'], ['△', '#C99A2E']][(i + c) % 3]; return `<span style="font-size:17px;font-weight:800;color:${sym[1]}">${sym[0]}</span>`; }
    : style === 'harvey'
      ? (i, c) => harveyBall((i * 2 + c + 1) % 5, a)
      : (i, c) => `<span style="font-size:12px;color:var(--ink-soft);font-weight:500">${TBL_VALS[(i * 3 + c) % TBL_VALS.length]}</span>`;
  const hc = txt => `<div style="font-weight:700;font-size:12px;color:${headFill ? onColor(a) : tint(a, -0.35)};background:${headFill ? a : tint(a, 0.9)};padding:9px 8px;display:flex;align-items:center;justify-content:center">${txt}</div>`;
  let html = `<div style="font-weight:700;font-size:12px;color:${headFill ? onColor(a) : tint(a, -0.35)};background:${headFill ? a : tint(a, 0.9)};padding:9px 11px;display:flex;align-items:center">대상</div>` + ATTRS.slice(0, m).map(hc).join('');
  for (let i = 0; i < n; i++) {
    html += `<div style="padding:3px;display:flex;min-width:0">${card(i, { compact: true, extra: 'flex:1', cellW: A.w * 0.4, cellH: rowH })}</div>`;
    for (let c = 0; c < m; c++) html += `<div style="display:flex;align-items:center;justify-content:center;padding:4px;background:${i % 2 ? tint(a, 0.96) : '#fff'};overflow:hidden">${cellFn(i, c)}</div>`;
  }
  return `<div style="${bodyBox()};display:grid;grid-template-columns:${cols};grid-template-rows:38px repeat(${n}, minmax(0,1fr));gap:2px;align-content:stretch">${html}</div>`;
}

// ── 2×2 (quadMode 옵션: axis 매트릭스 / swot) — 둘 다 공통 card. 4영역 고정(fixedCount) ──
// #24·#32 공통 헬퍼 ─────────────────────────────────────────────────────────
const CQHUB_ID = 'cmpquadhub';
// 겹침 예외 프로토콜(신설): overlap 모드에서 허브가 4칸에 겹칠 때, 허브는 data-overlap-id,
// 각 칸(card의 data-node)은 data-allow-overlap로 서로를 지목해야 게이트가 통과시킨다.
// card()는 속성 주입구가 없으므로(원칙①·card.js 불변) 반환 HTML의 첫 data-node에 allow를 얹는다.
const cqAllow = html => html.replace('data-node', `data-node data-allow-overlap="${CQHUB_ID}"`);
// 중앙 원형 허브. gap=칸 사이 여백에 얹혀 안 겹침 / overlap=4칸 모서리에 겹침(쌍선언).
// 허브 텍스트는 키워드만(불변식) — .kw 클래스 미부여(swot hubOverlay 선례와 동일, 더미중복·폰트편차 검사 비대상).
function cmpQuadHubEl() {
  const mode = S.cmpQuadHub || 'off';
  if (mode === 'off') return '';
  const a = S.accent, A = areaPx();
  const d = Math.round(Math.min(A.w, A.h) * (mode === 'overlap' ? 0.4 : 0.3));
  const fs = Math.max(12, Math.round(d * 0.15));
  const olId = mode === 'overlap' ? ` data-overlap-id="${CQHUB_ID}"` : '';
  return `<div data-node${olId} style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${d}px;height:${d}px;border-radius:50%;background:#fff;border:2.5px solid ${a};display:flex;align-items:center;justify-content:center;padding:${Math.round(d * 0.12)}px;text-align:center;overflow:hidden;z-index:2">`
    + `<span contenteditable="true" style="font-weight:800;font-size:${fs}px;color:${tint(a, -0.4)};line-height:1.3;outline:none">핵심 주제</span></div>`;
}

function drawQuadAxis() {
  const a = S.accent, br = tint(a, 0.55);
  const photo = S.cmpQuadBg === 'photo';
  const wrap = S.cmpQuadHub === 'overlap' ? cqAllow : (h => h);
  const cell = (i, hi, bd) => {
    const bg = photo ? '' : hi ? `background:${tint(a, 0.88)}` : '';
    const ph = photo ? photoBox(i, 'position:absolute;inset:0;width:100%;height:100%;border-radius:0;z-index:0') : '';
    const inner = wrap(card(i, { compact: true, filled: hi && !photo, extra: 'width:90%;max-width:220px;position:relative;z-index:1', cellW: 220, cellH: 50 }));
    return `<div style="${bd};position:relative;display:flex;align-items:center;justify-content:center;padding:12px;min-height:0;overflow:hidden;${bg}">${ph}${inner}</div>`;
  };
  const grid = `<div style="position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;flex:1;min-height:0;border:1.5px solid ${br};border-radius:10px;overflow:hidden;background:${tint(a, 0.97)}">
      ${cell(0, false, `border-right:1px solid ${br};border-bottom:1px solid ${br}`)}
      ${cell(1, true, `border-bottom:1px solid ${br}`)}
      ${cell(2, false, `border-right:1px solid ${br}`)}
      ${cell(3, false, ``)}
      ${cmpQuadHubEl()}
    </div>`;
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:5px">
      <div style="display:flex;flex:1;min-height:0;gap:6px">
        <div style="writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-size:11px;font-weight:700;color:var(--gray);display:flex;align-items:center;justify-content:center">중요도 (낮음 → 높음)</div>
        ${grid}
      </div>
      <div style="text-align:center;font-size:11px;font-weight:700;color:var(--gray);padding-left:22px">긴급도 (낮음 → 높음)</div>
    </div>`;
}
// SWOT 4분면 정의(원칙①: 항목=공통 card). t=제목, ini=이니셜(밴드·아이콘헤더 라벨탭), c=틴트 명도.
//   side: 열 좌우('L'=강점·기회 좌열, 'R'=약점·위협 우열) → 우열은 제목·카드 우측 정렬(스펙 확정).
const SWOT = [
  { t: '강점 (Strengths)', en: 'Strengths', ini: 'S', c: 0.84, side: 'L' },
  { t: '약점 (Weaknesses)', en: 'Weaknesses', ini: 'W', c: 0.62, side: 'R' },
  { t: '기회 (Opportunities)', en: 'Opportunities', ini: 'O', c: 0.72, side: 'L' },
  { t: '위협 (Threats)', en: 'Threats', ini: 'T', c: 0.46, side: 'R' },
];
// SWOT 허브(중앙 표시) 재설계 — swotHub: hub(허브원+흰 파임 링) | label(미니 알약) | none.
//   비교 quad의 cmpQuadHub(off/gap/overlap)와 독립된 SWOT 전용 키. 4칸 모서리 교차점에 겹치므로 쌍선언(overlap 프로토콜).
function swotHubEl() {
  const mode = S.swotHub || 'none';
  if (mode === 'none') return '';
  const a = S.accent, A = areaPx();
  const olId = ` data-overlap-id="${CQHUB_ID}"`;
  if (mode === 'label') {
    // 미니 알약: 진한 배경 rr + "SWOT" 흰 글자. 교차점 중앙.
    const fs = Math.max(12, Math.round(Math.min(A.w, A.h) * 0.028));
    return `<div data-node${olId} style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:${a};color:${onColor(a)};border-radius:999px;padding:${Math.round(fs * 0.5)}px ${Math.round(fs * 1.15)}px;font-weight:800;font-size:${fs}px;letter-spacing:.06em;line-height:1;white-space:nowrap;z-index:3">SWOT</div>`;
  }
  // hub: 허브원. 분면 위 흰 링(파임 효과) + 그 위 허브 원(테두리). 두 원 겹쳐 파임을 낸다.
  const d = Math.round(Math.min(A.w, A.h) * 0.32);
  const ring = Math.round(d * 0.12);                 // 흰 링 두께(파임)
  const outer = d + ring * 2;
  const fs = Math.max(12, Math.round(d * 0.16));
  // 바깥 흰 원(파임 링) → 안쪽 허브 원(흰 바탕 + accent 테두리 3px).
  return `<div${olId} data-node style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${outer}px;height:${outer}px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;z-index:3">`
    + `<div style="width:${d}px;height:${d}px;border-radius:50%;background:#fff;border:3px solid ${a};display:flex;align-items:center;justify-content:center;padding:${Math.round(d * 0.12)}px;text-align:center;overflow:hidden">`
    + `<span contenteditable="true" style="font-weight:800;font-size:${fs}px;color:${tint(a, -0.4)};line-height:1.25;outline:none">핵심 주제</span></div></div>`;
}
// drawQuadSwot — SWOT 대분류(swot-basic) 기본 렌더(원칙①: 항목=공통 card). 우열(W·T) 우측 정렬.
export function drawQuadSwot() {
  const a = S.accent;
  const photo = S.cmpQuadBg === 'photo';
  const hubOn = (S.swotHub || 'none') !== 'none';
  const wrap = hubOn ? cqAllow : (h => h);          // 허브가 4칸 모서리에 겹침 → 셀 카드 쌍선언
  const cell = i => {
    const s = SWOT[i];
    const right = s.side === 'R';
    const ph = photo ? photoBox(i, 'position:absolute;inset:0;width:100%;height:100%;border-radius:0;z-index:0;opacity:.9') : '';
    const labelC = photo ? '#fff' : tint(a, -0.42);
    // 우열은 제목·카드를 우측으로. 허브 있으면 카드를 허브 반대쪽(모서리)으로 밀어 안 가리게.
    const ai = right ? 'flex-end' : 'flex-start';
    const cardW = hubOn ? 'width:auto;max-width:88%' : 'width:100%';
    return `<div style="position:relative;background:${tint(a, s.c)};border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;justify-content:flex-start;align-items:${ai};gap:7px;overflow:hidden;min-height:0">
      ${ph}
      <div style="position:relative;z-index:1;font-weight:800;font-size:13px;color:${labelC};flex:0 0 auto;text-align:${right ? 'right' : 'left'};width:100%">${s.t}</div>
      <div style="position:relative;z-index:1;${cardW};flex:1;min-height:0;display:flex">${wrap(card(i, { compact: true, extra: 'flex:1', cellW: 300, cellH: 56 }))}</div>
    </div>`;
  };
  return `<div style="${bodyBox()};position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:11px">${[0, 1, 2, 3].map(cell).join('')}${swotHubEl()}</div>`;
}
function drawQuad() { return (S.quadMode === 'swot') ? drawQuadSwot() : drawQuadAxis(); }

// 이니셜 라벨탭(밴드형·아이콘 원): 포인트색 채움 정사각/원 + 흰 이니셜 대문자. 폰트 글리프 아님(텍스트 이니셜).
function swotIniTab(ini, a, sz, round) {
  const fs = Math.round(sz * 0.52);
  const r = round === 'circle' ? '50%' : Math.round(sz * 0.22) + 'px';
  return `<div style="flex:0 0 auto;width:${sz}px;height:${sz}px;border-radius:${r};background:${a};display:flex;align-items:center;justify-content:center;color:${onColor(a)};font-weight:800;font-size:${fs}px;line-height:1">${ini}</div>`;
}
// ── SWOT 세로 밴드형 (swot-bands) — S/W/O/T 4행. 좌 정사각 라벨탭 + 우 틴트 밴드(제목+항목). 행 높이=캔버스 채움(원칙④). ──
function drawSwotBands() {
  const a = S.accent, A = areaPx();
  const tabSz = Math.round(clampN(A.h / 4 * 0.5, 40, 68));
  const row = i => {
    const s = SWOT[i];
    const tab = swotIniTab(s.ini, a, tabSz, 'square');
    const label = `<div style="flex:0 0 auto;font-weight:800;font-size:13px;color:${tint(a, -0.42)};margin-bottom:4px">${s.t}</div>`;
    const body = `<div style="flex:1;min-height:0;display:flex">${card(i, { compact: true, extra: 'flex:1', cellW: A.w * 0.7, cellH: A.h / 4 - 20 })}</div>`;
    const band = `<div style="flex:1;min-width:0;background:${tint(a, s.c)};border-radius:10px;padding:11px 14px;display:flex;flex-direction:column;justify-content:center;min-height:0;overflow:hidden">${label}${body}</div>`;
    return `<div style="flex:1;min-height:0;display:flex;align-items:center;gap:12px">${tab}${band}</div>`;
  };
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:11px">${[0, 1, 2, 3].map(row).join('')}</div>`;
}
// ── SWOT 아이콘 헤더형 (swot-iconheader) — 4분면. 상단 진한 헤더밴드(원형 이니셜+영문명 흰 글자) + 틴트 본문. ──
//   swotTint: uniform(4분면 동일 틴트) | diag(S·T 한 톤 / W·O 한 톤). 사용자 지적 "틴트 4색 너무 많음" 대응.
function drawSwotIconHeader() {
  const a = S.accent, A = areaPx();
  const tintMode = S.swotTint || 'uniform';
  // uniform=한 톤 / diag=대각 두 톤(S·T=진, W·O=연). 대각 = [0,3] 한 톤, [1,2] 다른 톤.
  const bodyTint = i => tintMode === 'diag' ? (i === 0 || i === 3 ? 0.86 : 0.94) : 0.9;
  const iconSz = Math.round(clampN(Math.min(A.w, A.h) * 0.14, 26, 44));
  const cell = i => {
    const s = SWOT[i];
    const oc = onColor(a);
    // 헤더밴드: 흰 원 안 accent 이니셜(작은 원) + 영문명. 원=흰바탕이라 대비색 이니셜(폰트 글리프 금지, 텍스트 이니셜).
    const iniCircle = `<div style="flex:0 0 auto;width:${iconSz}px;height:${iconSz}px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;color:${accentInk(a)};font-weight:800;font-size:${Math.round(iconSz * 0.5)}px;line-height:1">${s.ini}</div>`;
    const header = `<div style="flex:0 0 auto;background:${a};border-radius:10px 10px 0 0;padding:9px 13px;display:flex;align-items:center;gap:9px">${iniCircle}<span style="font-weight:800;font-size:13px;color:${oc};line-height:1.15">${s.en}</span></div>`;
    const body = `<div style="flex:1;min-height:0;background:${tint(a, bodyTint(i))};border-radius:0 0 10px 10px;padding:12px 14px;display:flex;overflow:hidden">${card(i, { compact: true, extra: 'flex:1', cellW: 300, cellH: 60 })}</div>`;
    return `<div style="display:flex;flex-direction:column;min-height:0;overflow:hidden">${header}${body}</div>`;
  };
  return `<div style="${bodyBox()};display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:11px">${[0, 1, 2, 3].map(cell).join('')}</div>`;
}

// ── 양방향 막대 (bidir) — 같은 항목을 좌(A)/우(B) 두 축으로 마주보게. 막대 길이=값(골격 소관), 라벨=card(bare) ──
// 행: [좌막대 | 가운데 card(키워드+설명) | 우막대]. 좌우 값은 결정적 더미(values)의 인접쌍.
function drawBidir() {
  const n = S.count, a = S.accent, A = areaPx();
  const lc = tint(a, 0.4), rc = a;                 // 좌=연(업계), 우=진(자사)
  const vals = values(n + 1);
  const maxV = Math.max(...vals, 1);
  const rowH = Math.max(40, A.h / n - 8);
  const barH = Math.round(Math.min(26, rowH * 0.5));
  const tagL = S.tagL || 'A', tagR = S.tagR || 'B';
  const head = `<div style="flex:0 0 auto;display:flex;align-items:center;gap:10px;font-size:12px;font-weight:800;letter-spacing:.06em">
      <div style="flex:1;text-align:right;color:${accentInk(a)}">${tagL}</div>
      <div style="flex:0 0 34%"></div>
      <div style="flex:1;text-align:left;color:${accentInk(a)}">${tagR}</div>
    </div>`;
  const row = i => {
    const lv = vals[i], rv = vals[i + 1];
    const lp = Math.round(lv / maxV * 100), rp = Math.round(rv / maxV * 100);
    const oc = onColor(a), olc = onColor(lc);
    const lbar = `<div style="flex:1;display:flex;justify-content:flex-end;align-items:center;min-width:0"><div style="width:${lp}%;height:${barH}px;background:${lc};border-radius:6px 0 0 6px;display:flex;align-items:center;justify-content:flex-start;min-width:18px"><span style="font-size:11px;font-weight:800;color:${olc};padding-left:8px">${lv}</span></div></div>`;
    const rbar = `<div style="flex:1;display:flex;justify-content:flex-start;align-items:center;min-width:0"><div style="width:${rp}%;height:${barH}px;background:${rc};border-radius:0 6px 6px 0;display:flex;align-items:center;justify-content:flex-end;min-width:18px"><span style="font-size:11px;font-weight:800;color:${oc};padding-right:8px">${rv}</span></div></div>`;
    const mid = `<div style="flex:0 0 34%;min-width:0;display:flex">${card(i, { bare: true, noMedia: true, extra: 'flex:1 1 0;min-width:0', cellW: A.w * 0.32, cellH: rowH })}</div>`;
    return `<div style="flex:1 1 0;display:flex;align-items:center;gap:10px;min-height:0">${lbar}${mid}${rbar}</div>`;
  };
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:8px">${head}${[...Array(n).keys()].map(row).join('')}</div>`;
}

// ── 비교 배지 % (badge) — 각 대상을 큰 원 배지(값%)로. 원=골격(수치), 키워드+설명=card(bare). stat/badge 규약의 비교판 ──
const wEst = s => [...s].reduce((t, ch) => t + (ch.charCodeAt(0) > 0x2000 ? 1 : 0.62), 0);
function drawBadge() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = values(n);
  const colW = A.w / n - 12;                                            // 명목치 — 실배치 flex
  const d = Math.round(Math.max(56, Math.min(colW * 0.9, A.h * 0.5)) * clampN(+S.cmpBadgeScale || 1, 0.5, 1.5)); // v15.4 2A: 배지 크기(클릭 선택→코너)
  // 모든 배지 같은 폰트(원칙③): 가장 긴 값 기준. 값 '72%' 등.
  let numFs = d * 0.32;
  for (const v of vals) { const u = wEst(String(v) + '%') + 0.1; numFs = Math.min(numFs, (d * 0.74) / u); }
  numFs = Math.max(18, Math.round(numFs));
  const oc = onColor(a);
  const cell = i => {
    const num = `<div data-el="badge" data-node contenteditable="true" style="flex:0 0 auto;width:${d}px;height:${d}px;border-radius:50%;background:${a};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:${numFs}px;line-height:1;color:${oc};letter-spacing:-.01em">${vals[i]}<span style="font-size:${Math.max(11, Math.round(numFs * 0.6))}px;font-weight:800;margin-left:1px">%</span></div>`;
    const body = card(i, { bare: true, noMedia: true, extra: 'flex:1 1 0;min-height:0;width:100%', cellW: colW, cellH: Math.max(30, A.h - d - 16) });
    return `<div data-node style="flex:1 1 0;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;gap:12px;overflow:hidden">${num}${body}</div>`;
  };
  return `<div style="${bodyBox()};display:flex;gap:12px;align-items:stretch">${[...Array(n).keys()].map(cell).join('')}</div>`;
}

// ── 장단점 2열 (pros) — 좌(장점·+)/우(단점·−) 두 컬럼. 각 항목 = 공통 card. 항목 절반씩 좌우 분배 ──
function drawPros() {
  const n = S.count, a = S.accent, A = areaPx();
  const half = Math.ceil(n / 2);
  const L = [...Array(half).keys()];
  const R = [...Array(n - half).keys()].map(x => x + half);
  const posC = a;
  // v15.4 1-9: 단점 대비색 3종.
  const negC = { red: '#C2384A', amber: '#C99A2E', slate: '#5B6470' }[S.prosNegColor || 'red'] || '#C2384A';
  const colW = A.w * 0.46;
  const cellH = idxs => Math.max(40, A.h / Math.max(1, idxs.length) - 8);
  // v15.4 1-9: 헤더 글씨·배지 확대(구 13·22px).
  const colhead = (txt, sym, col) => `<div style="flex:0 0 auto;display:flex;align-items:center;gap:9px;padding-bottom:9px;margin-bottom:4px;border-bottom:2px solid ${col}">
      <div style="width:26px;height:26px;border-radius:50%;background:${col};color:${onColor(col)};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:16px;flex:0 0 auto">${sym}</div>
      <div style="font-size:17px;font-weight:800;color:${col === negC ? col : accentInk(a)}">${txt}</div>
    </div>`;
  // v15.4 1-9: 좌우 카드 색 = 컬럼 색(accent 오버라이드) → 좌 accent tint, 우 대비색 tint(단점이 초록에서 벗어남).
  const col = (idxs, txt, sym, col2) => `<div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0">
      ${colhead(txt, sym, col2)}
      <div style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">${idxs.map(i => card(i, { extra: 'flex:1 1 0;min-height:0', cellW: colW, cellH: cellH(idxs), accent: col2 })).join('')}</div>
    </div>`;
  const tagL = S.tagL || '장점', tagR = S.tagR || '단점';
  const Rcol = R.length ? col(R, tagR, '−', negC) : '';
  return `<div style="${bodyBox()};display:flex;gap:18px;align-items:stretch">${col(L, tagL, '+', posC)}${Rcol}</div>`;
}

// ── 좌우 그룹 + 중앙 (vsgroup) — 좌 그룹 / 중앙 VS 원 / 우 그룹. hub 규약의 비교판(연결선 대신 VS 배지) ──
function drawVsgroup() {
  const n = S.count, a = S.accent, A = areaPx();
  const half = Math.ceil(n / 2);
  const L = [...Array(half).keys()];
  const R = [...Array(n - half).keys()].map(x => x + half);
  const colW = A.w * 0.36;
  const cellH = idxs => Math.max(40, A.h / Math.max(1, idxs.length) - 8);
  const col = (idxs, tag, filled) => `<div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0">
      <div style="flex:0 0 auto;font-size:12px;font-weight:800;letter-spacing:.07em;color:${filled ? accentInk(a) : 'var(--gray)'};text-align:center">${tag}</div>
      <div style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">${idxs.map(i => card(i, { filled, extra: 'flex:1 1 0;min-height:0', cellW: colW, cellH: cellH(idxs) })).join('')}</div>
    </div>`;
  const vsSz = Math.round(Math.min(A.h * 0.34, 64));
  const vs = `<div style="flex:0 0 ${vsSz + 8}px;display:flex;align-items:center;justify-content:center">
      <div style="width:${vsSz}px;height:${vsSz}px;border-radius:50%;background:#fff;border:3px solid ${a};color:${accentInk(a)};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:${Math.round(vsSz * 0.32)}px">VS</div>
    </div>`;
  const tagL = S.tagL || 'A 그룹', tagR = S.tagR || 'B 그룹';
  const Rcol = R.length ? col(R, tagR, true) : '';
  return `<div style="${bodyBox()};display:flex;gap:6px;align-items:stretch">${col(L, tagL, false)}${vs}${Rcol}</div>`;
}

// 2분할 (고퀄) — 속성 비교표. 중앙=속성, 좌우=두 대상의 값 (원칙① 개정 실증)
function drawSplit2Pro() {
  const n = S.count, a = S.accent, A = areaPx();
  return `<div style="${bodyBox()};display:flex">${compareTable(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`;
}

// ── 비교 컴포넌트 래퍼 (자족형 컴포넌트, card() 미사용) ──
function draw_cmpBand() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpBand(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpScore() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpScore(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpCard() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpCard(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpCheck() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpCheck(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpMetric() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpMetric(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpStripe() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpStripe(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpDual() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpDual(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpBarSym() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpBarSym(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpDot() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpDot(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpRow() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpRow(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpBadgeSym() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpBadgeSym(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }
function draw_cmpSplit() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()};display:flex">${cmpSplit(a, n, S.tagL || '우리', S.tagR || '경쟁사', A.h)}</div>`; }

export const layouts = {
  'split2': drawSplit2,
  'cmp-cmpBand': draw_cmpBand,
  'cmp-cmpScore': draw_cmpScore,
  'cmp-cmpCard': draw_cmpCard,
  'cmp-cmpCheck': draw_cmpCheck,
  'cmp-cmpMetric': draw_cmpMetric,
  'cmp-cmpStripe': draw_cmpStripe,
  'cmp-cmpDual': draw_cmpDual,
  'cmp-cmpBarSym': draw_cmpBarSym,
  'cmp-cmpDot': draw_cmpDot,
  'cmp-cmpRow': draw_cmpRow,
  'cmp-cmpBadgeSym': draw_cmpBadgeSym,
  'cmp-cmpSplit': draw_cmpSplit,
  'split2-pro': drawSplit2Pro,
  'cmp-cols': drawCols,
  'cmp-table': drawTable,
  'cmp-quad': drawQuad,
  'swot-basic': drawQuadSwot,   // C4: SWOT 대분류 기본형 — compare quad의 swot 렌더 공유(복제 0)
  'swot-bands': drawSwotBands,       // SWOT 세로 밴드형(v10.2)
  'swot-iconheader': drawSwotIconHeader, // SWOT 아이콘 헤더형(v10.2)
  'cmp-bidir': drawBidir,
  'cmp-badge': drawBadge,
  'cmp-pros': drawPros,
  'cmp-vsgroup': drawVsgroup,
};
