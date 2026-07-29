// components/compare/cmpBarSym.js — 비교(A vs B) "대칭 막대" 컴포넌트 (card() 미사용, 자족형)
// 디자인 방향: 중앙 속성 기준 좌우로 뻗는 거울 대칭 막대.
//   좌(우리)=트랙 위 막대를 오른쪽정렬로 중앙까지 채움 / 우(경쟁)=트랙 위 막대를 왼쪽정렬.
//   좌우 트랙은 같은 길이·같은 정렬축. 양쪽 모두 트랙(면)+채움(면) 2겹 → 좌우 대등(sideAsym=0).
//   좌측만 색 진하게 강조(둘 다 면은 있되 좌가 진한 채움). 막대 끝에 값.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

// 결정적 더미: 속성명 6(서로 다름) + 좌우 점수(0~100, 우리 우세). 막대 길이 = 점수 비율.
const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = [92, 88, 95, 84, 90, 86];
const THEM = [64, 71, 58, 67, 75, 52];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpBarSym(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const usFill = accent;                 // 좌 채움 — 진한 포인트
  const themFill = tint(accent, 0.55);   // 우 채움 — 같은 계열 연하게
  const track = layer.l2;                // 좌우 공통 트랙면(중립 회색) — 대칭축
  const usInk = onColor(usFill);
  const themInk = accentInk(accent);

  const headH = 40;
  const gap = space.sm;
  const avail = panelH - headH - space.lg * 2;       // 상하 패딩 보정
  const rowH = Math.max(34, (avail - gap * (m - 1)) / m);
  const barH = Math.round(Math.min(26, Math.max(16, rowH * 0.52)));
  const fs = Math.round(Math.min(14, Math.max(11, barH * 0.56)));
  const attrFs = Math.round(Math.min(13, Math.max(11, fs)));
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  // 좌트랙 | 중앙속성 | 우트랙 — 좌우 트랙폭 동일(1fr=1fr)로 정렬축 통일.
  const cols = `grid-template-columns:1fr minmax(76px,0.66fr) 1fr`;

  // 헤더: 좌 tagL(우정렬) · 중앙 VS · 우 tagR(좌정렬). 외곽 박스 없이 면색차로 구역.
  const header =
    `<div data-node style="${cols};display:grid;align-items:center;column-gap:${space.sm}px;`
    + `height:${headH}px;flex:0 0 auto;margin-bottom:${space.md}px">`
    + `<div data-node style="text-align:right;font-weight:800;font-size:14px;color:${accentInk(accent)};${ell}">${tagL}</div>`
    + `<div data-node style="text-align:center;font-weight:800;font-size:12px;letter-spacing:0.04em;`
    + `color:${ink.soft};font-family:Montserrat,sans-serif">VS</div>`
    + `<div data-node style="text-align:left;font-weight:700;font-size:14px;color:${ink.soft};${ell}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const us = US[i], them = THEM[i];
    const mb = i < m - 1 ? `margin-bottom:${gap}px` : '';

    // 좌: 트랙(면) 위 막대를 오른쪽정렬 → 중앙축으로 자라남. 값은 막대 안쪽 끝(중앙 가까이).
    const usSide =
      `<div data-node style="height:${barH}px;background:${track};border-radius:${radius.sm}px;`
      + `display:flex;align-items:center;justify-content:flex-end;overflow:hidden">`
      + `<div data-node style="height:100%;width:${us}%;min-width:40px;background:${usFill};`
      + `border-radius:${radius.sm}px;display:flex;align-items:center;justify-content:flex-end;`
      + `padding:0 ${space.sm}px;box-sizing:border-box">`
      + `<span style="font-size:${fs}px;font-weight:800;color:${usInk};line-height:1">${us}</span></div></div>`;

    // 우: 트랙(면) 위 막대를 왼쪽정렬 → 중앙축에서 바깥으로. 값은 막대 안쪽 끝.
    const themSide =
      `<div data-node style="height:${barH}px;background:${track};border-radius:${radius.sm}px;`
      + `display:flex;align-items:center;justify-content:flex-start;overflow:hidden">`
      + `<div data-node style="height:100%;width:${them}%;min-width:40px;background:${themFill};`
      + `border-radius:${radius.sm}px;display:flex;align-items:center;justify-content:flex-start;`
      + `padding:0 ${space.sm}px;box-sizing:border-box">`
      + `<span style="font-size:${fs}px;font-weight:700;color:${themInk};line-height:1">${them}</span></div></div>`;

    // 중앙: 속성 1회.
    const attr = `<div data-node style="text-align:center;font-size:${attrFs}px;font-weight:600;`
      + `color:${ink.strong};line-height:1.2;padding:0 ${space.xs}px;${ell}">${ATTR[i]}</div>`;

    return `<div style="${cols};display:grid;align-items:center;column-gap:${space.sm}px;`
      + `flex:1 1 0;min-height:0;${mb}">${usSide}${attr}${themSide}</div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;width:100%;height:100%;box-sizing:border-box;`
    + `background:${layer.l1};padding:${space.lg}px ${space.md}px">${header}${rows}</div>`;
}
