// layouts/list.js — 나열 대분류 draw. ★ 2026-06-17 card 기반 재작성(원칙① 복원).
//   신형 자족 컴포넌트(lst*)가 card 미사용이라 칸내용(아이콘/사진)·본문 슬라이더가 안 먹던 버그 수정.
//   형태 = 배치 골격(그리드/행/단계/그룹)일 뿐, 칸은 전부 공통 card()(cell 토글·슬라이더 자동).
//   lstIcon variant 폐지 → cell='icon'이 그 역할(아이콘 카드 = 그리드 + 아이콘 토글).
import { S } from '../state.js';
import { card, photoBox } from '../card.js';
import { tint, onColor } from '../colors.js';
import { groupName, icon, iconOverride } from '../content.js';
import { svg, bracket } from '../svg.js';
import { areaPx, areaPxLive, bodyBox, vSeps, gapLineGap, wrapFrame } from '../layout-core.js';
import { circleMul, circleEmph, circleSepFull, circleTopH, circleBelowReserve, CIRCLE_MAX_ROW } from '../circlelib.js';
import { circleDiscCy, circleCellFs, CELL_BOX_PAD, CELL_BOX_PAD_TOP } from '../card.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ── v10.2 원형 나열(cellShape:circle) — 균등 그리드/가로 행 공통. 한 줄 최대 5개, 6+는 2줄 접기(C5·R5). ──
//   원 직경 = 셀 폭·높이 비례. 크기 변주(circleVar)로 개별 배율. 원 사이 구분자(circleSep)를 gap에 얹는다.
function drawCircleGrid() {
  // 실측 폭(areaPxLive) — 구분자 svg 좌표(명목)와 실그리드가 1:1(드리프트 0).
  const n = S.count, a = S.accent, live = areaPxLive();
  const concl = concludes();
  // v16.1: cellBox ON → disc 계산용 예약분을 conclH 슬라이더와 무관한 상수(CONCL_RESERVE)로 고정 →
  //   결론 유무·conclH 값을 어떻게 바꿔도 A.h 불변 → disc 리스케일 구조적 차단.
  //   결론바 실제 높이는 conclH()를 그대로 쓰되(in-flow tail), disc가 참조하는 예약분만 상수로 못박는다.
  //   cellBox OFF → 기존 동작(conclH 반영 예약, 토글 시 자연 감산).
  const cellBoxOn = !!(S.cellBox && S.cellBox !== 'off');
  const reserve = cellBoxOn ? CONCL_RESERVE : conclH() + BR_H + BR_GAP * 2;
  const A = concl ? { w: live.w, h: Math.max(120, live.h - reserve) } : live;
  // 접기(P2-9): n≤6 한 줄 / 7=4+3 / 8=4+4. perRow = n≤6 ? n : ceil(n/2).
  const perRow = n <= CIRCLE_MAX_ROW ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const colGap = 22, rowGap = 18;
  const cellW = (A.w - colGap * (perRow - 1)) / perRow;
  const cellH = (A.h - rowGap * (rows - 1)) / rows;
  const scale = clamp(+S.circleScale || 1, 0.5, 1.3);   // P2-3 원 크기 슬라이더
  // 원 직경 상한 = 셀 안에 [위구역 topH + 원 + 아래텍스트]가 다 들어가게(넘침 방지). 위/아래 예약 뺀 잔여 높이로 캡.
  const fsC = circleCellFs(cellW, cellH);
  // 항목 박스 ON: 박스 상·하 패딩(CELL_BOX_PAD_TOP+CELL_BOX_PAD)만큼 원+텍스트가 셀 안으로 더 들어와야
  //   박스(cellBoxHeff의 contentMin)가 cellH를 넘지 않는다 → 2행 접힘 시 body 세로 초과(stageOut) 방지.
  const boxPadV = cellBoxOn ? CELL_BOX_PAD_TOP + CELL_BOX_PAD : 0;
  // 원 직경 산정용 셀 높이(discCellH): cellBox ON이면 결론 유무와 무관하게 항상 CONCL_RESERVE 감산분을 반영한
  //   높이를 써서 conclusion 토글에 disc가 리스케일되지 않게 한다(원칙#12·결론토글무리스케일 게이트). OFF면 cellH 그대로.
  const discCellH = cellBoxOn ? (Math.max(120, live.h - CONCL_RESERVE) - rowGap * (rows - 1)) / rows : cellH;
  const availH = Math.max(48, discCellH - circleTopH(fsC) - circleBelowReserve(fsC) - 8 - boxPadV);
  const baseD = Math.round(clamp(Math.min(cellW * 0.82, availH) * scale, 40, 150));
  const dOf = i => Math.round(Math.min(baseD * circleMul(i, n), cellW - 8, discCellH * 0.92));
  // R1(작업2): 한 행의 모든 원 중심을 하나의 수평선(공통 discCy)에 정렬 — 크기변주·라벨 유무 무관.
  //   최대 직경(maxD) 기준으로 공통 중심선을 산출하고, 각 셀에 circleCy로 전달 → circleCell이 padTop을
  //   개별 계산(작은 원일수록 위 패딩↑)해 중심이 계단이 아니라 한 선에 놓인다(process.js와 동일 방식).
  const maxD = Math.round(Math.min(baseD * Math.max(...[...Array(n).keys()].map(i => circleMul(i, n))), cellW - 8, cellH * 0.92));
  const alignCy = circleDiscCy(cellW, cellH, maxD);
  const cellHtml = i => {
    const d = dOf(i);
    return `<div style="position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0">`
      + card(i, { circle: true, circleD: d, circleEmph: circleEmph(i, n), cellW, cellH, circleCy: alignCy, extra: 'width:100%;height:100%' })
      + `</div>`;
  };
  // 구분자: 같은 행 인접 원 '가장자리 사이'에 얹는 절대배치 svg(P2-1). y = 원 세로중심(card와 동일 계산).
  const rowHtml = (rowIdx) => {
    const start = rowIdx * perRow, end = Math.min(start + perRow, n);
    const cnt = end - start;
    const cells = [];
    for (let k = start; k < end; k++) cells.push(cellHtml(k));
    let seps = '';
    if (S.circleSep && S.circleSep !== 'none' && cnt >= 2) {
      const rowW = perRow * cellW + colGap * (perRow - 1);   // 행 그리드 명목 폭
      const cellCx = c => c * (cellW + colGap) + cellW / 2;   // 행 내 c번째 셀 수평중심(그리드 기준)
      const cy = alignCy;                                     // 공통 원 세로중심(크기변주여도 한 선 — 셀과 동일)
      const gaps = [];
      for (let c = 0; c < cnt - 1; c++) {
        // 두 원 가장자리 사이: 좌원 오른끝 = cx + d/2 + 6, 우원 왼끝 = 다음cx - d/2 - 6(실직경 반영).
        const dL = dOf(start + c), dR = dOf(start + c + 1);
        gaps.push({ x0: cellCx(c) + dL / 2 + 6, x1: cellCx(c + 1) - dR / 2 - 6, cy });
      }
      seps = circleSepFull(gaps, rowW, cellH, a);   // 풀폭 스케일 svg(명목≠실폭 드리프트 제거)
    }
    // gap %(행폭 대비) → 실폭 스케일 시 그리드 gap과 sep svg 좌표가 동일 스케일(드리프트 제거).
    const rowW2 = perRow * cellW + colGap * (perRow - 1);
    const gapPct = (colGap / rowW2 * 100).toFixed(4);
    return `<div style="position:relative;display:grid;grid-template-columns:repeat(${perRow},1fr);gap:${gapPct}%;min-height:0">${cells.join('')}${seps}</div>`;
  };
  const rowsHtml = [...Array(rows).keys()].map(rowHtml).join('');
  // concl일 때 그리드 슬롯은 flex로 늘리지 않고 고정 높이(areaPxLive().h) — 그리드가 늘어나 결론을 밀어내면
  //   원 중심선이 바뀌어 리스케일이 되므로 금지. wrapConclusion에 fixedH를 넘겨 슬롯을 flex:0 0 고정한다.
  // 결론 OFF: grid=live.h 전체(프레임이 무대를 채워 frameShiftY 시 stageOut 0).
  // 결론 ON:  grid=A.h(예약 감산) — 아래 in-flow tail이 배치되어 합산이 live.h에 수렴.
  const fixedH = A.h;
  const gridH = concl ? fixedH : live.h;
  // 폭을 A.w(cardWidth 반영)로 명시 + margin auto 중앙정렬 — width:100%면 셀 계산폭(A.w)과 컨테이너폭(full)이
  //   불일치해 cardWidth 축소 시 좌측으로 짜부된다(우→좌). A.w로 못박아 좌우 대칭 축소.
  const grid = `<div style="height:${gridH}px;width:${Math.round(A.w)}px;max-width:100%;margin:0 auto;display:flex;flex-direction:column;justify-content:center;gap:${rowGap}px">${rowsHtml}</div>`;
  if (!concl) return grid;
  return wrapConclusion(grid, A.w, fixedH, true);
}

