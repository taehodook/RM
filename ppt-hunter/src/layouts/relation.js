// layouts/relation.js — 관계 대분류 (마스터100 E). 중앙수렴 허브(rel-hub) + 수렴/발산 깔때기(rel-funnel).
// 항목은 공통 card(원칙①), 허브·수렴선은 골격. 신형 3종(web/platform/chain)은 폐기(2026-06-17 사용자 결정).
// 수렴선: 직각 ㄱ자(공유선)로 모음 — 전역 검정 실선 1pt(lineOpts) + non-scaling-stroke로 두께 균일. 곡선·점선 아님.
import { S, set } from '../state.js';
import { card, photoBox } from '../card.js';
import { tint, onColor } from '../colors.js';
import { icon as dummyIcon, iconOverride } from '../content.js';
import { svg, connectH, connectV } from '../svg.js';
import { areaPx, bodyBox, lineOpts, strokeAttr } from '../layout-core.js';
import { suggest, dismiss } from '../confirm.js';

// io/vio 개수 분배(개선 C3): 좌/우(상/하)를 독립 슬라이더 ioLeftN·ioRightN로 정한다.
//   ▸ 게이트 호환이 설계의 핵심: verify는 count만 돌리고 ioLeftN/ioRightN을 안 만진다(기본 null).
//     둘 다 설정될 때만 독립 적용, 아니면 현행 count 분배(floor)로 폴백 → count 매트릭스 그대로 통과.
//   ▸ 독립 시: effLeft 우선 고정 후 effRight를 (8-effLeft)로 상한 → 총량 2~8 clamp. 카드 인덱스 0..effTotal-1,
//     허브는 effTotal번째(카드와 안 겹치는 별도 슬롯 → 더미·편집·미디어 키 충돌 회피).
function ioCounts() {
  const n = S.count;
  const hasIndep = S.ioLeftN != null && S.ioRightN != null;
  if (hasIndep) {
    let l = Math.max(1, Math.min(7, Math.round(+S.ioLeftN)));
    let r = Math.max(1, Math.min(7, Math.round(+S.ioRightN)));
    if (l + r > 8) r = Math.max(1, 8 - l);   // effLeft 우선 → 총량 8 상한
    return { effLeft: l, effRight: r, effTotal: l + r, indep: true };
  }
  const l = Math.max(1, Math.min(n - 1, Math.floor(n / 2)));
  return { effLeft: l, effRight: n - l, effTotal: n, indep: false };
}
// 허브 크기 배율(0.6~1.6). 미설정=1.
function hubMul(k) { const v = S[k]; return Math.max(0.6, Math.min(1.6, v == null ? 1 : +v)); }

// ── REL1 크기 통일 팝업(R5) — io/vio 공용. prcHubOverlap의 hubAlignAck 규약과 동형.
//   좌/우(상/하) 개수가 다를 때(effLeft≠effRight) 1회 제안: OK=많은 쪽 카드 크기로 양쪽 통일(적은 쪽 중앙+여백),
//   NO=현행 스트레치. 결정은 상태키 ioSizeAck(''|sig|sig+'|ok')에 기억. sig=배치 조합(effLeft x effRight).
//   시그니처가 배치별이라 좌3/우2에서 NO 해도 좌2/우3이면 다시 물어본다(다른 비대칭은 새 결정).
//   반환 sizeUnified: 이 렌더에서 크기를 통일해 그릴지(asym && OK). asym=false면 팝업 숨김·통일 불필요.
function ioSizeState(effLeft, effRight, message) {
  const asym = effLeft !== effRight;
  const sig = effLeft + 'x' + effRight;
  const unified = asym && S.ioSizeAck === sig + '|ok';
  if (asym) {
    const decided = S.ioSizeAck === sig + '|ok' || S.ioSizeAck === sig;
    suggest('ioSize', message,
      () => set({ ioSizeAck: sig + '|ok' }),
      { sig, acked: decided, onNo: () => set({ ioSizeAck: sig }) });   // NO도 상태키에 영구 기억
  } else {
    dismiss('ioSize');
  }
  return { asym, sizeUnified: unified };
}

