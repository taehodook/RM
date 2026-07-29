// components/compare/cmpDual.js — 비교(A vs B) "대칭 2카드" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌우 두 카드를 완전 대칭으로.
//   양쪽 다 [헤더 면] + [본문 면], 각 행은 [속성 라벨(soft)] + [값(strong)].
//   좌 = 강조(진한 accent 헤더 + l3 연포인트 본문) / 우 = 중립(l2 헤더 + l2 본문).
//   강조는 색 진하기로만. 우측을 면 없이 비우지 않는다(좌우 정보량·구조 동일).
//   중앙은 얇은 VS 거터(면 없음) — 두 카드를 갈라 보이게만.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

// 결정적 더미: 속성(서로 다름) / 우리값 / 경쟁값 — 좌우 키워드 중복 금지
const ATTR = ['가격', '속도', '지원', '확장성', '보안', '편의성'];
const US   = ['업계 최저', '2배 빠름', '24시간', '무제한', 'ISO 인증', '직관적'];
const THEM = ['평균 수준', '업계 표준', '평일만', '제한적', '기본 제공', '복잡함'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpDual(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const l3 = tint(accent, 0.88);       // 좌 본문 강조면(연포인트)
  const l2 = layer.l2;                 // 우 본문/헤더 중립면
  const usInk = accentInk(accent);     // 좌 값 글자(연포인트면 위)
  const headFgL = onColor(accent);     // 좌 헤더 글자(풀필 accent 위)

  const headH = 40;
  const pad = space.md;                // 카드 내부 패딩(꼭지점 정사각형 여백)
  const rowGap = space.sm;             // 본문 행 사이 여백
  const gutter = space.md;             // 중앙 VS 거터 폭

  // 본문 영역에서 행 높이 산출 → 폰트 통일
  const bodyH = panelH - headH - space.sm;       // 헤더 + 헤더하단 여백 제외
  const innerH = bodyH - pad * 2;                // 카드 내부 패딩 제외
  const rowH = Math.max(28, (innerH - rowGap * (m - 1)) / m);
  const fs = Math.round(Math.min(15, Math.max(12, rowH * 0.34)));
  const labelFs = Math.max(11, Math.round(fs * 0.84));
  const clip = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 한 카드의 본문 행들 — 속성 라벨(soft) + 값(strong/usInk). 좌우 동일 구조.
  const rowsOf = (vals, valColor, divColor) =>
    [...Array(m).keys()].map(i => {
      const mb = i < m - 1 ? `margin-bottom:${rowGap}px` : '';
      const bb = i < m - 1 ? `border-bottom:1px solid ${divColor}` : '';
      return `<div data-node style="display:flex;align-items:center;justify-content:space-between;gap:${space.sm}px;`
        + `flex:1 1 0;min-height:0;padding-bottom:${rowGap}px;${bb};${mb}">`
        + `<span style="font-size:${labelFs}px;font-weight:600;color:${ink.soft};flex:0 0 auto;${clip}">${ATTR[i]}</span>`
        + `<span contenteditable="true" style="font-size:${fs}px;font-weight:700;color:${valColor};text-align:right;min-width:0;${clip}">${vals[i]}</span>`
        + `</div>`;
    }).join('');

  // 한 카드 = 헤더(면) + 본문(면). 좌우 같은 골격, 색만 다름.
  const cardOf = (tag, headBg, headFg, bodyBg, valColor, divColor) =>
    `<div data-node style="display:flex;flex-direction:column;flex:1 1 0;min-width:0;border-radius:${radius.md}px;overflow:hidden">`
    // 헤더 면
    + `<div data-node style="display:flex;align-items:center;justify-content:center;height:${headH}px;flex:0 0 auto;`
    + `background:${headBg};color:${headFg};font-weight:800;font-size:14px;padding:0 ${space.md}px;${clip}">${tag}</div>`
    // 본문 면
    + `<div style="display:flex;flex-direction:column;flex:1 1 0;min-height:0;background:${bodyBg};padding:${pad}px">`
    + rowsOf(valColor === usInk ? US : THEM, valColor, divColor)
    + `</div></div>`;

  // 좌 — 강조(진한 accent 헤더 + l3 본문)
  const left = cardOf(tagL, accent, headFgL, l3, usInk, tint(accent, 0.74));
  // 우 — 중립(l2 헤더 + l2 본문)
  const right = cardOf(tagR, l2, ink.strong, l2, ink.strong, '#E3E7EC');

  // 중앙 VS 거터(면 없음) — 두 카드 분리만
  const vs = `<div style="display:flex;align-items:center;justify-content:center;flex:0 0 ${gutter}px;`
    + `font-weight:800;font-size:12px;letter-spacing:0.04em;color:${accentInk(accent)};`
    + `font-family:Montserrat,sans-serif">VS</div>`;

  return `<div style="display:flex;align-items:stretch;width:100%;height:100%;background:${layer.l1}">`
    + left + vs + right + `</div>`;
}