// (#12) 말단묶음 브라켓+결론바 — 카드들을 ㄷ자 대괄호로 묶고 아래 결론 1줄(163280 p05).
//   conclusion 토글 시: [카드영역 flex] + [브라켓 밴드] + [결론 card]. 브라켓 등 길이 = 카드영역 폭에 정합.
//   결론 텍스트는 편집 가능(contenteditable) — 기본 문구는 자동제목처럼 사용자가 바로 덮어쓴다.
// C2: 결론바 높이(conclH)·브라켓 스타일(conclStyle)·둥글기(conclRound)·좌우폭(conclW) 슬라이더 반영.
const BR_H = 18, BR_GAP = 6;
// cellBox ON 시 disc 계산이 참조하는 결론 예약분(상수) — conclH 슬라이더와 무관하게 고정해 disc 리스케일 차단.
//   기본 conclH(54) + BR_H(18) + BR_GAP*2(12) = 84. 슬라이더로 conclH를 키워도 이 값은 불변.
const CONCL_RESERVE = 54 + 18 + 6 * 2;
function concludes() { return !!S.conclusion; }
function conclH() { return clamp(+S.conclH || 54, 28, 120); } // L6(R3) 범위 28~120
// conclusion용 축소 영역: 하단에 브라켓밴드+결론카드 높이만큼 뺀다.
function conclArea() { const A = areaPx(); return { w: A.w, h: A.h - conclH() - BR_H - BR_GAP * 2 }; }
// 브라켓 밴드 — 카드영역(위) ↔ 결론바(아래)를 잇는 묶음 표식. 팔은 위(카드)로 향한다.
// L5(R2): 선 품질 표준 — ①등방(1:1) 좌표계 svg에만 stroke(par='none' 금지 → svg() 마지막 인자 없이
//   viewBox=실픽셀·xMidYMid meet, 컨테이너 aspect가 정확히 w×BR_H라 1:1 등방 매핑) ②한 path(M/H/V,
//   이음새 없음) ③cap=round·join=round 통일. non-scaling-stroke 제거(등방이라 불필요).
//   bracket(ㄷ자): svg.js bracket()이 한 path 반환. tick(꼭지선): 수평선+중앙 하향 꼭지 한 path 재설계.
const BR_W = 1.6; // 밴드 선 굵기(cap/join 통일 기준)
function bracketBand(w) {
  const style = S.conclStyle || 'bracket';
  const bw = w * clamp((+S.conclW || 100) / 100, 0.4, 1); // 결론바 폭에 밴드 폭 맞춤
  const inset = (w - bw) / 2;
  let inner;
  if (style === 'tick') {
    // 꼭지선 재설계: [수평선(결론바 폭)] + [중앙에서 아래로 짧은 꼭지] — 한 path(M H M V). 얇은 포인트·cap round.
    const cx = w / 2, y = BR_H * 0.32, tick = BR_H * 0.42;
    const x0 = inset.toFixed(1), x1 = (w - inset).toFixed(1), CX = cx.toFixed(1), Y = y.toFixed(1), Y2 = (y + tick).toFixed(1);
    inner = `<path d="M${x0} ${Y} H${x1} M${CX} ${Y} V${Y2}" fill="none" stroke="#000" stroke-width="${BR_W}" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    // ㄷ자: 팔은 위(카드)로. 한 path(M V H V) — 이음새 없음. cap/join round 통일.
    inner = bracket(inset, BR_H * 0.78, w - inset * 2, 'up', { color: '#000', width: BR_W, arm: BR_H * 0.42 });
  }
  // 등방 svg — par 인자 생략(기본 xMidYMid meet). 컨테이너 = w × BR_H(aspect 일치)라 1:1.
  return `<div style="flex:0 0 ${BR_H}px;margin:${BR_GAP}px 0">${svg(w, BR_H, inner, 'width:100%;height:100%')}</div>`;
}
function conclCard() {
  const a = S.accent, oc = onColor(a);
  const rad = (11 * clamp(+S.conclRound == null ? 1 : +S.conclRound, 0, 2)).toFixed(2); // L6(R3) 둥글기 step 0.05 → 소수 반경
  const wPct = clamp(+S.conclW || 100, 40, 100); // L6(R3) 좌우폭 step 1%
  // L6(R4): 결론카드 다축 핸들 — data-handle="conclusion:all"(resize.js HANDLE_SPEC이 conclusion 키로 다축 핸들 부착).
  return `<div style="flex:0 0 ${conclH()}px;display:flex;justify-content:center;align-items:stretch"><div data-node data-conclbar contenteditable="true" style="width:${wPct}%;display:flex;align-items:center;justify-content:center;text-align:center;background:${a};color:${oc};border-radius:${rad}px;padding:8px 20px;font-weight:800;font-size:16px;line-height:1.3;overflow:hidden;box-sizing:border-box">종합 결론 — 핵심 메시지를 한 줄로</div></div>`;
}
// 카드영역(cardsHtml) + 브라켓 + 결론카드를 세로로 조립. cardsHtml은 conclArea 높이에 맞춰 렌더된 것.
//   fixedH(원형 전용): 주어지면 그리드 슬롯을 flex:0 0 fixedH로 고정 → 그리드가 늘어나 결론을 밀어내며
//     원 중심선을 흔드는 리스케일을 차단. 안 주어지면(네모) 기존 flex:1 1 0 그대로(픽셀 무변경).
function wrapConclusion(cardsHtml, w, fixedH, showTail) {
  // fixedH 있음(원형): cards를 flex:0 0 fixedH로 고정 → 그리드 높이 불변(삑사리 차단).
  // fixedH 없음(네모): 기존 flex:1 1 0.
  const circleMode = fixedH != null;
  const slot = circleMode
    ? `flex:0 0 ${fixedH}px;min-height:0;position:relative;display:flex`
    : 'flex:1 1 0;min-height:0;position:relative;display:flex';
  const cards = `<div style="${slot}">${cardsHtml}</div>`;
  const frameOn = S.frame && S.frame !== 'off';
  // circleMode frame: flex:1 1 0(outer 전체 차지) — 결론 ON/OFF 프레임 크기 불변.
  //   tail을 absolute로 outer 하단에 배치 → frame 크기에 영향 0.
  //   showTail 시 frame bg를 결론 공간(conclH+BR_H+BR_GAP*2)만큼 올려 결론바 겹침 방지(extraFrameB).
  const frameSize = 'flex:1 1 0;min-height:0';
  const bgReserve = circleMode && showTail ? conclH() + BR_H + BR_GAP * 2 : 0;
  const top = frameOn ? wrapFrame(cards, frameSize, bgReserve) : cards;
  const shift = clamp(+S.conclShiftY || 0, -200, 120);
  // circleMode: tail absolute(outer position:relative 기준) → frame 크기 불변. placeConclTail이 겹침 조정.
  // normalMode(fixedH 없음): tail in-flow.
  const tailStyle = circleMode
    ? `position:absolute;bottom:0;left:0;right:0;transform:translateY(${shift}px)`
    : `transform:translateY(${shift}px)`;
  const tail = showTail
    ? `<div data-concl-tail data-handle="conclusion:all" style="${tailStyle}">${bracketBand(w)}${conclCard()}</div>`
    : '';
  const outerStyle = circleMode
    ? `${bodyBox()};position:relative;display:flex;flex-direction:column;min-height:0`
    : `${bodyBox()};display:flex;flex-direction:column;min-height:0`;
  return `<div style="${outerStyle}">${top}${tail}</div>`;
}

// 균등 카드: N개를 동일 크기 카드로 그리드 배치(2~4열 자동). 칸내용은 card(cell 토글).
//   panelOpts(lstCard 전용): gridSpan=중앙 확장(3) / conclusion=결론 묶음(#12).
//   토글 미설정(undefined)이면 전부 falsy → 기존 균등 그리드 그대로(게이트 회귀 안전).
function drawGrid() {
  if (S.cellShape === 'circle') return drawCircleGrid();  // v10.2 원형 나열
  if (S.gridSpan) return drawGridSpan();
  const n = S.count;
  const A = concludes() ? conclArea() : areaPx();
  const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const rowGap = 12;
  const colGap = gapLineGap(12); // 구분자 켜면 칼럼 gap 확대 → 카드↔선 최소 여백 확보(카드 너비 자동 축소)
  const cellW = (A.w - colGap * (cols - 1)) / cols;
  const cellH = (A.h - rowGap * (rows - 1)) / rows;
  const cards = [...Array(n).keys()].map(i => card(i, { cellW, cellH })).join('');
  const grid = `<div style="${concludes() ? 'flex:1;width:100%' : bodyBox()};position:relative;display:grid;grid-template-columns:repeat(${cols},1fr);grid-auto-rows:1fr;gap:${rowGap}px ${colGap}px;align-content:center">${cards}${vSeps(cols, colGap)}</div>`;
  return concludes() ? wrapConclusion(grid, A.w, undefined, true) : grid;
}

// (3) 중앙 확장(gridSpan): 첫 칸을 큰칸으로, 나머지를 우측·하단에 배치.
//   구멍 방지: 고정 그리드 자동흐름은 끝행에 빈 트랙(우하단 구멍)을 남긴다(n7 실측) →
//   존 분할 flex로 재작성. 상단존 = 큰칸(좌 절반) + 우측 그리드(1~4칸), 하단존 = 나머지(0~3칸)를
//   한 행 flex 풀폭 스트레치 — 어떤 n(4~8)에서도 빈 구멍 0.
//   3 이하는 큰칸+나머지 동시배치 불가 → 균등 그리드 폴백.
function drawGridSpan() {
  const n = S.count, A = areaPx();
  const gap = 12;
  if (n < 4) { // 폴백: span 무효 → 균등 그리드
    const cols = n <= 3 ? n : 2, rows = Math.ceil(n / cols);
    const cw = (A.w - gap * (cols - 1)) / cols, ch = (A.h - gap * (rows - 1)) / rows;
    const cs = [...Array(n).keys()].map(i => card(i, { cellW: cw, cellH: ch })).join('');
    return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${cols},1fr);grid-auto-rows:1fr;gap:${gap}px;align-content:center">${cs}</div>`;
  }
  const rest = n - 1;
  const side = Math.min(rest, 4);          // 상단존 우측(큰칸 옆) 칸 수
  const bottom = rest - side;              // 하단존 칸 수(0~3)
  const topH = bottom > 0 ? (A.h - gap) * 2 / 3 : A.h;
  const botH = bottom > 0 ? A.h - gap - topH : 0;
  const halfW = (A.w - gap) / 2;
  const sideCols = side <= 2 ? 1 : 2;
  const sideRows = Math.ceil(side / sideCols);
  const scw = (halfW - gap * (sideCols - 1)) / sideCols, sch = (topH - gap * (sideRows - 1)) / sideRows;
  const big = `<div style="flex:0 0 ${halfW.toFixed(1)}px;display:flex;min-width:0">${card(0, { extra: 'flex:1', cellW: halfW, cellH: topH })}</div>`;
  const sides = [...Array(side).keys()].map(k => card(k + 1, { cellW: scw, cellH: sch })).join('');
  const sideGrid = `<div style="flex:1;display:grid;grid-template-columns:repeat(${sideCols},1fr);grid-auto-rows:1fr;gap:${gap}px;min-width:0">${sides}</div>`;
  const top = `<div style="flex:0 0 auto;height:${topH.toFixed(1)}px;display:flex;gap:${gap}px;min-height:0">${big}${sideGrid}</div>`;
  let bot = '';
  if (bottom > 0) {
    const bcw = (A.w - gap * (bottom - 1)) / bottom;
    const bcards = [...Array(bottom).keys()].map(k => `<div style="flex:1;display:flex;min-width:0">${card(k + 1 + side, { extra: 'flex:1', cellW: bcw, cellH: botH })}</div>`).join('');
    bot = `<div style="flex:1;display:flex;gap:${gap}px;min-height:0">${bcards}</div>`;
  }
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:${gap}px">${top}${bot}</div>`;
}