// io/vio 중앙 허브 박스(원칙①: 미디어는 공통 부품 재사용 — 사진=card.js photoBox, 아이콘=content.js 더미글리프).
//   ▸ cell 토글 반영: text=키워드 라벨 / icon=원형·각 아이콘칩 / photo=photoBox. 텍스트는 키워드만(설명 없음).
//   ▸ 허브 라벨은 class="kw"가 아니다 — 게이트의 kw 폰트편차·더미중복 대상에서 제외(허브는 카드 항목이 아닌 강조 노드).
//   ▸ 슬롯 i(=effTotal)로 편집 텍스트·미디어 교체(S.user) 키를 카드와 분리. label=허브 기본 텍스트.
//   szExtra: 바깥 컨테이너가 정한 폭/높이(허브 크기 슬라이더 반영). radius=모서리.
function hubBox(i, label, szExtra, radius) {
  const a = S.accent, oc = onColor(a);
  const editable = ' contenteditable="true"';
  const wrap = inner => `<div data-node style="${szExtra};box-sizing:border-box;background:${a};border-radius:${radius}px;container-type:size;display:flex;align-items:center;justify-content:center;padding:10px;overflow:hidden">${inner}</div>`;
  if (S.cell === 'photo') {
    // 사진: 공통 photoBox(원칙①). 허브 박스를 꽉 채우되 라운드는 허브 모서리 추종.
    return wrap(photoBox(i, `width:100%;height:100%;border-radius:${Math.max(0, radius - 2)}px`));
  }
  if (S.cell === 'icon') {
    // 아이콘: 흰 글리프(accent 배경 위 대비). 사용자 교체분(iconOverride)이 있으면 인라인 SVG.
    const ov = iconOverride(i);
    const glyph = ov
      ? `<span data-usericon style="display:flex;align-items:center;justify-content:center;width:56%;height:56%;color:${oc}">${ov}</span>`
      : `<i class="ti ${dummyIcon(i)}" style="font-size:44cqmin;color:${oc};line-height:1"></i>`;
    return wrap(`<div data-el="icon" style="width:100%;height:100%;container-type:size;display:flex;align-items:center;justify-content:center">${glyph}</div>`);
  }
  // text: 키워드만(설명 없음). 허브 전용 라벨 — 클릭 편집. non-.kw 라 게이트 폰트 대상 아님.
  return wrap(`<div${editable} style="color:${oc};text-align:center;font-weight:800;font-size:clamp(13px,15cqmin,26px);line-height:1.2;overflow:hidden">${label}</div>`);
}

// 연결선: 전역 lineOpts(검정 실선 1pt 기본) + non-scaling-stroke. 곡선 금지·직각(ㄱ자)만 — 조직도 레퍼런스.

