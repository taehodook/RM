// circlelib.js — v10.2 동그라미(원형) 칸 골격 공유 헬퍼. 나열(list)·순서(process) 레이아웃이 함께 쓴다.
//   원칙①: 칸(원)은 card()의 circle 분기가 그린다. 여기선 배치·구분자·크기변주·연결선(타임라인/진행선)만.
//   R2 선 표준: 등방 좌표 svg·한 path·화살촉은 svg.js 재사용. 글리프 금지(+ 연산자=mathPlus 폴리곤).
import { S } from './state.js';
import { tint } from './colors.js';
import { arrowLine, arrowHead, svg } from './svg.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 원형 나열 한 줄 최대 개수(P2-9). 7개=4+3 / 8개=4+4 자동 2줄 접기.
export const CIRCLE_MAX_ROW = 6;

// ── 원형 셀 결정론 기하(P2-1) — card.js circleCell과 레이아웃(연결선·구분자·배지)이 공유하는 단일 소스. ──
//   원(disc) 위 구역 높이 topH를 라벨/위키워드 유무로 결정한다(없으면 0 — "위에 비어있음" 접기).
//   card는 이 topH로 [고정높이 위구역]-[원 d]-[flex 아래]를 렌더하고, 레이아웃은 discTop=topH·discCy=topH+d/2로
//   연결선·구분자·배지 실좌표를 잡는다 → 근사 오프셋 폐지. fs=원 밖 키워드 폰트(card.js와 동일 계산으로 전달).
//   반환 topH(원 블록 시작 기준 원 윗변까지 높이). discCy = topH + d/2(caller가 직경 d로 계산).
// 원 밖 키워드 조각 높이(2줄) — 원 안 키워드(cell=text)면 0. circleStack와 독립(#12 콘텐츠 불변).
function circleKwH(efs) {
  const kwInCircle = !S.circleNum && S.cell === 'text';                       // 키워드가 원 안 → 원 밖엔 없음
  const hasKw = !kwInCircle && S.textMode !== 'desc' && S.textMode !== 'none';// 원 밖 키워드(desc-only 제외)
  return hasKw ? Math.round(efs * 1.2 * 2) : 0;
}
// 원 밖 설명 조각 높이(3줄).
function circleDescH(efs) {
  const hasDesc = S.textMode !== 'kw' && S.textMode !== 'none';               // both·desc
  if (!hasDesc) return 0;
  const dfs = Math.max(11, efs * 0.78 * clamp(+S.descScale || 1, 0.6, 2));
  return Math.round(dfs * 1.35 * 3);
}
// circleStack 정본 해석 — [disc·kw·desc] 세로 배치 순서. 미정의 시 circleKwPos 하위호환.
//   기본 ['disc','kw','desc'](원 위, 텍스트 아래). 구 circleKwPos==='above' → ['kw','desc','disc'](텍스트 위·원 아래).
//   상태 default circleKwPos='above'라 fresh state는 above 배치 유지(회귀 0). disc 누락 시 맨 앞 삽입.
export function circleStackResolved() {
  let st = Array.isArray(S.circleStack) && S.circleStack.length ? S.circleStack.slice() : null;
  if (!st) st = (S.circleKwPos === 'above') ? ['kw', 'desc', 'disc'] : ['disc', 'kw', 'desc'];
  if (!st.includes('disc')) st = ['disc', ...st];
  return st;
}
// 원 밖 텍스트(kw/desc) 세로 배치 기하 — circleStack 순서로 disc 위/아래 그룹과 예약 높이 산출.
//   ★#12 불변: topOutside + belowOutside = 블록 총높이(circleOutsideH)로 항상 일정 → 순서 바꿔도 원 직경 불변.
//   disc가 가운데(kw·desc 양쪽 분할)면 disc↔텍스트 간격을 gapBudget/2로 대칭 예약해 합을 보존한다.
export function circleOutGeom(efs) {
  const gapCT = clamp(+S.circleGapCT, 0, 40);
  const gapKD = clamp(+S.circleGapKD, 0, 28);
  const kwH = circleKwH(efs), descH = circleDescH(efs);
  const stack = circleStackResolved();
  const di = stack.indexOf('disc');
  const above = [], below = [];
  stack.forEach((el, idx) => {
    if (el === 'disc') return;
    const h = el === 'kw' ? kwH : el === 'desc' ? descH : 0;
    if (h <= 0) return;                              // 미표시 조각(cell=text의 kw, textMode 제한 등) 스킵
    (idx < di ? above : below).push({ el, h });
  });
  const bothOut = kwH > 0 && descH > 0;
  const total = (kwH > 0 || descH > 0) ? Math.round(gapCT + kwH + (bothOut ? gapKD : 0) + descH) : 0;
  const gapBudget = total > 0 ? gapCT + (bothOut ? gapKD : 0) : 0;
  const split = above.length > 0 && below.length > 0;   // disc 가운데
  const discTextGap = split ? gapBudget / 2 : gapCT;
  const sumH = arr => arr.reduce((s, x) => s + x.h, 0);
  // topOutside만 정수로 반올림, belowOutside = total - topOutside → 합 정확히 total 보장(#12 d 불변).
  const topRaw = above.length ? sumH(above) + (above.length - 1) * gapKD + discTextGap : 0;
  const topOutside = Math.round(topRaw);
  const belowOutside = total - topOutside;
  return { gapCT, gapKD, kwH, descH, above, below, discTextGap, topOutside, belowOutside };
}
export function circleTopH(fs) {
  const efs = fs;                                    // 키워드 폰트(fs는 이미 kwScale 반영·card와 동일 계산)
  const gapCT = clamp(+S.circleGapCT, 0, 40);
  const hasLabel = (S.circleLabel || 'none') !== 'none';
  let topH = 0;
  if (hasLabel) {
    const lfs = Math.max(11, efs * 0.72);
    topH += 6 + lfs * 1.1 + Math.round(gapCT * 0.5);   // 라벨 상단 여백 ≥6px(D3) + 1줄 + 라벨↔원 여백
  }
  topH += circleOutGeom(efs).topOutside;               // disc 위에 오는 텍스트 조각 예약
  return Math.round(topH);
}
// 원 밖 '아래 구역'(disc 아래 텍스트 조각) 예약 높이 — 원 직경 상한 산정에 쓴다(원+텍스트가 셀 안에 다 들어오게).
export function circleBelowReserve(fs) {
  return circleOutGeom(fs).belowOutside;
}

