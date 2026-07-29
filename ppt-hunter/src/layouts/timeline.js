// layouts/timeline.js — 타임라인 대분류. axis(중앙선 관통 + 노드, 가로/세로·지그재그/한쪽) / gantt / chevband(셰브론 밴드).
import { S } from '../state.js';
import { card } from '../card.js';
import { tint, series, onColor, accentInk } from '../colors.js';
import { fo, dashAttr, svg, arrowLine } from '../svg.js';
import { values, statVals } from '../dummy.js';
import { areaPx, areaPxLive, bodyBox, lineOpts, strokeAttr } from '../layout-core.js';
import { tlRail } from '../components/timeline/tlRail.js';

// 타임라인 카드: 칸이 좁아 미디어를 욱여넣을 수 없다 → 아이콘/사진 선택 시 bare 모드
// (테두리 제거, 미디어 위·키워드/설명 아래). 글자만일 땐 기존 compact 박스.
// tight: 좁은 구역(멀티도식)에서 카드가 위/아래 영역보다 커 삐져나갈 때 → 설명을 생략(키워드만).
//   좁은 폭에선 설명 1줄도 문장이 다 안 들어가 말줄임(…)이 생긴다 → 아예 생략(줄 수 축소, 말줄임 금지).
//   키워드는 bare 그대로 줄바꿈(잘림 없음). 넉넉하면(tight=false) 기존(키워드+설명 3줄).
function tlCard(i, cw, ch, tight = false) {
  return card(i, { bare: true, compact: false, extra: 'flex:1', cellW: cw, cellH: ch,
    ...(tight ? { forceDescLines: 0 } : {}) });
}
// 노드 날짜 라벨(편집 슬롯) — chevband와 동일 연도 로직(과거→현재). 타임라인 핵심 = 시점 표시.
function tlYear(i, n) { return Math.max(2019, 2027 - n) + i; }
// 배지 배율(연도칩·날짜 라벨 공통) — data-el="badge" 코너 드래그(cmpBadgeScale)와 연동. 기본 1이면 기존값과 동일.
function badgeScale() { return Math.max(0.5, Math.min(1.5, +S.cmpBadgeScale || 1)); }
function dateLabel(yr, ta, mb) {
  const fs = (12 * badgeScale()).toFixed(1);
  return `<div data-el="badge" contenteditable="true" style="flex:0 0 auto;font-size:${fs}px;font-weight:800;color:${accentInk(S.accent)};text-align:${ta};${mb}">${yr}</div>`;
}
function yearChip(yr, a, extra = '') {
  const sc = badgeScale();
  const fs = (12 * sc).toFixed(1), mw = (54 * sc).toFixed(0), hh = (24 * sc).toFixed(0);
  return `<div data-el="badge" contenteditable="true" style="display:inline-flex;align-items:center;justify-content:center;min-width:${mw}px;height:${hh}px;padding:0 12px;border-radius:999px;background:#fff;border:1.5px solid ${tint(a, 0.42)};color:${accentInk(a)};font-size:${fs}px;font-weight:850;line-height:1;white-space:nowrap;box-sizing:border-box;box-shadow:0 1px 4px rgba(15,23,42,.08);${extra}">${yr}</div>`;
}
function tlNodeMark(i, n) {
  const mode = S.tlNodeMark || 'year';
  if (mode === 'none') return { text: '', scale: 0 };  // 빈 원(마커 글자 없음) — 렌더에서 text 요소 생략
  if (mode === 'year') return { text: String(tlYear(i, n)), scale: 0.52 };
  if (mode === 'quarter') return { text: `Q${(i % 4) + 1}`, scale: 0.78 };
  if (mode === 'check') return { text: i === n - 1 ? '✓' : '•', scale: i === n - 1 ? 1.05 : 0.72 };
  if (mode === 'initial') return { text: keywordSafe(i).replace(/[^A-Za-z0-9가-힣]/g, '').slice(0, 2).toUpperCase() || String(i + 1), scale: 0.72 };
  return { text: String(i + 1), scale: 1.05 };
}
// 중앙선·점 규격(합의): 선 두께는 전역 lineW 연동(가독 하한 1) + 길이 배율(tlLineLen),
// 점은 크기/모양/채움 슬라이더(tlDotSize·tlDotShape·tlDotFill) 반영.
function axisStyle(a) {
  return { lw: lineOpts({ minW: 1 }).width, lineColor: tint(a, 0.5),
    dot: Math.max(7, +S.tlDotSize || 11), shape: S.tlDotShape || 'circle', fill: S.tlDotFill || 'solid' };
}
// 점 div 스타일 조립 — 채움(solid) vs 흰바탕+테두리(ring), 모양(원/둥근네모/네모)
function dotStyle(a, dot, lw, shape, fill) {
  const rad = shape === 'square' ? '2px' : shape === 'round' ? `${Math.round(dot * 0.28)}px` : '50%';
  const bw = Math.max(2, lw + 0.5);
  const bg = fill === 'ring' ? '#fff' : a;
  const border = fill === 'ring' ? `border:${bw}px solid ${a};` : '';
  const halo = fill === 'ring' ? '' : `box-shadow:0 0 0 2.5px #fff,0 0 0 ${2.5 + lw}px ${tint(a, 0.4)};`;
  return `width:${dot}px;height:${dot}px;border-radius:${rad};background:${bg};${border}${halo}box-sizing:border-box;z-index:2`;
}

function selectableLine(markup) {
  if (!markup) return '';
  if (markup.startsWith('<line ')) return markup.replace('<line ', '<line data-handle="line:corner" ');
  if (markup.startsWith('<path ')) return markup.replace('<path ', '<path data-handle="line:corner" ');
  return `<g data-handle="line:corner">${markup}</g>`;
}