// 포트폴리오 리스트(레퍼 ir_199480 p11): 좌측 그룹 라벨 + 우측 행별 가변 셀들. 행마다 셀 개수 다르고,
//   행별로 카드 배경 톤이 단계적으로 진해짐(원본: 회색→연초록→진초록). 라벨은 골격 장식(카드 밖·편집 가능).
//   행 수 = pfGroups(auto=항목수 연동) / 행별 색 = series(accent,g)를 행 accent 오버라이드 → card가 tint 배경 자동.
//   행 사이 가로 구분선(pfRowLine, 라벨 영역까지) / 좌측 라벨 스타일(pfLabelStyle) + 라벨↔행 여백(pfLabelGap).
// 행 수: pfGroups. L3 — range(2~4) 신설. 구 seg 값('auto'/'2'/'3')·숫자 문자열 하위호환:
//   'auto'면 항목수 연동, 숫자 문자열이면 파싱(레거시 저장 상태 그대로 동작).
function pfRowCount(n) {
  const raw = S.pfGroups;
  const g = (raw === 'auto' || raw == null) ? (n <= 5 ? 2 : 3) : +raw;
  return Math.max(2, Math.min(g, n)); // 2~n행(빈 그룹 방지)
}
// n을 g행에 분배. L3 split: 'auto'(위 적게·아래 많게 — 현행) | 'even'(균등) | 'topHeavy'(위 많게).
//   auto=나머지 뒤 행부터 / even=나머지 앞 행부터(가장 균형) / topHeavy=위 행에 한 칸씩 더 몰아줌(각 행 ≥1).
function pfDistribute(n, g, split = 'auto') {
  const base = Math.floor(n / g), rem = n % g;
  const out = [];
  if (split === 'even') {
    for (let r = 0; r < g; r++) out.push(base + (r < rem ? 1 : 0)); // 균등(나머지 앞 행)
  } else if (split === 'topHeavy') {
    // 위 많이: 앞 행에서부터 최대한 채우고(각 행 상한 = 남은 항목·뒤 행 최소 1개 보장), 아래로 갈수록 적게.
    let left = n;
    for (let r = 0; r < g; r++) {
      const rowsAfter = g - r - 1;
      const take = Math.min(left - rowsAfter, Math.max(base + 1, Math.ceil(left / (g - r)))); // 앞 행 우대
      out.push(Math.max(1, take));
      left -= out[r];
    }
  } else {
    for (let r = 0; r < g; r++) out.push(base + (r >= g - rem ? 1 : 0)); // auto: 뒤 행부터(아래 많게)
  }
  return out;
}
// 좌측 그룹 라벨(골격 장식 — card 밖, contenteditable). 스타일: plain(무테)·line(테두리)·fill(색채움 박스).
// L1(R1): 라벨 박스는 자기 행 높이에 stretch — 독립 높이 계산 금지. 바깥 래퍼가 stretch,
//   라벨 박스는 width/height 100%로 래퍼(=행 높이)를 꽉 채우고, 텍스트는 flex로 세로 중앙 정렬.
function pfLabel(k, a, w) {
  const style = S.pfLabelStyle || 'line';                            // v15.4 1-5: 기본 테두리
  const fs = Math.round(13 * clamp(+S.pfLabelScale || 1, 0.7, 1.8)); // v15.4 1-5: 라벨 글씨 크기
  const al = S.textAlign || 'left';                                  // v15.4 1-5: 정렬 반영
  let box, tc;
  if (style === 'fill') { box = `background:${a};border:1px solid ${a};border-radius:7px`; tc = onColor(a); }
  else if (style === 'line') { box = `background:transparent;border:1px solid ${tint(a, 0.4)};border-radius:7px`; tc = '#000'; } // 그룹 라벨(키워드역) 쌩검정
  else { box = 'background:transparent;border:0'; tc = '#000'; }
  const pad = style === 'plain' ? '0 2px' : '6px 10px';
  const ai = al === 'center' ? 'center' : al === 'right' ? 'flex-end' : 'flex-start';
  // 래퍼: align-self:stretch로 행 높이에 맞춤. 라벨 박스: height:100%로 래퍼를 꽉 채움. 텍스트 = 세로 중앙 + 가로 정렬(textAlign).
  return `<div style="flex:0 0 ${w}px;width:${w}px;align-self:stretch;display:flex;min-width:0">
      <div contenteditable="true" style="width:100%;height:100%;${box};padding:${pad};color:${tc};font-weight:800;font-size:${fs}px;line-height:1.25;text-align:${al};box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;justify-content:center;align-items:${ai}">${groupName(k)}</div></div>`;
}
function drawPortfolio() {
  const n = S.count, a = S.accent, A = areaPx();
  const g = pfRowCount(n);
  const split = S.pfSplit || 'auto';
  const dist = pfDistribute(n, g, split);
  // 행별 색: 위(연)→아래(진) 단계로 accent 오버라이드 → card가 tint 배경 자동(원본: 회색→연초록→진초록).
  //   series 전 범위(0.58 밝은 끝)는 밝은 accent(라임)에서 카드 글자 대비가 무너져 → 진한 쪽 구간(+0.3~-0.1)만 사용.
  const tones = g <= 1 ? [a] : [...Array(g).keys()].map(r => tint(a, 0.30 - (r / (g - 1)) * 0.40));
  const gap = 10;                      // 행 안 셀 사이 여백
  // L2: 행 사이 세로 여백 — 기본 18px(구 8px의 ~2.25배). pfRowGap 슬라이더(8~48).
  const rowGap = clamp(+S.pfRowGap || 18, 8, 48);
  const labGap = clamp(+S.pfLabelGap || 16, 8, 40); // 라벨↔행카드 가로 여백
  const labW = Math.round(clamp(A.w * 0.18, 88, 150));
  const line = S.pfRowLine || 'dash';
  const rowH = (A.h - rowGap * (g - 1)) / g;
  const cardAreaW = A.w - labW - labGap;
  let idx = 0;
  const rows = [];
  for (let r = 0; r < g; r++) {
    const c = dist[r];
    const ids = []; for (let j = 0; j < c; j++) ids.push(idx++);
    const rowAccent = tones[r];
    const cellW = (cardAreaW - gap * (c - 1)) / c;
    const cells = ids.map(i => `<div style="flex:1;display:flex;min-width:0">${card(i, { extra: 'flex:1', cellW, cellH: rowH, accent: rowAccent })}</div>`).join('');
    // 행 사이 가로 구분선(라벨 영역까지 풀폭) — data-divider 표식(bbox 0 → 겹침 무관). 첫 행 위엔 없음.
    //   위·아래 세로 여백 = rowGap/2씩(구분선 기준 균등) → 구분선 상하 여백 = 행 사이 총 rowGap.
    const sep = (r > 0 && line !== 'off')
      ? `<div data-divider="1" data-el="divider" data-handle="line:corner" style="flex:0 0 auto;width:100%;height:0;border-top:1px ${line === 'solid' ? 'solid' : 'dashed'} ${tint(a, 0.4)};margin:${(rowGap / 2).toFixed(1)}px 0"></div>`
      : (r > 0 ? `<div style="flex:0 0 ${rowGap.toFixed(1)}px"></div>` : ''); // off일 때도 행 여백 유지
    rows.push(`${sep}<div style="flex:1;display:flex;align-items:stretch;gap:${labGap}px;min-height:0;overflow:hidden">
        ${pfLabel(r, a, labW)}
        <div style="flex:1;display:flex;gap:${gap}px;min-width:0">${cells}</div></div>`);
  }
  return `<div style="${bodyBox()};display:flex;flex-direction:column">${rows.join('')}</div>`;
}

