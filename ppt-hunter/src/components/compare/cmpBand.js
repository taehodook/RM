// components/compare/cmpBand.js — 비교(A vs B) "면 구역 대비" 컴포넌트 (card() 미사용)
// 디자인 방향: 외곽선 0. 좌(연포인트 l3 강조면)·중앙 속성(흰 여백)·우(중립회색 l2 면)를
//   면 색만으로 구역 구분. 행 사이는 여백으로 분리 → 가장 깔끔한 면 분할.
// 진짜 vs 구조: 중앙에 "속성" 1회, 좌우에 두 대상 값. 좌(우리)만 살짝 강조.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한 확장', 'ISO 인증', '직관적 UX'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpBand(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const l3 = tint(accent, 0.88);       // 좌 강조면(연포인트)
  const l2 = layer.l2;                 // 우 중립회색면
  const usInk = accentInk(accent);     // 좌 값 글자(연포인트면 위, 밝은 accent도 대비 확보)
  const headFg = onColor(accent);      // 좌 헤더(풀필 accent 위)

  const headH = 40;
  const gap = space.sm;                // 행 사이 여백
  const avail = panelH - headH - space.md;
  const rowH = Math.max(30, (avail - gap * (m - 1)) / m);
  const fs = Math.round(Math.min(16, Math.max(13, rowH * 0.30)));
  const attrFs = Math.round(fs * 0.86);
  const cols = 'grid-template-columns:1fr 0.82fr 1fr';
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 헤더: 좌(풀필 accent) / 중앙 VS / 우(중립회색면). 셀 사이는 여백 → 면 분할이 보이게.
  const header =
    `<div data-node style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;height:${headH}px;flex:0 0 auto;margin-bottom:${space.md}px">`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;background:${accent};color:${headFg};`
    + `font-weight:800;font-size:14px;border-radius:${radius.md}px;padding:0 ${space.md}px;${ell}">${tagL}</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;`
    + `letter-spacing:0.04em;color:${accentInk(accent)};font-family:Montserrat,sans-serif">VS</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;background:${l2};color:${ink.strong};`
    + `font-weight:700;font-size:14px;border-radius:${radius.md}px;padding:0 ${space.md}px;${ell}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const mb = i < m - 1 ? `margin-bottom:${gap}px` : '';
    return `<div style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;flex:1 1 0;min-height:0;${mb}">`
      // 좌 — 연포인트 강조면 + 체크 아이콘 (우리 값)
      + `<div data-node style="display:flex;align-items:center;justify-content:center;gap:${space.sm}px;`
      + `background:${l3};border-radius:${radius.md}px;padding:0 ${space.md}px">`
      + `<i class="ti ti-check" style="font-size:${fs}px;color:${accentInk(accent)};flex:0 0 auto"></i>`
      + `<span contenteditable="true" style="font-weight:700;font-size:${fs}px;color:${usInk};line-height:1.25;${ell}">${US[i]}</span></div>`
      // 중앙 — 속성(흰 여백, 면 없음)
      + `<div contenteditable="true" data-node style="display:flex;align-items:center;justify-content:center;`
      + `font-size:${attrFs}px;font-weight:600;color:${ink.soft};line-height:1.2;padding:0 ${space.xs}px;text-align:center;${ell}">${ATTR[i]}</div>`
      // 우 — 중립회색면 (경쟁사 값)
      + `<div contenteditable="true" data-node style="display:flex;align-items:center;justify-content:center;`
      + `background:${l2};border-radius:${radius.md}px;padding:0 ${space.md}px;`
      + `font-size:${fs}px;font-weight:600;color:${ink.soft};line-height:1.25;${ell}">${THEM[i]}</div></div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;width:100%;height:100%;background:${layer.l1}">${header}${rows}</div>`;
}
