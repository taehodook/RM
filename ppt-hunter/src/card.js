// card.js — 공통 칸 (원칙① · 1차의 핵심)
// 칸은 단 하나의 부품이고, 모든 형태가 이걸 똑같이 가져다 쓴다. 글자/아이콘/사진 + 정렬을 여기서 처리.
//
// 채우기 우선순위(사용자 확정): 미디어(사진/아이콘)가 먼저 자리잡고 → 남은 공간에 텍스트를 맞춘다.
//   텍스트는 .celltext(가용 세로공간 차지)에 담기고, 렌더 후 fit.js가 실측해 단계적으로 줄인다:
//   ① 설명 줄 수 ↓ → ② 설명 제거 → ③ 키워드 폰트 ↓ → 화면 전체 폰트 통일(원칙③).
//   미디어를 키우면(슬라이더) 텍스트 가용공간이 줄어 폰트가 자동으로 작아진다.

import { S } from './state.js';
import { tint, onColor, accentInk } from './colors.js';
import { keyword, desc, icon, bulletItems, iconOverride, photoOverride } from './content.js';
import { statVals } from './dummy.js';
import { circleTopH, circleBelowReserve, circleOutGeom, circleStackResolved } from './circlelib.js';

const ce = ' contenteditable="true"'; // 클릭 편집 (지령서 9절)
const SIDE_THRESHOLD = 1.4;           // 폭/높이 이 비율 이상이면 좌우 분할

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 전체 프레임 fill(포인트채움) 위 자기 배경 없는 bare 텍스트 기본색 = 흰색. 그 외(off/line/tint/gray 및 graph/table/map)는 #000.
//   자기 표면(흰/틴트 카드 배경)을 가진 텍스트는 이걸 쓰지 않고 #000 유지(프레임 위에 흰 카드가 뜨는 구도).
function baseInk() {
  const frameable = !(S.cat === 'graph' || S.cat === 'table' || S.cat === 'map');
  return (S.frame === 'fill' && frameable) ? '#fff' : '#000';
}
// fill 프레임 위 보조설명(desc) 계열 색 — 흰 반투명, 그 외 #000.
function baseDescInk() {
  const frameable = !(S.cat === 'graph' || S.cat === 'table' || S.cat === 'map');
  return (S.frame === 'fill' && frameable) ? 'rgba(255,255,255,.96)' : '#000';
}

// 텍스트 박스 너비 배율(kwW/descW) → 인라인 스타일 조각. 1이면 빈 문자열(회귀 0: 픽셀 동일).
//   flex column 부모에선 width%만으론 정렬이 안 되므로 align-self로 textAlign을 살린다.
//   al='center'|'left'|'right' → align-self:center|flex-start|flex-end.
function boxW(mul, al) {
  const m = mul == null ? 1 : +mul;
  // 기본(폭배율 1)도 박스를 부모 폭 100%로 채워야 text-align(좌/중/우)이 짧은 글자에도 보인다.
  //   (안 주면 flex:0 0 auto가 글자 폭으로 줄어들어 정렬이 시각적으로 안 드러남.)
  if (m >= 1) return 'width:100%;';
  const as = al === 'center' ? 'center' : al === 'right' ? 'flex-end' : 'flex-start';
  return `width:${(m * 100).toFixed(1)}%;align-self:${as};`;
}

// 폰트 = 칸 크기에 비례(원칙③: 작으면 자동 축소, 크면 확대해 휑함 방지) × 수동 fscale
// 폭(줄 길이)과 높이(세로 공간) 둘 중 빠듯한 쪽을 따른다. (이후 fit.js가 실측 보정)
function fontScaleFromCell(cellW, cellH) {
  return clamp(Math.min(cellW / 180, cellH / 110), 0.62, 1.45);
}
// 아이콘 = 고정 기준 × iconScale — 셀 크기 무관하게 전 칸 동일(B: 좌우 격차 제거)
// i >= 0 이면 S.user['iconscale:i'] 개별 배율 적용(C: 2클릭 균일화 연동)
function iconSize(cellW, cellH, i = -1) {
  const FIXED = 40; // 균일 기준(px): 모든 칸 동일
  const safeCeil = Math.min(cellW, cellH) * 0.55; // 극소 칸 과대 방지 상한
  const base = Math.round(clamp(Math.min(FIXED, safeCeil), 22, 72) * S.iconScale);
  const perScale = (i >= 0 && S.user?.['iconscale:' + i]) ? +S.user['iconscale:' + i] : null;
  return perScale != null ? Math.round(clamp(base * perScale, 22, 72)) : base;
}

// 칸 안 글자 영역 (키워드 + 보조설명). .celltext = 가용 세로공간을 차지하고 넘침을 숨긴다 → fit.js 측정 대상.
// va: 텍스트 세로 정렬. 미디어가 위/아래로 쌓이는 칸은 'flex-start'(미디어에 밀착 — 쓸데없는 여백 방지),
//     미디어가 옆/없는 칸은 'center'.
// 번호 배지 1개 — size: 'inline'(키워드 높이 추종) | 'block'(독립 행 고정 크기). 색·모양은 num에서.
function mkBadge(num, fs, size, nn) {
  const m = num.mode;
  const sel = 'data-el="num" data-scale-key="cardNumScale"';
  if (m === 'num') return `<span class="cardnum" ${sel} style="flex:0 0 auto;font-family:inherit;font-weight:${numWeightV()};font-size:${(fs * 1.05).toFixed(1)}px;color:${num.fg};letter-spacing:-.01em;line-height:1">${nn}</span>`;
  // 숫자 배지(circle/square): 정사각 강제 — inline·block 모두 width=height 같은 px로 고정한다.
  //   구 방식(inline=align-self:stretch+aspect-ratio:1)은 키워드가 2줄이거나 두 자리 숫자 폭이 크면
  //   종횡비가 깨져 눌렸다(가로로 넓은 타원). 이제 aspect-ratio 단독 의존을 버리고 한 변을 fs에 종속시킨다.
  //   min-width로 부모 flex 압축도 차단. 배지 폰트도 배지 한 변(bs) 종속.
  const bs = Math.round(fs * (size === 'inline' ? 1.35 : 1.55)); // 배지 한 변(px)
  const dim = `width:${bs}px;height:${bs}px;min-width:${bs}px`;
  const radius = m === 'square' ? '6px' : '50%';
  const textStyle = `font-family:inherit;font-weight:${numWeightV()};font-size:${(bs * 0.42).toFixed(1)}px;letter-spacing:-.03em;color:${num.fg};`;
  return `<span class="cardnum" ${sel} style="flex:0 0 auto;${dim};display:inline-flex;align-items:center;justify-content:center;border-radius:${radius};background:${num.bg};${textStyle}line-height:1">${nn}</span>`;
}

const FZ_MIN = 11; // 룰북 R3: 11px 미만 시작 금지 (넘치면 fit.js가 내용을 줄인다 — 폰트가 아니라)
// 한 칸 안 글자 기준 폰트(키워드/설명/번호 단일 소스 — 원칙③ 폰트 통일).
function cellFs(base, cellW, cellH) { return base * S.fscale * fontScaleFromCell(cellW, cellH); }

// 요소별 정렬 채널(전역) — 미설정('') 시 공통 textAlign 폴백. 우클릭·Ctrl+L/E/R가 채운다.
//   키워드/설명을 자체 렌더하는 형태(헤더·iconLabel·사진 mid)도 이걸 써야 정렬이 반영된다.
const kwAlignV = () => S.kwAlign || S.textAlign;
const descAlignV = () => S.descAlign || S.textAlign;
// 요소별 굵기 채널(전역) — 미설정 시 현 하드코딩 기본값. 우클릭 굵기 목록이 채운다.
//   선택 폰트가 그 굵기 파일을 보유하면 실제 굵기, 없으면 브라우저 faux-bold로 근사(fonts.js).
const kwWeightV = () => +S.kwWeight || 700;
const descWeightV = () => +S.descWeight || 400;
const numWeightV = () => +S.numWeight || 800;
// desc(설명만) 모드에선 키워드 텍스트를 비운다 — 헤더 띠·라벨바 등 도형은 유지, 글자만 제거.
const textNone = () => S.textMode === 'none';
const showKw = () => S.textMode !== 'desc' && !textNone();
const showDesc = () => S.textMode !== 'kw' && !textNone();
const kwText = i => showKw() ? keyword(i, S.kwAmt, S.cat) : '';

// ── 칸 내용 조각(원칙①: 형태 무관 공통). 세로칸 stackCell·비세로칸 txt가 똑같이 가져다 쓴다. ──
// 키워드 한 조각. inline 번호면 [배지][키워드]를 한 줄 세트로 묶어 반환(번호+키워드 동반 이동).
// data-el: 계층 선택 대상. 편집은 평소 끄고 더블클릭 시 resize.js가 켠다(싱글=선택/더블=편집).
function kwUnit(i, tc, cellW, cellH, num) {
  const al = kwAlignV();   // 키워드 개별 정렬 채널(우클릭·Ctrl+L·E·R), 미설정 시 공통 폴백
  const inlineNum = num && (num.pos || 'inline') === 'inline'; // 배지가 키워드 앞 세트면 폭은 세트 div가 담당
  const kwFs = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 1.05 * (S.kwScale || 1));
  const kwClamp = 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip';
  const kwMove = (+S.kwShiftY || 0) ? `transform:translateY(${Math.round(+S.kwShiftY)}px);` : '';
  const kwEl = `<div class="kw" data-el="kw" style="flex:0 0 auto;${inlineNum ? '' : boxW(S.kwW, al)}font-weight:${kwWeightV()};font-size:${kwFs.toFixed(1)}px;color:${tc};text-align:${al};line-height:1.2;${kwClamp};${kwMove}">${keyword(i, S.kwAmt, S.cat)}</div>`;
  const jc = al === 'center' ? 'center' : al === 'right' ? 'flex-end' : 'flex-start';
  let base = kwEl;
  if (inlineNum) {
    const nn = String(i + 1).padStart(2, '0');
    base = `<div style="flex:0 0 auto;width:100%;display:flex;align-items:center;gap:8px;min-width:0;justify-content:${jc}">${mkBadge(num, kwFs, 'inline', nn)}${kwEl}</div>`;
  }
  // 키워드 위 짧은 포인트선 — 끝단 각진 네모(border=직각, export 네이티브 line도 flat cap).
  // 색=키워드 색(tc) 추종 → 연틴트 카드=진한 잉크·filled 카드=onColor, 어느 배경에서도 대비 보장.
  if (S.kwTop === 'on') {
    const w = Math.round(kwFs * 1.7);
    const line = `<div style="flex:0 0 auto;display:flex;justify-content:${jc};width:100%"><div data-divider="1" data-el="divider" data-handle="line:corner" style="width:${w}px;height:0;border-top:2.5px solid ${tc}"></div></div>`;
    return `<div style="flex:0 0 auto;display:flex;flex-direction:column;gap:5px;min-width:0">${line}${base}</div>`;
  }
  return base;
}

// 카드 내부 구분선(키워드↔보조설명 사이). data-divider 표식 → export가 HTML 박스 대신 네이티브 가로 line으로.
// 웹은 border-top(카드 폭 반응형). 색=연한 accent 틴트, 스타일=S.divider(solid|dash|dot).
function dividerLine(mt) {
  const st = S.divider === 'dash' ? 'dashed' : S.divider === 'dot' ? 'dotted' : 'solid';
  return `<div data-divider="1" data-el="divider" data-handle="line:corner" style="flex:0 0 auto;align-self:stretch;width:100%;height:0;border-top:1px ${st} ${tint(S.accent, 0.4)};margin:${mt}px 0"></div>`;
}

