// layout-core.js — 레이아웃 공유 헬퍼 (renderer에서 추출). 모든 layouts/* 가 재사용.
// S는 싱글톤이라 각 모듈이 직접 import해 참조한다(기존 패턴 유지).

import { S } from './state.js';
import { getRenderTarget } from './context.js';
import { tint } from './colors.js';
import { card } from './card.js';
import { dashAttr } from './svg.js';

// 선·화살표 옵션 단일 소스(합의 반영). 형태들이 직접 S.lineW/색 파생식을 복붙하지 않고 이걸 쓴다.
// minW: 형태별 가독 하한(타임라인 중앙선 등 너무 가늘면 안 보임).
export function lineOpts({ minW = 0, extra = {} } = {}) {
  const w = Math.max(minW, +S.lineW || 1);
  const COLORS = { ink: '#000', gray: '#94A0AD', soft: tint(S.accent, 0.3), dark: tint(S.accent, -0.2), accent: S.accent };
  return { width: w, dash: S.lineStyle || 'solid', headStyle: S.arrowHead || 'tri',
    color: COLORS[S.lineColor] || COLORS.ink, ...extra };
}

// 선 stroke 속성 통짜 문자열(색·두께·점선·라인캡). 단일 소스 → 형태들이 복붙 대신 이걸 쓴다.
//   nonScaling: svg(...,'none')(비등방 스케일) 모드에선 필수 — 없으면 가로/세로 선 두께가 들쭉날쭉.
export function strokeAttr(lo, { nonScaling = false } = {}) {
  return `stroke="${lo.color}" stroke-width="${lo.width}" stroke-linecap="round"`
    + dashAttr(lo.dash, lo.width)
    + (nonScaling ? ' vector-effect="non-scaling-stroke"' : '');
}

// 본문(헤드 제외) 영역의 대략적 픽셀 크기. 캔버스 비율별 추정값(측정 2-pass 대신 1-pass).
// 판형 테이블(기반공사 §1): 새 판형(카드뉴스·A4세로 등)은 여기에 행만 추가한다.
// paneDim: 멀티도식(#18) 구획 렌더 시 withContext가 주입하는 구획 명목 치수 — 있으면 판형 대신 그걸 쓴다.
const BODY_DIMS = {
  r169: { w: 844, h: 385 },
  r43: { w: 844, h: 555 },
};
export function bodyPx() {
  const p = S.paneDim;
  if (p && p.w > 0 && p.h > 0) return { w: p.w, h: p.h };
  return BODY_DIMS[S.ratio] || BODY_DIMS.r169;
}

