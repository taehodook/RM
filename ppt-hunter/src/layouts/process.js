// layouts/process.js — 순서 대분류 draw. ★ 2026-06-17 card 기반 재작성(원칙① 복원).
//   신형 prc* 컴포넌트가 card 미사용이라 칸내용(아이콘/사진)·슬라이더가 안 먹던 버그 수정.
//   형태 = 배치 골격(번호/연결자/진행선/레일/계단)일 뿐, 칸은 전부 공통 card(cell·슬라이더 자동).
//   prcChev(셰브론)는 도형이 좁아 미디어 waiver가 정당 → 기존 drawChevron으로 통합(chevflow와 공유).
import { S, set } from '../state.js';
import { card, photoBox, circleDiscCy, circleCellFs } from '../card.js';
import { keyword, desc } from '../content.js';
import { series, luminance, tint, onColor, accentInk } from '../colors.js';
import { svg, fo, elbow, arrowLine, arrowHead } from '../svg.js';
import { areaPx, areaPxLive, bodyBox, lineOpts } from '../layout-core.js';
import { suggest, dismiss } from '../confirm.js';
import { circleMul, circleEmph, circleSep, circleTimeline, circleBadge, circleTopH, circleBelowReserve } from '../circlelib.js';

const clampP = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ── v10.2 원형 순서(cellShape:circle) — 가로 원형 행 + 연결(화살표 체인/상단 타임라인선). ──
//   mode: 'chain'(prcArrow) | 'num'(prcNum) | 'bar'(prcBar 진행선). 공통 = 가로 균등 원 + 연결/배지.
//   원+카드 결합(circleCard·C9)은 아래 drawCircleCardCombine으로 분기.
function drawCircleProcess(mode) {
  if (S.circleCard) return drawCircleCardCombine();
  // 실측 폭(areaPxLive) 사용 — 오버레이 svg 좌표(명목)와 실그리드가 1:1이 돼 연결선·배지 촉이 원에 정확히 정합(드리프트 0).
  const n = S.count, a = S.accent, A = areaPxLive();
  const W = A.w, H = A.h;
  const colGap = 24;
  const cellW = (W - colGap * (n - 1)) / n;
  // 좁은 구역(멀티도식): 한 줄 원이 너무 작아 원 안 키워드가 한두 글자씩 세로로 깨진다 →
  //   2줄 접기(원칙② — clist drawCircleGrid와 동형). 넓은 무대에선 cellW가 커 발동 안 함(기존 룩 불변).
  if (n >= 3 && cellW < 56) return drawCircleProcessFolded(mode);
  const scale = clampP(+S.circleScale || 1, 0.5, 1.3);   // P2-3 원 크기 슬라이더
  // 원 직경 상한 = [위 topH + 원 + 아래텍스트]가 셀(H) 안에 들어가게. 위/아래 예약 뺀 잔여로 캡.
  const fsC = circleCellFs(cellW, H);
  const availH = Math.max(48, H - circleTopH(fsC) - circleBelowReserve(fsC) - 8);
  const baseD = Math.round(clampP(Math.min(cellW * 0.78, availH) * scale, 40, 150));
  // 셀 중심 x(원 수평중심) — 균등 그리드.
  const cellCx = i => i * (cellW + colGap) + cellW / 2;
  const oc = onColor(a);
  // 직경 먼저 계산 → 공통 원중심선(discCy). 크기변주(d 가변)여도 모든 원을 이 선에 정렬(circleCy)해 진행선/체인/타임라인이 관통.
  const dOf = [];
  for (let i = 0; i < n; i++) dOf[i] = Math.round(Math.min(baseD * circleMul(i, n), cellW - 8, H * 0.9));
  const maxD = Math.max(...dOf);
  const discCy = circleDiscCy(cellW, H, maxD);   // 최대 원 기준 공통 중심선(card와 동일 계산)
  let cells = '', overlays = '';
  for (let i = 0; i < n; i++) {
    cells += `<div style="position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0">`
      + card(i, { circle: true, circleD: dOf[i], circleEmph: circleEmph(i, n), cellW, cellH: H, circleCy: discCy, extra: 'width:100%;height:100%' })
      + `</div>`;
    // 원 상단 번호 배지(C6·R6) — 원 윗변 걸침. discTop = discCy - d/2(정확값). W 전달로 left %(D5 가로센터).
    overlays += circleBadge(i, cellCx(i), discCy - dOf[i] / 2, dOf[i], a, oc, W);
  }
  // 연결: chain 모드 = 원 사이 화살표(circleSep arrow 재사용) 또는 timeline 선. bar 모드 = 진행선(선 기반).
  const conn = S.circleConn || 'arrow';
  let lines = '';
  if (mode === 'bar') {
    lines = circleBarLine(n, cellCx, discCy, W, H, a);
  } else if (conn === 'timeline') {
    lines = circleTimeline(cellCx(0), cellCx(n - 1), discCy, W, H, a);
  } else {
    // 화살표 체인: 인접 원 사이 gap에 화살표. circleSep(arrow 강제).
    for (let i = 0; i < n - 1; i++) {
      const x0 = cellCx(i) + dOf[i] / 2 + 4;
      const x1 = cellCx(i + 1) - dOf[i + 1] / 2 - 4;
      if (x1 > x0) lines += chainArrow(x0, x1, discCy, W, H, a);
    }
  }
  // gap을 %(폭 대비)로 → 실폭 스케일 시 그리드 gap과 오버레이 svg 좌표(명목 W 기준 스케일)가 동일하게 늘어나
  //   원 실위치와 연결선/배지가 정확히 정합(명목≠실폭 드리프트 제거). 절대 px gap이면 gap만 안 늘어 촉이 옆 원 침범(E류).
  const gapPct = (colGap / W * 100).toFixed(4);
  return `<div style="${bodyBox()};position:relative">`
    + `${lines}`
    + `<div style="position:absolute;inset:0;display:grid;grid-template-columns:repeat(${n},1fr);gap:${gapPct}%;z-index:1">${cells}</div>`
    + `${overlays}</div>`;
}
// 원형 순서 2줄 접기(좁은 구역 전용) — perRow=ceil(n/2)×2행. 연결선(체인/타임라인/진행선)·번호배지는
//   행 안에서만 그린다(행 넘김은 읽기 순서로 이어짐 — snake와 동일 관례). 각 행은 자기 공통 중심선(discCy)에 정렬.
function drawCircleProcessFolded(mode) {
  const n = S.count, a = S.accent, A = areaPxLive();
  const perRow = Math.ceil(n / 2), rows = 2;
  const colGap = 22, rowGap = 18;
  const cellW = (A.w - colGap * (perRow - 1)) / perRow;
  const cellH = (A.h - rowGap * (rows - 1)) / rows;
  const scale = clampP(+S.circleScale || 1, 0.5, 1.3);
  const fsC = circleCellFs(cellW, cellH);
  const availH = Math.max(48, cellH - circleTopH(fsC) - circleBelowReserve(fsC) - 8);
  const baseD = Math.round(clampP(Math.min(cellW * 0.78, availH) * scale, 40, 150));
  const oc = onColor(a);
  const conn = S.circleConn || 'arrow';
  const dOf = i => Math.round(Math.min(baseD * circleMul(i, n), cellW - 8, cellH * 0.9));
  const rowHtml = (r) => {
    const start = r * perRow, end = Math.min(start + perRow, n), cnt = end - start;
    if (cnt <= 0) return '';
    const rowW = perRow * cellW + colGap * (perRow - 1);   // 행 명목 폭(=A.w)
    const cellCx = c => c * (cellW + colGap) + cellW / 2;
    const dRow = [];
    for (let k = start; k < end; k++) dRow[k - start] = dOf(k);
    const maxD = Math.max(...dRow);
    const discCy = circleDiscCy(cellW, cellH, maxD);
    let cells = '', overlays = '';
    for (let k = start; k < end; k++) {
      const c = k - start;
      cells += `<div style="position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0">`
        + card(k, { circle: true, circleD: dRow[c], circleEmph: circleEmph(k, n), cellW, cellH, circleCy: discCy, extra: 'width:100%;height:100%' })
        + `</div>`;
      overlays += circleBadge(k, cellCx(c), discCy - dRow[c] / 2, dRow[c], a, oc, rowW);
    }
    let lines = '';
    if (mode === 'bar') {
      lines = circleBarLine(cnt, cellCx, discCy, rowW, cellH, a);
    } else if (conn === 'timeline') {
      lines = circleTimeline(cellCx(0), cellCx(cnt - 1), discCy, rowW, cellH, a);
    } else {
      for (let c = 0; c < cnt - 1; c++) {
        const x0 = cellCx(c) + dRow[c] / 2 + 4, x1 = cellCx(c + 1) - dRow[c + 1] / 2 - 4;
        if (x1 > x0) lines += chainArrow(x0, x1, discCy, rowW, cellH, a);
      }
    }
    const gapPct = (colGap / rowW * 100).toFixed(4);
    return `<div style="position:relative;height:${cellH.toFixed(1)}px">${lines}`
      + `<div style="position:absolute;inset:0;display:grid;grid-template-columns:repeat(${perRow},1fr);gap:${gapPct}%;z-index:1">${cells}</div>`
      + `${overlays}</div>`;
  };
  const rowsHtml = [...Array(rows).keys()].map(rowHtml).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;justify-content:center;gap:${rowGap}px">${rowsHtml}</div>`;
}
// 체인 화살표 한 개(수직 센터·촉 크기 circleSepHead). 등방 svg.
function chainArrow(x0, x1, cy, W, H, a) {
  const hs = clampP(+S.circleSepHead || 1, 0.5, 1.6);
  const c = tint(a, -0.05);
  const w = Math.max(1, x1 - x0);
  const inner = arrowLine(0, cy, w, cy, { color: c, width: 1.7 * hs, headStyle: S.arrowHead || 'tri' });
  return `<div data-deco="1" data-handle="line:corner" style="position:absolute;left:${x0.toFixed(1)}px;top:0;width:${w.toFixed(1)}px;height:${H.toFixed(1)}px;pointer-events:auto;z-index:2">${svg(w, H, inner, 'width:100%;height:100%')}</div>`;
}
// prcBar 원형 진행선(R6): 선 기반(도형 아님). 굵기 0.5~·round/butt·투명도. 첫원~마지막원 관통.
function circleBarLine(n, cellCx, cy, W, H, a) {
  const bw = clampP(+S.circleBarW || 2, 0.5, 8);
  const cap = (S.circleBarCap || 'round') === 'butt' ? 'butt' : 'round';
  const op = clampP(+S.circleBarOpacity == null ? 1 : +S.circleBarOpacity, 0.2, 1);
  const c = tint(a, 0.4);
  const x0 = cellCx(0), x1 = cellCx(n - 1);
  const inner = `<line x1="${x0.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${a}" stroke-width="${bw}" stroke-linecap="${cap}" opacity="${op}"/>`;
  return `<div data-deco="1" data-handle="line:corner" style="position:absolute;left:0;top:0;width:${W.toFixed(1)}px;height:${H.toFixed(1)}px;pointer-events:auto;z-index:0">${svg(W, H, inner, 'width:100%;height:100%')}</div>`;
}
// 원+카드 결합형(C9·R9): 각 항목 = 위 원(반쯤 얹힘) + 아래 설명카드. 가로 균등.
//   설명카드 내용 = d(설명만)|kd(키워드+설명)|kdd(키워드+구분선+설명). 카드 높이 배율·원↔키워드 간격 조절.
function drawCircleCardCombine() {
  const n = S.count, a = S.accent, A = areaPxLive();
  const W = A.w, H = A.h, colGap = 20;
  const cellW = (W - colGap * (n - 1)) / n;
  const scale = clampP(+S.circleScale || 1, 0.5, 1.3);   // P2-3
  const d = Math.round(clampP(Math.min(cellW * 0.5, H * 0.26) * scale, 34, 84));  // P2-8 원 축소
  const cardH = Math.round(clampP(H * 0.62 * (clampP(+S.circleCardH || 1, 0.6, 1.6)), 80, H - d * 0.6));
  const body = S.circleCardBody || 'kd';
  const oc = onColor(a);
  const cells = [...Array(n).keys()].map(i => {
    // 원(disc만·번호 강제) + 별도 설명카드. 카드에 키워드가 있으므로 원엔 번호(중복 방지).
    const disc = card(i, { circle: true, circleD: d, circleEmph: circleEmph(i, n), circleDiscOnly: true, cellW, cellH: d });
    // 설명카드: 원이 상단에 반쯤 얹히도록 카드 상단 패딩 = 원 반경. margin-top 음수로 원을 카드 위로.
    const kwFs = 14, dFs = 12;
    let cardInner = '';
    const lowerMode = ['photo', 'kpi', 'tags'].includes(body) ? body : 'none';
    const textBody = lowerMode === 'none' ? body : 'kd';
    const lowerH = Math.round(cardH * clampP(+S.circleCardLowerH || 0.24, 0.12, 0.45));
    const hasKw = textBody !== 'd' && S.textMode !== 'desc' && S.textMode !== 'none';
    if (hasKw) cardInner += `<div class="kw" data-el="kw" style="font-weight:700;font-size:${kwFs}px;color:#000;text-align:center;line-height:1.2;margin-top:${Math.round(d * 0.55)}px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${keyword(i, S.kwAmt, S.cat)}</div>`;
    if (textBody === 'kdd') { const dw = clampP(+S.circleCardDivW || 60, 8, 100); cardInner += `<div data-divider="1" data-handle="line:corner" style="width:${dw}%;height:0;border-top:1px solid ${tint(a, 0.4)};margin:6px auto"></div>`; }
    if (S.textMode !== 'kw' && S.textMode !== 'none') {   // both·desc(설명만) 둘 다 설명 표시
      const mt = (textBody === 'd' || S.textMode === 'desc') ? Math.round(d * 0.55) : 6; // desc-only=키워드 없으니 원 아래 바로
      const lines = lowerMode === 'none' ? 4 : 2;
      cardInner += `<div class="desc" data-el="desc" style="font-size:${dFs}px;color:#000;text-align:center;line-height:1.4;margin-top:${mt}px;display:-webkit-box;-webkit-line-clamp:${lines};-webkit-box-orient:vertical;overflow:hidden">${desc(S.descAmt, S.cat)}</div>`;
    }
    if (lowerMode === 'photo') {
      cardInner += `<div style="width:100%;height:${lowerH}px;margin-top:auto;padding-top:8px;border-top:1px solid ${tint(a, 0.62)};box-sizing:border-box">${photoBox(i, 'width:100%;height:100%;border-radius:9px')}</div>`;
    } else if (lowerMode === 'kpi') {
      const vals = ['+32%', '2.4x', '91%', '₩8.5B', '12M', '4.8'];
      cardInner += `<div style="width:100%;height:${lowerH}px;margin-top:auto;display:flex;align-items:center;justify-content:center;gap:8px;border-top:1px solid ${tint(a, 0.62)};box-sizing:border-box">`
        + `<span data-el="stat" contenteditable="true" style="font-family:'Montserrat',var(--font);font-size:${Math.max(18, Math.min(30, lowerH * 0.44))}px;font-weight:900;line-height:1;color:${accentInk(a)};letter-spacing:-.01em">${vals[i % vals.length]}</span>`
        + `<span contenteditable="true" style="font-size:${Math.max(9, Math.min(12, lowerH * 0.22))}px;font-weight:750;color:#475569">Target</span></div>`;
    } else if (lowerMode === 'tags') {
      const tags = ['Owner', 'KPI', 'Due'];
      cardInner += `<div class="desc" data-el="desc" style="width:100%;height:${lowerH}px;margin-top:auto;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:5px;overflow:hidden;border-top:1px solid ${tint(a, 0.62)}">${tags.map(t => `<span contenteditable="true" style="border:1px solid ${tint(a, 0.55)};background:#fff;border-radius:999px;padding:3px 8px;font-size:10px;font-weight:750;color:${accentInk(a)}">${t}</span>`).join('')}</div>`;
    }
    const cardBox = `<div data-node data-handle="circleCombo:box" style="width:100%;height:${cardH}px;background:${tint(a, 0.9)};border:1px solid ${tint(a, 0.62)};border-radius:${Math.round(12 * clampP(+S.cardRound || 1, 0, 2))}px;padding:0 12px 12px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;align-items:center">${cardInner}</div>`;
    // 원을 카드 위로 반쯤 겹치게: 컬럼에서 원(음수 margin-bottom 없이) → 카드가 원 아래 절반 감쌈.
    //   원 data-node ↔ 카드 data-node 겹침 허용(선언쌍). 원=overlap-id, 카드=allow-overlap.
    const oid = `cc${i}`;
    const discAllow = disc.replace('data-node', `data-node data-overlap-id="${oid}"`);
    const cardAllow = cardBox.replace('data-node', `data-node data-allow-overlap="${oid}"`);
    return `<div style="display:flex;flex-direction:column;align-items:center;min-width:0">`
      + `<div style="position:relative;z-index:2;margin-bottom:-${Math.round(d * 0.5)}px">${discAllow}</div>`
      + cardAllow + `</div>`;
  }).join('');
  return `<div style="${bodyBox()};display:flex;align-items:flex-start;justify-content:center;gap:${colGap}px">${cells}</div>`;
}

