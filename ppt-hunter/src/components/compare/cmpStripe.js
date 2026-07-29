// components/compare/cmpStripe.js — 비교(A vs B) "교차 스트라이프" 컴포넌트 (card() 미사용, 자족적)
// 미니멀 라인형. 한 행에 좌(우리값)·중앙(속성명)·우(경쟁값). 우리쪽 셀만 연포인트 면(l3) 가로 스트라이프로 강조.
// 진짜 vs 구조: 속성은 중앙에 1회만, 좌우엔 두 대상의 값. (좌우 키워드 반복 금지)
import { space, radius, ink, layer, surface } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한 확장', 'ISO 인증', '직관적 UX'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpStripe(accent, n, tagL, tagR, panelH) {
  const s = surface(accent);
  const stripe = s.l3;                       // 연포인트 면 — 우리쪽 스트라이프
  const usInk = accentInk(accent);           // 밝은 라임에서도 대비 확보
  const m = Math.min(Math.max(n, 2), ATTR.length);

  const headH = 44;
  const rowH = Math.max(38, (panelH - headH) / m);
  const fs = Math.round(Math.min(15, Math.max(12, rowH * 0.30)));
  const attrFs = Math.max(11, Math.round(fs * 0.82));
  const cols = 'grid-template-columns:1fr 0.62fr 1fr';

  const clip = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 헤더 — 면 없이 라인형. 좌(우리) 진하게, 우(경쟁) 보조색.
  const header = `<div data-node style="${cols};display:grid;align-items:center;height:${headH}px;flex:0 0 auto;`
    + `border-bottom:2px solid ${s.cardBd}">`
    + `<div style="text-align:left;padding-left:${space.md}px;font-weight:800;font-size:13px;color:${usInk};${clip}">${tagL}</div>`
    + `<div style="text-align:center;font-weight:800;font-size:11px;letter-spacing:0.05em;color:${ink.soft};font-family:Montserrat,sans-serif">VS</div>`
    + `<div style="text-align:right;padding-right:${space.md}px;font-weight:700;font-size:13px;color:${ink.soft};${clip}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const line = i ? `border-top:1px solid ${layer.l2}` : '';
    return `<div data-node style="${cols};display:grid;align-items:stretch;flex:1 1 0;min-height:0;${line}">`
      // 좌: 우리값 — 연포인트 가로 스트라이프 강조
      + `<div style="display:flex;align-items:center;justify-content:flex-start;gap:6px;`
      + `background:${stripe};border-radius:${radius.sm}px;margin:3px 0;padding:0 ${space.md}px">`
      + `<i class="ti ti-check" style="font-size:${fs}px;color:${accent};flex:0 0 auto"></i>`
      + `<span style="font-weight:700;font-size:${fs}px;color:${usInk};line-height:1.25;${clip}">${US[i]}</span></div>`
      // 중앙: 속성명 1회 — 작은 ink.soft
      + `<div style="display:flex;align-items:center;justify-content:center;padding:0 ${space.xs}px;`
      + `font-size:${attrFs}px;font-weight:600;color:${ink.soft};line-height:1.2;text-align:center;${clip}">${ATTR[i]}</div>`
      // 우: 경쟁값 — 면 없이 라인형, 보조색
      + `<div style="display:flex;align-items:center;justify-content:flex-end;padding:0 ${space.md}px;`
      + `font-size:${fs}px;font-weight:500;color:${ink.strong};line-height:1.25;${clip}">${THEM[i]}</div></div>`;
  }).join('');

  return `<div data-node style="display:flex;flex-direction:column;width:100%;height:100%;`
    + `background:${layer.l1};border-radius:${radius.lg}px;padding:0 ${space.sm}px;box-sizing:border-box">`
    + `${header}${rows}</div>`;
}