// lstLabel(좌측 라벨열 리스트, ref 475400 p24): 좌측 색네모 라벨(작은 정사각) + 우측 키워드+보조설명 행,
//   행 사이 가로 점선 구분. 라벨 네모는 골격이 card 밖에 얹는 장식(drawStep 번호박스 패턴), 행 내용은 공통 card().
// 라벨 아이콘 칩(card.js iconChip과 동일 규약: iconShape 배경 + 글리프/사용자SVG, iconOverride 재사용).
//   card.js의 iconChip은 export 안 됨 → 골격 장식이라 여기서 같은 규약으로 인라인 렌더(색네모 칩 패턴).
function labelIcon(i, ns, a) {
  const shape = S.iconShape || 'square';
  const bg = shape === 'bare' ? 'transparent' : a;
  const icCol = shape === 'bare' ? tint(a, -0.15) : onColor(a);
  const r = shape === 'circle' ? '50%' : shape === 'bare' ? '0' : `${Math.round(ns * 0.28 * Math.max(0, Math.min(2, S.mediaRound == null ? 1 : +S.mediaRound)))}px`;
  const isz = Math.round(ns * (shape === 'bare' ? 0.68 : 0.5));
  const ov = iconOverride(i);
  const inner = ov
    ? `<span data-usericon style="display:flex;align-items:center;justify-content:center;width:${isz}px;height:${isz}px;color:${icCol}">${ov}</span>`
    : `<i class="ti ${icon(i)}" style="font-size:${isz}px;color:${icCol}"></i>`;
  return `<div class="cellmedia" data-shape="${shape}" data-el="icon" style="width:${ns}px;height:${ns}px;border-radius:${r};background:${bg};display:flex;align-items:center;justify-content:center;flex:0 0 auto;overflow:hidden">${inner}</div>`;
}
// 라벨 한 조각 — 종류(sq|icon|kw|photo)별 라벨(C1②). L4(R1): 라벨 높이 = 행 높이(rowH).
//   정사각 유지 종류(색네모·아이콘칩)는 변=행높이(ns=rowH) / photo·kw는 높이=행높이로 stretch.
//   래퍼는 align-self:stretch로 행을 꽉 채우고, 그 안에서 각 종류 렌더.
function lstLabelChip(i, ns, a, labelW = ns) {
  const kind = S.lstLabelKind || 'sq';
  // ns = 행 높이. 색네모·아이콘은 정사각(변=ns), photo는 폭=ns 정사각 유지(높이=ns=행높이), kw는 폭=ns·높이=행높이.
  if (kind === 'icon') return `<div data-el="leftshape" style="flex:0 0 ${labelW}px;align-self:stretch;display:flex;align-items:center;justify-content:center">${labelIcon(i, ns, a)}</div>`;
  if (kind === 'photo') return `<div data-el="leftshape" style="flex:0 0 ${labelW}px;align-self:stretch;display:flex">${photoBox(i, `width:${labelW}px;height:100%`)}</div>`;
  if (kind === 'kw') {
    // 짧은 키워드(groupName 재사용, 편집 가능) — 라벨 박스 높이=행 높이, 텍스트 세로 중앙.
    // v15.4 1-3: 라벨 글씨 크기 = lstLabelScale(기본 0.85 — 정사각 박스에서 세로로 깨지던 문제 완화).
    const fs = Math.max(11, Math.round(ns * 0.3 * clamp(+S.lstLabelScale || 0.85, 0.6, 1.6)));
    return `<div data-node data-el="leftshape" contenteditable="true" style="flex:0 0 ${labelW}px;width:${labelW}px;align-self:stretch;display:flex;align-items:center;justify-content:center;text-align:center;background:${tint(a, 0.86)};color:${tint(a, -0.4)};border-radius:${Math.round(ns * 0.14)}px;font-weight:800;font-size:${fs}px;line-height:1.18;padding:4px 6px;box-sizing:border-box;overflow:hidden;word-break:keep-all"><span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${groupName(i)}</span></div>`;
  }
  // sq(기본): 색네모 — 변=행 높이(정사각), 행을 꽉 채움.
  return `<div data-el="leftshape" style="flex:0 0 ${labelW}px;width:${labelW}px;align-self:stretch;border-radius:${Math.round(ns * 0.12)}px;background:${a}"></div>`;
}
function drawLstLabel() {
  const n = S.count, a = S.accent, A = areaPx();
  const rowGap = clamp(+S.lstRowGap || 10, 4, 24);    // C1③ 점선↔카드 세로 여백(행 사이, divider 위·아래 margin)
  const labGap = clamp(+S.lstLabelGap || 12, 6, 32);  // C1④ 라벨↔카드 가로 여백
  const rowH = (A.h - rowGap * 2 * (n - 1)) / n;       // 행 높이 = 전체 - 행간여백 후 균등
  const ns = Math.round(clamp(rowH, 16, 96));          // L4(R1) 라벨 변 = 행 높이(정사각 종류는 변=행높이)
  const minBodyW = Math.min(260, Math.max(150, A.w * 0.32));
  const labelW = Math.round(clamp(ns * (+S.lstMediaW || 1), ns * 0.55, Math.max(ns, A.w - labGap - minBodyW)));
  const cellW = A.w - labelW - labGap - 8;
  const sepLen = clamp(+S.lstSepLen || 100, 30, 100);   // v15.4 1-3: 구분선 길이(%)
  const rows = [...Array(n).keys()].map(i => {
    // v15.4 1-3: 구분선을 중앙 정렬 + 길이 slider. data-handle은 P2 캔버스 조절용(spec 등록 시 활성).
    const sep = i > 0 ? `<div style="flex:0 0 auto;display:flex;justify-content:center;margin:${rowGap}px 0"><div data-divider="1" data-el="divider" data-handle="lstSepLen:corner" style="width:${sepLen}%;height:0;border-top:1px dashed ${tint(a, 0.4)}"></div></div>` : '';
    const chip = lstLabelChip(i, ns, a, labelW);
    const body = `<div style="flex:1;display:flex;min-width:0;align-self:stretch">${card(i, { extra: 'flex:1', cellW, cellH: rowH })}</div>`;
    return `${sep}<div style="flex:1;display:flex;align-items:stretch;gap:${labGap}px;min-height:0;overflow:hidden">${chip}${body}</div>`;
  }).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column">${rows}</div>`;
}

