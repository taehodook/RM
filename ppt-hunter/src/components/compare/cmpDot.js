// components/compare/cmpDot.js — 비교(A vs B) "대칭 점수 원" 컴포넌트 (card() 미사용)
// 디자인 방향: 속성별로 좌우에 같은 크기의 원형 게이지(도넛)를 대등 배치.
//   좌(우리)=accent 진한 호, 우(경쟁)=중립 톤 호. 원 안 수치, 중앙에 속성명 1회.
//   강조는 색 진하기로만 — 좌우 둘 다 면(셀 배경)·도넛·정보량 대등(게이트 sideAsym 회피).
// IR 기준: 외곽 테두리 없음(면 색·여백으로 구역), 순검정 금지, 폰트 최소 11px.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

// 결정적 더미: 속성명(서로 다름) / 우리 점수 / 경쟁 점수 (0~100)
const ATTR  = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US    = [92, 88, 95, 90, 86, 94];
const THEM  = [64, 71, 58, 62, 75, 60];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpDot(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const usArc  = accent;                 // 좌(우리) — accent 진한 호
  const usTrack = tint(accent, 0.84);    // 좌 트랙(연포인트)
  const usCell = tint(accent, 0.93);     // 좌 셀 면(아주 연한 강조면)
  const usNum  = accentInk(accent);      // 좌 수치 글자
  const thArc  = '#AEB6C2';              // 우(경쟁) — 중립 톤 호
  const thTrack = '#E4E8ED';             // 우 트랙(연회색)
  const thCell = layer.l2;               // 우 셀 면(중립 회색)
  const thNum  = ink.soft;               // 우 수치 글자
  const headFg = onColor(accent);

  const headH = 40;
  const gap = space.sm;
  const avail = panelH - headH - space.md;
  const rowH = Math.max(56, (avail - gap * (m - 1)) / m);
  // 도넛 크기 — 행 높이에 맞춰 자동, 셀 안에 균일 여백 확보
  const D = Math.round(Math.max(40, Math.min(72, rowH - space.md * 2)));
  const sw = Math.max(5, Math.round(D * 0.12));      // 호 두께
  const r = (D - sw) / 2;
  const C = 2 * Math.PI * r;
  const numFs = Math.round(Math.max(13, Math.min(20, D * 0.30)));
  const attrFs = Math.round(Math.max(12, Math.min(15, rowH * 0.24)));
  const cols = 'grid-template-columns:1fr 0.78fr 1fr';
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 도넛 SVG — track(연) + value 호(점수만큼). side='us'|'them'
  const donut = (val, side) => {
    const arc = side === 'us' ? usArc : thArc;
    const track = side === 'us' ? usTrack : thTrack;
    const numC = side === 'us' ? usNum : thNum;
    const off = C * (1 - Math.min(100, Math.max(0, val)) / 100);
    return `<svg width="${D}" height="${D}" viewBox="0 0 ${D} ${D}" style="flex:0 0 auto;display:block">`
      + `<circle cx="${D / 2}" cy="${D / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/>`
      + `<circle cx="${D / 2}" cy="${D / 2}" r="${r}" fill="none" stroke="${arc}" stroke-width="${sw}" `
      + `stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" `
      + `transform="rotate(-90 ${D / 2} ${D / 2})"/>`
      + `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" `
      + `font-size="${numFs}" font-weight="800" fill="${numC}" font-family="Montserrat,sans-serif">${val}</text></svg>`;
  };

  // 헤더: 좌(풀필 accent) / 중앙 VS / 우(중립 회색 면) — 좌우 대등, 여백 분할
  const header =
    `<div data-node style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;height:${headH}px;flex:0 0 auto;margin-bottom:${space.md}px">`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;background:${accent};color:${headFg};`
    + `font-weight:800;font-size:14px;border-radius:${radius.md}px;padding:0 ${space.md}px;${ell}">${tagL}</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;`
    + `letter-spacing:0.04em;color:${accentInk(accent)};font-family:Montserrat,sans-serif">VS</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;background:${thCell};color:${ink.strong};`
    + `font-weight:700;font-size:14px;border-radius:${radius.md}px;padding:0 ${space.md}px;${ell}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const mb = i < m - 1 ? `margin-bottom:${gap}px` : '';
    return `<div style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;flex:1 1 0;min-height:0;${mb}">`
      // 좌 — accent 진한 도넛 (우리 점수), 연강조면
      + `<div data-node style="display:flex;align-items:center;justify-content:center;`
      + `background:${usCell};border-radius:${radius.md}px;padding:0 ${space.md}px">${donut(US[i], 'us')}</div>`
      // 중앙 — 속성명(흰 여백, 면 없음, 1회)
      + `<div contenteditable="true" data-node style="display:flex;align-items:center;justify-content:center;`
      + `font-size:${attrFs}px;font-weight:600;color:${ink.soft};line-height:1.25;padding:0 ${space.xs}px;text-align:center;${ell}">${ATTR[i]}</div>`
      // 우 — 중립 톤 도넛 (경쟁 점수), 중립 회색 면
      + `<div data-node style="display:flex;align-items:center;justify-content:center;`
      + `background:${thCell};border-radius:${radius.md}px;padding:0 ${space.md}px">${donut(THEM[i], 'them')}</div></div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;width:100%;height:100%;background:${layer.l1}">${header}${rows}</div>`;
}