// ── 전체 프레임(둥근 사각 래퍼) 단일 소스 ── (renderer가 draw 결과를 감싸고, areaPx가 여기서 여백을 뺀다)
// frameInsets: 프레임 한 변이 본문에서 잡아먹는 px(여백 + 테두리 px). 좌우 x, 상단 top, 하단 bottom. off면 0.
//   테두리 px = line일 때만 frameLineW(pt)×4/3, 채움류(tint/fill/gray)는 무테라 0(C2 PPT 관례).
//   frameEven ON이면 상·하·좌우를 framePadEven 한 값으로 통일(정사각 거터).
export function frameInsets() {
  if (!S.frame || S.frame === 'off') return { x: 0, top: 0, bottom: 0 };
  const bw = S.frame === 'line' ? Math.max(0.25, Math.min(3, +S.frameLineW || 1)) * (4 / 3) : 0;
  if (S.frameEven) { const e = (+S.framePadEven || 0) + bw; return { x: e, top: e, bottom: e }; }
  return { x: (+S.framePadX || 0) + bw, top: (+S.framePadT || 0) + bw, bottom: (+S.framePadB || 0) + bw };
}
// wrapFrame: draw HTML을 프레임 셸로 감싼다. 래퍼는 투명 레이아웃 셸, 배경·테두리·둥글기는 absolute 자식([data-frame-bg]).
//   프레임 배경면과 콘텐츠 레이아웃을 분리 → frameB(배경 하단 리프트)·frameShiftY(통짜 이동)가 레이아웃에 무영향.
//   data-frame=export/resize 식별. box-sizing:border-box라 padding이 100% 안쪽으로 접혀 콘텐츠 인셋을 만든다.
//   extraStyle: 래퍼의 width/height 오버라이드용 스타일 문자열(기본 'width:100%;height:100%').
//     후속(결론 프레임밖 배치)이 'flex:1 1 0;min-height:0'을 넘길 수 있게 열어둠.
export function wrapFrame(html, extraStyle, extraFrameB) {
  const a = S.accent;
  const bw = S.frame === 'line' ? Math.max(0.25, Math.min(3, +S.frameLineW || 1)) * (4 / 3) : 0;
  const bg = S.frame === 'line' ? '#fff'
    : S.frame === 'tint' ? tint(a, 0.86)
    : S.frame === 'gray' ? '#f0f1f3'
    : a;                                                        // fill(포인트채움)
  const border = S.frame === 'line' ? `border:${bw.toFixed(2)}px solid ${a};` : '';
  const rad = Math.round(14 * clampFrameRound());
  // padding: 상 / 좌우 / 하 (frameEven ON이면 세 값 모두 framePadEven).
  const pT = S.frameEven ? (+S.framePadEven || 0) : (+S.framePadT || 0);
  const pB = S.frameEven ? (+S.framePadEven || 0) : (+S.framePadB || 0);
  const pX = S.frameEven ? (+S.framePadEven || 0) : (+S.framePadX || 0);
  const frameB = Math.max(0, Math.min(300, +S.frameB || 0)) + Math.max(0, extraFrameB || 0); // 배경면 하단 리프트 + 결론 예약 공간
  const shiftY = Math.max(-120, Math.min(120, +S.frameShiftY || 0)); // 통짜 세로 이동
  const size = extraStyle || 'width:100%;height:100%';
  // 래퍼 transform이 stacking context를 만들어, 콘텐츠 래퍼 z-index:1이면 배경 위에 얹힘(음수 z-index 불요).
  return `<div data-frame data-handle="frame:corner" style="position:relative;${size};box-sizing:border-box;`
    + `display:flex;flex-direction:column;padding:${pT}px ${pX}px ${pB}px;background:transparent;overflow:visible;`
    + `transform:translateY(${shiftY}px)">`
    + `<div data-frame-bg style="position:absolute;left:0;right:0;top:0;bottom:${frameB}px;`
    + `border-radius:${rad}px;background:${bg};${border}pointer-events:none"></div>`
    + `<div style="position:relative;z-index:1;flex:1;display:flex;flex-direction:column;min-height:0">${html}</div>`
    + `</div>`;
}
function clampFrameRound() { return Math.max(0, Math.min(2, S.frameRound == null ? 1 : +S.frameRound)); }

// 영역 높이 비율: vAlign=fill→100%. 글자만은 cardScale 그대로(키워드+설명에 맞게 더 낮게 조절 가능),
// 아이콘/사진은 미디어가 눌리지 않게 자동 하한(0.5) 보장 → 누르면 자동으로 일정 크기 확보.
function hPctOf() {
  if (S.vAlign === 'fill') return 1;
  return S.cell === 'text' ? S.cardScale : Math.max(S.cardScale, 0.5);
}

// 카드 영역(본문 × 사용자 너비/높이 %). vAlign=fill이면 높이 100%.
//   프레임 on이면 본문 폭·높이에서 좌우/상하 여백(2×frameInsets)을 뺀다 — px 고정 레이아웃이 프레임을 뚫지 않게.
export function areaPx() {
  const b = bodyPx();
  const ins = frameInsets();
  return { w: Math.max(40, b.w - 2 * ins.x) * S.cardWidth, h: Math.max(40, b.h - ins.top - ins.bottom) * hPctOf() };
}