// 가로 행: 납작 카드 1열 세로 쌓기(긴 항목·설명 많을 때). card가 좌우분할 자동.
// v15.4 1-1: 아이콘/사진 모드면 미디어를 카드 밖 좌측 색채움 정사각(높이=카드)으로 빼고 본문 카드는 글자만.
function drawRow() {
  if (S.cellShape === 'circle') return drawCircleGrid();  // v10.2 원형 나열(가로 원형)
  const n = S.count, a = S.accent;
  const A = concludes() ? conclArea() : areaPx();
  const gap = 10;
  const cellH = (A.h - gap * (n - 1)) / n;
  const sideMedia = S.cell === 'icon' || S.cell === 'photo';
  const ns = Math.round(clamp(cellH, 24, 220));           // 좌측 정사각 변 = 행 높이
  const mediaMul = S.cell === 'photo' ? (+S.photoW || 1) : (+S.lstMediaW || 1);
  const minBodyW = Math.min(280, Math.max(150, A.w * 0.28));
  const mediaW = sideMedia ? Math.round(clamp(ns * mediaMul, ns * 0.55, Math.max(ns, A.w - 12 - minBodyW))) : ns;
  const cellW = sideMedia ? A.w - mediaW - 12 : A.w;
  const rowHtml = i => {
    if (!sideMedia) return card(i, { extra: 'flex:1', cellW, cellH });
    const chip = S.cell === 'photo'
      ? `<div style="flex:0 0 ${mediaW}px;align-self:stretch;display:flex">${photoBox(i, `width:${mediaW}px;height:100%`)}</div>`
      : `<div style="flex:0 0 ${mediaW}px;align-self:stretch;display:flex;align-items:center;justify-content:center">${labelIcon(i, ns, a)}</div>`;
    const body = `<div style="flex:1;display:flex;min-width:0;align-self:stretch">${card(i, { noMedia: true, extra: 'flex:1', cellW, cellH })}</div>`;
    return `<div style="flex:1;display:flex;align-items:stretch;gap:12px;min-height:0">${chip}${body}</div>`;
  };
  const cards = [...Array(n).keys()].map(rowHtml).join('');
  const rows = `<div style="${concludes() ? 'flex:1;width:100%' : bodyBox()};display:flex;flex-direction:column;gap:${gap}px">${cards}</div>`;
  return concludes() ? wrapConclusion(rows, A.w) : rows;
}