function drawHub() {
  const n = S.count, a = S.accent, A = areaPx();
  const half = Math.ceil(n / 2);
  const L = [...Array(half).keys()];
  const R = [...Array(n - half).keys()].map(x => x + half);
  const colW = A.w * 0.28;
  const link = strokeAttr(lineOpts(), { nonScaling: true });
  const cellH = (idxs) => Math.max(40, A.h / Math.max(1, idxs.length) - 8);
  const col = idxs => `<div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0;justify-content:center">${idxs.map(i => card(i, { extra: 'flex:1 1 0;min-height:0', cellW: colW, cellH: cellH(idxs) })).join('')}</div>`;
  // 곡선 수렴: 블록측 여러 y → 허브측 한 점(50). 수평 접선의 3차 베지어로 부드럽게 모은다.
  //   연결 밴드 폭은 본문 폭 비례(상한 72) — 좁은 구역(멀티도식)에서 고정 72px면 좌우 밴드+허브가
  //   폭을 다 먹어 스포크 카드가 구역 밖으로 밀렸다. 넓은 무대(≥515px)에선 72로 수렴해 기존 룩 불변.
  const W2 = Math.round(Math.max(26, Math.min(72, A.w * 0.14)));
  const mkConnect = (count, leftSide) => {
    const ys = [...Array(count).keys()].map(k => (k + 0.5) / count * 100);
    const bx = leftSide ? 0 : W2, hx = leftSide ? W2 : 0, mx = W2 / 2;
    const minY = Math.min(...ys, 50), maxY = Math.max(...ys, 50);
    let inner = `<path d="M${hx} 50 H${mx} M${mx} ${minY.toFixed(1)} V${maxY.toFixed(1)}" fill="none" ${link}/>`;
    inner += ys.map(y => `<path d="M${mx} ${y.toFixed(1)} H${bx}" fill="none" ${link}/>`).join('');
    // §P0: 화면 path는 그대로 두고, PPTX export가 허브(hx,50)→각 카드(bx,y)를 네이티브 꺾임 커넥터로 뽑도록 메타 부착.
    const meta = `<g data-conn="branch" data-bend="H" data-parent="${hx},50" data-main="${bx}" data-children="${ys.map(y => y.toFixed(1)).join('|')}">${inner}</g>`;
    return `<div style="flex:0 0 ${W2}px;display:flex">${svg(W2, 100, meta, 'height:100%', 'none')}</div>`;
  };
  // 중앙 허브: 원 + 라벨(클릭 수정). 골격 소관 — ring 허브와 동일 규약
  const hubSz = Math.min(A.h * 0.42, A.w * 0.16);
  const hub = `<div style="flex:0 0 ${hubSz.toFixed(0)}px;display:flex;align-items:center;justify-content:center">
      <div data-node contenteditable="true" style="width:${hubSz.toFixed(0)}px;height:${hubSz.toFixed(0)}px;border-radius:50%;background:${a};color:${onColor(a)};display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:${Math.max(12, Math.round(hubSz * 0.13))}px;padding:10px;overflow:hidden">통합<br>플랫폼</div>
    </div>`;
  return `<div style="${bodyBox()};display:flex;gap:4px;align-items:stretch">${col(L)}${mkConnect(L.length, true)}${hub}${R.length ? mkConnect(R.length, false) : ''}${R.length ? col(R) : ''}</div>`;
}