// ── 셰브론 단계 (D-43). 셰브론 도형이 곧 칸 배경 → fo()+card(plain). chevflow(contrast)·순서 셰브론 공유.
function drawChevron() {
  const n = S.count, A = areaPx();
  const cols = series(S.accent, n).reverse();
  const W = A.w, H = A.h;
  const sharp = Math.max(0.4, Math.min(1.8, +S.chevSharp || 1));
  const notch = Math.min(48, (W / n) * 0.22 * sharp);
  const gap = 4 * Math.max(0.5, Math.min(2, +S.chevGap || 1));
  const cw = (W - notch - gap * (n - 1)) / n;
  // 도형(polygon)과 글자(card)를 분리: 배경 svg는 par=none으로 가로 꽉·높이만 띠 두께를 따른다.
  //   글자는 svg 밖 HTML 오버레이(%) → par 스케일을 안 받아 비등방 왜곡 없이 정상 비율 유지(폰트는 card 자동).
  let poly = '', cards = '';
  for (let i = 0; i < n; i++) {
    const x = i * (cw + gap);
    const pts = [[x, 0], [x + cw, 0], [x + cw + notch, H / 2], [x + cw, H], [x, H]];
    if (i > 0) pts.push([x + notch, H / 2]);
    poly += `<polygon points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="${cols[i]}"/>`;
    // 정렬: 모든 칸을 셰브론 시각 중심(cxc)에 동일 공식으로 center → notch·높이가 바뀌어도 칸 간 어긋남 없음.
    //   안전폭 cw-notch는 좌우 대칭으로 노치(왼쪽 H/2)·촉(오른쪽)·상하 모서리를 모두 칸 안에 둔다(chevband 규약).
    const cxc = x + (cw + notch) / 2;
    // 좁은 구역(멀티도식): 안전폭(cw-notch)이 얇으면 마지막 촉 영역이 폭을 먹어 kw가 실잘림 →
    //   글자는 한 줄로 세로 중앙(=셰브론 최광부 밴드)에 놓이므로 안전폭을 notch의 35%만 감산해 완화.
    //   넓은 무대에선 cw-notch ≥ 64라 발동 안 함(기존 룩 불변).
    const fwFull = cw - notch;
    const fw = Math.max(40, fwFull < 64 ? cw - notch * 0.35 : fwFull);
    const roomy = fw >= 130 && H >= 60;
    cards += `<div style="position:absolute;left:${(cxc / W * 100).toFixed(2)}%;top:0;transform:translateX(-50%);width:${(fw / W * 100).toFixed(2)}%;height:100%">`
      + card(i, { plain: true, ink: luminance(cols[i]) > 0.3 ? 'dark' : 'light', accent: cols[i], compact: !roomy, cellW: fw, cellH: H, extra: 'width:100%;height:100%' })
      + `</div>`;
  }
  const bg = svg(W, H, poly, 'position:absolute;inset:0', 'none');
  return `<div style="${bodyBox()};position:relative">${bg}<div style="position:absolute;inset:0">${cards}</div></div>`;
}