// 단계 번호: 좌측 번호 박스 + 카드 1열. 번호는 골격이 카드 '밖'에 얹는다(원칙①).
// v15.4 1-2: 번호 박스 높이 = 카드 높이(stretch). 폭·글씨는 stepNumW 슬라이더로 조절.
function drawStep() {
  if (S.cellShape === 'circle') return drawCircleGrid();  // v10.2 원형 단계(위 라벨=STEP/1단계)
  const n = S.count, a = S.accent, A = areaPx();
  const gap = 10;
  const cellH = (A.h - gap * (n - 1)) / n;
  const numScale = clamp(+S.stepNumW || 1, 0.5, 1.8);
  const numTextScale = clamp(+S.stepNumTextScale || 1, 0.5, 2);
  const rowGapX = Math.round(clamp(+S.stepNumGap || 14, 2, 52));
  const ns = Math.round(clamp(cellH * 0.62, 30, 140) * numScale);   // 번호 박스 폭
  const cellW = A.w - ns - rowGapX;
  const nMin = Math.min(ns, cellH);
  const nrad = Math.round(nMin * 0.18 * (S.cardRound == null ? 1 : +S.cardRound));
  const nfs = Math.round(clamp(nMin * 0.5, 16, 72));                // 번호 글씨 = 박스 최소변 비례
  const rows = [...Array(n).keys()].map(i => `
    <div style="flex:1;display:flex;align-items:stretch;gap:${rowGapX}px;min-height:0">
      <div data-node data-el="stepnum" data-scale-key="stepNumTextScale" data-handle="stepNumBox:box" contenteditable="true" style="flex:0 0 ${ns}px;width:${ns}px;align-self:stretch;border-radius:${nrad}px;background:${a};color:${onColor(a)};font-weight:800;font-size:${Math.round(nfs * numTextScale)}px;display:flex;align-items:center;justify-content:center;box-sizing:border-box;outline:none">${i + 1}</div>
      <div style="flex:1;display:flex;min-height:0;align-self:stretch">${card(i, { extra: 'flex:1', cellW, cellH })}</div>
    </div>`).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:${gap}px">${rows}</div>`;
}