// 수렴 깔때기(E-60 변형): 위 항목들 → 중앙 허브 → 아래 채널들. 항목은 공통 card, 허브·곡선밴드는 골격.
function drawFunnel() {
  const n = S.count, a = S.accent, A = areaPx();
  const half = Math.ceil(n / 2);
  const T = [...Array(half).keys()];
  const B = [...Array(n - half).keys()].map(x => x + half);
  const BAND = 48, HUB_H = 48, GAP = 8;
  const link = strokeAttr(lineOpts(), { nonScaling: true });
  const rows = B.length ? 2 : 1;
  const rowH = Math.max(48, (A.h - BAND * rows - HUB_H) / rows);
  const row = idxs => `<div style="flex:1 1 0;display:flex;gap:${GAP}px;min-height:0">${idxs.map(i =>
    card(i, { extra: 'flex:1 1 0;min-width:0;min-height:0', cellW: A.w / idxs.length - GAP, cellH: rowH })).join('')}</div>`;
  const W = Math.max(200, Math.round(A.w));
  const mid = BAND / 2, cxh = (W / 2).toFixed(1);
  // 곡선 수렴/발산: 칸 중심 ↔ 허브(가로 중앙). 수직 접선의 3차 베지어로 부드럽게.
  const band = (idxs, converge) => {
    const m = idxs.length;
    const cw = (W - (m - 1) * GAP) / m;
    const cxs = idxs.map((_, k) => (k * (cw + GAP) + cw / 2).toFixed(1));
    const minX = Math.min(...cxs.map(Number), W / 2), maxX = Math.max(...cxs.map(Number), W / 2);
    let inner;
    if (converge) {
      inner = `<path d="M${cxh} ${BAND} V${mid} M${minX.toFixed(1)} ${mid} H${maxX.toFixed(1)}" fill="none" ${link}/>`;
      inner += cxs.map(cx => `<path d="M${cx} 0 V${mid}" fill="none" ${link}/>`).join('');
    } else {
      inner = `<path d="M${cxh} 0 V${mid} M${minX.toFixed(1)} ${mid} H${maxX.toFixed(1)}" fill="none" ${link}/>`;
      inner += cxs.map(cx => `<path d="M${cx} ${mid} V${BAND}" fill="none" ${link}/>`).join('');
    }
    // §P0: 화면 path 유지. export는 허브(cxh,hubY)→각 카드(cx,cardY)를 네이티브 꺾임 커넥터로. converge=카드가 위(y=0)→허브 아래(y=BAND).
    const hubY = converge ? BAND : 0, cardY = converge ? 0 : BAND;
    const meta = `<g data-conn="branch" data-bend="V" data-parent="${cxh},${hubY}" data-main="${cardY}" data-children="${cxs.join('|')}">${inner}</g>`;
    return `<div style="flex:0 0 ${BAND}px;display:flex">${svg(W, BAND, meta, 'width:100%;height:100%', 'none')}</div>`;
  };
  const HUB_W = 0.46;
  const hub = `<div style="flex:0 0 ${HUB_H}px;display:flex;align-items:center;justify-content:center">
      <div data-node contenteditable="true" style="width:${Math.round(HUB_W * 100)}%;height:100%;border-radius:${HUB_H}px;background:${a};color:${onColor(a)};display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:15px;padding:6px 20px;overflow:hidden">통합 플랫폼</div>
    </div>`;
  return `<div style="${bodyBox()};display:flex;flex-direction:column;min-height:0">${row(T)}${band(T, true)}${hub}${B.length ? band(B, false) : ''}${B.length ? row(B) : ''}</div>`;
}