function tlHorz() {
  const n = S.count, a = S.accent, A = areaPx();
  const side = S.tlSide || 'alt';
  const { lw, dot, lineColor, shape, fill } = axisStyle(a);
  const cardWpct = Math.min(18, Math.max(11.5, 82 / n));
  const cw = A.w * cardWpct / 100, ch = A.h * (side === 'one' ? 0.34 : 0.28);
  // 좁은(낮은) 구역: 카드가 놓일 위/아래 영역 높이 = 중앙선 위(아래) 절반 − 줄기 − 연도칩.
  //   이 값이 [키워드+설명 3줄]을 담기엔 부족하면 tight(설명 1줄)로 전환 → 구역 밖 삐짐 제거.
  const stemH0 = Math.max(16, A.h * 0.055);
  const availCard = A.h * 0.5 - stemH0 - 31;   // 31 ≈ 연도칩(24) + 여백(7)
  const tight = availCard < 64;
  const inset = 4 + (1 - Math.max(0.6, Math.min(1, +S.tlLineLen || 1))) * 18; // 선 길이 배율 → 양끝 여백
  const lineH = Math.max(3, lw + 1.5);
  const line = `<div data-handle="line:corner" style="position:absolute;top:50%;left:${inset}%;right:${inset}%;height:${lineH}px;background:${tint(a, 0.72)};transform:translateY(-50%);border-radius:${lineH}px"></div>`
    + `<div data-handle="line:corner" style="position:absolute;top:50%;left:${inset}%;right:${inset}%;height:1px;background:${lineColor};transform:translateY(-50%);opacity:.65"></div>`;
  const items = [...Array(n).keys()].map(i => {
    const x = (i + 0.5) / n * 92 + 4;
    const above = side === 'one' ? true : i % 2 === 0;
    const nodeSize = Math.max(dot + 5, 17);
    const nodeRad = shape === 'square' ? '4px' : shape === 'round' ? '7px' : '50%';
    const node = `<div data-el="num" style="position:absolute;left:${x}%;top:50%;transform:translate(-50%,-50%);width:${nodeSize}px;height:${nodeSize}px;border-radius:${nodeRad};background:#fff;border:${Math.max(2, lw + 1)}px solid ${a};box-shadow:0 0 0 4px ${tint(a, 0.82)};box-sizing:border-box;z-index:2"></div>`;
    // 날짜는 축(점)에 가까운 가장자리로: 위 카드는 아래, 아래 카드는 위
    const dateLbl = dateLabel(tlYear(i, n), 'center', above ? 'margin-top:4px' : 'margin-bottom:4px');
    const stemH = Math.max(16, A.h * 0.055);
    const stem = `<div data-handle="line:corner" style="position:absolute;left:${x}%;${above ? 'bottom:50%' : 'top:50%'};transform:translateX(-50%);width:${Math.max(2, lw)}px;height:${stemH}px;background:${tint(a, 0.45)};border-radius:99px"></div>`;
    const dateChip = yearChip(tlYear(i, n), a, above ? 'margin-top:7px' : 'margin-bottom:7px');
    const cardEl = `<div style="flex:0 1 auto;display:flex;min-height:0;filter:drop-shadow(0 8px 14px rgba(15,23,42,.08))">${tlCard(i, cw, ch, tight)}</div>`;
    const c = `<div style="position:absolute;left:${x}%;${above ? `bottom:calc(50% + ${stemH}px)` : `top:calc(50% + ${stemH}px)`};transform:translateX(-50%);width:${cardWpct}%;display:flex;flex-direction:column;align-items:center">${above ? cardEl + dateChip : dateChip + cardEl}</div>`;
    return stem + node + c;
  }).join('');
  return `<div style="${bodyBox()};position:relative">${line}${items}</div>`;
}

function tlVert() {
  const n = S.count, a = S.accent, A = areaPx();
  const side = S.tlSide || 'alt';
  const { lw, dot, lineColor, shape, fill } = axisStyle(a);
  const cw = A.w * 0.38, ch = A.h / n - 10;
  // 좁은(낮은) 구역: 행 슬롯(ch)이 [키워드+설명]을 담기엔 부족하면 tight(설명 생략) —
  //   좁은 폭에선 설명이 3줄로 꺾여 마지막 행 카드가 구역 하단을 뚫는다(250×190 실증, 3.5px).
  //   A.h<260 조건으로 원래 무대(385px)에선 발동 안 함(룩 불변 — n7이어도 기존 동작 유지).
  const tight = ch < 64 && A.h < 260;
  const inset = 3 + (1 - Math.max(0.6, Math.min(1, +S.tlLineLen || 1))) * 16;
  const line = `<div data-handle="line:corner" style="position:absolute;left:50%;top:${inset}%;bottom:${inset}%;width:${lw}px;background:${lineColor};transform:translateX(-50%);border-radius:${lw}px"></div>`;
  const items = [...Array(n).keys()].map(i => {
    const y = (i + 0.5) / n * 92 + 4;
    const leftSide = side === 'one' ? false : i % 2 === 0;
    const node = `<div data-el="num" style="position:absolute;top:${y}%;left:50%;transform:translate(-50%,-50%);${dotStyle(a, dot, lw, shape, fill)}"></div>`;
    // 세로축은 날짜를 카드와 가로 인라인(축쪽) — 세로 공간 미점유(p132 정답지 구조)
    const dateLbl = `<div data-el="badge" contenteditable="true" style="flex:0 0 auto;align-self:center;font-size:${(12 * badgeScale()).toFixed(1)}px;font-weight:800;color:${accentInk(a)};${leftSide ? 'margin-left:7px' : 'margin-right:7px'}">${tlYear(i, n)}</div>`;
    const cardEl = `<div style="flex:1 1 0;display:flex;min-width:0;min-height:0">${tlCard(i, cw, ch, tight)}</div>`;
    const c = `<div style="position:absolute;top:${y}%;${leftSide ? 'right:53%' : 'left:53%'};transform:translateY(-50%);width:40%;display:flex;align-items:center">${leftSide ? cardEl + dateLbl : dateLbl + cardEl}</div>`;
    return node + c;
  }).join('');
  return `<div style="${bodyBox()};position:relative">${line}${items}</div>`;
}

function drawTlAxis() { return (S.tlOrient === 'v') ? tlVert() : tlHorz(); }

// ── 간트: 작업 카드(라벨) + 기간 막대(더미 시작/길이) ──
function drawGantt() {
  const n = S.count, a = S.accent, A = areaPx();
  const vals = values(n);
  const rowH = A.h / n - 6;
  const rows = [...Array(n).keys()].map(i => {
    const start = (i * 13) % 42;
    const len = Math.max(14, Math.min(vals[i] / 1.5, 98 - start));
    return `<div style="flex:1;display:flex;align-items:center;gap:10px;min-height:0">
        <div style="flex:0 0 28%;display:flex;min-height:0">${card(i, { compact: true, extra: 'flex:1', cellW: A.w * 0.28, cellH: rowH })}</div>
        <div style="flex:1;position:relative;height:58%"><div data-handle="line:corner" style="position:absolute;left:${start}%;width:${len}%;height:100%;background:${tint(a, 0.35)};border-radius:5px"></div></div>
      </div>`;
  }).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:8px">${rows}</div>`;
}