// ── 카드+삼각 연결자: 가로 균등 card + ▶ 연결자. 결과 강조 시 마지막 칸 채움(chain 흡수) ──
function drawPrcArrow() {
  if (S.cellShape === 'circle') return drawCircleProcess('chain');  // v10.2 원형 순서(화살표 체인/타임라인)
  const n = S.count, a = S.accent, A = areaPx();
  const aw = 26;
  const cellW = (A.w - aw * (n - 1)) / n, cellH = A.h;
  // 좁은 구역(멀티도식): 카드가 너무 얇아 키워드·설명이 세로로 깨진다 → 2줄 접기(원칙②).
  //   넓은 무대에선 cellW가 커 발동 안 함(기존 룩 불변).
  if (n >= 3 && cellW < 70) return drawPrcArrowFolded();
  const empLast = S.emphasizeLast !== false;
  const conn = `<div data-el="line" data-handle="line:corner" style="flex:0 0 ${aw}px;display:flex;align-items:center;justify-content:center;color:${accentInk(a)};font-size:16px;line-height:1;cursor:pointer">&#9654;</div>`;
  const cells = [...Array(n).keys()].map(i => card(i, { filled: empLast && i === n - 1, extra: 'flex:1', cellW, cellH, valign: 'center' })).join(conn);
  return `<div style="${bodyBox()};display:flex;align-items:stretch">${cells}</div>`;
}
// 카드+삼각 2줄 접기(좁은 구역 전용) — perRow=ceil(n/2)×2행. 각 행 안에서 ▶ 연결(행 넘김은 읽기 순서).
function drawPrcArrowFolded() {
  const n = S.count, a = S.accent, A = areaPx();
  const aw = 26, rowGap = 14;
  const perRow = Math.ceil(n / 2), rows = 2;
  const cellW = (A.w - aw * (perRow - 1)) / perRow;
  const cellH = (A.h - rowGap * (rows - 1)) / rows;
  const empLast = S.emphasizeLast !== false;
  const conn = `<div data-el="line" data-handle="line:corner" style="flex:0 0 ${aw}px;display:flex;align-items:center;justify-content:center;color:${accentInk(a)};font-size:16px;line-height:1;cursor:pointer">&#9654;</div>`;
  const rowHtml = (r) => {
    const start = r * perRow, end = Math.min(start + perRow, n);
    if (end <= start) return '';
    const cells = [];
    for (let k = start; k < end; k++) cells.push(card(k, { filled: empLast && k === n - 1, extra: 'flex:1', cellW, cellH, valign: 'center' }));
    return `<div style="flex:1 1 0;display:flex;align-items:stretch;min-height:0">${cells.join(conn)}</div>`;
  };
  const rowsHtml = [...Array(rows).keys()].map(rowHtml).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:${rowGap}px">${rowsHtml}</div>`;
}