// 크기 변주(C7·R7) — index i(0-base)·총 n에서 직경 배율. even=1, grow=점증(마지막 확실히↑),
//   center=중앙 강조, shrink=역점증, first=첫 강조. 비강조 원은 0.72~0.82배.
export function circleMul(i, n) {
  const v = S.circleVar || 'even';
  if (v === 'even' || n <= 1) return 1;
  const mid = (n - 1) / 2;
  // P2-5: 변주 폭 확대 — grow 마지막 1.18→1.30, 비강조 기점 0.78→0.70(shrink/center/first 동반 확대).
  switch (v) {
    case 'grow':   return i === n - 1 ? 1.30 : 0.70 + (i / (n - 1)) * 0.44;   // 마지막 원 확실히 더 크게(R7)
    case 'shrink': return i === 0 ? 1.30 : 0.70 + ((n - 1 - i) / (n - 1)) * 0.44;
    case 'center': return 1 - Math.abs(i - mid) / (mid || 1) * 0.44;          // 가운데 최대
    case 'first':  return i === 0 ? 1.30 : 0.72;
    default:       return 1;
  }
}
// 강조 원 여부(비강조는 varFill 채움) — 변주에서 "큰 원"만 강조.
export function circleEmph(i, n) {
  const v = S.circleVar || 'even';
  if (v === 'even') return true;
  if (v === 'grow') return i === n - 1;
  if (v === 'shrink') return i === 0;
  if (v === 'first') return i === 0;
  if (v === 'center') return i === Math.round((n - 1) / 2);
  return true;
}