// ── 셰브론 밴드 (마스터100 C-37, IR 연혁 빈출): 세로 중앙 납작 셰브론 띠(연도 라벨) + 위/아래 지그재그 카드 ──
//    띠 = SVG 폴리곤(process drawChevron 규약). 연도 라벨은 골격이 그리는 라벨 박스 → fo + data-node 직접 부여.
//    카드 = 공통 card() (text=compact, icon/photo=bare — tlCard와 동일 규칙, 원칙①). 띠↔카드 짧은 수직 연결선.
function drawChevband() {
  const n = S.count, a = S.accent, A = areaPx();
  const W = A.w;
  const BAND = 18;                              // 띠 높이 % (본문의 18~22% 사양)
  const bandH = A.h * BAND / 100;               // 명목 px — SVG viewBox·폰트 산정용
  const cols = series(a, n).reverse();          // 연한 과거 → 진한 현재 (연혁 진행감, drawChevron 패턴)
  const sharp = Math.max(0.4, Math.min(1.8, +S.chevSharp || 1)); // 뾰족함 슬라이더
  const notch = Math.min(40, (W / n) * 0.18 * sharp); // 촉 깊이 (칸 좁아지면 자동 축소)
  const gap = 3 * Math.max(0.5, Math.min(2, +S.chevGap || 1));  // 셰브론 사이 여백 슬라이더
  const cw = (W - notch - gap * (n - 1)) / n;   // 셰브론 본체 폭 (끝 촉 자리 1개 예약)
  const startYear = Math.max(2019, 2027 - n);   // 2019~2026 중 마지막 n개 연도
  const yearFs = Math.max(12, 13 * S.fscale);   // 연도 라벨 12px+ 굵게
  const lblScale = Math.max(0.6, Math.min(2, +S.circleLabelScale || 1));
  let band = '';
  for (let i = 0; i < n; i++) {
    const x = i * (cw + gap);
    const pts = [[x, 0], [x + cw, 0], [x + cw + notch, bandH / 2], [x + cw, bandH], [x, bandH]];
    if (i > 0) pts.push([x + notch, bandH / 2]); // 첫 칸만 평평, 이후 노치(앞 촉이 끼워짐)
    band += `<polygon points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="${cols[i]}"/>`;
    const padL = (i > 0 ? notch : 6) + 2;       // 노치·촉을 피한 안쪽
    const innerW = cw - padL + notch * 0.5;
    const lblTxt = String(startYear + i);       // 라벨은 항상 연도(연혁)
    const lblFs = fitFs(lblTxt, innerW, yearFs, 10, 1) * lblScale;  // 길면 자동축소(말줄임 금지)
    // flex 중앙정렬은 유지하되, 텍스트는 span 클램프(2줄, clip)로 — 길어지면 띠 안에서 잘림.
    band += fo(x + padL, 0, innerW, bandH,
      `<div data-node data-el="label" contenteditable="true" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${lblFs.toFixed(1)}px;letter-spacing:.04em;color:${onColor(cols[i])}"><span style="${clampCss(2)};text-align:center">${lblTxt}</span></div>`);
  }
  // 카드 배치(alt/top/bottom)에 따라 띠 세로 위치를 옮긴다 — alt=중앙(기존값 유지), top=아래쪽(카드 위 넓게), bottom=위쪽.
  const chevSide = S.chevSide || 'alt';
  const bandTop = chevSide === 'top' ? 82 - BAND : chevSide === 'bottom' ? 10 : 50 - BAND / 2;
  const bandBot = bandTop + BAND;
  const aboveArea = bandTop;              // 띠 위 영역 높이 %
  const belowArea = 100 - bandBot;        // 띠 아래 영역 높이 %
  const allAbove = chevSide === 'top', allBelow = chevSide === 'bottom';
  // 띠: absolute %. preserveAspectRatio=none — 명목px 좌표가 컨테이너 %에 선형 대응(카드 x와 정렬 보장)
  const bandDiv = `<div style="position:absolute;left:0;right:0;top:${bandTop}%;height:${BAND}%"><svg viewBox="0 0 ${W} ${bandH}" width="100%" height="100%" preserveAspectRatio="none" style="display:block">${band}</svg></div>`;
  const lw = lineOpts({ minW: 1 }).width;
  const connRatio = Math.max(0.08, Math.min(0.6, +S.chevConn || 0.18));
  const cardAreaPct = allBelow ? belowArea : aboveArea; // 연결선·명목높이 산정용 대표 영역(alt는 상하 동일)
  const connH = Math.max(6, Math.round(A.h * cardAreaPct / 100 * connRatio)); // 띠↔카드 연결선 길이(영역 대비 비율)
  const cardWpct = Math.min(cw * 0.98 / W * 100, 31);  // n2 과대 카드 방지
  const cwNom = W * cardWpct / 100;
  const chNom = A.h * cardAreaPct / 100 - connH - 6;   // 카드 명목 높이(폰트 산정용)
  const emptyMode = S.chevEmptyUse || 'none';          // 카드 반대편 빈 영역 활용
  const items = [...Array(n).keys()].map(i => {
    const cx = (i * (cw + gap) + (cw + notch) / 2) / W * 100; // 셰브론 시각 중심
    const above = allAbove ? true : allBelow ? false : (i % 2 === 0); // top=전부 위 / bottom=전부 아래 / alt=지그재그
    const areaPct = above ? aboveArea : belowArea;
    const conn = `<div data-handle="line:corner" style="position:absolute;left:${cx.toFixed(2)}%;${above ? `bottom:${100 - bandTop}%` : `top:${bandBot}%`};transform:translateX(-50%);width:${(lw * 2).toFixed(1)}px;height:${connH}px"><svg width="100%" height="100%" viewBox="0 0 ${(lw * 2).toFixed(1)} ${connH}" preserveAspectRatio="none"><line x1="${lw}" y1="0" x2="${lw}" y2="${connH}" stroke="${tint(a, 0.25)}" stroke-width="${lw}" vector-effect="non-scaling-stroke"${dashAttr(S.lineStyle, lw)}/></svg></div>`;
    // 카드 래퍼: 영역 높이 고정 + flex 정렬로 띠에 밀착. 칸은 flex:0 1 auto(내용 높이, 넘치면 축소→fit.js 보정)
    const wrap = `position:absolute;left:${cx.toFixed(2)}%;transform:translateX(-50%);width:${cardWpct.toFixed(2)}%;height:calc(${areaPct}% - ${connH + 4}px);${above ? 'top:0' : 'bottom:0'};display:flex;flex-direction:column;justify-content:${above ? 'flex-end' : 'flex-start'}`;
    const c = `<div style="${wrap};filter:drop-shadow(0 7px 12px rgba(15,23,42,.08))">${card(i, { bare: true, compact: false, extra: 'flex:0 1 auto', cellW: cwNom, cellH: chNom })}</div>`;
    // 빈 영역(카드 반대편) 보조 요소 — 그 영역 세로 중앙에 cx 중심 배치.
    const empty = emptyMode === 'none' ? '' : chevEmptyEl(emptyMode, i, cx, above ? (bandBot + 100) / 2 : bandTop / 2, cardWpct, a, n);
    return conn + c + empty;
  }).join('');
  return `<div style="${bodyBox()};position:relative">${bandDiv}${items}</div>`;
}