// ── 큰 번호 단계: 번호(골격) 위 + card. 가로 균등 그리드 ──
function drawPrcNum() {
  if (S.cellShape === 'circle') return drawCircleProcess('num');   // v10.2 원형 순서
  const n = S.count, a = S.accent, A = areaPx();
  const gap = 12;
  const numFs = Math.round(Math.min(56, Math.max(26, A.h * 0.2)) * (S.numScale || 1));
  const cellW = A.w / n - gap, cellH = Math.max(40, A.h - numFs - 16);
  const cells = [...Array(n).keys()].map(i =>
    `<div style="display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0">`
    + `<div data-el="stepnum" data-node data-handle="prcNum:box" contenteditable="true" style="flex:0 0 auto;font-weight:800;font-size:${numFs}px;color:${accentInk(a)};line-height:1;letter-spacing:-.02em;outline:none">${String(i + 1).padStart(2, '0')}</div>`
    + `<div style="flex:1;display:flex;min-height:0">${card(i, { extra: 'flex:1', cellW, cellH, valign: 'center' })}</div></div>`).join('');
  return `<div style="${bodyBox()};display:grid;grid-template-columns:repeat(${n},1fr);gap:${gap}px;align-items:stretch">${cells}</div>`;
}

// ── 진행 바 단계: 상단 진행선 + 번호 점(골격) + 아래 card ──
function drawPrcBar() {
  if (S.cellShape === 'circle') return drawCircleProcess('bar');   // v10.2 원형 진행바(선 기반 진행선)
  const n = S.count, a = S.accent, A = areaPx();
  const gap = 12;
  const dotD = Math.round(Math.min(46, Math.max(34, A.h * 0.12)) * (S.barDotScale || 1));
  const barH = dotD + 8;
  const track = tint(a, 0.74);
  const cellW = A.w / n - gap, cellH = Math.max(40, A.h - barH - 8);
  const edge = `calc((100% - ${gap * (n - 1)}px) / ${2 * n})`;
  const dots = [...Array(n).keys()].map(i =>
    `<div style="display:flex;align-items:center;justify-content:center;min-width:0">`
     + `<div data-node data-el="badge" data-handle="prcDot:box" style="width:${dotD}px;height:${dotD}px;border-radius:50%;background:${a};display:flex;align-items:center;justify-content:center">`
    + `<span style="font-weight:800;font-size:${Math.round(dotD * 0.4)}px;color:${onColor(a)};line-height:1">${i + 1}</span></div></div>`).join('');
  const cards = [...Array(n).keys()].map(i => card(i, { extra: 'flex:1', cellW, cellH, valign: 'center' })).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:8px">`
    + `<div style="position:relative;height:${barH}px;flex:0 0 auto"><div style="position:absolute;left:${edge};right:${edge};top:50%;height:1px;transform:translateY(-50%);background:${track}"></div>`
    + `<div style="position:relative;display:grid;grid-template-columns:repeat(${n},1fr);gap:${gap}px;height:100%">${dots}</div></div>`
    + `<div style="flex:1;display:grid;grid-template-columns:repeat(${n},1fr);gap:${gap}px;min-height:0">${cards}</div></div>`;
}