// (P2-9) 개수 제한 팝업 폐지 — 7=4+3·8=4+4 자동 접기(drawCircleGrid)로 대체. circleCountPopup 삭제.

// 원 사이 구분자(C8·R8) — none|dot|solid|arrow|plus. 두 원 중심 사이 gap 영역에 그린다.
//   x0,x1 = 구분자 그릴 구간(좌원 오른끝~우원 왼끝), cy = 원 세로 중심(수직 센터 정렬 보장·R8).
//   arrow: 화살표(수직 센터·촉 크기 축소 옵션). plus: PPT 십자(mathPlus 폴리곤 — 글리프/텍스트 '+' 금지).
//   등방 svg(par 기본 meet)에 그려 두께 왜곡 없음. 반환 = 절대배치 div(svg 조각).
export function circleSep(x0, x1, cy, h, a) {
  const mode = S.circleSep || 'none';
  if (mode === 'none' || x1 <= x0) return '';
  const w = x1 - x0, midY = cy;
  const c = tint(a, -0.05);
  let inner = '';
  if (mode === 'plus') {
    // PPT 십자(mathPlus) — 12점 폴리곤. 획 두께 t, 팔 길이 s. 중앙 정렬.
    const s = Math.min(w * 0.55, h * 0.42, 22), t = s * 0.34, cx = w / 2;
    const p = (dx, dy) => `${(cx + dx).toFixed(1)},${(midY + dy).toFixed(1)}`;
    const pts = [p(-t/2,-s/2),p(t/2,-s/2),p(t/2,-t/2),p(s/2,-t/2),p(s/2,t/2),p(t/2,t/2),
                 p(t/2,s/2),p(-t/2,s/2),p(-t/2,t/2),p(-s/2,t/2),p(-s/2,-t/2),p(-t/2,-t/2)].join(' ');
    inner = `<polygon points="${pts}" fill="${c}"/>`;
  } else if (mode === 'arrow') {
    // 화살표 — 수직 센터 정렬(R8). 촉 크기 = circleSepHead(0.5~1.6). 몸통 얇은 실선.
    const hs = clamp(+S.circleSepHead || 1, 0.5, 1.6);
    const lw = 1.6, pad = w * 0.14;
    inner = arrowLine(pad, midY, w - pad, midY, { color: c, width: lw * hs, headStyle: 'tri' });
  } else {
    // dot(점선)·solid(실선) — 수직 센터 짧은 가로선.
    const dash = mode === 'dot' ? ' stroke-dasharray="1.5 4" stroke-linecap="round"' : '';
    const pad = w * 0.2;
    inner = `<line x1="${pad.toFixed(1)}" y1="${midY.toFixed(1)}" x2="${(w - pad).toFixed(1)}" y2="${midY.toFixed(1)}" stroke="${c}" stroke-width="1.4"${dash}/>`;
  }
  return `<div data-deco="1" style="position:absolute;left:${x0.toFixed(1)}px;top:0;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;pointer-events:none">${svg(w, h, inner, 'width:100%;height:100%')}</div>`;
}