function bulletColumnCount(nItems, cellW, cellH, itemH) {
  const layout = S.bulletLayout || 'auto';
  if (layout === 'vertical') return 1;
  if (layout === 'twoCol') return Math.min(2, nItems);
  if (layout === 'threeCol') return Math.min(3, nItems);
  // 자동은 폭이 넓다는 이유만으로 열을 늘리지 않는다. 세로 공간이 실제로 부족할 때만 2열로 접는다.
  // 문구 자체의 길이는 bulletDetailAmt가 담당하고, 2·3열은 사용자가 명시적으로 고를 수 있다.
  const estimatedH = nItems * itemH;
  return nItems >= 4 && cellW >= 170 && (nItems >= 5 || estimatedH > cellH * 0.62) ? 2 : 1;
}

function bulletFlowStyle(columns, fontSize, rowGap) {
  return columns > 1
    ? `display:grid;grid-template-columns:repeat(${columns},minmax(0,1fr));column-gap:${Math.round(fontSize * 1.4)}px;row-gap:0;`
    : `display:flex;flex-direction:column;gap:${rowGap}px;`;
}

// 설명 한 조각(textMode='both' 전용). withKw=키워드 바로 밑(구분선·간격 적용) / false=stack에서 gap이 간격 담당.
function descUnit(i, dc, cellW, cellH, withKw, forced = {}) {
  if (!showDesc()) return '';   // both·desc(설명만)에서 그림, kw(키워드만)일 때만 숨김
  if (forced.descLines === 0) return '';   // 좁은 구역: 설명 생략(줄 수 0) — 말줄임 대신 아예 안 그림
  const al = S.descAlign || S.textAlign;   // 보조설명 개별 정렬 채널, 미설정 시 공통 폴백
  let fsDesc = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 0.76 * (S.descScale || 1));
  const mt = withKw ? S.kwGap : 0; // stack에선 0(gap이 균등 간격 담당)
  const descMove = (+S.descShiftY || 0) ? `transform:translateY(${Math.round(+S.descShiftY)}px);` : '';
  // 키워드↔설명 구분선: withKw(키워드 바로 밑)일 때만. 켜지면 구분선이 간격을 담당(설명 margin 0).
  const dv = (withKw && S.divider && S.divider !== 'off') ? dividerLine(mt) : '';
  const mtb = dv ? 0 : mt;
  const mode = forced.bodyMode || S.bodyMode || 'text';
  const descAmt = forced.descAmt ?? S.descAmt;
  if (mode === 'bullet') {
    // 폰트 상한 = 키워드 폰트(넘으면 구림). 일반 말머리 수는 설명 양과 독립.
    const kwFs = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 1.05 * (S.kwScale || 1));
    fsDesc = Math.min(fsDesc, kwFs);
    const nItems = Math.max(2, Math.min(6, forced.descAmt ?? S.bulletAmt ?? S.descAmt ?? 2));
    const lh = clamp(+S.descLh || 1.35, 0.85, 2);
    const para = Math.max(0, Math.round(fsDesc * Math.max(0, lh - 1.05) * 0.55));
    const columns = bulletColumnCount(nItems, cellW, cellH, fsDesc * lh + para);
    const items = bulletItems(i, nItems, S.bulletDetailAmt).map(t => `<li style="line-height:${lh.toFixed(2)};break-inside:avoid">${t}</li>`).join('');
    // 보조설명(text) 상단과 동일 시작: margin-top=mtb, ul 기본 여백 제거(margin:mtb 0 0). list-style:disc=PPT 기본 글머리.
    return `${dv}<ul class="desc" data-el="desc" data-bullet-columns="${columns}" style="${boxW(S.descW, al)}box-sizing:border-box;font-size:${fsDesc.toFixed(1)}px;color:${dc};font-weight:${descWeightV()};text-align:${al};margin:${mtb}px 0 0;list-style:disc;padding-left:1.15em;${bulletFlowStyle(columns, fsDesc, para)}overflow:hidden;${descMove}">${items}</ul>`;
  }
  if (mode === 'chips') {
    // 태그칩(레퍼 ir_403850 p08·p17): 짧은 단어를 작은 pill로 나열. 개수 = descAmt 슬라이더 연동.
    // 칩 = 배경+글자 박스라 export가 일반 도형+텍스트로 그대로 내보냄(별도 매핑 불필요).
    const kwFs = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 1.05 * (S.kwScale || 1));
    fsDesc = Math.min(fsDesc, kwFs * 0.82);
    const nItems = Math.max(2, Math.min(6, descAmt));
    const a = S.accent;
    // v15.4 1-7: 균일 폭(uniform=카드 폭 꽉·세로 스택) + 끝단 둥글기(0=각 · 1=pill).
    const uniform = S.tagUniform === 'uniform';
    const rad = Math.round(clamp(S.tagRound == null ? 1 : +S.tagRound, 0, 1) * fsDesc * 2.06);
    const base = `padding:${Math.round(fsDesc * 0.28)}px ${Math.round(fsDesc * 0.7)}px;border-radius:${rad}px;background:${tint(a, 0.86)};border:1px solid ${tint(a, 0.58)};color:${tint(a, -0.38)};font-weight:600;font-size:${fsDesc.toFixed(1)}px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:clip;box-sizing:border-box`;
    const chips = bulletItems(i, nItems).map(t => uniform
      ? `<span style="display:flex;align-items:center;justify-content:center;width:100%;${base}">${t}</span>`
      : `<span style="flex:0 0 auto;max-width:100%;display:inline-flex;align-items:center;${base}">${t}</span>`).join('');
    const jc = al === 'center' ? 'center' : al === 'right' ? 'flex-end' : 'flex-start';
    return `${dv}<div class="desc" data-el="desc" style="flex:0 0 auto;display:flex;flex-direction:${uniform ? 'column' : 'row'};flex-wrap:wrap;gap:${Math.round(fsDesc * 0.4)}px;justify-content:${jc};align-items:${uniform ? 'stretch' : 'flex-start'};margin-top:${mtb}px;overflow:hidden;${descMove}">${chips}</div>`;
  }
  // text(기본): 한 줄 설명문, 기본 3줄 클램프. 한국어 평균 자폭 ≈ fsDesc × 0.85, 카드 패딩 28px 제외.
  //   forced.descLines: 좁은 구역(타임라인 등)에서 줄 수를 줄여 카드 높이를 낮춘다(말줄임 아님, 줄 수 축소).
  const descLines = Math.max(1, Math.min(3, forced.descLines || 3));
  const maxChars = Math.max(20, Math.floor((Math.max(40, cellW - 28) / (fsDesc * 0.85)) * descLines));
  return `${dv}<div class="desc" data-el="desc" style="flex:0 0 auto;${boxW(S.descW, al)}font-size:${fsDesc.toFixed(1)}px;color:${dc};font-weight:${descWeightV()};line-height:${clamp(+S.descLh || 1.45, 0.85, 2).toFixed(2)};text-align:${al};margin-top:${mtb}px;display:-webkit-box;-webkit-line-clamp:${descLines};-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;${descMove}">${desc(descAmt, S.cat, maxChars)}</div>`;
}

// 독립 번호 행(block, l/c/r 좌우정렬). 배지 크기는 cardNumScale(키워드와 독립). mb=비세로칸(txt)에서 키워드와의 간격 방향('top'|'bottom'), stack 안이면 null(gap이 담당).
function numRowUnit(num, cellW, cellH, i, mb) {
  const numFs = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 1.05 * (S.cardNumScale || 1));
  const nn = String(i + 1).padStart(2, '0');
  const jcN = num.pos === 'l' ? 'flex-start' : num.pos === 'c' ? 'center' : 'flex-end';
  const m = mb ? `;margin-${mb}:7px` : '';
  const badge = `<span data-el="num" data-scale-key="cardNumScale" style="display:inline-flex;flex:0 0 auto">${mkBadge(num, numFs, 'block', nn)}</span>`; // data-el=선택/스왑 타깃(flex 압축 차단)
  return `<div class="numrow" style="flex:0 0 auto;width:100%;display:flex;justify-content:${jcN}${m}">${badge}</div>`;
}

// 비세로칸(가로·mid·plain·bare)용 텍스트 블록. 미디어가 옆/없는 칸. 세로칸(미디어 위)은 stackCell이 담당.
function txt(i, tc, dc, base, cellW, cellH, va = 'flex-start', noKw = false, num = null, forced = {}) {
  const al = S.textAlign;
  const npos = num ? (num.pos || 'inline') : 'none';
  // noKw: 헤더블록 모드 — 키워드는 상단 띠로 옮겨져 본문엔 설명만.
  const descOnly = S.textMode === 'desc';
  let h = (noKw || !showKw()) ? '' : kwUnit(i, tc, cellW, cellH, num); // desc(설명만)=키워드 숨김
  if (showDesc()) h += descUnit(i, dc, cellW, cellH, !noKw && !descOnly, forced); // desc-only는 구분선 없이 설명만
  // 독립 번호 행(l/c/r 좌우정렬): 키워드 위 고정. 세로위치는 stackCell이면 stackOrder가 담당.
  if (num && npos !== 'inline' && npos !== 'none' && !noKw && showKw()) { // desc-only=번호도 숨김
    h = numRowUnit(num, cellW, cellH, i, 'bottom') + h;
  }
  const ai = al === 'center' ? 'center' : al === 'right' ? 'flex-end' : 'flex-start';
  return `<div class="celltext" style="flex:1 1 auto;min-width:0;min-height:0;width:100%;display:flex;flex-direction:column;justify-content:${va};align-items:${ai};overflow:hidden">${h}</div>`;
}

// 세로칸(미디어 위 — photo filly, icon tc/cc/tl/tr): 번호·미디어·키워드를 stackOrder대로 쌓고 desc는 늘 맨 아래.
//   gap 단일값 → 요소 사이 균등(요구3). inline 번호는 kwUnit이 키워드 세트로 동반(stackOrder의 'num' 항목 건너뜀).
//   각 조각 width:100% + 자체 정렬(text-align/justify) → align-items:stretch로 미디어·글자 정렬 독립.
function stackCell(i, tc, dc, cellW, cellH, num, mediaHtml, gap, justify = 'flex-start', forced = {}) {
  const order = Array.isArray(S.stackOrder) ? S.stackOrder : ['num', 'media', 'kw'];
  const inlineNum = num && (num.pos || 'inline') === 'inline';
  const d = descUnit(i, dc, cellW, cellH, false, forced);
  const hasDescInOrder = order.includes('desc');           // A-4: 배열에 'desc' 있으면 그 위치에 렌더
  const kwDivider = () => (S.divider && S.divider !== 'off' && showKw()) ? dividerLine(0) : ''; // 키워드↔설명 구분선
  const parts = [];
  order.forEach((k, idx) => {
    if (k === 'num') { if (num && !inlineNum && showKw()) parts.push(numRowUnit(num, cellW, cellH, i, null)); } // desc-only=번호 숨김
    else if (k === 'media') { if (mediaHtml) parts.push(mediaHtml); }
    else if (k === 'kw' && showKw()) {
      parts.push(kwUnit(i, tc, cellW, cellH, inlineNum ? num : null)); // desc-only=키워드 숨김
      // 구분선 = desc가 키워드 바로 뒤일 때만(자연스러운 위계 유지).
      if (d && hasDescInOrder && order[idx + 1] === 'desc') { const dl = kwDivider(); if (dl) parts.push(dl); }
    }
    else if (k === 'desc') { if (d) parts.push(d); } // A-4: order 위치에 desc 편입
  });
  // 하위호환: stackOrder에 'desc' 없으면 기존처럼 최하단 고정(+키워드 바로 뒤 구분선).
  if (d && !hasDescInOrder) {
    const dl = kwDivider(); if (dl) parts.push(dl); // 세로스택 키워드↔설명 구분선(desc-only는 키워드 없어 생략)
    parts.push(d);
  }
  return `<div class="celltext cellstack" style="flex:1 1 auto;display:flex;flex-direction:column;align-items:stretch;justify-content:${justify};gap:${gap}px;width:100%;height:100%;min-height:0;overflow:hidden">${parts.join('')}</div>`;
}

// 아이콘·사진 모서리 둥글기 — 카드(cardRound)와 독립된 별도 슬라이더(S.mediaRound).
function mediaRound() { return Math.max(0, Math.min(2, S.mediaRound == null ? 1 : +S.mediaRound)); }

