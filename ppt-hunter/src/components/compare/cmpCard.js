// components/compare/cmpCard.js — 비교 "두 카드 대조" 컴포넌트 (card() 미사용, 자족 HTML 반환)
// 두 대상을 각각 독립 카드로. 우리(좌) 헤더=accent 진면+흰글씨, 경쟁(우) 헤더=중립 l2면.
// 외곽선 없이 면색으로 분리. 속성명은 좌 카드에만 1회(우 카드는 값만) → 더미중복 회피.
import { space, radius, ink, layer, surface } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한', 'ISO 인증', '직관적'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpCard(accent, n, tagL, tagR, panelH) {
  const s = surface(accent);
  const headFg = onColor(accent);
  const m = Math.min(Math.max(n, 2), ATTR.length);

  const headH = 44;
  const bodyH = Math.max(0, panelH - headH - space.lg);
  const rowH = bodyH / m;
  const fs = Math.round(Math.min(15, Math.max(11, rowH * 0.30)));
  const labelFs = Math.max(11, Math.round(fs * 0.82));

  // 한 줄(속성라벨 + 값). usSide=true면 우리(강조), false면 경쟁(중립)
  const row = (i, val, usSide, withLabel) => {
    const top = i ? `border-top:1px solid ${usSide ? tint(accent, 0.84) : '#E6E9ED'};` : '';
    const valInk = usSide ? accentInk(accent) : ink.strong;
    const valWeight = usSide ? 700 : 600;
    const label = withLabel
      ? `<div data-node style="font-size:${labelFs}px;color:${ink.soft};line-height:1.2;margin-bottom:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ATTR[i]}</div>`
      : '';
    return `<div data-node style="display:flex;flex-direction:column;justify-content:center;`
      + `height:${rowH}px;padding:0 ${space.md}px;${top}">`
      + label
      + `<div style="display:flex;align-items:center;gap:6px;min-width:0">`
      + (usSide ? `<i class="ti ti-check" style="font-size:${fs}px;color:${accent};flex:0 0 auto"></i>` : '')
      + `<span contenteditable="true" style="font-weight:${valWeight};font-size:${fs}px;color:${valInk};`
      + `line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">${val}</span>`
      + `</div></div>`;
  };

  const card = (tag, headBg, headColor, usSide, bodyBg) => {
    const head = `<div data-node style="background:${headBg};color:${headColor};font-weight:800;`
      + `font-size:14px;text-align:center;height:${headH}px;display:flex;align-items:center;justify-content:center;`
      + `padding:0 ${space.sm}px;border-radius:${radius.md}px ${radius.md}px 0 0;overflow:hidden;`
      + `text-overflow:ellipsis;white-space:nowrap">${tag}</div>`;
    const rows = [...Array(m).keys()]
      .map(i => row(i, usSide ? US[i] : THEM[i], usSide, usSide))
      .join('');
    return `<div data-node style="display:flex;flex-direction:column;flex:1 1 0;min-width:0;`
      + `background:${bodyBg};border-radius:${radius.md}px;overflow:hidden">${head}`
      + `<div style="display:flex;flex-direction:column;flex:1 1 0">${rows}</div></div>`;
  };

  const usCard   = card(tagL, accent, headFg, true,  s.l3);
  const themCard = card(tagR, layer.l2, ink.strong, false, layer.l2);

  return `<div data-node style="display:flex;gap:${space.md}px;width:100%;height:100%;`
    + `align-items:stretch;background:${layer.l1}">${usCard}${themCard}</div>`;
}