// (P2-1) 원 사이 구분자를 '한 개의 풀폭 스케일 svg'(viewBox W×H, width:100%)로 그린다.
//   개별 절대배치 px div는 명목폭≠실폭 드리프트로 텍스트를 침범했다(E류) → 풀폭 svg는 실폭에 스케일돼 원 사이에 정확히 놓인다.
//   gaps = [{x0,x1,cy}]. 각 구간을 원 가장자리 사이 절대좌표(명목 W 기준)로 받아 그린다.
export function circleSepFull(gaps, W, H, a) {
  const mode = S.circleSep || 'none';
  if (mode === 'none' || !gaps.length) return '';
  const c = tint(a, -0.05);
  let inner = '';
  for (const g of gaps) {
    const { x0, x1, cy } = g;
    if (x1 <= x0) continue;
    const w = x1 - x0, cx = (x0 + x1) / 2;
    if (mode === 'plus') {
      const s = Math.min(w * 0.55, H * 0.42, 22), t = s * 0.34;
      const p = (dx, dy) => `${(cx + dx).toFixed(1)},${(cy + dy).toFixed(1)}`;
      inner += `<polygon points="${[p(-t/2,-s/2),p(t/2,-s/2),p(t/2,-t/2),p(s/2,-t/2),p(s/2,t/2),p(t/2,t/2),
                 p(t/2,s/2),p(-t/2,s/2),p(-t/2,t/2),p(-s/2,t/2),p(-s/2,-t/2),p(-t/2,-t/2)].join(' ')}" fill="${c}"/>`;
    } else if (mode === 'arrow') {
      const hs = clamp(+S.circleSepHead || 1, 0.5, 1.6);
      const pad = w * 0.14;
      inner += arrowLine(x0 + pad, cy, x1 - pad, cy, { color: c, width: 1.6 * hs, headStyle: 'tri' });
    } else {
      const dash = mode === 'dot' ? ' stroke-dasharray="1.5 4" stroke-linecap="round"' : '';
      const pad = w * 0.2;
      inner += `<line x1="${(x0 + pad).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(x1 - pad).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${c}" stroke-width="1.4"${dash}/>`;
    }
  }
  return `<div data-deco="1" style="position:absolute;left:0;top:0;width:${W.toFixed(1)}px;height:${H.toFixed(1)}px;pointer-events:none">${svg(W, H, inner, 'width:100%;height:100%')}</div>`;
}

// 상단 타임라인선(C1·R2) — 원들 관통하는 가로 연결선. 원 중심 y(cy)에서 첫 원 중심~마지막 원 중심.
//   끝단 seg(circleTlHead: arrow=화살촉/plain=민끝) + 촉 크기(circleSepHead). 등방 svg, 한 line.
export function circleTimeline(x0, x1, cy, W, H, a) {
  const c = tint(a, -0.05);
  const head = (S.circleTlHead || 'arrow') === 'arrow';
  const hs = clamp(+S.circleSepHead || 1, 0.5, 1.6);
  let inner = `<line x1="${x0.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${c}" stroke-width="${(1.6).toFixed(2)}" stroke-linecap="round"/>`;
  if (head) inner += arrowHead(x1, cy, 0, { style: 'tri', color: c, width: 1.6 * hs });
  return `<div data-deco="1" data-handle="line:corner" style="position:absolute;left:0;top:0;width:${W.toFixed(1)}px;height:${H.toFixed(1)}px;pointer-events:auto;z-index:0">${svg(W, H, inner, 'width:100%;height:100%')}</div>`;
}

// 순서 원 상단 번호 배지(C6·R6·P2-1 D5) — 원 상단 중앙에 걸침. 크기·상하 오프셋 슬라이더.
//   cx,discTop = 원 수평중심·윗변 y(명목 좌표). W = 컨테이너 명목폭 → left를 %로 변환(명목≠실폭 드리프트 제거·D5 배지 가로센터).
export function circleBadge(i, cx, discTop, d, a, oc, W) {
  if (!S.circleBadge) return '';
  const size = clamp(+S.circleBadgeSize || 1, 0.6, 1.8);
  const off = clamp(+S.circleBadgeOff || 0, -14, 14);
  const bd = Math.round(clamp(d * 0.28, 20, 44) * size);
  const fs = Math.round(bd * 0.5);
  // left = cx/W 백분율(실폭에 스케일) → 그리드 원 수평중심과 정확히 일치(±1.5px 게이트 통과).
  const leftPct = W ? (cx / W * 100).toFixed(3) + '%' : cx.toFixed(1) + 'px';
  return `<div data-badge="1" data-el="badge" data-handle="circleBadge:box" contenteditable="true" style="position:absolute;left:${leftPct};top:${(discTop + off).toFixed(1)}px;transform:translate(-50%,-50%);width:${bd}px;height:${bd}px;border-radius:50%;background:${a};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${fs}px;color:${oc};line-height:1;box-shadow:0 1px 4px rgba(0,0,0,.18);z-index:3;pointer-events:auto;outline:none">${i + 1}</div>`;
}