function draw_tlRail() { const n = Math.min(S.count, 7), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${tlRail(a, n, A.h)}</div>`; }

function pbandVal(i, k, fallback) {
  const v = +(S.user || {})[`pband:${i}:${k}`];
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
}

function drawPeriodBand() {
  const n = Math.max(2, Math.min(8, S.count));
  const a = S.accent, A = areaPxLive(); // 절대 px 배치 — roadmapBand와 동일 사유(실측)
  const cols = series(a, n);
  const scale = Math.max(0.75, Math.min(1.4, +S.tlBandScale || 1));
  const divs = Math.max(2, Math.min(6, +(S.tlBandYears || 4)));
  const mode = S.tlBandMode || 'quarter';
  const topH = Math.max(34, A.h * 0.18);
  const rowGap = Math.max(6, Math.min(12, A.h * 0.025));
  const noteMode = S.tlBandNote || 'off';               // off | right | bottom
  const noteOn = noteMode === 'right';                  // 오른쪽 열(기존 경로)
  const bottomOn = noteMode === 'bottom';               // 하단 가로 스트립
  // 행 높이 산식: off/right는 기존 그대로. bottom은 하단 스트립(bottomH+rowGap)만큼 미리 빼서 행을 줄인다.
  //   상한 42→72·계수 0.72→0.9 — 5개일 때 하단이 크게 비던 것을 개수에 맞춰 세로로 채운다(2026-07-28 피드백).
  const rowHof = extra => Math.min(72 * scale, Math.max(24, (A.h - topH - rowGap * (n - 1) - extra) / n * 0.9));
  const rowH0 = rowHof(0);
  const bottomH = bottomOn ? Math.max(30, rowH0 * 0.9) : 0;
  const rowH = bottomOn ? rowHof(bottomH + rowGap) : rowH0;
  const axisRelY = topH * 0.55;
  const visibleTop = axisRelY - 8;
  const visibleBottom = topH + rowH * n + rowGap * (n - 1) + (bottomOn ? rowGap + bottomH : 0);
  const visibleH = visibleBottom - visibleTop;
  const groupY = Math.max(0, (A.h - visibleH) / 2 - visibleTop);
  const labelW = Math.min(A.w * 0.23, 138);
  const gap = 18;
  const trackX = labelW + gap;
  const trackW = A.w - trackX;
  const axisY = groupY + axisRelY;
  const labelFs = Math.max(10, Math.min(14, rowH * 0.34));
  const subFs = Math.max(8.5, Math.min(10.5, rowH * 0.25));
  const showSub = rowH >= 32;
  const kwScale = +S.kwScale || 1, descScale = +S.descScale || 1;
  const lblScale = Math.max(0.6, Math.min(2, +S.circleLabelScale || 1));
  const starts = [0.02, 0.12, 0.28, 0.43, 0.58, 0.08, 0.33, 0.50];
  const lens = [0.76, 0.55, 0.42, 0.28, 0.62, 0.34, 0.48, 0.39];
  const noteGap = noteOn ? 12 : 0;
  const noteW = noteOn ? Math.min(150, Math.max(112, A.w * 0.18)) : 0;
  const trackRight = A.w - noteW - noteGap;
  const realTrackW = trackRight - trackX;
  const ticks = [...Array(divs).keys()].map(i => {
    const x = trackX + (realTrackW * (i + 0.5) / divs);
    const label = mode === 'year' ? String(2024 + i) : `Q${i + 1}`;
    return `<div style="position:absolute;left:${x}px;top:${axisY - 8}px;width:2px;height:14px;background:${tint(a, 0.45)}"></div>`
      + `<div data-el="label" contenteditable="true" style="position:absolute;left:${x}px;top:${axisY + 10}px;transform:translateX(-50%);white-space:nowrap;text-align:center;font-size:${(10 * lblScale).toFixed(1)}px;font-weight:800;color:#6b7683">${label}</div>`;
  }).join('');
  const axis = `<div data-handle="line:corner" style="position:absolute;left:${trackX}px;top:${axisY}px;width:${realTrackW}px;height:2px;background:${tint(a, 0.32)};border-radius:2px"></div>${ticks}`;
  const rows = [...Array(n).keys()].map(i => {
    const y = groupY + topH + i * (rowH + rowGap);
    const color = cols[i % cols.length];
    const defaultStart = Math.min(0.74, starts[i]);
    const defaultEnd = Math.min(0.96, defaultStart + lens[i]);
    const start = Math.min(0.9, pbandVal(i, 'start', defaultStart));
    const end = Math.max(start + 0.06, Math.min(0.98, pbandVal(i, 'end', defaultEnd)));
    const len = end - start;
    const label = keywordSafe(i);
    const sub = ['인허가', '제품화', '임상', '상용화', '확장', '검증', '양산', '출시'][i] || '단계';
    const kwFs = fitFs(label, labelW - 24, labelFs, 9, 1) * kwScale;    // 말줄임 대신 자동축소 + nowrap 클립
    const subDescFs = fitFs(sub, labelW - 24, subFs, 8, 1) * descScale;
    return `<div style="position:absolute;left:0;top:${y}px;width:${labelW}px;height:${rowH}px;border-radius:7px;background:${color};color:${onColor(color)};display:flex;flex-direction:column;justify-content:center;padding:0 12px;overflow:hidden">`
      + `<div data-el="kw" contenteditable="true" style="font-size:${kwFs.toFixed(1)}px;font-weight:800;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:clip">${label}</div>`
      + (showSub ? `<div data-el="desc" contenteditable="true" style="font-size:${subDescFs.toFixed(1)}px;font-weight:700;opacity:.82;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:clip">${sub}</div>` : '')
      + `</div>`
      + `<div data-pband-track="${i}" style="position:absolute;left:${trackX}px;top:${y + (rowH - 16) / 2}px;width:${realTrackW}px;height:16px;border-radius:99px;background:#edf2f5"></div>`
      + `<div data-pband-bar="${i}" data-start="${start.toFixed(3)}" data-end="${end.toFixed(3)}" style="position:absolute;left:${trackX + realTrackW * start}px;top:${y + (rowH - 16) / 2}px;width:${realTrackW * len}px;height:16px;border-radius:99px;background:${color};cursor:grab"></div>`
      + `<div data-pband-handle="start" data-pband-row="${i}" data-start="${start.toFixed(3)}" data-end="${end.toFixed(3)}" style="position:absolute;left:${trackX + realTrackW * start - 5}px;top:${y + rowH / 2 - 11}px;width:10px;height:22px;border-radius:5px;background:#fff;border:2px solid ${color};box-shadow:0 1px 4px rgba(0,0,0,.18);box-sizing:border-box;cursor:ew-resize;z-index:3"></div>`
      + `<div data-pband-handle="end" data-pband-row="${i}" data-start="${start.toFixed(3)}" data-end="${end.toFixed(3)}" style="position:absolute;left:${trackX + realTrackW * end - 5}px;top:${y + rowH / 2 - 11}px;width:10px;height:22px;border-radius:5px;background:#fff;border:2px solid ${color};box-shadow:0 1px 4px rgba(0,0,0,.18);box-sizing:border-box;cursor:ew-resize;z-index:3"></div>`
      + (noteOn ? `<div data-shapetext style="position:absolute;left:${trackRight + noteGap}px;top:${y}px;width:${noteW - noteGap}px;height:${rowH}px;border-radius:7px;background:#fff;border:1px solid ${tint(color, 0.62)};padding:6px 9px;box-sizing:border-box;display:flex;align-items:center;overflow:hidden"><span data-el="desc" contenteditable="true" style="font-size:${Math.max(11, Math.min(13, rowH * 0.28))}px;font-weight:700;color:#000;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${descSafe(i)}</span></div>` : '');
  }).join('');
  // 하단 가로 스트립(tlBandNote=bottom) — 마지막 행 아래 노트 카드를 가로 배치. 우클릭 통합 시 span 병합(tlNoteSpan:i).
  const bottomStrip = bottomOn ? (() => {
    const u = S.user || {};
    const by = groupY + topH + rowH * n + rowGap * (n - 1) + rowGap;
    const bfs = Math.max(10, Math.min(13, bottomH * 0.32));
    const cells = [];
    let i = 0;
    while (i < n) {
      const span = Math.max(1, Math.min(n - i, Math.round(+u[`tlNoteSpan:${i}`] || 1)));
      const cw2 = span * (A.w / n) - 8;
      const bx = i * (A.w / n) + 4;
      const color = cols[i % cols.length];
      cells.push(`<div data-tlnote="${i}" data-shapetext style="position:absolute;left:${bx}px;top:${by}px;width:${cw2}px;height:${bottomH}px;border-radius:7px;background:#fff;border:1px solid ${tint(color, 0.62)};padding:5px 9px;box-sizing:border-box;display:flex;align-items:center;overflow:hidden"><span data-el="desc" contenteditable="true" style="font-size:${bfs.toFixed(1)}px;font-weight:700;color:#000;line-height:1.25;${clampCss(2)}">${descSafe(i)}</span></div>`);
      i += span;
    }
    return cells.join('');
  })() : '';
  return `<div style="${bodyBox()};position:relative">${axis}${rows}${bottomStrip}</div>`;
}