// ── 세로 타임라인 단계: 좌측 번호 레일(원+세로선, 골격) + 우측 card 행 ──
function drawPrcVert() {
  const n = S.count, a = S.accent, A = areaPx();
  const gap = 10;
  const rowH = (A.h - gap * (n - 1)) / n;
  const d = Math.round(Math.min(64, Math.max(24, rowH * 0.42 * Math.max(0.5, Math.min(1.3, +S.barDotScale || 1)))));
  const lineC = tint(a, 0.62);
  const cellW = A.w - d - 22, cellH = rowH;
  const rows = [...Array(n).keys()].map(i => {
    const segTop = i > 0 ? `<div style="position:absolute;left:calc(50% - 1px);top:${-gap}px;width:2px;height:calc(50% + ${gap}px);background:${lineC}"></div>` : '';
    const segBot = i < n - 1 ? `<div style="position:absolute;left:calc(50% - 1px);top:50%;width:2px;height:50%;background:${lineC}"></div>` : '';
    return `<div style="flex:1 1 0;display:grid;grid-template-columns:${d}px 1fr;column-gap:12px;min-height:0">`
      + `<div style="position:relative;display:flex;align-items:center;justify-content:center;min-height:0">${segTop}${segBot}`
      + `<div data-node data-el="badge" data-handle="prcDot:box" style="position:relative;width:${d}px;height:${d}px;border-radius:50%;background:${a};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.max(11, Math.round(d * 0.4))}px;color:${onColor(a)};line-height:1">${i + 1}</div></div>`
      + `<div style="display:flex;min-height:0">${card(i, { extra: 'flex:1', cellW, cellH })}</div></div>`;
  }).join('');
  return `<div style="${bodyBox()};display:flex;flex-direction:column;gap:${gap}px;justify-content:center">${rows}</div>`;
}

// ── 점증 단계 카드: 계단 높이 단차(아래 정렬) + 마지막 채움. 칸은 card ──
//   stairBadge: 각 계단 카드 상단에 원형 번호 배지 오버레이(골격 장식 — data-node 없음, contenteditable).
function drawPrcStair() {
  const n = S.count, a = S.accent, A = areaPx();
  const gap = 12, hMin = 70;
  const cellW = A.w / n - gap;
  const hPctOf = i => n <= 1 ? 100 : hMin + ((100 - hMin) * i) / (n - 1);
  const cards = [...Array(n).keys()].map(i => {
    const hPct = hPctOf(i);
    const last = i === n - 1;
    return `<div style="height:${hPct.toFixed(0)}%;flex:1 1 0;display:flex;min-width:0">${card(i, { filled: last, extra: 'flex:1', cellW, cellH: A.h * hPct / 100 })}</div>`;
  }).join('');
  // 배지 오버레이(장식 — data-node 없음, contenteditable). 위치 축 2안:
  //   straddle: 각 카드 상단변에 수평 센터로 반 걸침(배지 세로 중심이 윗변 위, gap=걸침 정도).
  //   above:    각 카드 위 동일한 세로 여백에 떠 있음(gap=카드 윗변 위 여백 px).
  // 정렬 규칙(카드 높이 달라도 불변): x=자기 카드 수평 중앙, y=카드 윗변 기준 동일 공식. 원형 번호(단계 N), accent 채움.
  let badges = '';
  if (S.stairBadge && n >= 2) {
    const pos = S.stairBadgePos === 'above' ? 'above' : 'straddle';
    const g = Math.max(0, Math.min(28, S.stairBadgeGap == null ? 8 : +S.stairBadgeGap));
    const oc = onColor(a);
    // P4 stairBadgeSize: 자동 지름에 배율(0.6~1.8). 상한은 칸 폭의 0.9배로 clamp → 크게 키워도 배지끼리·칸 밖 안 겹침.
    const size = Math.max(0.6, Math.min(1.8, +S.stairBadgeSize || 1));
    const bdBase = Math.min(40, Math.max(26, A.h * 0.11));
    const bd = Math.round(Math.min(bdBase * size, cellW * 0.9));  // 배지 지름(카드 높이 비례 × 배율, 칸폭 대비 상한)
    const fs = Math.round(bd * 0.44);
    // 카드 k 수평 중앙(백분율): 좌변(칸폭·gap 누적) + 칸폭/2. 카드 폭이 균일하므로 배지 간 가로 간격도 균일 → 겹침 금지 충족.
    const cardMidPct = k => `calc((100% - ${gap * (n - 1)}px) / ${n} * ${k + 0.5} + ${(k * gap).toFixed(1)}px)`;
    for (let k = 0; k < n; k++) {
      const topPct = (100 - hPctOf(k)).toFixed(2);  // 카드 k 윗변(%, 0=꼭대기)
      // straddle: 배지 세로 중심을 윗변에 두고 gap만큼 위로 끌어올려 걸침 정도 조절(translateY -50% - g).
      // above:    윗변에서 gap+배지높이만큼 위(배지 하단이 윗변 위 g px)에 완전히 떠 있음.
      const ty = pos === 'above'
        ? `calc(-100% - ${g}px)`                    // 배지 전체가 윗변 위 g px
        : `calc(-50% - ${g}px)`;                    // 배지 세로중심 윗변, g만큼 추가로 위로
      // data-handle: 캔버스 드래그 시스템(R4·후속 워커)이 이 속성으로 배지 이동 핸들을 붙인다(속성만 — 드래그 로직은 후속).
      badges += `<div data-handle="stairBadge:move" style="position:absolute;left:${cardMidPct(k)};top:${topPct}%;transform:translate(-50%,0) translateY(${ty});width:${bd}px;height:${bd}px;border-radius:50%;background:${a};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${fs}px;color:${oc};line-height:1;box-shadow:0 1px 4px rgba(0,0,0,.18);pointer-events:auto" contenteditable="true">${k + 1}</div>`;
    }
  }
  return `<div style="${bodyBox()};position:relative;display:flex;align-items:flex-end;gap:${gap}px">${cards}${badges}</div>`;
}