// ── 원형 칸 패널 옵션 사전(순수 데이터) — 똥글 나열(clist)·똥글 순서(cproc) 대분류가 공유. ──
//   cellShape는 여기 없음: 신규 cat이 preset:{cellShape:'circle'}로 원형을 켜므로 패널에 모양 축 불필요.
//   (구 list.js/process.js에 흩어져 있던 정의를 이관·통합 — 렌더 코드는 그대로, 레지스트리 레벨 분리.)
export const CIRCLE_BASE_OPTS = {
  circleStyle: { label: '원 스타일', type: 'seg', choices: ['line', 'tint', 'fill', 'gray'], def: 'line',
    labels: { line: '테두리', tint: '연틴트', fill: '포인트채움', gray: '연회색' } },
  // R2(작업3): circleMix(스타일 믹스) 삭제 — "한 화면에 서식 섞이라는 의미가 아니었다". 한 화면 = 단일 원 스타일.
  //   크기변주 강조원 채움(fill)은 유지(F3 "중간은 채워져야") — 그건 섞임이 아니라 강조 문법.
  circleBorderW: { label: '원 테두리 굵기', type: 'range', min: 0.25, max: 3, step: 0.05, def: 1, fmt: v => v },
  circleScale: { label: '원 크기', type: 'range', min: 0.5, max: 1.3, step: 0.02, def: 1, fmt: v => Math.round(v * 100) + '%' },   // P2-3
  // R6(작업4): 원 안 키워드·아이콘·설명 크기는 기존 resize 채널(kwScale·iconScale·descScale)로 조절 →
  //   circleKwFs·circleIconScale·circleDescFs 슬라이더 삭제(중복 통로 제거·클릭 크기조절과 배선 통일).
  circleLabel: { label: '위 라벨', type: 'seg', choices: ['none', 'num', 'stepEn', 'stepKo'], def: 'none',
    labels: { none: '없음', num: '번호', stepEn: 'STEP 01', stepKo: '1단계' } },   // P2-6 num 추가
  // circleKwPos(원 위/아래 seg) 폐지 → circleStack 세로 드래그 reorder(resize.js·워커B)로 승격. 렌더는 circleOutGeom 순서 기반.
  circleGapCT: { label: '원↔키워드 여백', type: 'range', min: 0, max: 40, step: 0.5, def: 10, fmt: v => v },
  circleGapKD: { label: '키워드↔설명 여백', type: 'range', min: 0, max: 28, step: 0.5, def: 6, fmt: v => v },
  circleSep: { label: '원 사이 구분자', type: 'seg', choices: ['none', 'dot', 'solid', 'arrow', 'plus'], def: 'none',
    labels: { none: '없음', dot: '점선', solid: '실선', arrow: '화살표', plus: '십자(+)' } },
  circleSepHead: { label: '화살촉 크기', type: 'range', min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  circleVar: { label: '크기 변주', type: 'seg', choices: ['even', 'grow', 'center', 'shrink', 'first'], def: 'even',
    labels: { even: '균등', grow: '점증', center: '중앙강조', shrink: '역점증', first: '첫강조' } },
  circleVarFill: { label: '비강조 원 채움', type: 'seg', choices: ['same', 'line', 'tint', 'gray'], def: 'same',
    labels: { same: '동일', line: '테두리', tint: '연틴트', gray: '연회색' } },
};
// 항목 박스 계열(cellBox 변주 전용) — cellBox를 맨 앞에 둬 패널 상단 노출.
// 항목 박스(v15.4/v15.5) — 원+텍스트를 둥근 카드에 수납. 표면 스타일 5택(원 스타일 어휘 공유). 코너 드래그=둥글기, 상하 드래그=박스 높이.
export const CIRCLE_BOX_OPTS = {
  cellBox: { label: '항목 박스', type: 'seg', choices: ['off', 'line', 'tint', 'fill', 'gray'], def: 'off',
    labels: { off: '없음', line: '테두리', tint: '연틴트', fill: '포인트채움', gray: '연회색' } },
  cellBoxAnchor: { label: '박스 정렬', type: 'seg', choices: ['center', 'top'], def: 'top',
    labels: { center: '중앙', top: '위고정' } },
  cellBoxRound: { label: '박스 둥글기', type: 'range', min: 0, max: 2, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  cellBoxH: { label: '박스 높이', type: 'range', min: 0.3, max: 1, step: 0.01, def: 1, fmt: v => Math.round(v * 100) + '%' },
  cellBoxShiftY: { label: '박스 세로이동', type: 'range', min: -100, max: 100, step: 2, def: 0, fmt: v => Math.round(v) + 'px' },
};
// 하위호환: 기존 CIRCLE_CELL_OPTS 소비처(cproc 등)가 그대로 쓰도록 합본 유지.
export const CIRCLE_CELL_OPTS = { ...CIRCLE_BASE_OPTS, ...CIRCLE_BOX_OPTS };
// 순서 원형 전용 — 연결(체인/타임라인)·번호배지·원 안 큰 숫자(P2-7 clist에서 이관). cellShape:circle일 때만 유효.
export const CIRCLE_PROC = {
  circleNum: { label: '원 안 큰 숫자', type: 'toggle', def: false },   // P2-7: clist→cproc 이관
  circleNumMark: { label: '원 안 표기', type: 'seg', choices: ['num', 'step', 'check', 'initial', 'none'], def: 'num',
    labels: { num: '숫자', step: 'STEP', check: '체크', initial: '이니셜', none: '없음' } },
  circleConn: { label: '순서 연결', type: 'seg', choices: ['arrow', 'timeline'], def: 'arrow',
    labels: { arrow: '화살표 체인', timeline: '상단 타임라인' } },     // C1·R2
  circleTlHead: { label: '타임라인 끝단', type: 'seg', choices: ['arrow', 'plain'], def: 'arrow',
    labels: { arrow: '화살촉', plain: '민끝' } },   // R2
  circleBadge: { label: '원 상단 번호', type: 'toggle', def: false },                                  // C6·R6: 원 상단 걸침 배지
  circleBadgeSize: { label: '배지 크기', type: 'range', min: 0.6, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  circleBadgeOff: { label: '배지 오프셋', type: 'range', min: -14, max: 14, step: 0.5, def: 0, fmt: v => v },
};
// prcBar 원형 진행선 전용(선 기반 R6).
export const CIRCLE_BAR = {
  circleBarW: { label: '진행선 굵기', type: 'range', min: 0.5, max: 8, step: 0.05, def: 2, fmt: v => v },
  circleBarCap: { label: '진행선 끝단', type: 'seg', choices: ['round', 'butt'], def: 'round',
    labels: { round: '둥근', butt: '평평' } },
  circleBarOpacity: { label: '진행선 투명도', type: 'range', min: 0.2, max: 1, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
};
// 원+카드 결합(C9·R9) — cCombo 형태 전용 옵션(토글 circleCard는 형태 preset이 켠다).
export const CIRCLE_COMBO = {
  circleNumMark: { label: '원 안 표기', type: 'seg', choices: ['num', 'step', 'check', 'initial', 'none'], def: 'num',
    labels: { num: '숫자', step: 'STEP', check: '체크', initial: '이니셜', none: '없음' } },
  circleCardBody: { label: '결합카드 내용', type: 'seg', choices: ['d', 'kd', 'kdd', 'photo', 'kpi', 'tags'], def: 'kd',
    labels: { d: '설명만', kd: '키워드+설명', kdd: '키워드+구분선+설명', photo: '하단 사진', kpi: '하단 KPI', tags: '하단 태그' } },
  circleCardLowerH: { label: '하단 높이', type: 'range', min: 0.12, max: 0.45, step: 0.01, def: 0.24, fmt: v => Math.round(v * 100) + '%' },
  circleCardH: { label: '결합카드 높이', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  circleCardDivW: { label: '결합 구분선 너비', type: 'range', min: 8, max: 100, step: 1, def: 60, fmt: v => v + '%' },   // P2-8
};