// stretch=true(인라인 ml·mr): width/height 고정 대신 align-self:stretch+aspect-ratio:1 →
//   아이콘 높이가 옆 글자블록 높이를 그대로 따라가고 폭은 정사각으로 자동(번호 배지 inline 방식과 동일).
// i = 칸 인덱스(2-C 개별 교체 조회 키). iconOverride(i) 있으면 tabler 글리프 대신 인라인 SVG를 그린다.
//   SVG는 sanitize에서 fill/stroke=currentColor·width/height=100% 강제 → 컨테이너 color(icCol)로 색 일치, 박스 꽉 채움.
function iconChip(i, ic, sz, stretch = false, onFilled = false) {
  const a = S.accent;
  const shape = S.iconShape || 'square';          // square(각배경) | circle(원배경) | bare(도형off)
  // 기본(각/원 배경) = 진한 accent 배경 + 흰(대비) 아이콘. v15.4 1-8b: 강조(filled) 카드 위에선 반전 — 흰 도형 + 포인트색 아이콘.
  const bg = shape === 'bare' ? 'transparent' : (onFilled ? onColor(a) : a);
  const icCol = shape === 'bare' ? (onFilled ? a : tint(a, -0.15)) : (onFilled ? a : onColor(a));
  const ov = iconOverride(i);
  // 사용자 교체 아이콘: 글리프 <i> 자리에 인라인 SVG(data-usericon). 크기는 부모 flex가 잡고, color=currentColor 소스.
  const glyph = (gszCss) => ov
    ? `<span data-usericon style="display:flex;align-items:center;justify-content:center;width:${gszCss};height:${gszCss};color:${icCol}">${ov}</span>`
    : null;
  if (stretch) {
    // 인라인(ml·mr): 박스=옆 글자블록 높이(align-self:stretch). container-type:size로 글리프·둥글기를
    //   '박스 높이'에 종속(cqh·%) → 크기 슬라이더(sz=iconScale) 무관(A안), 글리프가 박스를 부풀리지 않음, 둥글기 안정.
    const r = shape === 'circle' ? '50%' : shape === 'bare' ? '0' : `${Math.round(28 * mediaRound())}%`;
    const gsz = shape === 'bare' ? 68 : 50; // 박스 높이(cqh) 대비 글리프 %
    const inner = glyph(gsz + 'cqh') || `<i class="ti ${ic}" style="font-size:${gsz}cqh;color:${icCol};line-height:1"></i>`;
    return `<div class="cellmedia" data-shape="${shape}" data-el="icon" data-idx="${i}" style="align-self:stretch;aspect-ratio:1;flex:0 0 auto;container-type:size;border-radius:${r};background:${bg};display:flex;align-items:center;justify-content:center;overflow:hidden">${inner}</div>`;
  }
  const r = shape === 'circle' ? '50%' : shape === 'bare' ? '0' : `${Math.round(sz * 0.28 * mediaRound())}px`;
  const isz = Math.round(sz * (shape === 'bare' ? 0.68 : 0.5)); // 도형 없으면 아이콘 키움(빈배경 보정)
  const inner = glyph(isz + 'px') || `<i class="ti ${ic}" style="font-size:${isz}px;color:${icCol}"></i>`;
  // bare도 width/height 고정 + flex center → 아이콘이 칸 안에서 가로·세로 중앙.
  return `<div class="cellmedia" data-shape="${shape}" data-el="icon" data-idx="${i}" style="width:${sz}px;height:${sz}px;border-radius:${r};background:${bg};display:flex;align-items:center;justify-content:center;flex:0 0 auto">${inner}</div>`;
}

// D1/G1 사진 자르기-채우기: S.user[`photocrop:${i}`]="x,y,sx,sy[,fx,fy,fw,fh]".
//   x,y = 셀기준 정규화 팬 ∈[-1,1] / sx,sy = 축별 줌 ∈[1,3](비등방) /
//   fx,fy,fw,fh = 프레임 rect(셀 정규화 0~1, 좌상단+크기) — 보이는 창을 셀 안 부분영역으로 축소.
//   photoBox가 읽어 프레임 div로 클립 + <img> transform:scale(sx,sy)translate()로 반영.
//   화면·PPT export(computed transform + 프레임 rect)가 같은 크롭.
//   ★하위호환: 기존 3필드 "x,y,s"는 sx=sy=s·프레임 없음으로 파싱. photo:i(데이터)와 독립 키.
export function photoCropOf(i) {
  const raw = S.user['photocrop:' + i];
  if (!raw || typeof raw !== 'string') return null;
  const p = raw.split(',').map(Number);
  if ((p.length !== 3 && p.length !== 4 && p.length !== 8) || p.some(n => !isFinite(n))) return null;
  const clampP = (v) => Math.max(-1, Math.min(1, v)), clampS = (v) => Math.max(1, Math.min(3, v));
  const x = clampP(p[0]), y = clampP(p[1]);
  let sx, sy;
  if (p.length === 3) { sx = clampS(p[2]); sy = sx; }          // 하위호환: 등방 s
  else { sx = clampS(p[2]); sy = clampS(p[3]); }               // 4·8필드: 비등방
  let frame = null;
  if (p.length === 8) {
    // 프레임 rect(셀 정규화). 유효범위로 클램프하고 최소 크기 보장.
    const fw = Math.max(0.1, Math.min(1, p[6])), fh = Math.max(0.1, Math.min(1, p[7]));
    const fx = Math.max(0, Math.min(1 - fw, p[4])), fy = Math.max(0, Math.min(1 - fh, p[5]));
    const isFull = fx <= 0.001 && fy <= 0.001 && fw >= 0.999 && fh >= 0.999;
    if (!isFull) frame = { fx, fy, fw, fh };
  }
  if (x === 0 && y === 0 && sx === 1 && sy === 1 && !frame) return null;
  return { x, y, sx, sy, frame };
}
// 크롭 → <img> 인라인 스타일 조각. 줌(scale)이 셀을 넘어 채운 만큼을 팬(translate %)으로 이동.
//   translate 한계 = 넘친 절반((s-1)/2*100%)에 팬 비율을 곱함 → 항상 셀이 사진으로 덮인 채(빈틈 없음) 이동.
//   비등방: 축별 sx,sy로 scale·translate 한계를 따로 계산.
function cropStyle(c) {
  if (!c) return '';
  const limX = (c.sx - 1) / 2 * 100, limY = (c.sy - 1) / 2 * 100;
  const tx = (c.x * limX).toFixed(2), ty = (c.y * limY).toFixed(2);
  return `transform:scale(${c.sx},${c.sy}) translate(${tx}%,${ty}%);transform-origin:center center;`;
}
// 프레임 rect → 셀 내부에서 사진이 차지하는 부분영역(%). frame 없으면 inset:0(현행 동일).
//   프레임 div가 overflow:hidden 클립 컨테이너 = "보이는 창". 그 안에서 img가 object-fit+transform.
function frameStyle(c) {
  if (!c || !c.frame) return 'position:absolute;inset:0;overflow:hidden;';
  const f = c.frame;
  return `position:absolute;left:${(f.fx * 100).toFixed(3)}%;top:${(f.fy * 100).toFixed(3)}%;`
    + `width:${(f.fw * 100).toFixed(3)}%;height:${(f.fh * 100).toFixed(3)}%;overflow:hidden;`;
}
// i = 칸 인덱스. photoOverride(i) 있으면 회색 placeholder 대신 사용자 사진(<img data-userphoto>)을 object-fit:cover로.
// export: 골격 레벨 사진 배경(비교 quad #32 등)이 카드 밖에서 재사용. 원칙①(칸=card)과 무관한 배경 레이어 전용.
export function photoBox(i, styleExtra) {
  const a = S.accent;
  const ov = photoOverride(i);
  const rad = (7 * mediaRound()).toFixed(1);
  const c = photoCropOf(i);
  const cs = cropStyle(c);              // data-userphoto에 얹는 크롭 transform(없으면 '')
  let inner;
  if (ov) {
    const img = `<img data-userphoto data-ci="${i}" src="${ov}" style="width:100%;height:100%;object-fit:cover;border-radius:${rad}px;${cs}">`;
    // 프레임 있으면 클립 div(data-photo-frame)로 감싸 부분영역만 보이게. 없으면 현행처럼 img 직접(무래핑).
    inner = c && c.frame
      ? `<div data-photo-frame style="${frameStyle(c)}border-radius:${rad}px">${img}</div>`
      : img;
  } else {
    inner = `<i class="ti ti-photo" style="font-size:22px;color:#fff;opacity:.85"></i>`;
  }
  return `<div data-el="photo" data-photo-i="${i}" style="position:relative;border-radius:${rad}px;background:${tint(a, 0.5)};display:flex;align-items:center;justify-content:center;flex:0 0 auto;overflow:hidden;${styleExtra}">${inner}</div>`;
}
// 사진 비율(C3): auto면 호출부 기본, 아니면 종횡비 고정. 반환 = 높이/폭 비율(세로÷가로).
function photoAspect() {
  return { wide: 9 / 16, square: 1, tall: 4 / 3 }[S.photoRatio] || null;
}