// areaPx의 실측판 — 렌더 시점에 컨테이너가 떠 있으면 추정치 대신 실제 크기를 쓴다.
// 스테이지가 창 크기에 반응(max-width:940px)하므로 명목 추정치(385px 등)는 작은 창에서
// 실제보다 크다 → px 고정 행높이 컴포넌트가 무대 밖으로 밀린다(실측 결함). 실측이 정답.
// 기준 = 현재 렌더타깃(context.js): 메인 렌더·렌더 밖에선 종전대로 #body, 구획 렌더 중엔 그 구획.
export function areaPxLive() {
  const el = getRenderTarget();
  if (!el || !el.clientWidth || !el.clientHeight) return areaPx();
  // #body 실측은 프레임 wrapper 바깥(프레임 padding 미반영)이라, areaPx와 동일하게 여백을 뺀다(이중감산 아님).
  const ins = frameInsets();
  return { w: Math.max(40, el.clientWidth - 2 * ins.x) * S.cardWidth, h: Math.max(40, el.clientHeight - ins.top - ins.bottom) * hPctOf() };
}

// 원칙④ 본문 채우기: 카드 영역 높이/너비/세로정렬 (위/가운데/꽉). 헤드 영역은 불가침.
// 카드 사이 세로 구분자(골격 레벨, S.gapLine). 그리드/행 컨테이너(position:relative 필요)에
// 내부 열 경계마다 얹는 절대배치 세로선. data-divider-v → export가 네이티브 세로 line으로.
// 위치=CSS calc 정밀식(실제 렌더 폭 기준 — nominal px 환산의 오차로 PPT에서 살짝 틀어지던 것 제거).
// 길이=S.gapLineLen(1=풀높이, 줄이면 센터). 켤 때 골격이 칼럼 gap을 gapLineGap()으로 넓혀
// 카드↔선 최소 여백을 확보한다(카드 너비는 1fr이라 자동 축소).
export const GAPLINE_GAP = 30; // 구분자 켤 때 칼럼 gap px (선 양쪽 ~14.5px 여백)
export function gapLineGap(base) { return S.gapLine && S.gapLine !== 'off' ? Math.max(base, GAPLINE_GAP) : base; }
export function vSeps(cols, gap) {
  if (!S.gapLine || S.gapLine === 'off' || cols < 2) return '';
  // (+) 연산자(레퍼 ir_0015N0 p07·ir_456160 p32 — 2회 반복 채택): 구분선 대신 "결합" 의미 기호.
  // 가로/세로 획을 data-divider(border-top)·data-divider-v(border-left)로 → export가 네이티브 line 2개로.
  if (S.gapLine === 'plus') {
    const c = tint(S.accent, -0.1), sz = 16, th = 2.5;
    let s = '';
    for (let k = 1; k < cols; k++) {
      const left = `calc((100% - ${(cols - 1) * gap}px) / ${cols} * ${k} + ${((k - 0.5) * gap).toFixed(1)}px)`;
      s += `<div style="position:absolute;left:${left};top:50%;width:${sz}px;height:${sz}px;transform:translate(-50%,-50%);pointer-events:none">`
        + `<div data-divider="1" style="position:absolute;left:0;right:0;top:50%;height:0;border-top:${th}px solid ${c}"></div>`
        + `<div data-divider-v="1" style="position:absolute;top:0;bottom:0;left:50%;width:0;border-left:${th}px solid ${c}"></div>`
        + `</div>`;
    }
    return s;
  }
  const st = S.gapLine === 'dash' ? 'dashed' : S.gapLine === 'dot' ? 'dotted' : 'solid';
  const len = Math.max(0.3, Math.min(1, +S.gapLineLen || 1));
  const top = ((1 - len) / 2 * 100).toFixed(1), h = (len * 100).toFixed(1);
  let s = '';
  for (let k = 1; k < cols; k++) {
    // 열 경계 중심 = k번째 칼럼 끝 + gap 절반. 1fr 칼럼폭 = (100% - 총gap)/cols — calc로 정확히.
    const left = `calc((100% - ${(cols - 1) * gap}px) / ${cols} * ${k} + ${((k - 0.5) * gap).toFixed(1)}px)`;
    s += `<div data-divider-v="1" style="position:absolute;left:${left};top:${top}%;height:${h}%;width:0;border-left:1px ${st} ${tint(S.accent, 0.4)}"></div>`;
  }
  return s;
}

