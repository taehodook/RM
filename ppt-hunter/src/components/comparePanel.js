// components/comparePanel.js — 비교(A vs B) 전용 고퀄 컴포넌트 (토큰 소비, card() 미사용)
// 진짜 vs 구조: 중앙에 "속성", 좌우에 두 대상의 값. (좌우 같은 항목 반복 = 틀린 구조였음)
// statCard와 같은 디자인 토큰(tokens.js)을 먹어 전체 일관성 유지. (원칙① 개정)
import { space, radius } from '../tokens.js';
import { tint, onColor, accentInk } from '../colors.js';

const ROWS = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한', 'ISO 인증', '직관적'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// 속성 비교표. accent=포인트색, n=행 수, tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function compareTable(accent, n, tagL, tagR, panelH) {
  const usBg = tint(accent, 0.93), usInk = accentInk(accent), headFg = onColor(accent);
  const m = Math.min(Math.max(n, 2), ROWS.length);
  const rowH = Math.max(40, (panelH - 56) / m);
  const fs = Math.round(Math.min(16, Math.max(13, rowH * 0.32)));
  const cols = 'grid-template-columns:1fr 0.78fr 1fr';

  const header = `<div style="${cols};display:grid;align-items:center;flex:0 0 auto">`
    + `<div style="background:${accent};color:${headFg};font-weight:800;font-size:14px;text-align:center;padding:10px 8px;border-radius:${radius.md}px ${radius.md}px 0 0">${tagL}</div>`
    + `<div style="text-align:center;font-weight:800;font-size:12px;color:${accentInk(accent)};font-family:Montserrat,sans-serif">VS</div>`
    + `<div style="background:${tint(accent, 0.86)};color:${accentInk(accent)};font-weight:700;font-size:14px;text-align:center;padding:10px 8px;border-radius:${radius.md}px ${radius.md}px 0 0">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const top = i ? `border-top:1px solid ${tint(accent, 0.84)}` : '';
    return `<div style="${cols};display:grid;align-items:center;flex:1 1 0;min-height:0">`
      + `<div style="display:flex;align-items:center;justify-content:center;gap:6px;background:${usBg};height:100%;padding:0 14px;${top}">`
      + `<i class="ti ti-check" style="font-size:${fs}px;color:${accent};flex:0 0 auto"></i>`
      + `<span contenteditable="true" style="font-weight:700;font-size:${fs}px;color:${usInk};line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${US[i]}</span></div>`
      + `<div contenteditable="true" style="text-align:center;font-size:${Math.round(fs * 0.82)}px;font-weight:600;color:#000;${top};height:100%;display:flex;align-items:center;justify-content:center;padding:0 4px;line-height:1.2">${ROWS[i]}</div>`
      + `<div contenteditable="true" style="display:flex;align-items:center;justify-content:center;height:100%;padding:0 14px;font-size:${fs}px;color:#000;line-height:1.25;${top};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${THEM[i]}</div></div>`;
  }).join('');

  return `<div data-node style="${cols.replace('grid-template-columns', '')};display:flex;flex-direction:column;width:100%;height:100%;`
    + `border:1px solid ${tint(accent, 0.72)};border-radius:${radius.lg}px;overflow:hidden;background:#fff">${header}${rows}</div>`;
}