// ── v10.2 동그라미(원형) 칸 — cellShape:circle 3단 구조: [위 라벨]-[원]-[아래 키워드·설명]. ──
//   원칙① 유지: 같은 card 부품의 표시 모드일 뿐(형태별 새 칸 X). 원 = 노드(단일 콘텐츠), 설명은 원 밖 외부 텍스트.
//   콘텐츠 4종(C3): 키워드 in 원 / 아이콘 / 사진 꽉채움 / 큰 숫자. 키워드가 원 안이면 아래는 설명만.
//   PPT export: 원 div = border-radius:50% → export.js가 네이티브 ellipse로(글리프·곡선 path 금지 규칙 준수).
// 원 스타일(C2·R3): 테두리색·굵기·채움을 반환. mul<1(비강조 변주)이면 varFill 적용.
//   R2(작업3): circleMix 로테이션 삭제 — 한 화면 단일 스타일. 크기변주 강조 원만 채움(F3 "중간은 채워져야").
function circleShapeStyle(a, oc, emph, i = 0) {
  let style;
  if (emph && S.circleVar && S.circleVar !== 'even') {
    style = 'fill';                                      // 크기변주 강조 원 = 포인트채움 기본(강조 문법)
  } else {
    style = emph ? (S.circleStyle || 'line') : (S.circleVarFill === 'same' ? (S.circleStyle || 'line') : S.circleVarFill);
  }
  // 채움(fill/gray) 선택 시 테두리 자동 제거(C2 PPT 관례). 회색 채움은 더 연하게(R3).
  //   pointFill=포인트색 진한 채움(위 글자 대비색) / lightFill=흰·연틴트·연회색(위 글자 #000).
  if (style === 'fill') return { bg: a, bd: 'transparent', bw: 0, ink: oc, pointFill: true };
  if (style === 'gray') return { bg: '#f0f1f3', bd: 'transparent', bw: 0, ink: '#000', pointFill: false };
  if (style === 'tint') return { bg: tint(a, 0.86), bd: 'transparent', bw: 0, ink: '#000', pointFill: false };
  // line(테두리): 굵기 슬라이더(pt→px ≈ ×4/3). 기본 1.0pt.
  const bw = Math.max(0.25, Math.min(3, +S.circleBorderW || 1)) * (4 / 3);
  return { bg: '#fff', bd: a, bw, ink: '#000', pointFill: false };
}
// 항목 박스 켜짐 여부(≠off) — 'off'도 truthy라 문자열로 판정(브레이킹 체인지 가드).
function cellBoxOn() { return S.cellBox && S.cellBox !== 'off'; }
// 박스 표면 스타일 — circleShapeStyle 미러. line/tint/gray는 밝은 표면(잉크 #000), fill은 포인트 채움(잉크 #fff).
//   {bg, bd, bw} 반환. round·H는 호출부가 기존 채널로 별도 처리.
function cellBoxStyle(a) {
  const st = S.cellBox;
  if (st === 'fill') return { bg: a, bd: 'transparent', bw: 0 };
  if (st === 'tint') return { bg: tint(a, 0.86), bd: 'transparent', bw: 0 };
  if (st === 'gray') return { bg: '#f0f1f3', bd: 'transparent', bw: 0 };
  return { bg: '#fff', bd: a, bw: 1 };   // line: 흰 배경 + accent 테두리 1px
}
// 박스 표면 위 잉크 — fill(포인트채움)이면 대비색 #fff, 그 외(line/tint/gray) #000.
function cellBoxInk() { return S.cellBox === 'fill' ? '#fff' : '#000'; }
// 원형 칸 텍스트 잉크 — 박스 있으면(≠off) 박스 표면 색에 따른 잉크. off면 기존 baseInk/baseDescInk 유지.
//   baseInk 자체는 안 건드림(전역 의미 유지).
function circleInk() { return cellBoxOn() ? cellBoxInk() : baseInk(); }
function circleDescInk() { return cellBoxOn() ? cellBoxInk() : baseDescInk(); }
// 위 라벨(C1·R2·P2-6): STEP 01 영문 / 1단계 국문 / 번호(숫자만) / 없음.
function circleLabelHtml(i, a, fs) {
  const mode = S.circleLabel || 'none';
  if (mode === 'none') return '';
  const txt = mode === 'stepEn' ? `STEP ${String(i + 1).padStart(2, '0')}`
    : mode === 'num' ? `${i + 1}`                        // 숫자만(P2-6 "위에 번호 추가")
    : `${i + 1}단계`;
  // v15.4 2A: 위 라벨 크기 = circleLabelScale(클릭 선택→코너 드래그로 조절). 하한 11px(R3).
  const lfs = Math.max(FZ_MIN, fs * 0.72 * clamp(+S.circleLabelScale || 1, 0.6, 2));
  const lc = circleInk() === '#fff' ? '#fff' : '#000';   // fill 프레임 위 라벨은 흰색(bare 텍스트) · 그 외 쌩검정(2026-07-04 확정, 대비 보장)
  const labelMove = (+S.circleLabelShiftY || 0) ? `transform:translateY(${Math.round(+S.circleLabelShiftY)}px);` : '';
  const lw = +S.labelWeight || 800;   // 라벨 굵기(우클릭 조절, Montserrat 정굵기). 영문=Montserrat, 국문은 var(--font) 폴백.
  return `<div class="cardlabel" data-el="label" style="flex:0 0 auto;font-family:'Montserrat',var(--font);font-weight:${lw};font-size:${lfs.toFixed(1)}px;color:${lc};letter-spacing:.02em;line-height:1.1;text-align:center;white-space:nowrap;${labelMove}">${txt}</div>`;
}
// 원 하나 그린다(직경 d, 콘텐츠 = 키워드/아이콘/사진/숫자 1개). container-type로 내부를 직경에 종속.
//   forceNum=true(원+카드 결합)면 콘텐츠를 순번 큰 숫자로 강제(카드에 키워드가 따로 있어 원엔 번호만).
function circleDisc(i, a, d, emph, forceNum = false) {
  const sh = circleShapeStyle(a, onColor(a), emph, i);
  const border = sh.bw > 0 ? `border:${sh.bw.toFixed(2)}px solid ${sh.bd};` : 'border:0;';
  // A-3: 배경면 모양만 원(50%)↔네모(0%) 사이 슬라이더. circleRound 미정의=1(완전 원) 폴백.
  //   ★콘텐츠 불변(design-corrections #12): border-radius(배경면 모양)만 바꾼다 — 직경 d·container-type·폰트 cqmin 불변.
  const cRound = clamp(S.circleRound == null ? 1 : +S.circleRound, 0, 1);
  const cRad = (cRound * 50).toFixed(2) + '%';
  // R6(작업4): 원 안 키워드·아이콘 크기는 기존 resize 채널(kwScale·iconScale)로 조절 — 클릭 선택→코너 드래그와 통일.
  const kwMul = Math.max(0.6, Math.min(2, +S.kwScale || 1));
  const icMul = Math.max(0.5, Math.min(1.6, +S.iconScale || 1));
  let inner;
  // 폰트 = 직경 종속(cqmin)이되 룰북 하한 11px(R3) 보장 → max(11px, Ncqmin). 작은 원도 글자 안 깨짐.
  if (S.circleNum || forceNum) {
    // 큰 숫자(bignum): 색=포인트 잉크(R4). 포인트채움 원 위는 대비색(흰/검). 밝은 액센트(라임)는 accentInk가 충분히 어둡게(대비≥3).
    //   결합형(forceNum)은 원이 작아 번호 폰트 축소(P2-8: 46→38cqmin).
    const col = sh.pointFill ? sh.ink : accentInk(a);
    const mode = S.circleNumMark || 'num';
    const txt = mode === 'step' ? `S${i + 1}`
      : mode === 'check' ? '✓'
      : mode === 'initial' ? keyword(i, 1, S.cat).trim().charAt(0).toUpperCase()
      : mode === 'none' ? ''
      : String(i + 1);
    const nf = mode === 'step' ? (forceNum ? 31 : 36) : mode === 'check' ? (forceNum ? 44 : 52) : forceNum ? 38 : 46;
    inner = txt
      ? `<span data-el="stat" contenteditable="true" style="font-weight:800;font-size:max(18px,${nf}cqmin);color:${col};line-height:1;letter-spacing:-.02em">${txt}</span>`
      : '';
  } else if (S.cell === 'photo') {
    // 사진 꽉채움: 원 안을 사진으로. 원 div가 border-radius+overflow:hidden이라 사진이 원/네모로 잘린다(circleRound 추종).
    inner = photoBox(i, `width:100%;height:100%;border-radius:${cRad}`);
  } else if (S.cell === 'icon') {
    const col = sh.pointFill ? sh.ink : tint(a, -0.05);
    const ov = iconOverride(i);
    const isz = (46 * icMul).toFixed(1);
    inner = ov
      ? `<span data-el="icon" data-usericon style="display:flex;align-items:center;justify-content:center;width:${isz}cqmin;height:${isz}cqmin;color:${col}">${ov}</span>`
      : `<i class="ti ${icon(i)}" data-el="icon" style="font-size:max(16px,${isz}cqmin);color:${col};line-height:1"></i>`;
  } else if (S.textMode === 'desc' || textNone()) {
    // desc(설명만): 원 안 키워드 제거 → 빈 원 대신 순번(원은 콘텐츠 1개 담는 도형 — 순서 유지, 빈노드 방지).
    const col = sh.pointFill ? sh.ink : accentInk(a);
    inner = `<span data-el="stat" style="font-weight:800;font-size:max(16px,40cqmin);color:${col};line-height:1;letter-spacing:-.02em">${i + 1}</span>`;
  } else {
    // 키워드 in 원. 포인트채움이면 대비색, 아니면 #000(전역1 쌩검정). 하한 11px.
    //   R6(작업4): 원 안 키워드 base 20→15cqmin 축소("키워드 너무 큼" 교정). kwScale로 클릭 크기조절.
    const col = sh.ink;
    const kf = (15 * kwMul).toFixed(1);
    inner = `<span class="kw" data-el="kw" style="font-weight:${kwWeightV()};font-size:max(11px,${kf}cqmin);color:${col};line-height:1.15;text-align:center;padding:0 10cqmin;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${keyword(i, S.kwAmt, S.cat)}</span>`;
  }
  // R6(작업4): disc에 data-el="disc" → resize.js가 원 테두리 클릭 시 선택·코너 드래그로 circleScale 조절.
  return `<div data-node data-el="disc" class="circledisc" style="position:relative;flex:0 0 auto;width:${d}px;height:${d}px;border-radius:${cRad};background:${sh.bg};${border}box-sizing:border-box;container-type:size;display:flex;align-items:center;justify-content:center;overflow:hidden">${inner}</div>`;
}
// 원 밖 텍스트 조각(잔잔바리) — 키워드/설명을 circleStack 순서로 개별 배치할 수 있게 조각 단위로 반환.
//   위치(원 위/아래)는 circleCell이 circleStack로 결정. mt=선행 여백(조각 사이 gapKD, 그룹 첫 조각은 0).
//   efs=키워드 폰트(circleCellFs, kwScale 반영). 설명 폰트=efs×0.78×descScale(R6 resize 채널). data-el 유지(드래그·선택 타깃).
function circleKwPiece(i, a, efs, mt = 0) {
  const kwInCircle = !S.circleNum && S.cell === 'text';   // 키워드가 원 안 → 원 밖 kw 없음
  if (kwInCircle || !showKw()) return '';                 // desc(설명만)=원 밖 키워드도 숨김
  return `<div class="kw" data-el="kw" style="flex:0 0 auto;margin-top:${mt}px;${boxW(S.kwW, 'center')}font-weight:${kwWeightV()};font-size:${efs.toFixed(1)}px;color:${circleInk()};line-height:1.2;text-align:center;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${keyword(i, S.kwAmt, S.cat)}</div>`;
}
function circleDescPiece(i, a, efs, mt = 0) {
  if (!showDesc()) return '';
  const dfs = Math.max(FZ_MIN, efs * 0.78 * (S.descScale || 1));   // R6: 설명 크기는 descScale 채널만
  return `<div class="desc" data-el="desc" style="flex:0 0 auto;margin-top:${mt}px;${boxW(S.descW, 'center')}font-size:${dfs.toFixed(1)}px;color:${circleDescInk()};line-height:1.35;text-align:center;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${desc(S.descAmt, S.cat)}</div>`;
}
// 원형 칸 전체(3단·P2-1 결정론 구조). layout이 circle:true + circleD(직경)·emph(강조 여부) 전달.
//   구조: [고정높이 topH 위구역(라벨·위키워드, 하단정렬)] - [원 disc] - [flex 아래(키워드·설명, 위정렬)].
//   위구역 높이 = circleTopH(fs)(레이아웃과 동일 계산) → 원 윗변 = topH, 원중심 = topH+d/2(레이아웃이 재사용).
//   justify-center 폐지: 블록을 위정렬로 쌓고, 셀 남는 세로공간은 계산된 상단 패딩으로 중앙정렬(결정론).
// 원형 셀 키워드 기본 폰트 — 레이아웃이 circleTopH(fs) 호출에 쓴다(card와 동일 계산).
//   R6(작업4): 원 밖 키워드 base 1.02→0.9 하향("키워드 너무 큼" 교정). 추가 조절은 kwScale(클릭 크기조절).
export function circleCellFs(cellW, cellH) {
  return Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 0.9 * (S.kwScale || 1));
}
// 아래(원 밖) 텍스트가 있는가 — circleCell padTop 분기와 레이아웃 discCy가 공유(단일 소스).
// 이름은 '아래 텍스트'지만 실제 용도 = 원 밖 텍스트 유무로 상단정렬(padTop=0)을 결정한다.
//   above/below 어느 쪽이든 원 밖 텍스트가 있으면 상단정렬(원이 세로중앙으로 떠 다음 행 침범하는 것 방지).
function circleHasBelowText() {
  const kwInCircle = !S.circleNum && S.cell === 'text';
  const hasKw = !kwInCircle && showKw();   // 원 밖 키워드(desc-only 제외)
  const hasDesc = showDesc();
  return hasKw || hasDesc;
}
// 항목 박스(cellBox) 기하 — 원형 칸을 흰 카드로 감쌀 때의 셀 내 오프셋·유효 높이(단일 소스).
//   circleDiscCy(장식 좌표)와 circleCell(렌더)이 똑같이 써서 원 실좌표 = alignCy가 되게 한다.
//   off면 {on:false, boxTop:0, boxPad:0, innerH:cellH} → 기존 픽셀 회귀 0.
export const CELL_BOX_PAD = 12;       // 박스 내부 좌우·하 패딩 px(원·텍스트가 카드 안에 여유 있게 수납)
export const CELL_BOX_PAD_TOP = 12;   // 박스 상단 패딩 px — v15.9 사용자 교정: "위와 STEP01 간격 줄여라" → 좌우와 동일(20→12)
function cellBoxGeom(cellH) {
  if (!S.cellBox || S.cellBox === 'off') return { on: false, boxPad: 0, boxPadTop: 0, innerH: cellH };
  // innerH는 cellBoxH와 무관 — 배경면(박스 높이)만 줄고 콘텐츠 영역은 셀 전체 기준 고정(리스케일 차단의 1축).
  const innerH = Math.max(40, cellH - CELL_BOX_PAD_TOP - CELL_BOX_PAD);   // 박스 콘텐츠 영역 높이(상단 패딩 별도)
  return { on: true, boxPad: CELL_BOX_PAD, boxPadTop: CELL_BOX_PAD_TOP, innerH };
}
// 박스 배경면 유효 높이 — cellBoxH로 줄이되 콘텐츠 하한에서 클램프.
//   콘텐츠 하한 클램프 = fit 연쇄 차단: 박스 div(data-node)가 콘텐츠보다 짧아지면 fit.js가 텍스트를 노드 rect
//   밖으로 판정(기하 비교·overflow CSS 무관)해 폰트 축소가 연쇄된다. 하한을 콘텐츠 바닥+패딩에 걸어 항상 텍스트가 안에 있게 한다.
function cellBoxHeff(fs, d, cellH) {
  const contentMin = CELL_BOX_PAD_TOP + circleTopH(fs) + d + circleBelowReserve(fs) + CELL_BOX_PAD;
  const h = clamp(+S.cellBoxH == null ? 1 : +S.cellBoxH, 0.3, 1);
  return Math.max(Math.round(cellH * h), Math.min(cellH, contentMin));
}
// 원 세로중심(셀 상단 기준) — circleCell padTop 로직과 동일 계산(단일 소스). 레이아웃 연결선·구분자·배지 y.
//   아래 텍스트가 있으면 위정렬(padTop=0, 아래에 최대 공간) → discCy = topH + d/2.
//   없으면 [위구역+원] 코어를 셀 세로중앙(padTop 계산).
//   cellBox on이면 유효 셀 높이가 innerH로 줄고 박스 상단 오프셋(boxTop+boxPadTop)이 생긴다 — 여기 한 곳에 보정해
//   장식(구분자·연결선·배지)이 원 실좌표를 그대로 따라오게 한다(근사 오프셋 금지).
export function circleDiscCy(cellW, cellH, d) {
  const fs = circleCellFs(cellW, cellH);
  const topH = circleTopH(fs);
  const bx = cellBoxGeom(cellH);
  // 콘텐츠는 콘텐츠 영역(innerH·셀 전체 기준) 안에서 배치 — cellBoxH와 독립(리스케일 차단의 좌표 축).
  const effH = bx.innerH;                                     // 콘텐츠 좌표 기준 높이(off면 cellH, on이면 cellH-패딩 — cellBoxH 무관)
  // anchor top: 위 텍스트가 없어도 위정렬(padTop=0) — 박스 위고정인데 콘텐츠가 세로중앙에 떠 상단 여백이 커지는 버그 방지.
  const padTop = circleHasBelowText() ? 0
    : (bx.on && S.cellBoxAnchor === 'top') ? 0
    : Math.max(0, Math.round((effH - (topH + d)) / 2));
  // 박스 배경면 유효 높이·앵커 상단 오프셋: anchor top→0(위 고정) / center→(cellH-boxHeff)/2. cellBoxH는 이 boxTop에만 영향(콘텐츠 좌표 불변).
  const boxHeff = bx.on ? cellBoxHeff(fs, d, cellH) : cellH;
  const boxTop = bx.on ? (S.cellBoxAnchor === 'top' ? 0 : Math.round((cellH - boxHeff) / 2)) : 0;
  // v15.4 2-3(B): 원 세로 오프셋. discCy가 원·연결선·구분자·배지의 단일 소스라, 여기 한 곳만 반영하면 전부 동반 이동.
  //   범위: 위=원래 위 여백(padTop)까지만(위라벨 침범·정합 깨짐 방지) / 아래: 원 60% 남는 선까지.
  // 박스 on(v15.9): 위 이동 = 박스 "안" 여백(padTop+상단패딩)까지만 — 콘텐츠가 박스를 뚫고 나가 박스가
  //   통째로 위로 밀리던 결함(사용자 3번 사진) 방지. off면 기존(원이 위로 40%까지).
  const upLim = bx.on ? (padTop + bx.boxPadTop) : (padTop + d * 0.4);
  const shiftY = Math.round(clamp(+S.circleShiftY || 0, -upLim, Math.max(0, effH - padTop - topH - d * 0.6)));
  // 박스 상단 오프셋(boxTop+boxPadTop)을 더해 셀 상단 기준 실좌표로 환산(off면 0 가산).
  //   anchor top: boxTop=0 → padTop·topH만으로 discCy 결정 → cellBoxH와 완전 독립(핵심 검증점).
  const discBase = boxTop + bx.boxPadTop + padTop + topH + d / 2 + shiftY;
  // disc 위에 텍스트 조각이 있을 때(원이 배열 첫 항목이 아님): 촘촘한 셀(n7·n8)+박스에서 위 블록이 커 원이
  //   셀 아래로 삐지면 원=data-node라 겹침 게이트에 걸린다. 원을 콘텐츠 바닥에 고정하고 넘치는 위 블록은 위에서
  //   클립(overflow:hidden). disc가 마지막(아래에도 요소)이든 disc가 위로 몰리든 셀 밖으로 안 삐지게 하는 일반형.
  //   disc가 첫 항목(위에 텍스트 없음)이면 아래 텍스트는 비-노드로 흘려보내므로 clamp 불필요(위정렬 그대로).
  const hasAbove = circleStackResolved().indexOf('disc') > 0;
  if (hasAbove) {
    const contentBottom = bx.on ? (boxTop + boxHeff - CELL_BOX_PAD) : (cellH - 6);
    return Math.min(discBase, contentBottom - d / 2);
  }
  return discBase;
}
function circleCell(i, a, cellW, cellH, circleD, emph, extra, alignCy) {
  const fs = circleCellFs(cellW, cellH);
  const efs = Math.max(FZ_MIN, fs);   // 원 밖 키워드 폰트(circleCellFs가 이미 kwScale 반영·R6)
  const topH = circleTopH(fs);
  // circleStack 순서 기하 — disc 위(above)/아래(below) 텍스트 조각 그룹·간격을 circlelib과 단일 소스로 공유.
  const geom = circleOutGeom(efs);
  const hasOutside = geom.above.length > 0 || geom.below.length > 0;   // 원 밖 텍스트 유무(위정렬 판정)
  // 그룹(above/below) 조각들을 .celltext로 감싼다(fit.js 폰트 통일 대상 유지). 조각 사이 간격 = gapKD.
  const buildCelltext = els => {
    let h = '';
    els.forEach((el, idx) => {
      const mt = idx === 0 ? 0 : geom.gapKD;
      h += el === 'kw' ? circleKwPiece(i, a, efs, mt) : circleDescPiece(i, a, efs, mt);
    });
    return `<div class="celltext" style="flex:0 1 auto;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;overflow:hidden">${h}</div>`;
  };
  // 위구역: 고정 높이 topH, 내용(라벨→above 조각그룹)을 하단정렬 → 원 윗변이 정확히 topH에 놓임.
  //   padding-bottom = discTextGap(원↔위블록 여백). above 없으면 라벨만·원 여백 0.
  let topInner = '';
  const label = circleLabelHtml(i, a, efs);
  if (label) topInner += label;
  if (geom.above.length) topInner += `<div style="flex:0 0 auto;width:100%;margin-top:${label ? Math.round(geom.gapCT * 0.5) : 0}px">${buildCelltext(geom.above.map(x => x.el))}</div>`;
  const topWrap = topH > 0
    ? `<div style="flex:0 0 ${topH}px;height:${topH}px;width:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:${geom.above.length ? geom.discTextGap : 0}px;box-sizing:border-box;overflow:hidden">${topInner}</div>`
    : '';
  const disc = circleDisc(i, a, circleD, emph);
  // 아래 구역 = disc 아래 조각 그룹(flex:0 0 auto). 그리드 행이 내용 크기로 접혀도 원 밑으로 삐지지 않게
  //   레이아웃이 disc 상한을 topH+belowReserve 빼고 캡한다. margin-top = discTextGap(원↔아래블록 여백).
  const belowWrap = geom.below.length
    ? `<div style="flex:0 0 auto;min-height:0;width:100%;margin-top:${geom.discTextGap}px;display:flex;flex-direction:column;align-items:center;overflow:hidden">${buildCelltext(geom.below.map(x => x.el))}</div>`
    : '';
  // 항목 박스(cellBox) 기하 — circleDiscCy와 동일 계산(단일 소스). 박스 콘텐츠 영역 top = boxTop+boxPadTop.
  const bx = cellBoxGeom(cellH);
  // 박스 배경면 유효 높이·앵커 상단 오프셋 — circleDiscCy와 동일 계산(콘텐츠 좌표는 cellBoxH와 무관, boxTop만 영향).
  const boxHeff = bx.on ? cellBoxHeff(fs, circleD, cellH) : cellH;
  const boxTop = bx.on ? (S.cellBoxAnchor === 'top' ? 0 : Math.round((cellH - boxHeff) / 2)) : 0;
  // 상단 패딩(justify-center 폐지·결정론).
  //   alignCy(순서 연결선 정합용): 원 중심을 공통선 alignCy에 맞춘다 → padTop = alignCy - topH - d/2(크기변주로 d가 달라도
  //     모든 원 중심이 한 선에 정렬돼 진행선/타임라인이 관통). cellH가 원+아래를 담을 만큼 크므로 넘침 없음.
  //   cellBox on: alignCy는 셀 상단 기준이므로 박스 콘텐츠 top(boxTop+boxPadTop)을 빼 박스 내부 기준 padTop으로 환산.
  //   미지정 시: 아래 텍스트 있으면 위정렬(padTop=0·넘침방지), 없으면 [위+원] 코어를 박스 콘텐츠 영역(innerH) 세로중앙.
  const blockCore = topH + circleD;
  const padTop = (alignCy != null)
    ? Math.round(alignCy - (boxTop + bx.boxPadTop) - topH - circleD / 2)   // v15.4: max(0) 제거 — circleShiftY 위 이동 시 음수 허용(원이 위로). 기본(shiftY 0)은 여전히 ≥0
    // anchor top: 원 밖 텍스트(above/below 무관)가 있으면 위정렬(padTop=0) — circleDiscCy와 동일 규칙(단일 소스).
    //   위 블록이 위로 가도 위정렬을 유지해야 원이 아래로 떠 다음 그리드 행을 침범(겹침)하지 않는다.
    : (hasOutside ? 0
       : (bx.on && S.cellBoxAnchor === 'top') ? 0
       : Math.max(0, Math.round((bx.innerH - blockCore) / 2)));
  // cellBox on: 콘텐츠(위구역·원·아래텍스트)를 boxH 높이의 내부 박스 카드로 감싼다. 외곽 .circlecell은
  //   셀 전체(full cellH)를 유지해 앵커(center/top)가 실제 공간에서 작동하게 한다(박스로 루트를 줄이면 그리드 행이
  //   박스만큼 접혀 위고정이 무의미해짐 — 실측 회귀). 박스보다 낮은 콘텐츠는 justify로 셀 안에 배치.
  //   상단 패딩은 boxPadTop(구조 여백) + padTop(블록 위치)을 합쳐 준다 — padding shorthand는 padding-top이 덮어쓰므로 미사용.
  const topPad = bx.on ? bx.boxPadTop + Math.max(0, padTop) : Math.max(0, padTop);
  const inner = `${topWrap}${disc}${belowWrap}`;
  if (bx.on) {
    const bs = cellBoxStyle(a);   // 표면 스타일(off 아님·line/tint/fill/gray)
    const round = Math.round(12 * clamp(+S.cellBoxRound == null ? 1 : +S.cellBoxRound, 0, 2));
    const boxH = boxHeff;   // 배경면만 짧아짐 — 콘텐츠 하한 클램프 적용된 유효 높이(fit 연쇄 차단은 cellBoxHeff에서)
    const bd = bs.bw > 0 ? `border:${bs.bw}px solid ${bs.bd};` : 'border:0;';
    // 앵커: center=셀 세로중앙 / top=셀 상단 고정(박스 위는 고정, 아래로만 높이). 외곽 flex justify로 박스 배치.
    const justify = S.cellBoxAnchor === 'top' ? 'flex-start' : 'center';
    // 내부 박스: 표면·둥글기·좌우하 패딩 + 상단 패딩(topPad). overflow hidden(원 삐짐 방지).
    //   ★v15.9: 음수 이동(translateY)은 박스가 아니라 박스 "안" 콘텐츠 그룹에 — 박스 div에 걸면 콘텐츠를 위로
    //   올릴 때(circleShiftY↑) 박스 테두리가 통째로 셀·본문 위로 뚫고 올라간다(사용자 3번 사진 결함). 박스는 부동.
    const boxStyle = `background:${bs.bg};${bd}border-radius:${round}px;width:100%;height:${boxH}px;box-sizing:border-box;`
      + `padding-left:${bx.boxPad}px;padding-right:${bx.boxPad}px;padding-bottom:${bx.boxPad}px;padding-top:${topPad}px;`
      + `display:flex;flex-direction:column;align-items:center;justify-content:flex-start;overflow:hidden`;
    const group = Math.min(0, padTop) !== 0
      ? `<div style="width:100%;display:flex;flex-direction:column;align-items:center;transform:translateY(${Math.min(0, padTop)}px)">${inner}</div>`
      : inner;
    // v15.9+: 박스 통짜 세로 이동(cellBoxShiftY) — 배경면+콘텐츠 함께. 셀 높이 ±40% 클램프(셀 이탈 방지).
    const shiftY = clamp(+S.cellBoxShiftY || 0, -(cellH * 0.4), cellH * 0.4);
    const boxTr = shiftY ? `;transform:translateY(${Math.round(shiftY)}px)` : '';
    const innerBox = `<div data-node class="circlecell" data-handle="cellBox:corner" style="${boxStyle}${boxTr}">${group}</div>`;
    // 외곽은 셀 전체 높이(cellH)를 명시 확보 → 그리드 행이 박스만큼 접히지 않아 위고정 앵커가 실제 공간에서 작동.
    return `<div style="${extra};min-width:0;min-height:0;height:${Math.round(cellH)}px;display:flex;flex-direction:column;align-items:center;justify-content:${justify};box-sizing:border-box;overflow:visible">${innerBox}</div>`;
  }
  return `<div data-node class="circlecell" style="${extra};min-width:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:${topPad}px;transform:translateY(${Math.min(0, padTop)}px);box-sizing:border-box;overflow:visible">${inner}</div>`;
}