function drawRoadmapBand() {
  const n = Math.max(2, Math.min(6, S.count));
  const a = S.accent, A = areaPxLive(); // 절대 px 배치 — 명목치는 작은 창에서 실제보다 커 마지막 열이 무대 밖으로 삐진다(실측이 정답)
  const cols = series(a, n);
  const subN = Math.max(1, Math.min(6, +(S.roadSubCount || 1)));
  const phaseScale = Math.max(0.7, Math.min(1.5, +S.roadPhaseH || 1));
  const cardScale = Math.max(0.7, Math.min(1.5, +S.roadCardH || 1));
  const density = S.roadmapDensity || 'balanced';       // compact(제목만) | balanced(설명2줄) | rich(설명2줄+기간태그)
  const bottomMode = S.roadmapBottom || 'none';          // none | kpi | owner | note | miniPreview
  const labelMode = S.roadmapPhaseLabel || 'phase';      // phase | step | quarter | custom
  const kwScale = +S.kwScale || 1, descScale = +S.descScale || 1;
  const gap = Math.max(6, Math.min(14, A.w * 0.012));
  const phaseH = Math.max(36, Math.min(82, A.h * 0.18 * phaseScale));
  const cardH = Math.max(40, Math.min(84, A.h * 0.18 * cardScale));
  const phaseW = (A.w - gap * (n - 1)) / n;
  const subGap = 6;
  const phaseCardGap = Math.max(22, A.h * 0.07);
  // 하단 보조정보 행 — 옵션 on일 때만. 높이 산식에 선반영해 전체가 본문(A.h) 안에 들어오게 한다(넘침 방지).
  const bottomOn = bottomMode !== 'none';
  const bottomGap = bottomOn ? Math.max(10, A.h * 0.03) : 0;
  const bottomH = bottomOn ? Math.max(26, A.h * 0.11) : 0;
  // 하위카드: 항상 세로 스택(가로 일렬 금지 — 좁은 폭에서 글자 중간 줄바꿈·태그 겹침 유발). 하단 행 포함해 itemH 산정.
  const availSub = A.h - phaseH - phaseCardGap - (bottomOn ? bottomGap + bottomH : 0) - 4;
  const itemH = Math.max(24, Math.min(cardH, (availSub - subGap * (subN - 1)) / subN));
  const subBlockH = subN * itemH + subGap * (subN - 1);
  const groupH = phaseH + phaseCardGap + subBlockH + (bottomOn ? bottomGap + bottomH : 0);
  const phaseY = Math.max(0, (A.h - groupH) / 2);
  const cardY = phaseY + phaseH + phaseCardGap;
  const bottomY = cardY + subBlockH + bottomGap;
  const titleFs = Math.max(11, Math.min(14, phaseH * 0.26));
  const subFs = Math.max(9, Math.min(11, phaseH * 0.20));
  const stats = statVals(n);
  const pad2 = i => String(i + 1).padStart(2, '0');
  const phaseLabelOf = i => labelMode === 'step' ? (n > 4 ? `S${i + 1}` : `STEP ${pad2(i)}`)
    : labelMode === 'quarter' ? `Q${(i % 4) + 1}`
      : labelMode === 'custom' ? `${i + 1}단계`
        : (n > 4 ? `P${i + 1}` : `Phase ${pad2(i)}`);
  const cards = [...Array(n).keys()].map(i => {
    const x = i * (phaseW + gap);
    const color = cols[i % cols.length];
    const phaseLabel = phaseLabelOf(i);
    const labelFs = fitFs(phaseLabel, phaseW - Math.max(10, phaseW * 0.07) * 2, titleFs, 9, 1);
    const phase = `<div data-node data-el="phase" data-scale-key="roadPhaseH" data-road-phase="${i}" style="position:absolute;left:${x}px;top:${phaseY}px;width:${phaseW}px;height:${phaseH}px;box-sizing:border-box;border-radius:10px;background:${color};color:${onColor(color)};padding:${Math.max(8, phaseH * 0.18)}px ${Math.max(10, phaseW * 0.07)}px;overflow:hidden">`
      + `<div contenteditable="true" style="font-size:${labelFs.toFixed(1)}px;font-weight:850;line-height:1.1;${clampCss(1)}">${phaseLabel}</div>`
      + `<div contenteditable="true" style="font-size:${subFs}px;font-weight:700;opacity:.84;margin-top:5px;line-height:1.2;word-break:keep-all;${clampCss(phaseH < 48 ? 1 : 2)}">${keywordSafe(i)}</div></div>`;
    // 우클릭 2열 분할(roadSplit:i=2) — 같은 itemH 그리드 위에 2열. 기본(1열)은 itemW=phaseW.
    const split = subN > 1 && +(S.user || {})[`roadSplit:${i}`] === 2;
    const colsN = split ? 2 : 1;
    const itemW = split ? (phaseW - subGap) / 2 : phaseW;
    const subCards = [...Array(subN).keys()].map(j => {
      const col = j % colsN, rowj = Math.floor(j / colsN);
      const cx = x + col * (itemW + subGap);
      const cy = cardY + rowj * (itemH + subGap);
      const h = itemH;
      const titleTxt = ['Key Task', 'Build', 'Scale', 'Review', 'Launch', 'Expand'][j] || 'Task';
      const cTitleFs = fitFs(titleTxt, itemW - 20, Math.max(10, Math.min(12, h * 0.24)), 8, 1) * kwScale;
      const cDescFs = Math.max(9, Math.min(11, h * 0.20)) * descScale;
      const padY = density === 'compact' ? Math.max(5, h * 0.10) : Math.max(7, h * 0.16); // 간결=패딩 축소
      const showDesc = density !== 'compact' && h >= 40;   // 공간 부족(h<40) 시 설명 생략(말줄임 대신 내용 제거)
      const showTag = density === 'rich' && h >= 46;       // h<46 시 기간태그 생략
      const descHtml = showDesc
        ? `<div contenteditable="true" data-el="desc" style="font-size:${cDescFs.toFixed(1)}px;color:#000;line-height:1.25;margin-top:4px;${clampCss(2)}">${descSafe(i + j)}</div>`
        : '';
      const tagHtml = showTag   // 상세=기간 태그(결정적, #000 opacity .55) — flow 마지막 요소로 카드 하단에
        ? `<div contenteditable="true" style="margin-top:auto;font-size:10px;color:#000;opacity:.55;font-weight:700">'26.0${i + 1}~</div>`
        : '';
      return `<div data-node data-el="roadCard" data-scale-key="roadCardH" data-handle="roadCard:box" style="position:absolute;left:${cx}px;top:${cy}px;width:${itemW}px;height:${h}px;box-sizing:border-box;border:1px solid #dfe6ec;border-radius:7px;background:#fff;padding:${padY}px 10px;overflow:hidden;display:flex;flex-direction:column">`
        + `<div contenteditable="true" data-el="kw" style="font-size:${cTitleFs.toFixed(1)}px;font-weight:800;color:#000;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:clip">${titleTxt}</div>`
        + descHtml + tagHtml + `</div>`;
    }).join('');
    const bottom = bottomOn ? roadmapBottomCell(bottomMode, i, n, x, bottomY, phaseW, bottomH, color, a, stats) : '';
    return phase + subCards + bottom;
  }).join('');
  return `<div style="${bodyBox()};position:relative">${cards}</div>`;
}