// 자체렌더 레이아웃(card 미사용 stat·parts 등)의 세로 정렬을 전역 S.vAlign에 연동.
// 가로 flex 컨테이너면 align-items에, 세로 스택이면 justify-content에 넣는다.
//   위=flex-start · 중앙=center · 꽉채움=stretch(가로컨테이너 한정, 세로축 justify에선 flex-start처럼 동작).
export function vAlignFlex() {
  return S.vAlign === 'fill' ? 'stretch' : S.vAlign === 'center' ? 'center' : 'flex-start';
}

export function bodyBox() {
  const w = Math.round(S.cardWidth * 100) + '%';
  const fill = S.vAlign === 'fill';
  const h = fill ? '100%' : Math.round(S.cardScale * 100) + '%';
  // .body가 가로 flex라 교차축(세로)을 stretch로 강제 → align-self로 풀어야 height%·정렬이 먹는다
  const alignSelf = fill ? 'stretch' : S.vAlign === 'center' ? 'center' : 'flex-start';
  return `width:${w};height:${h};margin:0 auto;align-self:${alignSelf}`;
}

// 원칙② 줄 접기 (나열 공통): 1~4 한 줄 / 5~6 선택(S.fold) / 7~8 자동 2줄
export function listRows(n) {
  if (n <= 4) return 1;
  if (n <= 6) return S.fold;
  return 2;
}

// 공통 범례(부품): 색칩 + 공통 card(compact) + 우측 라벨(옵션). parts·graph·hierarchy 공유(중복 제거).
//   n: 항목수 / cols: 시리즈 색 / a: accent / A: 카드영역(areaPx) px
//   opts.availH: 범례가 실제로 쓸 수 있는 높이(행 높이 명목치 산정용. 미지정 시 A.h)
//   opts.label(i): 우측에 붙일 라벨 HTML(예: '42%'). 미지정 시 라벨 없음.
//   opts.chip(i): 색칩 HTML 덮어쓰기(번호칩 등. 미지정 시 14px 색사각)
//   opts.cellW: card 명목 폭(미지정 시 A.w*0.35) / opts.gap: 간격(미지정 6)
//   opts.noMedia: true면 칩 옆 card에 미디어 숨김(graph·계층 — 미디어 무의미). 기본 false(부분전체는 미디어 허용).
//   opts.compact: false면 칸이 넉넉할 때 설명까지 표시(계층 F-1). 기본 true(키워드만 — 범례는 좁음).
// 행은 flex 균등(flex:1) — 명목 px 고정은 실제 본문 높이와 어긋나면 밖으로 밀린다(실측 결함).
// align-self:stretch — 부모가 align-items:center(픽토그램 등)여도 범례가 세로로 펴져야 flex 분배 성립.
export function legend(n, cols, a, A, opts = {}) {
  const availH = opts.availH != null ? opts.availH : A.h;
  const rowH = Math.max(22, availH / n - 6);                 // 폰트 산정용 명목치
  const cellW = opts.cellW != null ? opts.cellW : A.w * 0.35;
  const gap = opts.gap != null ? opts.gap : 6;
  const labelFn = opts.label;
  const chipFn = opts.chip;
  return `<div style="flex:1;align-self:stretch;display:flex;flex-direction:column;gap:${gap}px;justify-content:center;min-width:0;min-height:0">${[...Array(n).keys()].map(i => {
    const chip = chipFn ? chipFn(i)
      : `<div style="flex:0 0 14px;height:14px;border-radius:4px;background:${cols[i]}"></div>`;
    const lab = labelFn ? `<div style="flex:0 0 auto;font-weight:800;font-size:14px;color:${tint(a, -0.3)}">${labelFn(i)}</div>` : '';
    return `<div style="flex:1 1 0;display:flex;align-items:center;gap:9px;min-height:0;overflow:hidden">${chip}
        <div style="flex:1;min-width:0;display:flex;min-height:0;max-height:100%">${card(i, { compact: opts.compact !== false, noMedia: !!opts.noMedia, extra: 'flex:1', cellW, cellH: rowH })}</div>${lab}</div>`;
  }).join('')}</div>`;
}

export function drawPlaceholder() {
  return `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;color:var(--gray);text-align:center">
      <i class="ti ti-tools" style="font-size:34px;opacity:.5"></i>
      <div style="font-size:14px;font-weight:600">이 형태는 다음 단계에서 구현됩니다</div>
    </div>`;
}