// 공통 칸 하나를 그린다.
//   filled : true면 채운 칸(포인트색 배경 + 흰 글자)
//   extra  : 바깥 컨테이너 추가 스타일 (flex 비율 등)
//   cellW,cellH : 칸 추정 크기(px). 분할 방향·미디어/폰트 크기에 사용
//   circle : true면 원형 칸(cellShape:circle 적용 형태만 전달). circleD=직경, circleEmph=강조 여부(크기변주).
//   circleDiscOnly : 원+카드 결합에서 원만(아래 텍스트·라벨 없이·번호 강제) 반환.
export function card(i, { filled = false, extra = 'flex:1', cellW = 160, cellH = 120, compact = false, shape = 'round', round = 1, plain = false, ink = 'light', noMedia = false, bare = false, accent = null, valign = null, circle = false, circleD = 0, circleEmph = true, circleDiscOnly = false, circleCy = null, insetTop = 0, forceBg = null, forceBd = null, forceInk = null, forceBodyMode = null, forceDescAmt = null, forceDescLines = null } = {}) {
  // 원형 칸 분기(최우선) — cellShape:circle이고 형태가 원형 허용(circle:true)일 때만.
  if (circle && S.cellShape === 'circle') {
    const aC = accent || S.accent;
    const d = circleD || Math.round(Math.max(40, Math.min(cellW * 0.72, cellH * 0.52)));
    // 결합형: 원만(번호 원). 콘텐츠가 키워드(text)면 번호로 대체(카드에 키워드 중복 방지).
    if (circleDiscOnly) return circleDisc(i, aC, d, circleEmph, S.cell === 'text' && !S.circleNum);
    return circleCell(i, aC, cellW, cellH, d, circleEmph, extra, circleCy);
  }
  const a = accent || S.accent;   // 호출부 색 오버라이드(대결 색대비 등). 기본은 전역 accent.
  // plain: 배경·테두리 없이 글자만(피라미드·셰브론 등 도형이 곧 칸 배경인 경우).
  // ink: plain일 때 글자색 — light(흰, 진한 도형 위) | dark(연한 도형 위, 저대비 방지). 호출부가 luminance()로 판단.
  const dark = plain && ink === 'dark';
  const oc = onColor(a); // 채운 칸 글자색 자동 — 밝은 액센트(라임 등)는 어두운 글자
  // 카드 배경 옵션(C6): tint(연틴트) | white(흰바탕+테두리) | deep(진틴트) | gray(중립 회색채움·accent 무관). 무테(cardBare)면 배경·테두리 제거.
  const bareOn = S.cardBare && !plain && !filled;
  const bgMode = S.cardBg || 'tint';
  const baseBg = bgMode === 'white' ? '#fff' : bgMode === 'gray' ? '#f1f3f5' : bgMode === 'deep' ? tint(a, 0.78) : tint(a, 0.88);
  const baseBd = bgMode === 'white' ? tint(a, 0.38) : bgMode === 'gray' ? '#e2e6ea' : tint(a, 0.6); // 흰바탕은 테두리가 유일한 경계 → 진하게
  const bg = forceBg || (bareOn ? 'transparent' : plain ? 'transparent' : filled ? a : baseBg);
  const bd = forceBd || (bareOn ? 'transparent' : plain ? 'transparent' : filled ? a : baseBd);
  // 키워드·보조설명 기본색 = 쌩검정 #000(2026-07-04 확정). 채움(filled)·도형배경(plain) 위는 대비 유지(예외1):
  //   plain 어두운 도형(dark=false)=흰글자, 밝은 도형(dark=true)=#000(옛 진초록 틴트 대신 순검정).
  // bareOn(무테=자기 배경 없음)이면 프레임 fill 위 흰 잉크 허용(baseInk). 배경 있는 카드(tint/white/deep)는 #000 유지.
  const tc = forceInk || (plain ? (dark ? '#000' : '#fff') : filled ? oc : (bareOn ? baseInk() : '#000'));
  const dc = forceInk || (plain ? (dark ? '#000' : 'rgba(255,255,255,.96)') : filled ? (oc === '#fff' ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.55)') : (bareOn ? baseDescInk() : '#000'));
  // 노드 모양(순환 등): circle=정원, square=각짐, round=둥글기 비례 × 전역 둥글기 슬라이더(cardRound).
  const cr = round * (S.cardRound == null ? 1 : +S.cardRound);
  const crad = shape === 'circle' ? '50%' : shape === 'square' ? '5px' : Math.round(9 * cr) + 'px';
  const brad = shape === 'circle' ? '50%' : shape === 'square' ? '5px' : Math.round(12 * cr) + 'px';
  const cardHandleAttr = (!plain && !bareOn) ? ' data-handle="card:corner"' : '';

  // bare(좁은 칸 전용: 타임라인 등) — 칸이 좁으면 박스에 욱여넣지 않는다: 테두리·배경 제거,
  // 미디어(아이콘/사진)는 위 중앙, 키워드+설명은 아래. 같은 card 부품의 표시 모드일 뿐(원칙①).
  if (bare) {
    const msz = Math.round(clamp(Math.min(cellW, cellH) * 0.42, 22, 52) * (S.cell === 'photo' ? S.photoScale : S.iconScale));
    const media = (noMedia || S.cell === 'text') ? ''
      : S.cell === 'icon' ? iconChip(i, icon(i), msz)
      : photoBox(i, `width:${Math.round(msz * 1.35)}px;height:${msz}px`);
    const mediaH = media ? msz + 7 : 0;
    const body = txt(i, baseInk(), baseDescInk(), 13, cellW, cellH - mediaH, 'flex-start', false, null, { descLines: forceDescLines }); // bare 칸 키워드·설명 쌩검정 #000(프레임 fill 위=흰)
    const ai = S.textAlign === 'center' ? 'center' : S.textAlign === 'right' ? 'flex-end' : 'flex-start'; // 칩도 글자 정렬을 따른다(B-6 전역 정렬)
    return `<div data-node style="${extra};min-width:0;display:flex;flex-direction:column;align-items:${ai};gap:7px;min-height:0;overflow:hidden">${media ? `<div style="flex:0 0 auto">${media}</div>` : ''}${body}</div>`;
  }

  // compact(작은 노드: 순환·타임라인 점·트리 노드·표 셀) — 키워드(+아이콘)만, 설명 생략. 원칙① 유지(같은 card 부품).
  if (compact) {
    const fs = clamp(11 * S.fscale * fontScaleFromCell(cellW, cellH), 11, 16); // 하한 11px(룰북 R3) — 작은 노드도 글자는 안 줄임
    const msz = Math.round(clamp(Math.min(cellW, cellH) * 0.4, 16, 30));
    const media = (plain || noMedia) ? '' // plain·noMedia(계층 등)는 미디어 waiver — 글자만
      : S.cell === 'icon' ? iconChip(i, icon(i), msz)
      : S.cell === 'photo' ? photoBox(i, `width:${msz}px;height:${msz}px`)
      : '';
    const just = shape === 'circle' ? 'center' : 'center';
    // 좁은 구역(멀티도식 pane 렌더 한정): 극소 칸(cellW<60)은 좌우 패딩 9→3으로 조여 nowrap 키워드
    //   실잘림(글자깨짐)을 막는다. 메인 무대(paneDim 없음)에선 기존 패딩 유지(룩 불변).
    const cpx = (cellW < 60 && S.paneDim && S.paneDim.w > 0) ? 3 : 9;
    return `<div data-node${cardHandleAttr} style="${extra};min-width:0;background:${bg};border:1px solid ${bd};border-radius:${crad};padding:6px ${cpx}px;display:flex;align-items:center;justify-content:${just};gap:6px;overflow:hidden">${media}<div class="kw"${ce} style="font-weight:${kwWeightV()};font-size:${fs.toFixed(1)}px;color:${tc};text-align:center;white-space:${shape === 'circle' ? 'normal' : 'nowrap'};overflow:hidden;text-overflow:clip;min-width:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical">${keyword(i, S.kwAmt, S.cat)}</div></div>`;
  }

  // 낮은 칸(세로 리스트 n6+ 등)은 패딩을 줄여 글자 공간 확보 — 14px 고정이면 50px 칸에서 글자 영역이 22px뿐
  const pad = cellH < 40 ? 5 : cellH < 70 ? 8 : 14;
  // 그림자(장식·default off): 면 있는 카드만. 무테(bareOn)·도형배경(plain)은 면이 없어 떠다니는 그림자만 보임 → 차단.
  // soft=중립 회색 / accent=포인트색(a에 25% 알파, 회색보다 blur·offset 키워 떠보이는 글로우. 알파로 절제).
  const shCol = S.cardShadow === 'accent' ? `${a}40` : 'rgba(15,23,42,.10)';
  const shSpec = S.cardShadow === 'accent' ? `0 6px 18px ${shCol}` : `0 2px 8px ${shCol}`;
  const sh = (S.cardShadow && S.cardShadow !== 'none' && !bareOn && !plain) ? `;box-shadow:${shSpec}` : '';
  // 헤더블록(소제목): 키워드를 카드 상단 풀컬러 띠(.cardhdr)로 분리, 본문엔 설명·미디어만. 면 있는 카드만.
  // filled(이미 통째로 색 채운 카드)는 띠가 본문과 같은 색이라 묻힘 → 헤더블록 비활성(키워드는 본문에 onColor로).
  // 헤더블록 종류: full(풀컬러 각띠) | half(둥근 pill 라벨) | bar(상단 얇은 포인트 바). full/half=키워드를 띠로, bar=본문 유지.
  // iconLabel(내부 구성 프리셋)이 켜지면 상단 원형아이콘+라벨바를 자체적으로 두므로 헤더블록은 억제(중복 방지).
  const iconLabelOn = S.headStyle === 'iconLabel' && !plain && !bareOn && !compact && !bare && !filled && !noMedia;
  const hdrOn = !iconLabelOn && (S.cardHeader === 'full' || S.cardHeader === 'half' || S.cardHeader === 'bar' || S.cardHeader === 'arch') && !plain && !bareOn && !compact && !bare;
  const hdrKind = hdrOn ? S.cardHeader : 'none';
  const tiePill = hdrKind === 'full' || hdrKind === 'half' || hdrKind === 'arch'; // 키워드를 띠/pill/아치로 옮기는 모드(bar는 키워드 본문 유지)
  // 번호 prefix(③ 요소 마커): 키워드 있을 때만(헤더로 띠 옮기면 보류). 배지색은 카드 면에 맞춤.
  const numMode = (!tiePill && S.cardNum && S.cardNum !== 'none') ? S.cardNum : 'none';
  // plain(셰브론·피라미드 등 도형이 칸 배경): 배지 배경을 칸색으로 두면 묻힌다 → 칸 대비색으로 뒤집는다.
  const num = numMode === 'none' ? null : { mode: numMode,
    fg: numMode === 'num' ? (filled ? oc : accentInk(a)) : (plain ? (dark ? '#fff' : tint(a, -0.62)) : filled ? a : oc),
    bg: plain ? (dark ? tint(a, -0.55) : '#fff') : filled ? '#fff' : a, pos: S.numPos || 'inline' };
  // 가장자리 악센트 = 소제목 헤더 '상단바(bar)' 모드와 통합. bar 켜면 위치(cardEdge: t/b/l/r)+두께(edgeThick)로 컬러바.
  // 카드 div가 overflow:hidden이라 컬러바가 카드 모서리(brad=cardRound)를 자동으로 따라간다(별도 연동 불필요).
  const edgeBar = (() => {
    if (S.cardHeader !== 'bar') return '';
    const th = Math.max(2, Math.round(+S.edgeThick || 4));
    const edge = S.cardEdge || 't';
    const hit = {
      t: 'top:0;left:0;right:0;height:14px', b: 'bottom:0;left:0;right:0;height:14px',
      l: 'top:0;bottom:0;left:0;width:14px', r: 'top:0;bottom:0;right:0;width:14px',
    }[edge];
    const bar = {
      t: `top:0;left:0;right:0;height:${th}px`, b: `bottom:0;left:0;right:0;height:${th}px`,
      l: `top:0;bottom:0;left:0;width:${th}px`, r: `top:0;bottom:0;right:0;width:${th}px`,
    }[edge];
    return hit && bar ? `<div data-el="accent" data-handle="accentBar:box" style="position:absolute;${hit};pointer-events:auto;z-index:2;cursor:pointer"><div style="position:absolute;${bar};background:${a};pointer-events:none"></div></div>` : '';
  })();
  const kwMove = (+S.kwShiftY || 0) ? `transform:translateY(${Math.round(+S.kwShiftY)}px);` : '';
  const box = (inner, vpad = pad) => {
    const colWrap = body => `<div data-node${cardHandleAttr} style="${extra};min-width:0;background:${bg};border:1px solid ${bd};border-radius:${brad};display:flex;flex-direction:column;min-height:0;overflow:hidden;position:relative${sh}">${edgeBar}${body}</div>`;
    if (tiePill) {
      const hsz = Math.max(11, 13 * S.fscale * fontScaleFromCell(cellW, cellH) * 1.05 * (S.kwScale || 1));
      if (hdrKind === 'arch') {
        // 아치(레퍼 ir_466100 p10): 상단 반원 돔 색 밴드 + 키워드. 외곽은 표준 사각 유지(채택 조건).
        //   밴드 높이 ≈ 카드폭 절반이면 완전 반원이나, 도식 카드는 낮게(폭의 30%±) 두고 상단 모서리만
        //   극대 라운드로 아치 실루엣만 낸다(사선 변 없음 — 원칙 저촉 회피). 밴드 하단은 직선(본문과 평평히 맞물림).
        const ah = Math.round(clamp(cellW * 0.34, 40, 96)); // 아치 밴드 높이
        const topR = Math.round(ah * 0.95);                 // 상단 라운드 = 밴드 높이에 근접 → 반원 돔
        const hdr = `<div class="cardhdr" data-archhdr="1" style="flex:0 0 auto;height:${ah}px;background:${a};border-radius:${topR}px ${topR}px 0 0;display:flex;align-items:center;justify-content:center;padding:0 14px;text-align:center"><span class="kw" data-el="kw" style="font-weight:${kwWeightV()};font-size:${hsz.toFixed(1)}px;color:${oc};display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;${kwMove}">${kwText(i)}</span></div>`;
        return colWrap(`${hdr}<div style="flex:1 1 auto;min-height:0;padding:${pad}px;display:flex;overflow:hidden">${inner}</div>`);
      }
      if (hdrKind === 'half') {
        // 반짤린 둥근: 키워드를 감싸는 둥근 pill(글자폭+여백) — 카드 상단 여백에 라벨처럼 얹힘. 본문은 그 아래 패딩.
        const hdr = `<div style="flex:0 0 auto;padding:11px 12px 2px;text-align:${kwAlignV()}"><span class="cardhdr kw" data-el="kw" style="display:inline-flex;align-items:center;justify-content:center;max-width:100%;box-sizing:border-box;background:${a};color:${oc};border-radius:999px;padding:6px 15px;line-height:1.1;font-weight:${kwWeightV()};font-size:${hsz.toFixed(1)}px;white-space:nowrap;overflow:hidden;text-overflow:clip;${kwMove}">${kwText(i)}</span></div>`;
        return colWrap(`${hdr}<div style="flex:1 1 auto;min-height:0;padding:4px ${pad}px ${pad}px;display:flex;overflow:hidden">${inner}</div>`);
      }
      // full: 풀컬러 각띠(카드 폭 꽉 채움) + onColor 글자. radius·상단모서리는 바깥 overflow:hidden이 처리.
      const hdr = `<div class="cardhdr" style="flex:0 0 auto;background:${a};border-radius:${brad}px ${brad}px 0 0;padding:8px 12px;text-align:${kwAlignV()}"><span class="kw" data-el="kw" style="font-weight:${kwWeightV()};font-size:${hsz.toFixed(1)}px;color:${oc};display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;${kwMove}">${kwText(i)}</span></div>`;
      return colWrap(`${hdr}<div style="flex:1 1 auto;min-height:0;padding:${pad}px;display:flex;overflow:hidden">${inner}</div>`);
    }
    return `<div data-node${cardHandleAttr} style="${extra};min-width:0;background:${bg};border:1px solid ${bd};border-radius:${brad};padding:${vpad + insetTop}px ${pad}px ${vpad}px;display:flex;min-height:0;overflow:hidden;position:relative${sh}">${edgeBar}${inner}</div>`;
  };

  const wide = (cellW / cellH) >= SIDE_THRESHOLD; // 납작 → 좌우 분할
  const forcedBody = { bodyMode: forceBodyMode, descAmt: forceDescAmt };
  const mkT = va => txt(i, tc, dc, 13, cellW, cellH, va, tiePill, num, forcedBody); // va: 세로정렬, tiePill면 키워드 띠로, num=번호배지 (비세로칸용)

  // iconLabel(레퍼 ir_168360 p05·육각형 교정판): 상단 원형아이콘 → 회색 라벨바(키워드) → 큰 강조수치 →
  //   점선 구분선 → 불릿 목록. 외곽은 표준 사각(box 표준 경로 재사용 = 육각형 금지). 미디어=아이콘 계열 재사용.
  if (iconLabelOn) {
    const alKw = kwAlignV(), alDesc = descAlignV();
    const jc = alKw === 'center' ? 'center' : alKw === 'right' ? 'flex-end' : 'flex-start';
    // 상단 원형 아이콘(iconChip 재사용, 배경 원형 강제는 iconShape 따름 — circle 기본 기대). 크기=칸 비례.
    const isz = iconSize(cellW, cellH, i);
    const iconRow = `<div style="flex:0 0 auto;display:flex;justify-content:${jc};width:100%">${iconChip(i, icon(i), isz)}</div>`;
    // 회색 라벨바(짧은 캡션 = 키워드). 키워드 슬롯키 유지(data-el=kw).
    const lblFs = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 0.92 * (S.kwScale || 1));
    const labelBar = `<div style="flex:0 0 auto;width:100%;background:var(--panel-2,#eef0f3);border-radius:6px;padding:${Math.round(lblFs*0.42)}px ${Math.round(lblFs*0.7)}px;text-align:${alKw}"><span class="kw" data-el="kw" style="font-weight:${kwWeightV()};font-size:${lblFs.toFixed(1)}px;color:${tc};line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;${kwMove}">${kwText(i)}</span></div>`;
    // 큰 강조수치(더미 = dummy.statVals, 새 텍스트 소스 X). 값+단위. 색=accent 진한 잉크로 강조.
    const sv = statVals(8)[i % 8];
    const bigFs = Math.max(20, cellFs(13, cellW, cellH) * 2.2);
    const unitFs = bigFs * 0.5;
    const bigNum = `<div data-el="stat" style="flex:0 0 auto;width:100%;text-align:${alKw};color:${tint(a, -0.32)};font-weight:800;line-height:1.05;letter-spacing:-.01em;overflow:hidden"><span style="font-size:${bigFs.toFixed(1)}px">${sv.v}</span>${sv.u ? `<span style="font-size:${unitFs.toFixed(1)}px;font-weight:700"> ${sv.u}</span>` : ''}</div>`;
    // 점선 구분선(카드 내부 dividerLine 계열 — dashed 고정으로 레퍼 재현). data-divider로 export 네이티브 line 연동.
    const dline = `<div data-divider="1" data-el="divider" data-handle="line:corner" style="flex:0 0 auto;align-self:stretch;width:100%;height:0;border-top:1px dashed ${tint(a, 0.3)};margin:2px 0"></div>`;
    // 불릿 목록(bulletItems 재사용). 일반 말머리 수는 설명 양과 독립.
    const liFs = Math.max(FZ_MIN, cellFs(13, cellW, cellH) * 0.72 * (S.descScale || 1));
    const nItems = Math.max(2, Math.min(6, S.bulletAmt ?? S.descAmt ?? 3));
    const lh = clamp(+S.descLh || 1.35, 0.85, 2);
    const para = Math.max(0, Math.round(liFs * Math.max(0, lh - 1.05) * 0.55));
    const columns = bulletColumnCount(nItems, cellW, cellH, liFs * lh + para);
    const items = bulletItems(i, nItems, S.bulletDetailAmt).map(t => `<li style="line-height:${lh.toFixed(2)};break-inside:avoid">${t}</li>`).join('');
    const descMove = (+S.descShiftY || 0) ? `transform:translateY(${Math.round(+S.descShiftY)}px);` : '';
    const bullets = `<ul class="desc" data-el="desc" data-bullet-columns="${columns}" style="flex:1 1 auto;min-height:0;font-size:${liFs.toFixed(1)}px;color:${dc};font-weight:${descWeightV()};text-align:${alDesc};margin:0;list-style:disc;padding-left:1.15em;${bulletFlowStyle(columns, liFs, para)}overflow:hidden;${descMove}">${items}</ul>`;
    const inner = `<div class="celltext" style="display:flex;flex-direction:column;align-items:stretch;gap:${Math.round(clamp(cellH*0.045,6,14))}px;width:100%;height:100%;min-height:0;overflow:hidden">${iconRow}${labelBar}${bigNum}${dline}${bullets}</div>`;
    return box(inner);
  }

  if (!plain && !noMedia && S.cell === 'photo') {
    const asp = photoAspect();
    // logo 모드(레퍼 ir_209640 p19): 테두리·배경 없는 사진 셀. 로고를 contain 정렬(잘림 없이 여백에 얹힘).
    //   photoOverride(i) 있으면 그 로고, 없으면 회색 placeholder를 무테 박스에 contain. 카드 면(box) 미사용.
    if (S.photoMode === 'logo') {
      const ov = photoOverride(i);
      // 로고 그리드 테두리 옵션(D1): none(무테·현행) | solid | dash. 연한 accent 선, 둥글기=mediaRound 연동.
      const lb = S.logoBorder || 'none';
      const lbRad = (7 * mediaRound()).toFixed(1);
      // L7: 테두리 두께(pt) — panelOpts logoBorderW(0.5~4, step0.25). CSS는 px 근사(1pt≈4/3px). 기본 1.
      const lbw = Math.max(0.5, Math.min(4, S.logoBorderW || 1)) * (4 / 3);
      const border = lb === 'none' ? 'border:0' : `border:${lbw.toFixed(2)}px ${lb === 'dash' ? 'dashed' : 'solid'} ${tint(a, 0.5)};border-radius:${lbRad}px`;
      const c = photoCropOf(i);
      const cs = cropStyle(c); // 로고도 크롭 편집 지원(contain 위에 얹힘)
      const inner = ov
        ? `<img data-userphoto data-ci="${i}" src="${ov}" style="max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;${cs}">`
        : `<i class="ti ti-photo" data-el="photo" data-photo-i="${i}" style="font-size:${Math.round(clamp(Math.min(cellW, cellH) * 0.45, 24, 96))}px;color:${tint(a, 0.2)}"></i>`;
      // 프레임 있으면 셀 내부 부분영역만 보이게(data-photo-frame 절대배치 클립). 없으면 현행 flex-center 래핑.
      const wrap = ov
        ? (c && c.frame
            ? `<div data-el="photo" data-photo-i="${i}" style="position:relative;width:100%;height:100%;overflow:hidden"><div data-photo-frame style="${frameStyle(c)}display:flex;align-items:center;justify-content:center">${inner}</div></div>`
            : `<div data-el="photo" data-photo-i="${i}" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;overflow:hidden">${inner}</div>`)
        : inner;
      return `<div data-node style="${extra};min-width:0;background:transparent;${border};display:flex;align-items:center;justify-content:center;padding:8px;min-height:0;overflow:hidden;box-sizing:border-box">${wrap}</div>`;
    }
    // 가운데(mid·C2): 키워드 → 사진 → 설명. 사진 비율 지정 시 폭에서 높이 산출.
    if (S.photoMode === 'mid' && !wide) {
      const ph = asp ? Math.round(clamp(cellW * 0.86 * asp * S.photoScale * (S.photoH || 1), 36, cellH * 0.5))
                     : Math.round(clamp(cellH * 0.4 * S.photoScale * (S.photoH || 1), 36, cellH * 0.52));
      const pw = Math.round(clamp(S.photoScale * (S.photoW || 1), 0.35, 1) * 100); // 폭 보정(상한 100% — 셀 안)
      let kw = (tiePill || !showKw()) ? '' : `<div class="kw" data-el="kw" style="flex:0 0 auto;font-weight:${kwWeightV()};font-size:${Math.max(11, 13 * S.fscale * fontScaleFromCell(cellW, cellH) * 1.05 * (S.kwScale || 1)).toFixed(1)}px;color:${tc};text-align:${kwAlignV()};display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;${kwMove}">${keyword(i, S.kwAmt, S.cat)}</div>`;
      // 아이콘 헤더(레퍼 ir_125490 p19: 아이콘+키워드 / 사진 / 캡션 3단): mid 전용. 칩 높이=키워드 행 추종(stretch).
      if (kw && S.photoIcon === 'on') {
        const jcK = kwAlignV() === 'center' ? 'center' : kwAlignV() === 'right' ? 'flex-end' : 'flex-start';
        kw = `<div style="flex:0 0 auto;display:flex;align-items:stretch;gap:8px;min-width:0;justify-content:${jcK}">${iconChip(i, icon(i), 0, true)}${kw}</div>`;
      }
      const media = `<div class="cellmedia" data-shape="bar" style="flex:0 0 auto;width:${pw}%;height:${ph}px;margin:0 auto">${photoBox(i, 'width:100%;height:100%')}</div>`;
      const descMove = (+S.descShiftY || 0) ? `transform:translateY(${Math.round(+S.descShiftY)}px);` : '';
      const descH = showDesc() ? `<div class="desc" data-el="desc" style="flex:1 1 auto;min-height:0;font-size:${Math.max(11, 13 * S.fscale * fontScaleFromCell(cellW, cellH) * 0.76 * (S.descScale || 1)).toFixed(1)}px;color:${dc};font-weight:${descWeightV()};text-align:${descAlignV()};display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;${descMove}">${desc(forcedBody.descAmt ?? S.descAmt, S.cat)}</div>` : '';
      return box(`<div class="celltext" style="display:flex;flex-direction:column;gap:${S.photoGap}px;width:100%;height:100%;min-height:0">${kw}${media}${descH}</div>`);
    }
    // 채움 모드: fillx=좌우, filly=상하. 납작칸(wide)은 자동 좌우.
    const sideways = S.photoMode === 'fillx' || wide;
    if (sideways) {
      const w = clamp(42 * S.photoScale * (S.photoW || 1), 20, 70); // 사진 폭 % (글자 우선 위해 상한 70)
      const ph = Math.round(clamp(S.photoH || 1, 0.4, 1) * 100);    // 높이 보정(상한 100% — 셀 높이)
      const media = `<div style="flex:0 0 ${w.toFixed(0)}%;min-width:0;align-self:center;height:${ph}%;display:flex">${photoBox(i, 'width:100%;height:100%;min-height:54px')}</div>`;
      return box(`<div style="display:flex;gap:${S.photoGap}px;width:100%;height:100%;align-items:stretch">${media}${mkT('flex-start')}</div>`);
    }
    // 상하(filly): 비율 지정 시 폭에서 높이 산출(가로/정방/세로 구분 보임), 아니면 자동 0.45.
    const ph = asp ? Math.round(clamp(cellW * 0.92 * asp * S.photoScale * (S.photoH || 1), 40, cellH * 0.66))
                   : Math.round(clamp(cellH * 0.45 * S.photoScale * (S.photoH || 1), 40, cellH * 0.62));
    const pw = Math.round(clamp(S.photoScale * (S.photoW || 1), 0.35, 1) * 100); // 폭 보정(상한 100% — 셀 안)
    const media = `<div style="width:100%;display:flex;justify-content:center"><div class="cellmedia" data-shape="bar" style="flex:0 0 auto;width:${pw}%;height:${ph}px">${photoBox(i, 'width:100%;height:100%')}</div></div>`;
    return box(stackCell(i, tc, dc, cellW, cellH, num, media, S.photoGap, 'flex-start', forcedBody), S.photoGap); // 세로 reorder + 상하패딩=gap 균등
  }

  if (!plain && !noMedia && S.cell === 'icon') {
    const sz = iconSize(cellW, cellH, i);
    // 아이콘 위치 9점: tl tc tr / ml mc mr / bl bc br. 행(t/m/b)=세로 배치 모드, 열(l/c/r)=아이콘 가로 정렬.
    const posSel = S.previewPos || S.iconPos; // previewPos: 전환 팝업 호버 미리보기 임시 오버라이드
    const p = (!posSel || posSel === 'auto') ? (wide ? 'ml' : 'tl') : posSel;
    const rw = p[0], cl = p[1];
    const jcH = cl === 'l' ? 'flex-start' : cl === 'r' ? 'flex-end' : 'center';

    // 중간 행 좌·우(ml·mr) = 정사각 인라인: 아이콘 변=글자블록 높이(align-self:stretch), 카드 세로 중앙.
    if (rw === 'm' && cl !== 'c') {
      const chip = iconChip(i, icon(i), sz, true, filled); // v15.4 1-8b: 강조 카드면 아이콘 반전
      const T = mkT('flex-start');
      const row = cl === 'l'
        ? `<div style="display:flex;align-items:stretch;gap:${S.iconGap}px;width:100%;min-width:0">${chip}${T}</div>`
        : `<div style="display:flex;align-items:stretch;gap:${S.iconGap}px;width:100%;min-width:0">${T}${chip}</div>`;
      return box(`<div style="display:flex;flex-direction:column;justify-content:center;width:100%;height:100%;min-height:0;overflow:hidden">${row}</div>`);
    }

    const chip = iconChip(i, icon(i), sz, false, filled); // v15.4 1-8b: 강조 카드면 아이콘 반전
    // 아래 행(b) = 글자 위·아이콘 아래. 코너(bl·br)는 절대앵커(A): 카드 꼭지점 고정 → 키울수록 안쪽으로 성장, 클립 없음.
    if (rw === 'b') {
      const aiText = kwAlignV() === 'center' ? 'center' : kwAlignV() === 'right' ? 'flex-end' : 'flex-start';
      const inlineNum = num && (num.pos || 'inline') === 'inline';
      let head = '';
      if (num && !inlineNum && showKw()) head += numRowUnit(num, cellW, cellH, i, null); // desc-only=번호 숨김
      if (!tiePill && showKw()) head += kwUnit(i, tc, cellW, cellH, inlineNum ? num : null); // desc-only=키워드 숨김
      head += descUnit(i, dc, cellW, cellH, false, forcedBody);
      if (cl !== 'c') {
        // bl·br: 아이콘 꼭지점 절대 고정. br=우하단, bl=좌하단. 텍스트는 상단 독립(겹침은 의도된 디자인).
        const anchor = cl === 'r' ? 'right:0;bottom:0' : 'left:0;bottom:0';
        const absIcon = `<div style="position:absolute;${anchor}">${chip}</div>`;
        const textGrp = `<div style="display:flex;flex-direction:column;align-items:${aiText};gap:${S.kwGap}px;width:100%;min-width:0;overflow:hidden">${head}</div>`;
        return box(`<div style="position:relative;width:100%;height:100%;min-height:0;overflow:hidden">${textGrp}${absIcon}</div>`);
      }
      const textGroup = `<div style="flex:0 0 auto;display:flex;flex-direction:column;align-items:${aiText};gap:${S.kwGap}px;width:100%;min-width:0;overflow:hidden">${head}</div>`;
      const iconRow = `<div style="flex:0 0 auto;display:flex;justify-content:${jcH};width:100%">${chip}</div>`;
      return box(`<div style="display:flex;flex-direction:column;justify-content:space-between;align-items:stretch;width:100%;height:100%;min-height:0;overflow:hidden">${textGroup}${iconRow}</div>`);
    }

    // 위 행(t) = 아이콘 위 스택(상단 정렬) / 가운데(mc) = 아이콘 위 스택, 세로 중앙.
    const media = `<div style="width:100%;display:flex;justify-content:${jcH}">${chip}</div>`;
    const justify = rw === 'm' ? 'center' : 'flex-start';
    return box(stackCell(i, tc, dc, cellW, cellH, num, media, S.iconGap, justify, forcedBody), S.iconGap);
  }

  // 글자만 — valign 옵션 우선(순서 세로카드 등 중앙 정렬), 없으면 vAlign 따라(기본 위정렬: baseline 일치)
  const tva = valign || (S.vAlign === 'center' ? 'center' : 'flex-start');
  return box(`<div style="display:flex;flex-direction:column;width:100%;height:100%">${mkT(tva)}</div>`);
}