// 로드맵 하단 보조정보 셀(옵션 on 시만) — Phase 열 아래 남는 행에 KPI/담당/메모/다음 미리보기.
function roadmapBottomCell(mode, i, n, x, y, w, h, color, a, stats) {
  const box = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;overflow:hidden`;
  if (mode === 'kpi') {
    const s = stats[i % stats.length] || { v: '—', u: '' };
    const ec = tint(a, -0.32);
    return `<div style="${box};display:flex;align-items:center;justify-content:center;gap:2px;background:#fff;border:1.5px solid ${tint(a, 0.42)};border-radius:8px">`
      + `<span data-el="stat" contenteditable="true" style="font-size:${(Math.max(15, h * 0.5) * (+S.fscale || 1)).toFixed(1)}px;font-weight:800;color:${ec}">${s.v}</span>`
      + `<span style="font-size:${Math.max(9, h * 0.28).toFixed(1)}px;font-weight:700;color:${ec}">${s.u}</span></div>`;
  }
  if (mode === 'owner') {
    return `<div style="${box};display:flex;align-items:center;justify-content:center">`
      + `<span data-el="badge" contenteditable="true" style="display:inline-flex;align-items:center;padding:${Math.max(4, h * 0.16).toFixed(0)}px ${Math.max(10, w * 0.08).toFixed(0)}px;border-radius:999px;background:${tint(a, 0.9)};color:#000;font-size:${(Math.max(10, h * 0.32) * (+S.cmpBadgeScale || 1)).toFixed(1)}px;font-weight:750;white-space:nowrap">${ownerTag(i)}</span></div>`;
  }
  if (mode === 'note') {
    return `<div style="${box};display:flex;align-items:center;padding-left:9px;border-left:4px solid ${tint(a, 0.2)}">`
      + `<span data-el="desc" contenteditable="true" style="font-size:${(Math.max(10, h * 0.3) * (+S.descScale || 1)).toFixed(1)}px;color:#000;line-height:1.25;${clampCss(2)}">${descSafe(i)}</span></div>`;
  }
  // miniPreview — 다음 단계 미리보기(점선 흰 카드). 마지막 열은 '목표 달성'.
  const txt = i === n - 1 ? '목표 달성' : `다음 ▸ ${keywordSafe(i + 1)}`;
  const fs = fitFs(txt, w - 20, Math.max(10, h * 0.3), 9, 2);
  return `<div data-node contenteditable="true" style="${box};padding:${Math.max(5, h * 0.2).toFixed(0)}px 10px;border:1px dashed ${tint(a, 0.5)};border-radius:8px;background:#fff;color:#000;font-size:${fs.toFixed(1)}px;font-weight:700;line-height:1.2;${clampCss(2)}">${txt}</div>`;
}

// ── 원노드 마일스톤 (v10.2 D3, ox-review-v102 승인): 수평 관통선(검정·R2 등방·non-scaling) + 오른쪽 끝 정삼각 화살촉.
//    번호 원노드(마지막만 포인트색 채움+흰 글자, 나머지 흰 채움+테두리)가 선을 덮으며 일렬. 외부 틴트 카드(키워드+보조설명).
//    배치 seg: alt(원 위/아래 교대·짧은 수직 실선) | bottom(전부 하단·점선 드롭). 등방 svg(meet) → 좌표가 컨테이너 %에 등비.
function drawTlNode() {
  const n = S.count, a = S.accent, A = areaPx();
  const side = S.tlNodeSide || 'alt';                 // alt | bottom | top
  const connMode = S.tlNodeConnector || 'line';       // line | arrow | none
  const bgMode = S.tlNodeCardBg || 'soft';            // soft | white | glass
  // 등방 뷰박스: 본문 픽셀 비율을 그대로 좌표계로 → 원이 타원으로 안 찌그러짐(R2). meet 모드라 non-scaling 불요.
  const W = Math.max(200, Math.round(A.w)), H = Math.max(120, Math.round(A.h));
  const lo = lineOpts({ minW: 1 });
  const lw = lo.width;
  // 원 반지름 = 칸 간격·높이에 비례(자동 축소). 노드 폰트는 원 안 꽉차게.
  const step = W / n;                                  // 노드 슬롯 폭
  const r = Math.max(11, Math.min(24, step * 0.14, H * 0.095));
  const numFs = Math.round(r * 1.05);                 // 번호 폰트(원 안)
  const xs = [...Array(n).keys()].map(i => (i + 0.5) / n * W);
  const pad = r + Math.max(10, r * 0.5);              // 관통선 좌우 여유(끝 원 밖으로 살짝)
  // 관통선 y: alt는 세로 중앙, top은 하단쪽(카드가 위 넉넉히), bottom은 상단쪽(카드가 아래 넉넉히)
  const axisY = side === 'alt' ? H * 0.5 : side === 'top' ? H * 0.68 : H * 0.32;
  // 카드 명목 크기(폰트 산정용) — 슬롯폭에 맞춤, 상한으로 n2 과대 방지.
  const cardW = Math.min(step * 0.92, W * 0.28);
  // 연결선 길이: line/none은 기존값(레이아웃 불변), arrow만 살짝 늘림(최소 18).
  const connLen0 = Math.max(14, r * 0.7);
  const connLen = connMode === 'arrow' ? Math.max(18, connLen0) : connLen0;
  // alt: 위/아래 영역 각각 절반. top: 관통선 위 전체. bottom: 관통선 아래 전체.
  const cardBase = side === 'bottom'
    ? Math.max(50, H - (axisY + r + connLen) - 8)
    : side === 'top'
      ? Math.max(50, (axisY - r - connLen) - 8)
      : Math.max(46, Math.min(H * 0.5 - r - connLen - 8, H * 0.42));
  // 카드 높이 배율(tlNodeCardH) — 방향별 상한으로 클램프(원 밖으로 안 나가게). alt는 상하 공통 상한.
  const cardScale = Math.max(0.5, Math.min(1.6, +S.tlNodeCardH || 1));
  const upCap = axisY - r - connLen - 4;               // 위 카드 상한
  const downCap = H - (axisY + r + connLen) - 4;       // 아래 카드 상한
  const cap = side === 'bottom' ? downCap : side === 'top' ? upCap : Math.min(upCap, downCap);
  const cardH = Math.max(40, Math.min(cap, cardBase * cardScale)); // 전 칸 공통(원칙③)

  // 관통 수평선 + 오른쪽 끝 정삼각 화살촉(arrowLine: 몸통 line + data-ah-glyph 촉 → export 네이티브 endArrow).
  let inner = selectableLine(arrowLine(xs[0] - pad, axisY, xs[n - 1] + pad, axisY, { color: tint(a, 0.28), width: Math.max(1.5, lw), head: true, headStyle: 'tri' }));
  // 원↔카드 연결선 속성(실선/점선). 검정, non-scaling(등방이라 무해하나 두께 안정).
  const connStroke = (dash) => strokeAttr({ color: tint(a, 0.32), width: Math.max(1.25, lw), dash }, { nonScaling: true });
  // 카드 배경 오버라이드(soft=기존, white=흰바탕, glass=반투명 흰).
  const bgOpt = bgMode === 'white' ? { forceBg: '#fff', forceBd: tint(a, 0.38) }
    : bgMode === 'glass' ? { forceBg: 'rgba(255,255,255,.72)', forceBd: 'rgba(15,23,42,.12)' }
      : {};
  const cards = [];
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const last = i === n - 1;
    const up = side === 'alt' ? (i % 2 === 0) : side === 'top' ? true : false; // top=전부 위, bottom=전부 아래
    // 연결선: top/alt=실선, bottom=점선.
    const dash = side === 'bottom' ? 'dash' : 'solid';
    const y1 = up ? (axisY - r) : (axisY + r);
    const y2 = up ? (axisY - r - connLen) : (axisY + r + connLen);
    if (connMode === 'arrow') {
      // 원→카드 방향 화살촉(up=위·아래=아래). selectableLine으로 드래그 핸들 유지.
      inner += selectableLine(arrowLine(x, y1, x, y2, { color: tint(a, 0.32), width: Math.max(1.25, lw), head: true, headStyle: 'tri' }));
    } else if (connMode !== 'none') {
      inner += `<line data-handle="line:corner" x1="${x.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y2.toFixed(1)}" ${connStroke(dash)}/>`;
    }
    // 카드 fo: 원 x 중심 정렬. up이면 연결선 위, 아니면 아래.
    const cx = x - cardW / 2;
    const cy = up ? (axisY - r - connLen - cardH) : (axisY + r + connLen);
    // 카드 = 공통 card()(원칙①). text=compact 아님(키워드+보조설명 노출) — bare는 미디어 시.
    const bare = S.cell !== 'text';
    const cardHtml = card(i, { bare, cellW: cardW, cellH: cardH, extra: 'width:100%;height:100%', ...bgOpt });
    // 연도칩 제거: 원 안 표기(tlNodeMark)가 연도를 이미 나타내므로 중복 + 칩이 카드 뒤에 반쯤 가려짐.
    cards.push(fo(cx, cy, cardW, cardH, cardHtml));
    // 원노드(관통형): 마지막만 채움+흰 글자, 나머지 흰 채움+테두리. 선을 덮도록 카드 뒤에 그려 z순서 위.
    const fill = last ? a : '#fff';
    const numCol = last ? onColor(a) : '#000';
    const bw = Math.max(2, lw + 0.5);
    inner += `<circle data-el="num" cx="${x.toFixed(1)}" cy="${axisY.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${a}" stroke-width="${bw}"/>`;
    const mark = tlNodeMark(i, n);
    if (mark.text !== '') {  // none 모드 = 빈 원(text 요소 자체 생략)
      inner += `<text data-el="num" x="${x.toFixed(1)}" y="${axisY.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${Math.max(10, r * mark.scale).toFixed(1)}" font-weight="800" fill="${numCol}">${mark.text}</text>`;
    }
  }
  // 카드(fo)를 원·선보다 먼저 두면 원이 위를 덮는다(관통 노드). 순서: 선·카드 → 원·번호.
  return `<div style="${bodyBox()};position:relative">${svg(W, H, cards.join('') + inner, 'height:100%')}</div>`;
}

function drawVRoadmapStack() {
  const n = Math.max(3, Math.min(6, S.count));
  const subN = Math.max(1, Math.min(4, +(S.vRoadSubCount || 3)));
  const style = S.vRoadSubStyle || 'bullet';
  const a = S.accent, A = areaPxLive(), cols = series(a, n);
  const safeH = Math.max(120, A.h - 40);
  const gap = Math.max(10, Math.min(18, A.h * 0.025));
  const rowH = Math.min(92, Math.max(46, (safeH - gap * (n - 1)) / n));
  const groupH = rowH * n + gap * (n - 1);
  const y0 = Math.max(0, (safeH - groupH) / 2);
  const spineX = Math.min(120, A.w * 0.18);
  const phaseBaseW = Math.min(210, A.w * 0.25);
  const phaseW = Math.round(Math.max(110, Math.min(A.w * 0.42, phaseBaseW * (+S.vRoadPhaseW || 1))));
  const noteX = spineX + phaseW + 24;
  const noteW = A.w - noteX;
  const line = `<div data-handle="line:corner" style="position:absolute;left:${spineX}px;top:${y0 + rowH * 0.5}px;width:3px;height:${Math.max(0, groupH - rowH)}px;background:${tint(a, 0.72)};border-radius:99px"></div>`;
  const rows = [...Array(n).keys()].map(i => {
    const y = y0 + i * (rowH + gap);
    const color = cols[i % cols.length];
    const cy = y + rowH / 2;
    const kwMove = (+S.kwShiftY || 0) ? `transform:translateY(${Math.round(+S.kwShiftY)}px);` : '';
    const descMove = (+S.descShiftY || 0) ? `transform:translateY(${Math.round(+S.descShiftY)}px);` : '';
    const phaseKw = `Phase ${i + 1}`, phaseDescTxt = keywordSafe(i);
    const phaseKwFs = fitFs(phaseKw, phaseW - 32, Math.max(14, rowH * 0.23), 10, 1) * (+S.kwScale || 1);
    const phaseDescFs = fitFs(phaseDescTxt, phaseW - 32, Math.max(11, rowH * 0.16), 9, 1) * (+S.descScale || 1);
    const phase = `<div data-node data-el="phase" style="position:absolute;left:${spineX + 18}px;top:${y}px;width:${phaseW}px;height:${rowH}px;border-radius:10px;background:${color};color:${onColor(color)};padding:12px 16px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;overflow:hidden">`
      + `<div contenteditable="true" style="font-size:${phaseKwFs.toFixed(1)}px;font-weight:850;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:clip;${kwMove}">${phaseKw}</div>`
      + `<div contenteditable="true" style="font-size:${phaseDescFs.toFixed(1)}px;font-weight:700;opacity:.86;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:clip;${descMove}">${phaseDescTxt}</div></div>`;
    const nd = 20 * Math.max(0.5, Math.min(2, +S.cardNumScale || 1));  // 노드 원 크기 × cardNumScale
    const node = `<div data-el="num" style="position:absolute;left:${spineX}px;top:${cy}px;transform:translate(-50%,-50%);width:${nd.toFixed(1)}px;height:${nd.toFixed(1)}px;border-radius:50%;background:#fff;border:4px solid ${color};box-sizing:border-box;z-index:2"></div>`;
    const note = `<div style="position:absolute;left:${noteX}px;top:${y}px;width:${noteW}px;height:${rowH}px;display:flex;min-width:0">${card(i, { extra: 'flex:1', cellW: noteW, cellH: rowH, noMedia: true, forceBodyMode: 'bullet', forceDescAmt: 3 })}</div>`;
    return node + phase + note;
  }).join('');
  return `<div style="${bodyBox()};position:relative">${line}${rows}</div>`;
}

function drawVChapterBand() {
  const n = Math.max(3, Math.min(6, S.count));
  const subN = Math.max(1, Math.min(4, +(S.vChapSubCount || 3)));
  const style = S.vChapSubStyle || 'box';
  const a = S.accent, A = areaPxLive(), cols = series(a, n);
  const safeH = Math.max(120, A.h - 40);
  const gap = Math.max(10, Math.min(16, A.h * 0.024));
  const rowH = Math.min(86, Math.max(46, (safeH - gap * (n - 1)) / n));
  const groupH = rowH * n + gap * (n - 1);
  const y0 = Math.max(0, (safeH - groupH) / 2);
  // 챕터 박스 폭: vRoadPhaseW 배율 반영(0.6~1.8), 상한 A.w*0.42 클램프 — phase 코너 드래그가 실제 폭 조절.
  const pw = Math.min(1.8, Math.max(0.6, +S.vRoadPhaseW || 1));
  const leftW = Math.min(A.w * 0.42, Math.min(230, Math.max(155, A.w * 0.25)) * pw);
  const splitGap = Math.max(16, A.w * 0.025);
  const rightX = leftW + splitGap;
  const rightW = A.w - rightX;
  const descScale = +S.descScale || 1;
  const rows = [...Array(n).keys()].map(i => {
    const y = y0 + i * (rowH + gap);
    const color = cols[i % cols.length];
    const chTitle = `Chapter ${i + 1}`, chDesc = keywordSafe(i);
    const chTitleFs = fitFs(chTitle, leftW - 32, Math.max(14, rowH * 0.24), 10, 1);
    const chDescFs = fitFs(chDesc, leftW - 32, Math.max(11, rowH * 0.16), 9, 1);
    const left = `<div data-node data-el="phase" data-scale-key="vRoadPhaseW" style="position:absolute;left:0;top:${y}px;width:${leftW}px;height:${rowH}px;border-radius:10px;background:${color};color:${onColor(color)};padding:12px 16px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;overflow:hidden">`
      + `<div contenteditable="true" style="font-size:${chTitleFs.toFixed(1)}px;font-weight:850;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:clip">${chTitle}</div>`
      + `<div contenteditable="true" style="font-size:${chDescFs.toFixed(1)}px;font-weight:700;opacity:.84;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:clip">${chDesc}</div></div>`;
    let inner;
    if (style === 'box') {
      const colsN = subN >= 4 ? 2 : subN;
      const rowsN = Math.ceil(subN / colsN);
      const itemGap = 7;
      const itemW = (rightW - 28 - itemGap * (colsN - 1)) / colsN;
      const itemH = (rowH - 24 - itemGap * (rowsN - 1)) / rowsN;
      inner = [...Array(subN).keys()].map(j => {
        const x = 14 + (j % colsN) * (itemW + itemGap);
        const yy = 12 + Math.floor(j / colsN) * (itemH + itemGap);
        const iFs = fitFs(descSafe(i + j), itemW - 22, Math.max(11, itemH * 0.28), 9, 1) * descScale;
        return `<div style="position:absolute;left:${x}px;top:${yy}px;width:${itemW}px;height:${itemH}px;border-radius:7px;background:${tint(a, 0.94)};border:1px solid ${tint(a, 0.68)};display:flex;align-items:center;padding:0 11px;box-sizing:border-box;overflow:hidden"><span data-el="desc" contenteditable="true" style="font-size:${iFs.toFixed(1)}px;font-weight:750;color:#000;white-space:nowrap;overflow:hidden;text-overflow:clip">${descSafe(i + j)}</span></div>`;
      }).join('');
    } else {
      inner = [...Array(subN).keys()].map(j => {
        const dFs = Math.max(11, rowH * 0.15) * descScale;
        const txt = `<div data-el="desc" contenteditable="true" style="font-size:${dFs.toFixed(1)}px;color:#000;line-height:1.32;white-space:nowrap;overflow:hidden;text-overflow:clip">${descSafe(i + j)}</div>`;
        return style === 'bullet' ? `<div style="display:flex;align-items:flex-start;gap:8px"><span style="flex:0 0 auto;width:6px;height:6px;border-radius:50%;background:${color};margin-top:.55em"></span>${txt}</div>` : txt;
      }).join('');
    }
    const rightStyle = style === 'box'
      ? `position:absolute;left:${rightX}px;top:${y}px;width:${rightW}px;height:${rowH}px;border-radius:10px;background:#fff;border:1.5px solid ${tint(a, 0.62)};box-sizing:border-box;overflow:hidden`
      : `position:absolute;left:${rightX}px;top:${y}px;width:${rightW}px;height:${rowH}px;border-radius:10px;background:#fff;border:1.5px solid ${tint(a, 0.62)};padding:12px 16px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:${subN > 2 ? 5 : 7}px;overflow:hidden`;
    const right = `<div data-node style="${rightStyle}">${inner}</div>`;
    return left + right;
  }).join('');
  return `<div style="${bodyBox()};position:relative">${rows}</div>`;
}