// ── 입출력 허브(io, #5): 좌 입력 카드군 → 중앙 단순 사각 허브 → 우 출력 카드군. connectH 점선 ──
//   레퍼 IR 465480 p24. 허브=hubBox(원칙① 미디어 공통·cell 토글). 좌/우 개수는 ioLeftN·ioRightN 독립(미설정=count 분배).
function drawIO() {
  const A = areaPx();
  const { effLeft, effRight, effTotal } = ioCounts();
  const L = [...Array(effLeft).keys()];
  const R = [...Array(effRight).keys()].map(x => x + effLeft);
  const colW = A.w * 0.26;
  const W2 = 64; // 연결 밴드 폭(뷰박스)
  const GAP = 8;
  // REL1: 좌우 개수 다르면 크기 통일 제안. OK면 많은 쪽 카드 높이로 양쪽 통일(적은 쪽 중앙+여백).
  const { sizeUnified } = ioSizeState(effLeft, effRight, '양쪽 카드 크기를 같게 맞출까요?');
  const maxN = Math.max(effLeft, effRight, 1);
  // 통일 높이: 많은 쪽 기준 1칸 높이. 적은 쪽도 이 높이로 고정(grow 금지) → 중앙 정렬·남는 세로공간 여백.
  const cellHU = Math.max(40, A.h / maxN - GAP);
  const cellH = (idxs) => sizeUnified ? cellHU : Math.max(40, A.h / Math.max(1, idxs.length) - GAP);
  // 통일 시 카드 flex를 0 1(고정 높이·grow 금지)로 바꿔 컬럼이 남는 세로공간을 중앙 여백으로 흡수.
  const cardFlex = idxs => sizeUnified ? `flex:0 0 ${cellH(idxs).toFixed(1)}px;min-height:0` : 'flex:1 1 0;min-height:0';
  const col = idxs => `<div style="flex:1;display:flex;flex-direction:column;gap:${GAP}px;min-width:0;min-height:0;justify-content:center">${idxs.map(i => card(i, { extra: cardFlex(idxs), cellW: colW, cellH: cellH(idxs) })).join('')}</div>`;
  // 밴드: 허브측 한 점(중앙 x, y=50) ↔ 카드측 여러 y. connectH(parentX, parentY, childYs, childX).
  //   현행(스트레치): 컬럼을 count로 균등 분할 → 중심 y=(k+0.5)/count.
  //   통일(OK): 카드 높이 cellHU 고정·중앙 정렬 → 실제 카드 중심 y를 컬럼 높이(A.h) 기준으로 계산해 선과 정합.
  const cardYs = count => {
    if (!sizeUnified) return [...Array(count).keys()].map(k => (k + 0.5) / count * 100);
    const total = count * cellHU + (count - 1) * GAP;
    const off = (A.h - total) / 2;                         // 중앙 정렬 시작 오프셋(px)
    return [...Array(count).keys()].map(k => (off + k * (cellHU + GAP) + cellHU / 2) / A.h * 100);
  };
  const band = (count, leftSide) => {
    const ys = cardYs(count);
    const hubX = leftSide ? W2 : 0, cardX = leftSide ? 0 : W2; // 허브는 밴드의 안쪽(허브 방향)
    const inner = connectH(hubX, 50, ys, cardX, lineOptsRaw());
    return `<div style="flex:0 0 ${W2}px;display:flex">${svg(W2, 100, inner, 'height:100%', 'none')}</div>`;
  };
  // 중앙 허브: hubBox(원칙① 미디어 공통) — cell 토글(키워드/아이콘/사진) 적용, accent 채움. 슬롯=effTotal(카드와 분리).
  //   크기 슬라이더 hubW·hubH(0.6~1.6)로 박스만 스케일. 연결선은 허브 크기와 무관하게 밴드 안쪽 점(50)에 정합.
  const hubW = Math.min(A.w * 0.24, 220) * hubMul('hubW'), hubH = Math.min(A.h * 0.5, 150) * hubMul('hubH');
  const hub = `<div style="flex:0 0 ${hubW.toFixed(0)}px;display:flex;align-items:center;justify-content:center;min-width:0">${hubBox(effTotal, '통합<br>플랫폼', `width:${hubW.toFixed(0)}px;max-width:100%;height:${hubH.toFixed(0)}px`, 12)}</div>`;
  return `<div style="${bodyBox()};display:flex;gap:4px;align-items:stretch">${col(L)}${band(L.length, true)}${hub}${band(R.length, false)}${col(R)}</div>`;
}