// ── 스네이크 진행(ㄹ자): 2행 카드. 1행 좌→우 → 우측서 꺾여 내려가고 → 2행 우→좌. 5~8개.
//   전체를 하나의 svg 좌표계(A.w×A.h)에 fo()+card()(칸)·elbow/arrowLine(연결선)로 조합 →
//   칸·연결선이 같은 좌표를 공유해 화살촉 왜곡 없음(svg.js 규약: draw가 fo+card 조합). 연결선은 0/90도만.
function drawPrcSnake() {
  const n = S.count, A = areaPx();
  const W = A.w, H = A.h;
  const cols = Math.ceil(n / 2);                 // 행당 최대 칸 수(1행 기준)
  // snakeGap: 카드 간 가로 여백 슬라이더(8~48px). 여백이 커지면 화살표 세그먼트 길이도 그만큼 늘어난다(연동).
  const gapX = Math.max(8, Math.min(48, +S.snakeGap || 16));
  // P1 snakeGapY: 0=가로와 연동(기본, "가로세로 다르면 구려"), >0=세로만 분리.
  const gapY = (+S.snakeGapY > 0) ? Math.min(48, +S.snakeGapY) : gapX;
  // P3 snakeArrowPad: 화살표 양끝과 카드 사이 여백(가로 진행 화살표에만 — 세로 낙하는 카드 사이 gap이 이미 여백).
  const pad = Math.max(0, Math.min(16, +S.snakeArrowPad || 0));
  const cellW = (W - gapX * (cols - 1)) / cols;
  const cellH = (H - gapY) / 2;
  const lo = lineOpts({ minW: 1.5 });
  // snakeShape: 'snake'(ㄹ자·현행 — 2행 우→좌 역방향) | 'z'(Z자·정방형 — 두 행 모두 좌→우, 복귀선 없음).
  const zMode = S.snakeShape === 'z';
  // 행·열 → 셀 좌상단.
  //   snake: 1행 열=i(좌→우), 2행 우측정렬 역방향(c=cols-1-(i-cols)) → ㄹ자.
  //   z:     두 행 모두 좌→우(c=i%cols) → 각 행 같은 방향(P2: 대각 복귀선 폐지 — 행별 화살표만).
  const pos = i => {
    if (i < cols) return { r: 0, c: i };
    return zMode ? { r: 1, c: i - cols } : { r: 1, c: cols - 1 - (i - cols) };
  };
  const cellX = c => c * (cellW + gapX);
  const cellY = r => r * (cellH + gapY);
  let cardsSvg = '', lines = '';
  for (let i = 0; i < n; i++) {
    const { r, c } = pos(i);
    const x = cellX(c), y = cellY(r);
    cardsSvg += fo(x, y, cellW, cellH, card(i, { extra: 'width:100%;height:100%', cellW, cellH, valign: 'center' }));
  }
  // 연결선: 인접 카드 i→i+1. 같은 행이면 가로 화살표(진행방향), 행 바뀌면 낙하(snake) / 하향 표시(z).
  const midY = r => cellY(r) + cellH / 2;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pos(i), p1 = pos(i + 1);
    if (p0.r === p1.r) {
      // 같은 행: snake 2행만 우→좌, 그 외(1행 전부·z 2행)는 좌→우. pad만큼 카드 변에서 띄운다.
      const y = midY(p0.r);
      const back = !zMode && p0.r === 1;
      if (!back) lines += arrowLine(cellX(p0.c) + cellW + pad, y, cellX(p1.c) - pad, y, lo);   // 왼카드 오른변 → 오른카드 왼변
      else       lines += arrowLine(cellX(p0.c) - pad, y, cellX(p1.c) + cellW + pad, y, lo);   // 오른카드 왼변 → 왼카드 오른변
    } else if (!zMode) {
      // snake 행 전환: 우측 끝 열에서 아래로 낙하(수직). elbow + 끝 아래 화살촉.
      const cx = cellX(p0.c) + cellW / 2;
      const y1 = cellY(0) + cellH, y2 = cellY(1);
      lines += elbow(cx, y1, cx, y2, lo);
      lines += arrowHead(cx, y2, Math.PI / 2, { style: lo.headStyle, color: lo.color, width: lo.width, mark: true });
    } else {
      // P2 z 행 전환: 대각 가로지르는 복귀선 폐지. 다음 행 첫 카드(좌측 끝 c=0) 위에 아주 짧은 하향 ▼만.
      //   두 행 사이 gap 안에 머물러(카드 침범·대각 없음) 진행이 다음 줄로 이어짐을 최소 신호로 표시.
      const lx = cellX(0) + cellW / 2;             // 다음 행 첫 카드(좌측 끝) 수평 중앙
      const yTop = cellY(1);                       // 2행 카드 윗변
      const len = Math.min(gapY * 0.7, 14);        // 짧은 하향(gap 안에 수납)
      lines += arrowLine(lx, yTop - len, lx, yTop, lo);   // 카드 위 짧은 구간 → 아래 촉
    }
  }
  const inner = cardsSvg + lines;
  return `<div style="${bodyBox()};display:flex;align-items:stretch">${svg(W, H, inner, 'width:100%;height:100%')}</div>`;
}