function keywordSafe(i) {
  return ['Track A', 'Track B', 'Track C', 'Track D', 'Track E', 'Track F', 'Track G', 'Track H'][i] || `Track ${i + 1}`;
}
function descSafe(i) {
  return ['핵심 고객군 정의', '기능 번들 정리', '파트너 채널 확대', '해외 거점 연동', '운영 지표 안정화', '수익 구조 고도화'][i % 6];
}

// 말줄임(…) 금지 — 글자수 기반 폰트 자동축소. w(px) 안에 lines줄로 들어가게 fs를 낮춘다(한글 글자폭≈fs*0.62 가정).
function fitFs(text, w, baseFs, minFs, lines = 1) {
  const len = String(text || '').length || 1;
  const cap = Math.max(1, Math.floor(w / (baseFs * 0.62))) * lines;
  if (len <= cap) return baseFs;
  return Math.max(minFs, Math.min(baseFs, (w * lines) / len / 0.62));
}
// 프로젝트 표준 다줄 클램프 관용구 — 넘치면 잘리되 말줄임(…) 없이 clip.
function clampCss(n) { return `display:-webkit-box;-webkit-line-clamp:${n};-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip`; }
// 결정적 보조 어휘(로드맵·셰브론 하단 정보) — Math.random 금지.
const OWNER_TEAMS = ['전략기획', '제품개발', '마케팅', '운영', '영업', '재무'];
function ownerTag(i) { return OWNER_TEAMS[i % OWNER_TEAMS.length] + '팀'; }