// ── 상하 수렴 허브(vio, #6): io의 축 회전판. 상단 카드행 + 하단 카드행 → 중앙 텍스트 허브로 connectV 수직 수렴 ──
//   레퍼 IR 494120 p14. 상/하 개수는 ioLeftN·ioRightN 독립(미설정=count 분배). io의 코드 재사용(축만 회전).
function drawVIO() {
  const A = areaPx();
  const { effLeft: nT, effRight: nB, effTotal } = ioCounts();
  const T = [...Array(nT).keys()];
  const B = [...Array(nB).keys()].map(x => x + nT);
  const BAND = 46, GAP = 10;
  const W = Math.max(200, Math.round(A.w));
  const cxh = W / 2;
  // 허브 높이 배율(hubH)만큼 허브 영역이 커지므로 행 높이 계산에서 미리 뺀다(무대밖 방지).
  const hubH = Math.round(56 * hubMul('hubH'));
  const rowH = Math.max(48, (A.h - BAND * 2 - hubH) / 2);
  // REL1: 상하 개수 다르면 크기 통일 제안. OK면 많은 쪽 카드 폭으로 양쪽 통일(적은 쪽 중앙+여백), NO면 현행 스트레치.
  const { sizeUnified } = ioSizeState(nT, nB, '상하 카드 크기를 같게 맞출까요?');
  const maxCards = Math.max(T.length, B.length, 1);
  const cwCommon = (W - (maxCards - 1) * GAP) / maxCards;   // 많은 쪽 기준 공통폭(통일 시 양쪽 카드 폭)
  // 통일(OK): 두 행 모두 cwCommon 고정폭 카드를 가운데 정렬(flex:0 1) → 적은 행은 남는 가로공간이 여백, 상하 대칭.
  // 스트레치(NO): 각 행이 자기 개수로 폭 균등분배(flex:1 1 0, 풀폭) — 현행 비대칭 유지.
  const cwFor = m => sizeUnified ? cwCommon : (W - (m - 1) * GAP) / m;
  const cardFlex = m => sizeUnified ? `flex:0 1 ${cwCommon.toFixed(1)}px` : 'flex:1 1 0';
  const row = idxs => `<div style="flex:1 1 0;display:flex;gap:${GAP}px;min-height:0;justify-content:center">${idxs.map(i =>
    card(i, { extra: `${cardFlex(idxs.length)};min-width:0;min-height:0`, cellW: cwFor(idxs.length), cellH: rowH })).join('')}</div>`;
  // 밴드: 카드행(여러 x) ↔ 허브(중앙 x). connectV(parentX, parentY, childXs, childY).
  //   각 행 실제 폭(cwFor)·중앙정렬 기하로 연결점 계산 → 통일/스트레치 어느 모드든 카드 중심에 정합.
  const band = (idxs, top) => {
    const m = idxs.length;
    const cw = cwFor(m);
    const rowW = m * cw + (m - 1) * GAP;
    const startX = (W - rowW) / 2;                     // 중앙 정렬된 행의 시작 x
    const cxs = idxs.map((_, k) => startX + k * (cw + GAP) + cw / 2);
    const hubY = top ? BAND : 0, cardY = top ? 0 : BAND;
    const inner = connectV(cxh, hubY, cxs, cardY, lineOptsRaw());
    return `<div style="flex:0 0 ${BAND}px;display:flex">${svg(W, BAND, inner, 'width:100%;height:100%', 'none')}</div>`;
  };
  // 중앙 허브: hubBox(원칙① 미디어 공통) — cell 토글 적용, accent 채움. 슬롯=effTotal(카드와 분리).
  //   크기 슬라이더 hubW(폭 %)·hubH(높이 px) 스케일. 연결선은 허브 크기와 무관하게 카드/허브중앙(cxh)에 정합.
  const hubWpct = Math.min(90, Math.round(62 * hubMul('hubW'))); // 본문폭 대비 %
  const hub = `<div style="flex:0 0 ${hubH}px;display:flex;align-items:center;justify-content:center">${hubBox(effTotal, '통합 허브', `width:${hubWpct}%;height:100%`, 12)}</div>`;
  return `<div style="${bodyBox()};display:flex;flex-direction:column;min-height:0">${row(T)}${band(T, true)}${hub}${band(B, false)}${row(B)}</div>`;
}

// connectH/connectV에 넘길 옵션(점선 고정 — 브리프). lineOpts 팔레트 색은 유지, dash만 점선 강제.
function lineOptsRaw() { const lo = lineOpts(); return { color: lo.color, width: lo.width, dash: 'dot' }; }