// MECE그룹: 상위 묶음(헤더) + 하위 카드 컬럼. 항목 n을 g그룹에 균등 분배(상호배타·전체포괄).
function drawMece() {
  const n = S.count, a = S.accent, A = areaPx();
  let g = S.meceGroups === 'auto' ? (n <= 4 ? 2 : 3) : +S.meceGroups;
  g = Math.max(1, Math.min(g, n)); // 빈 그룹 방지
  const base = Math.floor(n / g), rem = n % g;
  const groups = []; let idx = 0;
  for (let k = 0; k < g; k++) { const c = base + (k < rem ? 1 : 0); const ids = []; for (let j = 0; j < c; j++) ids.push(idx++); groups.push(ids); }
  const maxRows = Math.max(...groups.map(ids => ids.length));
  const headH = 38, vgap = 8;
  const cellW = A.w / g - 12, cellH = (A.h - headH - vgap * maxRows) / maxRows;
  const cols = groups.map((ids, k) => {
    const cards = ids.map(i => card(i, { extra: 'flex:1', cellW, cellH })).join('');
    return `<div style="flex:1;display:flex;flex-direction:column;gap:${vgap}px;min-width:0">
        <div style="flex:0 0 auto;background:${a};color:${onColor(a)};font-weight:800;font-size:14px;text-align:center;padding:9px 8px;border-radius:9px;border:1px solid ${tint(a, -0.1)}">${groupName(k)}</div>
        ${cards}</div>`;
  }).join('');
  return `<div style="${bodyBox()};display:flex;gap:12px;align-items:stretch">${cols}</div>`;
}

export const layouts = {
  'lst-lstCard': drawGrid,
  'lst-lstRow': drawRow,
  'lst-lstStep': drawStep,
  'list-mece': drawMece,
  'lst-lstLabel': drawLstLabel,
  'lst-lstPortfolio': drawPortfolio,
};
