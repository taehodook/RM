// components/compare/cmpScore.js — 비교(A vs B) "점수 막대 대비" 컴포넌트 (토큰 소비, card() 미사용)
// 구조: 중앙에 속성명 1회, 좌우로 가로 막대. 우리(좌)=길고 accent 진하게, 경쟁(우)=짧고 연하게.
// comparePanel.js compareTable의 토큰/ data-node / 게이트 회피 방식을 따르되 디자인은 점수 막대형.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

// 결정적 더미: 속성명 6개(서로 다름) + 좌우 점수(0~100, 우리 우세). 막대 길이=점수 비율.
const ATTR  = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US    = [92, 88, 95, 84, 90, 86];
const THEM  = [64, 71, 58, 67, 75, 52];

export function cmpScore(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const usFill = accent, themFill = tint(accent, 0.62);   // 진/연 명도 대비
  const usInk = onColor(usFill), themInk = accentInk(accent);

  // 헤더(좌 tagL · 중앙 VS · 우 tagR). 외곽 박스 없이 면 색차로 구분.
  const head = `<div data-node style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;`
    + `gap:${space.sm}px;flex:0 0 auto;margin-bottom:${space.md}px">`
    + `<div style="text-align:right;font-weight:800;font-size:14px;color:${accentInk(accent)};`
    + `overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${tagL}</div>`
    + `<div style="font-weight:800;font-size:12px;color:${ink.soft};font-family:Montserrat,sans-serif;padding:0 ${space.xs}px">VS</div>`
    + `<div style="text-align:left;font-weight:700;font-size:14px;color:${ink.soft};`
    + `overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${tagR}</div></div>`;

  const rowH = Math.max(34, (panelH - 64) / m);
  const barH = Math.round(Math.min(22, Math.max(13, rowH * 0.34)));
  const fs   = Math.round(Math.min(14, Math.max(11, rowH * 0.26)));
  const attrFs = Math.round(Math.min(13, Math.max(11, fs)));

  const rows = [...Array(m).keys()].map(i => {
    const us = US[i], them = THEM[i];
    // 좌 막대: 오른쪽 정렬(중앙으로 자라남). 우 막대: 왼쪽 정렬.
    const usBar = `<div style="display:flex;align-items:center;justify-content:flex-end;min-width:0">`
      + `<div data-node style="height:${barH}px;width:${us}%;min-width:34px;background:${usFill};`
      + `border-radius:${radius.sm}px;display:flex;align-items:center;justify-content:flex-end;`
      + `padding:0 ${space.sm}px;box-sizing:border-box">`
      + `<span style="font-size:${fs}px;font-weight:800;color:${usInk};line-height:1">${us}</span></div></div>`;

    const themBar = `<div style="display:flex;align-items:center;justify-content:flex-start;min-width:0">`
      + `<div data-node style="height:${barH}px;width:${them}%;min-width:34px;background:${themFill};`
      + `border-radius:${radius.sm}px;display:flex;align-items:center;justify-content:flex-start;`
      + `padding:0 ${space.sm}px;box-sizing:border-box">`
      + `<span style="font-size:${fs}px;font-weight:700;color:${themInk};line-height:1">${them}</span></div></div>`;

    const attr = `<div data-node style="text-align:center;font-size:${attrFs}px;font-weight:600;`
      + `color:${ink.strong};line-height:1.2;padding:0 ${space.xs}px;`
      + `overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ATTR[i]}</div>`;

    return `<div style="display:grid;grid-template-columns:1fr minmax(72px,0.7fr) 1fr;`
      + `align-items:center;gap:${space.sm}px;flex:1 1 0;min-height:0;`
      + `padding:${space.xs}px 0;border-top:1px solid ${tint(accent, 0.86)}">`
      + `${usBar}${attr}${themBar}</div>`;
  }).join('');

  // 트랙 배경을 깔아 빈 공간 없이 — 행 컨테이너에 중립 회색 track은 막대 영역으로 충분.
  return `<div data-node style="display:flex;flex-direction:column;width:100%;height:100%;`
    + `box-sizing:border-box;background:${layer.l1};padding:${space.lg}px ${space.md}px">`
    + `${head}${rows}</div>`;
}
