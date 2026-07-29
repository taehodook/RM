// components/compare/cmpBadgeSym.js — 비교(A vs B) "대칭 배지" 컴포넌트 (card() 미사용)
// 디자인 방향: 속성별로 좌우에 상태 배지를 대등 배치. 좌=accent 면 배지, 우=중립 l2 면 배지.
//   배지 크기·모양 동일, 색만 차등(강조는 색 진하기로만). 중앙에 속성 1회.
// IR 기준: 외곽 테두리 0(면 색·여백으로 구역), 텍스트 2단, 순검정 금지, 폰트 최소 11px.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, accentInk, onColor } from '../../colors.js';
import { S } from '../../state.js';

// 결정적 더미: 속성명(서로 다름) / 우리 상태 / 경쟁 상태 — 좌우 중복 금지
const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '도입 속도'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한 확장', 'ISO 인증', '당일 적용'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '수주 소요'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpBadgeSym(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const lBg = tint(accent, 0.86);        // 좌 배지 면 — accent 연(강조: 진한 톤)
  const lInk = accentInk(accent);        // 좌 배지 글자 — 밝은 accent도 대비 확보
  const rBg = layer.l2;                  // 우 배지 면 — 중립 회색(대등하게 면 처리)
  const rInk = ink.soft;                 // 우 배지 글자 — 보조 톤

  const headH = 42;
  const gap = space.sm;                  // 행 사이 여백
  const avail = panelH - headH - space.md;
  const rowH = Math.max(32, (avail - gap * (m - 1)) / m);
  const fs = Math.round(Math.min(15, Math.max(12, rowH * 0.28)) * Math.max(0.6, Math.min(1.8, +S.cmpBadgeSymScale || 1))); // v15.4 2A: 크기 스케일(클릭 선택→코너)
  const attrFs = Math.max(11, Math.round(fs * 0.88));
  // 좌 배지 · 중앙 속성 · 우 배지 — 좌우 1fr 대칭, 중앙 속성 약간 좁게
  const cols = 'grid-template-columns:1fr 0.74fr 1fr';
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 배지 1개 — 좌우 동일 골격(padding·radius·정렬·폰트 동일), bg/색만 인자로 차등
  // 값 텍스트는 최대 2줄(line-clamp) — Enter 줄바꿈 지원 위해 contenteditable을 안쪽 span으로 옮김.
  //   외곽 div(data-el·data-node)는 resize 선택 채널이라 유지, overflow:hidden도 유지(줄넘침 컷).
  // v15.4: 줄 수 제한 없이 배지(=행 높이) 안에서 자연 다줄. 외곽 div overflow:hidden이 행 높이 넘는 부분만 컷.
  const spanClamp = 'white-space:normal;text-align:center;line-height:1.25;max-width:100%;overflow:hidden';
  const badge = (txt, bg, fg, weight) =>
    `<div data-el="sbadge" data-node style="display:flex;align-items:center;justify-content:center;height:100%;overflow:hidden;`
    + `background:${bg};border-radius:${radius.md}px;padding:0 ${space.md}px;`
    + `font-weight:${weight};font-size:${fs}px;color:${fg}">`
    + `<span contenteditable="true" data-multiline="1" style="${spanClamp}">${txt}</span></div>`;

  // 헤더: 좌(v15.4 0-4 — accent 풀 채움 + 흰 굵은글씨, 구 '면 구역 대비' 룩 이식) / 중앙 VS / 우(중립 회색 면)
  const header =
    `<div data-node style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;height:${headH}px;flex:0 0 auto;margin-bottom:${space.md}px">`
    + `<div data-node contenteditable="true" style="display:flex;align-items:center;justify-content:center;background:${accent};color:${onColor(accent)};`
    + `font-weight:800;font-size:14px;border-radius:${radius.md}px;padding:0 ${space.md}px;${ell}">${tagL}</div>`
    + `<div data-node style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;`
    + `letter-spacing:0.04em;color:${accentInk(accent)};font-family:Montserrat,sans-serif">VS</div>`
    + `<div data-node contenteditable="true" style="display:flex;align-items:center;justify-content:center;background:${rBg};color:${ink.strong};`
    + `font-weight:700;font-size:14px;border-radius:${radius.md}px;padding:0 ${space.md}px;${ell}">${tagR}</div></div>`;

  const rows = [...Array(m).keys()].map(i => {
    const mb = i < m - 1 ? `margin-bottom:${gap}px` : '';
    return `<div style="${cols};display:grid;column-gap:${space.sm}px;align-items:stretch;flex:1 1 0;min-height:0;${mb}">`
      // 좌 — accent 면 배지(우리 값, 진한 톤 강조)
      + badge(US[i], lBg, lInk, 700)
      // 중앙 — 속성(흰 여백, 면 없음, 1회)
      + `<div contenteditable="true" data-node style="display:flex;align-items:center;justify-content:center;`
      + `font-size:${attrFs}px;font-weight:600;color:${ink.soft};line-height:1.2;padding:0 ${space.xs}px;text-align:center;${ell}">${ATTR[i]}</div>`
      // 우 — 중립 면 배지(경쟁 값, 동일 골격)
      + badge(THEM[i], rBg, rInk, 600)
      + `</div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;width:100%;height:100%;background:${layer.l1}">${header}${rows}</div>`;
}
