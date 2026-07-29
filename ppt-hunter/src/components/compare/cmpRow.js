// components/compare/cmpRow.js — 비교(A vs B) "행 면 대칭" 컴포넌트 (card() 미사용)
// 디자인 방향: 각 행을 좌(우리 값+l3 면)·중(속성, 작은 여백)·우(경쟁 값+l2 면) 3구역.
//   좌우 셀 모두 면 처리하되 좌측이 살짝 진한 면(l3). 행 높이·패딩 좌우 동일. 외곽선 0.
// 좌우 대칭 최우선: 면 처리·정보량·정렬·여백이 좌우 대등.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, accentInk } from '../../colors.js';

// 결정적 더미: 속성명(서로 다름) / 우리값 / 경쟁값 — 좌우 더미 중복 금지
const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한 확장', 'ISO 인증', '직관적 UX'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpRow(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const l3 = tint(accent, 0.88);        // 좌 강조면(연포인트) — 살짝 진한 쪽
  const l2 = layer.l2;                  // 우 중립회색면
  const usInk = accentInk(accent);      // 좌 값 글자(밝은 accent도 대비 확보)

  const headH = 42;
  const gap = space.sm;                 // 행 사이 여백
  const avail = panelH - headH - space.md;
  const rowH = Math.max(34, (avail - gap * (m - 1)) / m);
  const fs = Math.round(Math.min(16, Math.max(13, rowH * 0.28)));
  const attrFs = Math.max(11, Math.round(fs * 0.85));
  // 좌·우 값 셀 동일 폭, 중앙 속성은 좁게 → 좌우 대칭
  const cols = 'grid-template-columns:1fr 0.7fr 1fr';
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const padX = space.md;                // 좌·우 셀 동일 패딩

  // 헤더: 좌(연포인트 강조면) / 중앙 VS / 우(중립회색면) — 좌우 모두 면, 좌측이 진함
  const header =
    `<div data-node style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;height:${headH}px;flex:0 0 auto;margin-bottom:${space.md}px">`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;background:${l3};color:${usInk};`
    + `font-weight:800;font-size:14px;border-radius:${radius.md}px;padding:0 ${padX}px;${ell}">${tagL}</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;`
    + `letter-spacing:0.04em;color:${accentInk(accent)};font-family:Montserrat,sans-serif">VS</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;background:${l2};color:${ink.strong};`
    + `font-weight:700;font-size:14px;border-radius:${radius.md}px;padding:0 ${padX}px;${ell}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const mb = i < m - 1 ? `margin-bottom:${gap}px` : '';
    return `<div style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;flex:1 1 0;min-height:0;${mb}">`
      // 좌 — 우리 값 (연포인트 강조면, 좌측 정렬, 동일 패딩)
      + `<div data-node style="display:flex;align-items:center;justify-content:flex-start;`
      + `background:${l3};border-radius:${radius.md}px;padding:0 ${padX}px;min-width:0">`
      + `<span contenteditable="true" style="font-weight:700;font-size:${fs}px;color:${usInk};line-height:1.25;${ell}">${US[i]}</span></div>`
      // 중앙 — 속성(흰 여백, 면 없음, 센터)
      + `<div contenteditable="true" data-node style="display:flex;align-items:center;justify-content:center;`
      + `font-size:${attrFs}px;font-weight:600;color:${ink.soft};line-height:1.2;padding:0 ${space.xs}px;text-align:center;${ell}">${ATTR[i]}</div>`
      // 우 — 경쟁 값 (중립회색면, 동일한 좌측 정렬·동일 패딩 → 좌우 대칭)
      + `<div data-node style="display:flex;align-items:center;justify-content:flex-start;`
      + `background:${l2};border-radius:${radius.md}px;padding:0 ${padX}px;min-width:0">`
      + `<span contenteditable="true" style="font-weight:600;font-size:${fs}px;color:${ink.strong};line-height:1.25;${ell}">${THEM[i]}</span></div></div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;width:100%;height:100%;background:${layer.l1}">${header}${rows}</div>`;
}
