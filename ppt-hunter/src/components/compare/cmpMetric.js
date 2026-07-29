// components/compare/cmpMetric.js — 비교(A vs B) "수치 대비" 컴포넌트 (토큰 소비, card() 미사용)
// 진짜 vs 구조: 중앙에 "속성"을 1회만, 좌우에 두 대상의 수치(우리=큰 강조 / 경쟁=보조 작은).
// 단위 포함·결정적 더미. 외곽 박스 테두리 없음 — 면 색 차(흰/연포인트/중립회색)로 구역 구분.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';
import { surface } from '../../tokens.js';

// 속성명(서로 다름) · 우리 수치 · 경쟁 수치 — 결정적 배열(단위 포함)
const ATTR = ['응답 속도', '처리 용량', '가동률', '연동 서비스', '월 비용', '고객 만족'];
const US   = [{ v: '0.3', u: '초' }, { v: '12K', u: '건/초' }, { v: '99.9', u: '%' }, { v: '120', u: '개' }, { v: '9,900', u: '원' }, { v: '4.8', u: '/5' }];
const THEM = [{ v: '1.2', u: '초' }, { v: '5K',  u: '건/초' }, { v: '98.2', u: '%' }, { v: '40',  u: '개' }, { v: '19,000', u: '원' }, { v: '3.9', u: '/5' }];

// 수치 대비표. accent=포인트색, n=행 수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpMetric(accent, n, tagL, tagR, panelH) {
  const s = surface(accent);
  const m = Math.min(Math.max(n, 2), ATTR.length);

  const headH = 44;
  const rowH = Math.max(46, (panelH - headH) / m);
  // 큰 수치/보조 수치/속성/단위 폰트 — 행 높이에 맞춰 통일(원칙③)
  const numFs = Math.round(Math.min(30, Math.max(20, rowH * 0.42)));
  const themFs = Math.round(numFs * 0.62);
  const attrFs = Math.round(Math.min(14, Math.max(11, rowH * 0.24)));
  const unitFs = Math.round(Math.max(11, numFs * 0.45));

  const cols = 'grid-template-columns:1fr 0.86fr 1fr';
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 헤더 — 우리(좌)는 풀필 강조, 경쟁(우)은 연포인트 면
  const header = `<div data-node style="${cols};display:grid;align-items:stretch;flex:0 0 ${headH}px;gap:${space.xs}px">`
    + `<div style="background:${accent};color:${onColor(accent)};font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;border-radius:${radius.md}px ${radius.md}px 0 0;padding:0 ${space.sm}px;${ell}">${tagL}</div>`
    + `<div style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:${accentInk(accent)};font-family:Montserrat,sans-serif;letter-spacing:.04em">VS</div>`
    + `<div style="background:${s.l3};color:${accentInk(accent)};font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;border-radius:${radius.md}px ${radius.md}px 0 0;padding:0 ${space.sm}px;${ell}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const us = US[i], them = THEM[i];
    const topGap = i ? `margin-top:${space.xs}px` : '';
    return `<div data-node style="${cols};display:grid;align-items:stretch;flex:1 1 0;min-height:0;gap:${space.xs}px;${topGap}">`
      // 우리 — 큰 수치(numInk 강조) + 단위, 연포인트 면으로 살짝 강조
      + `<div style="display:flex;align-items:baseline;justify-content:center;gap:3px;background:${s.l3};border-radius:${radius.sm}px;padding:0 ${space.sm}px;${ell}">`
      + `<span contenteditable="true" style="font-weight:800;font-size:${numFs}px;color:${s.numInk};line-height:1;font-family:Montserrat,sans-serif">${us.v}</span>`
      + `<span style="font-size:${unitFs}px;font-weight:700;color:${s.numInk};line-height:1">${us.u}</span></div>`
      // 속성 — 1회만, 중립 회색 면
      + `<div contenteditable="true" style="display:flex;align-items:center;justify-content:center;text-align:center;background:${layer.l2};border-radius:${radius.sm}px;font-size:${attrFs}px;font-weight:600;color:${ink.strong};line-height:1.2;padding:0 ${space.xs}px;${ell}">${ATTR[i]}</div>`
      // 경쟁 — 보조 수치(ink.soft) + 단위, 흰 면
      + `<div style="display:flex;align-items:baseline;justify-content:center;gap:3px;background:${layer.l1};border-radius:${radius.sm}px;padding:0 ${space.sm}px;${ell}">`
      + `<span contenteditable="true" style="font-weight:700;font-size:${themFs}px;color:${ink.soft};line-height:1;font-family:Montserrat,sans-serif">${them.v}</span>`
      + `<span style="font-size:${Math.max(11, Math.round(unitFs * 0.85))}px;font-weight:600;color:${ink.soft};line-height:1">${them.u}</span></div></div>`;
  }).join('');

  return `<div data-node style="display:flex;flex-direction:column;width:100%;height:100%;background:transparent">${header}${rows}</div>`;
}