// ── 방사 허브(radial, D1v3 확정): 중앙 허브 + 요인 카드. 연결선 절대 없음(허브-그리드형). ──
//   레퍼 D1(38.co.kr IR) 재재목업 판정. 항목 4/6/8(짝수) — 홀수/2·3·5·7은 내부에서 clamp.
//   배치 seg 2모드: 정렬형(align, 4=상하좌우/6=좌3우3/8=좌4우4) / 원형(circle, 12시부터 등각·y등간격 스냅).
//   요인 = 공통 card()(원칙①, io/vio와 동일 규약 — 사진/아이콘 셀 자동). 허브 = hubBox(포인트색+흰 텍스트).
//   radial* 키는 state.js 미정의 → 여기서 def 폴백(브리프: state.js 불가침).
function radialOpt(k, def) { const v = S[k]; return v == null ? def : v; }
function radialNum(k, def, lo, hi) { const v = +radialOpt(k, def); return Math.max(lo, Math.min(hi, isFinite(v) ? v : def)); }
// 항목수 → 짝수 4/6/8로 clamp(홀수 내림·2·3→4·5→4·7→6). 게이트가 n2/n3/n7도 돌리므로 필수.
function radialCount() {
  const n = Math.max(2, Math.min(8, S.count | 0));
  if (n <= 4) return 4;
  if (n <= 6) return 6;
  return 8;
}
// 허브 모양(hubShape 0=네모↔1=원). baseR = 원 기준 반경(px). 원이면 hubSize 1축(정원), 네모류면 hubW·hubH 개별.
//   센터 좌표 고정(호출부가 cx-w/2, cy-h/2로 배치). 반환 { w, h, radius }.
function radialHubGeom(baseR) {
  const shape = radialNum('hubShape', 1, 0, 1);
  if (shape >= 0.85) {
    const d = 2 * baseR * radialNum('hubSize', 1, 0.6, 1.5);
    return { w: d, h: d, radius: d / 2 };
  }
  const w = 2 * baseR * radialNum('hubW', 1, 0.6, 1.6);
  const h = 2 * baseR * radialNum('hubH', 1, 0.6, 1.6);
  // radius = shape 보간(1→둥근네모 min변 절반 근접, 0→각짐 12px). 0.85 미만 구간을 0~1로 재정규화.
  const t = shape / 0.85;
  const radius = Math.round(12 + t * (Math.min(w, h) * 0.5 - 12));
  return { w, h, radius };
}
// 카드 한 장을 절대배치(중심 cx,cy — px). 공통 card() 그대로(사진/아이콘 셀 자동).
function radialCardAt(i, cx, cy, cw, ch, A) {
  const l = ((cx - cw / 2) / A.w * 100).toFixed(2), t = ((cy - ch / 2) / A.h * 100).toFixed(2);
  const w = (cw / A.w * 100).toFixed(2), h = (ch / A.h * 100).toFixed(2);
  return `<div style="position:absolute;left:${l}%;top:${t}%;width:${w}%;height:${h}%">`
    + card(i, { cellW: cw, cellH: ch, extra: 'width:100%;height:100%' }) + `</div>`;
}
function drawRadial() {
  const A = areaPx();
  const n = radialCount();
  const seg = (S.radialSeg === 'circle') ? 'circle' : 'align';
  const cx = A.w / 2, cy = A.h / 2;
  const pos = [];    // 카드 {x,y,cw,ch} — 중심 + 개별 크기
  let hub;
  if (seg === 'align') {
    // 정렬형: 허브 중심↔카드 열 수평거리 = radialGap. 카드는 좌우 열(또는 상하좌우) 세로 등간격.
    const gap = radialNum('radialGap', 235, 150, 320);
    // 카드 폭: 허브 bbox와 안 겹치도록 gap·영역폭으로 상한. 허브 반경도 gap−cw/2 안쪽으로 잡아 겹침 차단.
    const cw = Math.max(130, Math.min(A.w * 0.3, 280));
    if (n === 4) {
      // 4=상하좌우. 상하 카드가 허브 위/아래에 오므로 허브 반경은 상하 여유로도 제한.
      const ch = Math.max(52, Math.min(A.h * 0.18, 84));
      hub = radialHubGeom(Math.max(60, Math.min(gap - cw / 2 - 20, A.h * 0.5 - ch - 40, 130)));
      const dy = hub.h / 2 + ch / 2 + Math.max(24, A.h * 0.06);
      pos.push({ x: cx, y: cy - dy, cw, ch }, { x: cx + gap, y: cy, cw, ch },
               { x: cx, y: cy + dy, cw, ch }, { x: cx - gap, y: cy, cw, ch });
    } else {
      // 6=좌3우3, 8=좌4우4. 두 열 좌우 대칭·세로 등간격. 허브 반경은 gap·카드폭에 안 닿게.
      const per = n / 2;
      const ch = Math.max(48, Math.min((A.h - 24 * (per - 1)) / per, 88));
      hub = radialHubGeom(Math.max(60, Math.min(gap - cw / 2 - 20, A.h * 0.42, 150)));
      const span = Math.min(A.h - ch - 8, (per - 1) * (ch + 22)); // 열 전체 세로 폭(인접 간격 ≥ ch+22)
      const ys = [...Array(per).keys()].map(k => cy - span / 2 + k * span / (per - 1));
      ys.forEach(y => pos.push({ x: cx - gap, y, cw, ch }));   // 좌 열
      ys.forEach(y => pos.push({ x: cx + gap, y, cw, ch }));   // 우 열
    }
  } else {
    // 원형: 12시(-90°)부터 시계방향 등각으로 x, 카드 y는 등간격 스냅(D1v3 교정: 세로 벌어짐 보정).
    //   카드가 사각이라 넓으면 허브를 파고든다 → 카드를 좁히고 반지름을 카드/허브 반경 합 이상으로.
    const cw = Math.max(110, Math.min(A.w * 0.2, 200));
    const ch = Math.max(46, Math.min(A.h * 0.15, 76));
    // 반지름: 카드 반대각(hypot/2)+허브반경+여백 이상. 영역(무대) 안에도 수용되게 상한.
    const Rr = Math.min((A.w - cw) / 2 - 6, (A.h - ch) / 2 - 6, Math.max(A.h * 0.42, A.h * 0.2 + Math.hypot(cw, ch) / 2));
    const hubR = Math.max(56, Rr - Math.hypot(cw, ch) / 2 - 26);        // 카드가 안 닿는 허브 반경(여백 26px)
    hub = radialHubGeom(hubR);
    if (n === 4) {
      pos.push({ x: cx, y: cy - Rr, cw, ch }, { x: cx + Rr, y: cy, cw, ch },
               { x: cx, y: cy + Rr, cw, ch }, { x: cx - Rr, y: cy, cw, ch });
    } else {
      const raw = [...Array(n).keys()].map(i => {
        const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
        return { x: cx + Rr * Math.cos(ang), y: cy + Rr * Math.sin(ang) };
      });
      // y 등간격 스냅: 고유 y단계 개수만큼 ymin~ymax를 균일 분포로 재배치.
      const ys = raw.map(p => p.y);
      const ymin = Math.min(...ys), ymax = Math.max(...ys);
      const uniq = [...new Set(ys.map(v => Math.round(v)))].sort((p, q) => p - q);
      const step = uniq.length > 1 ? (ymax - ymin) / (uniq.length - 1) : 0;
      const idxOf = v => uniq.reduce((bi, u, k) => Math.abs(u - v) < Math.abs(uniq[bi] - v) ? k : bi, 0);
      raw.forEach(p => pos.push({ x: p.x, y: ymin + idxOf(p.y) * step, cw, ch }));
    }
  }
  const cardsHtml = pos.map((p, i) => radialCardAt(i, p.x, p.y, p.cw, p.ch, A)).join('');
  // 허브: 센터 고정(cx,cy). hubBox(원칙① 미디어 공통·cell 토글) — 슬롯 i=n(카드와 분리).
  const hx = cx - hub.w / 2, hy = cy - hub.h / 2;
  const hubHtml = `<div style="position:absolute;left:${(hx / A.w * 100).toFixed(2)}%;top:${(hy / A.h * 100).toFixed(2)}%;width:${(hub.w / A.w * 100).toFixed(2)}%;height:${(hub.h / A.h * 100).toFixed(2)}%">`
    + hubBox(n, '핵심<br>주제', 'width:100%;height:100%', hub.radius) + `</div>`;
  return `<div style="${bodyBox()};position:relative">${cardsHtml}${hubHtml}</div>`;
}

export const layouts = { 'rel-hub': drawHub, 'rel-funnel': drawFunnel, 'rel-io': drawIO, 'rel-vio': drawVIO, 'rel-radial': drawRadial };
