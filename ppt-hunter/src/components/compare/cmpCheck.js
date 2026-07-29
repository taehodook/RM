// components/compare/cmpCheck.js — 비교(A vs B) "체크/엑스 대비" 컴포넌트
// 자족형: card() 미사용, HTML 문자열 1개 반환. 토큰/색은 공통 소스에서 소비.
// 구조: 행마다 [우리 값+체크] · 중앙 속성(1회) · [경쟁 값+미충족 엑스]. 충족 여부 한눈에.
// IR 기준: 외곽 테두리 없음(면 색 차로 구역), 순검정 금지, 단일 포인트색+명도변형.
import { space, radius, ink } from '../../tokens.js';
import { tint, accentInk } from '../../colors.js';

// 결정적 더미: 속성명(서로 다름) / 우리값 / 경쟁값
const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한', 'ISO 인증', '직관적'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// accent=포인트색, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpCheck(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const usInk = accentInk(accent);
  const usBg = tint(accent, 0.88);          // l3 — 연포인트 면(우리쪽 행 배경)
  const usBd = tint(accent, 0.74);

  const headH = 44;
  const rowH = Math.max(38, (panelH - headH - space.sm) / m);
  const fs = Math.round(Math.min(15, Math.max(12, rowH * 0.30)));
  const attrFs = Math.max(11, Math.round(fs * 0.85));
  const cols = 'grid-template-columns:1fr 0.72fr 1fr';
  const clip = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 헤더: 좌(우리, 강조 면) / 중앙 VS / 우(경쟁, 중립 회색 면)
  const header = `<div data-node style="${cols};display:grid;align-items:stretch;flex:0 0 ${headH}px;gap:${space.xs}px">`
    + `<div style="display:flex;align-items:center;justify-content:center;background:${usBg};border:1px solid ${usBd};`
    + `border-radius:${radius.md}px;font-weight:800;font-size:13px;color:${usInk};padding:0 ${space.sm}px;${clip}">${tagL}</div>`
    + `<div style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;`
    + `color:${ink.soft};font-family:Montserrat,sans-serif">VS</div>`
    + `<div style="display:flex;align-items:center;justify-content:center;background:#F2F4F6;`
    + `border-radius:${radius.md}px;font-weight:700;font-size:13px;color:${ink.soft};padding:0 ${space.sm}px;${clip}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    // 좌: 우리값 + 체크(accent) / 중앙: 속성(1회) / 우: 경쟁값 + 엑스(회색)
    return `<div data-node style="${cols};display:grid;align-items:stretch;flex:1 1 0;min-height:0;gap:${space.xs}px">`
      // 우리값 (연포인트 면 + 체크)
      + `<div style="display:flex;align-items:center;gap:${space.sm}px;background:${usBg};border:1px solid ${usBd};`
      + `border-radius:${radius.sm}px;padding:0 ${space.md}px;min-width:0">`
      + `<i class="ti ti-circle-check" style="font-size:${fs + 2}px;color:${accent};flex:0 0 auto"></i>`
      + `<span style="font-weight:700;font-size:${fs}px;color:${usInk};line-height:1.2;${clip}">${US[i]}</span></div>`
      // 중앙 속성
      + `<div style="display:flex;align-items:center;justify-content:center;text-align:center;`
      + `font-weight:600;font-size:${attrFs}px;color:${ink.soft};padding:0 ${space.xs}px;line-height:1.2;${clip}">${ATTR[i]}</div>`
      // 경쟁값 (중립 면 + 엑스)
      + `<div style="display:flex;align-items:center;gap:${space.sm}px;background:#F2F4F6;`
      + `border-radius:${radius.sm}px;padding:0 ${space.md}px;min-width:0">`
      + `<i class="ti ti-x" style="font-size:${fs + 1}px;color:${ink.soft};flex:0 0 auto"></i>`
      + `<span style="font-weight:600;font-size:${fs}px;color:${ink.soft};line-height:1.2;${clip}">${THEM[i]}</span></div></div>`;
  }).join('');

  return `<div data-node style="display:flex;flex-direction:column;width:100%;height:100%;`
    + `gap:${space.sm}px;background:#fff">${header}${rows}</div>`;
}