// ── 4단계+허브겹침 (레퍼 IR 381620 p05): 상단 가로 단계 카드행 + 하단 2열 카드그리드 + 중앙 원형 허브(모서리 겹침) ──
//   분배: 상단=ceil(n/2) 단계칸(가로 균등 chain, ▶ 연결자), 하단=나머지(2열 그리드, 항상 ≥2칸). n=8이면 4+4(2×2)로 레퍼 정합.
//   허브: 하단 그리드 시각 중심에 원형(data-node data-overlap-id="prchub"). 하단 각 칸은 data-allow-overlap="prchub"로 서로 지목 →
//     겹침 게이트 통과(compare.js cqAllow와 동일 프로토콜). 허브 텍스트=키워드만(원칙①). 상단 칸은 허브와 안 겹쳐 선언 불필요.
const HUB_ID = 'prchub';
const hubAllow = html => html.replace('data-node', `data-node data-allow-overlap="${HUB_ID}"`);
function drawPrcHubOverlap() {
  const n = S.count, a = S.accent, A = areaPx();
  const W = A.w, H = A.h;
  const topN = Math.ceil(n / 2), botN = n - topN;   // 상/하 분배(하단 항상 ≥2 — min 4 보장)
  const gapX = 16, gapY = 16, vGap = 18;            // 칸 간 가로/세로 여백, 상↔하 여백
  const topPct = 42;                                // 상단 행 높이 비율(나머지는 하단 그리드)
  const topH = H * topPct / 100, botH = H - topH - vGap;
  // 상단: 가로 균등 단계 카드 + ▶ 연결자(진행방향, 마지막 결과 강조). flex 스트레치라 실측 높이에 맞춰 줄어든다.
  const aw = 24;
  const topCellW = (W - aw * (topN - 1)) / topN;
  const conn = `<div style="flex:0 0 ${aw}px;display:flex;align-items:center;justify-content:center;color:${accentInk(a)};font-size:15px;line-height:1">&#9654;</div>`;
  const topCells = [...Array(topN).keys()].map(i =>
    card(i, { filled: i === topN - 1, extra: 'flex:1', cellW: topCellW, cellH: topH, valign: 'center' })).join(conn);
  const topShift = Math.max(-120, Math.min(120, +S.prcTopRowShiftY || 0));
  const topRow = `<div data-handle="prcTopRow:move" data-scope="prc-stage" style="flex:0 0 ${topPct}%;display:flex;align-items:stretch;min-height:0;transform:translateY(${Math.round(topShift)}px);cursor:move">${topCells}</div>`;
  // 하단: 2열 그리드(rows=ceil(botN/2)). 각 칸에 hubAllow 부착. flex:1로 남은 높이 채움(실측 정합).
  const cols = Math.min(2, botN);
  const botRows = Math.ceil(botN / cols);
  const botCellW = (W - gapX * (cols - 1)) / cols;
  const botCellH = (botH - gapY * (botRows - 1)) / botRows;
  // 허브: 하단 그리드 시각 중심(gridWrap 기준 50%,50%). 지름=하단 최소변 비례(칸 모서리에 얹히도록). data-node + overlap-id.
  const d = Math.round(Math.min(botCellW, botH) * 0.6);
  // 허브 안전영역(레퍼 IR 381620 p05): 하단 카드가 중앙 허브를 가리지 않도록, 각 칸을 grid 셀 wrapper로 감싸고
  //   '허브를 마주보는 안쪽'에 허브 반경+여유만큼 wrapper 패딩을 준다 → card 자체가 그만큼 축소돼 허브 반대쪽(바깥)에
  //   자리잡고, 콘텐츠가 허브와 겹치지 않는다(card의 padding shorthand가 extra를 덮어써 extra 패딩은 무효 → wrapper로 처리).
  //   2열이면 왼열=우측 패딩, 오른열=좌측 패딩. card cellW도 축소폭 반영(폰트 스케일 정합).
  const safePad = Math.round(d / 2 + 14);
  const padSide = col => cols < 2 ? 0 : safePad;
  // ⑤-c 하단 홀수(2열인데 botN 홀수) 판정: 우열이 좌열보다 1칸 적어 우측 아래가 비는 비대칭.
  //   aligned(팝업 OK)면 '우열 단독 카드'(짝 없는 우열 카드)를 두 행에 걸쳐 세로 중앙에 배치 →
  //   좌열 두 카드 사이 높이에 맞춰(같은 행 높이·남는 세로공간 여백·중앙) 좌우 대칭. 허브(중앙 gap)와 안 겹침.
  const asymOdd = cols === 2 && (botN % 2 === 1);
  const alignSig = String(S.count);
  const aligned = asymOdd && S.hubAlignAck === alignSig + '|ok';
  const botRowsN = Math.ceil(botN / cols);
  // 우열 단독 카드 인덱스 = 마지막 행 직전까지 채워진 뒤 우열에 짝이 없는 카드. botN 홀수·2열이면 k=botN-2(우열 마지막).
  const soloRightK = aligned ? botN - 2 : -1;
  const botCells = [...Array(botN).keys()].map(k => {
    const col = k % cols;
    if (aligned && k === soloRightK) {
      // 우열 단독: 전체 행 span + 세로 중앙. 높이=botCellH(좌측과 동일), 남는 공간은 여백.
      const inner = hubAllow(card(topN + k, { extra: 'width:100%;height:100%', cellW: Math.max(60, botCellW - safePad), cellH: botCellH, valign: 'center', forceBg: '#fff', forceBd: tint(a, 0.42), forceInk: '#000' }));
      return `<div style="grid-column:2;grid-row:1 / ${botRowsN + 1};align-self:center;height:${botCellH}px;min-width:0;padding-left:${safePad}px">${inner}</div>`;
    }
    const pad = padSide(col);
    const side = col === 0 ? `padding-right:${pad}px` : `padding-left:${pad}px`;   // 허브 마주보는 안쪽
    const inner = hubAllow(card(topN + k, { extra: 'width:100%;height:100%', cellW: Math.max(60, botCellW - pad), cellH: botCellH, valign: 'center', forceBg: '#fff', forceBd: tint(a, 0.42), forceInk: '#000' }));
    return `<div style="min-width:0;min-height:0;${cols < 2 ? '' : side}">${inner}</div>`;
  }).join('');
  const grid = `<div data-scope="prc-stage" style="position:relative;z-index:1;height:100%;display:grid;grid-template-columns:repeat(${cols},1fr);gap:${gapY}px ${gapX}px;min-height:0">${botCells}</div>`;
  // ⑤-a 허브 꺾은선(R2 재작업): 한 path elbow(M→V→H→V, 이음새 없음) + non-scaling-stroke(두께 일정).
  //   좌표계: 허브(px 고정 원)와 카드(반응형 grid)가 공존해 단일 등방좌표가 불가능한 혼합 형태 →
  //   svg는 grid와 동일 명목좌표(W×botH)를 par=none으로 컨테이너에 매핑(카드 grid와 정확히 겹침). elbow가 NSS라 두께 왜곡 0.
  //   시작=허브 중심(불투명 허브가 원 안쪽 선을 가림→가장자리에서 나오는 것처럼 보임) → 종점=카드 안쪽 1/3 지점
  //   (카드가 나머지를 가려 허브↔카드 틈에서만 보이는 방사선. 카드 중앙까지 안 가 텍스트 침범 없음).
  const lo = lineOpts({ minW: 1.25 });
  const hubCx = W / 2, hubCy = botH / 2;
  const cellCx = c => c * (botCellW + gapX) + botCellW / 2;
  const cellCy = r => r * (botCellH + gapY) + botCellH / 2;
  const cellLeft = c => c * (botCellW + gapX);
  const cellTop = r => r * (botCellH + gapY);
  let hubLines = '';
  for (let k = 0; k < botN; k++) {
    const c = k % cols, r = Math.floor(k / cols);
    // 허브 중심 → 카드 '허브 쪽 안쪽 1/3'(좌열=오른쪽 1/3, 오른열=왼쪽 1/3). elbow가 V-H-V 직각 처리.
    const rightCol = cols === 2 && (k === soloRightK ? true : c === 1);
    const ex = cols < 2 ? cellCx(c)
      : rightCol ? cellLeft(1) + botCellW * 0.30    // 오른열: 카드 왼쪽에서 30% 들어간 지점
      : cellLeft(0) + botCellW * 0.70;              // 왼열: 카드 왼쪽에서 70%(=오른쪽 30%) 지점
    // 정렬된 우열 단독 카드는 세로 중앙(hubCy)으로 이동했으므로 종점 y도 hubCy. 그 외엔 카드 행 중심.
    const ey = (k === soloRightK) ? hubCy : cellCy(r);
    hubLines += elbow(hubCx, hubCy, ex, ey, lo);
  }
  const hubSvg = svg(W, Math.max(1, botH), hubLines, 'position:absolute;inset:0;z-index:0', 'none');
  const fs = Math.max(12, Math.round(d * 0.13));
  const hubKwMove = (+S.kwShiftY || 0) ? `transform:translateY(${Math.round(+S.kwShiftY)}px);` : '';
  const hubKwFs = fs * (+S.kwScale || 1);
  const hub = `<div data-node data-el="kw" data-overlap-id="${HUB_ID}" data-scope="prc-hub" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) translateY(${Math.round(+S.kwShiftY || 0)}px);width:${d}px;height:${d}px;border-radius:50%;background:#fff;border:2.5px solid ${a};display:flex;align-items:center;justify-content:center;padding:${Math.round(d * 0.12)}px;text-align:center;overflow:hidden;z-index:2;color:#000">`
    + `<span contenteditable="true" style="font-weight:800;font-size:${fs}px;line-height:1.3;outline:none">핵심 주제</span></div>`;
  // 그리드+허브를 한 relative 래퍼로 묶어 허브 중심을 그리드 실측 중심에 정확히 얹는다.
  const gridWrap = `<div style="flex:1 1 0;position:relative;min-height:0;margin-top:${vGap}px">${hubSvg}${grid}${hub}</div>`;
  // ⑤-c 정렬 제안 팝업(R5, 비차단): 하단 홀수(우측 빈자리 비대칭)일 때 1회 제안. 이미 OK/NO로 결정했으면 acked로 숨김.
  //   자동화(verify)는 버튼을 안 누르고 상태를 직접 set하므로 팝업이 떠도 게이트에 무영향(#body 밖 stage 오버레이).
  if (asymOdd) {
    const decided = S.hubAlignAck === alignSig + '|ok' || S.hubAlignAck === alignSig;
    suggest('hubAlign', '오른쪽 카드를 왼쪽과 같은 높이로 맞출까요?',
      () => set({ hubAlignAck: alignSig + '|ok' }),
      { sig: alignSig, acked: decided, onNo: () => set({ hubAlignAck: alignSig }) });   // NO도 상태키에 기록(영구 기억)
  } else {
    dismiss('hubAlign');
  }
  return `<div style="${bodyBox()};display:flex;flex-direction:column">${topRow}${gridWrap}</div>`;
}

export const layouts = {
  'process-chevron': drawChevron,   // chevflow(contrast) + 순서 셰브론(prcChev) 공유
  'prc-prcHubOverlap': drawPrcHubOverlap,
  'prc-prcArrow': drawPrcArrow,
  'prc-prcNum': drawPrcNum,
  'prc-prcBar': drawPrcBar,
  'prc-prcVert': drawPrcVert,
  'prc-prcStair': drawPrcStair,
  'prc-prcSnake': drawPrcSnake,
};