// 셰브론 빈 영역(카드 반대편) 보조 요소 — cx 중심·해당 영역 세로 중앙(centerPct%)에 absolute 배치.
function chevEmptyEl(mode, i, cx, centerPct, wPct, a, n) {
  const pos = `position:absolute;left:${cx.toFixed(2)}%;top:${centerPct.toFixed(2)}%;transform:translate(-50%,-50%);width:${wPct.toFixed(2)}%;display:flex;align-items:center;justify-content:center;text-align:center`;
  if (mode === 'subnote') {
    return `<div style="${pos}"><span data-el="desc" contenteditable="true" style="font-size:11px;color:#000;opacity:.6;line-height:1.25;${clampCss(2)}">${descSafe(i)}</span></div>`;
  }
  if (mode === 'kpi') {
    const s = statVals(n)[i % 8] || { v: '—', u: '' };
    const ec = tint(a, -0.32);
    return `<div style="${pos}"><span data-el="stat" contenteditable="true" style="font-size:15px;font-weight:800;color:${ec}">${s.v}</span><span style="font-size:10px;font-weight:700;color:${ec};margin-left:1px">${s.u}</span></div>`;
  }
  // owner
  return `<div style="${pos}"><span data-el="badge" contenteditable="true" style="display:inline-flex;align-items:center;padding:4px 12px;border-radius:999px;background:${tint(a, 0.9)};color:#000;font-size:11px;font-weight:750;white-space:nowrap">${ownerTag(i)}</span></div>`;
}

export const layouts = { 'tl-axis': drawTlAxis, 'tl-gantt': drawGantt, 'tl-chevband': drawChevband, 'tl-rail': draw_tlRail, 'tl-node': drawTlNode, 'tl-periodband': drawPeriodBand, 'tl-roadmapband': drawRoadmapBand, 'tl-vroadmap': drawVRoadmapStack, 'tl-vchapter': drawVChapterBand };
