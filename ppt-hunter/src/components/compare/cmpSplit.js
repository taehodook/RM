// components/compare/cmpSplit.js — 비교(A vs B) "대칭 분할면" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌·우 큰 분할 면(좌=l3 연포인트 전체면 / 우=l2 중립 전체면)을 두고
//   각 면 안에 [속성·값] 리스트를 "동일 구조"로 쌓는다. 중앙은 얇은 vs 띠.
//   좌우 면 크기·내부 패딩·정렬 완전 대칭 — 강조는 면 진하기로만(둘 다 면 있음).
// IR 기준: 외곽 테두리 0(면색·여백으로 구역), 텍스트 2단, 순검정 금지, 폰트 ≥11px.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

// 결정적 더미: 속성(좌우 공통 1회) / 우리값 / 경쟁값 — 셋 다 서로 다름
const ATTR = ['가격 경쟁력', '처리 성능', '고객 지원', '확장성', '보안 수준', '사용 편의'];
const US   = ['업계 최저가', '2배 빠름', '24시간 대응', '무제한 확장', 'ISO 인증', '직관적 UX'];
const THEM = ['평균 수준', '업계 표준', '평일 한정', '제한적', '기본 제공', '복잡함'];

// accent=포인트색 hex, n=항목수(2~6), tagL/tagR=두 대상 라벨, panelH=영역 높이 px
export function cmpSplit(accent, n, tagL, tagR, panelH) {
  const m = Math.min(Math.max(n, 2), ATTR.length);
  const l3 = tint(accent, 0.88);          // 좌 분할면(연포인트) — 우리쪽 강조
  const l2 = layer.l2;                     // 우 분할면(중립 회색) — 경쟁쪽
  const usInk = accentInk(accent);         // 좌 값 글자(연면 위 대비 확보)
  const headFgL = onColor(accent);         // 좌 헤더(풀필 accent 위)

  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const headH = 40;
  const pad = space.xl;                    // 면 내부 패딩(좌우 동일) — 여백 적정(R3)
  const rowGap = space.md;                 // 행 사이 여백(좌우 동일) — 숨통 확보

  // 면 내부 가용 높이 → 행 높이/폰트 (좌우 동일 계산식 = 대칭)
  const innerH = panelH - headH - space.md - pad * 2;
  const rowH = Math.max(34, (innerH - rowGap * (m - 1)) / m);
  const fs = Math.round(Math.min(16, Math.max(13, rowH * 0.28)));
  const attrFs = Math.max(11, Math.round(fs * 0.82));

  // 한 면(side)을 그리는 공통 함수 — 좌/우가 "똑같은 방식"으로 처리됨(대칭의 핵심)
  // bg=면색, vals=값 배열, valInk=값 글자색, valWeight=값 굵기, head=헤더 정보
  const side = (bg, vals, valInk, valWeight, headBg, headFg, headWeight, tag) => {
    const header =
      `<div data-node style="display:flex;align-items:center;justify-content:center;height:${headH}px;`
      + `flex:0 0 auto;background:${headBg};border-radius:${radius.md}px;margin-bottom:${space.md}px;`
      + `font-weight:${headWeight};font-size:14px;color:${headFg};padding:0 ${space.md}px;${ell}">${tag}</div>`;

    const rows = [...Array(m).keys()].map(i => {
      const mb = i < m - 1 ? `margin-bottom:${rowGap}px` : '';
      // 행 = [속성(보조 글자) · 값(주 글자)] 좌우 정렬. 좌우 면 동일 레이아웃.
      return `<div data-node style="display:flex;align-items:center;justify-content:space-between;`
        + `gap:${space.sm}px;flex:1 1 0;min-height:0;padding:0 ${space.xs}px;${mb}">`
        + `<span contenteditable="true" style="flex:0 0 auto;max-width:46%;font-size:${attrFs}px;`
        + `font-weight:600;color:${ink.soft};line-height:1.2;${ell}">${ATTR[i]}</span>`
        + `<span contenteditable="true" style="flex:1 1 0;min-width:0;text-align:right;font-size:${fs}px;`
        + `font-weight:${valWeight};color:${valInk};line-height:1.25;${ell}">${vals[i]}</span></div>`;
    }).join('');

    return `<div data-node style="display:flex;flex-direction:column;flex:1 1 0;min-width:0;height:100%;`
      + `background:${bg};border-radius:${radius.lg}px;padding:${pad}px">${header}${rows}</div>`;
  };

  // 좌(우리, 연포인트 면 + 풀필 헤더) / 중앙 얇은 VS 띠 / 우(경쟁, 중립 면 + 회색 헤더)
  // 둘 다 면·헤더·행 구조 동일 → 좌우 대등. 강조는 면색(l3) + 값 글자(usInk)로만.
  const left  = side(l3, US,   usInk,     700, accent, headFgL, 800, tagL);
  const right = side(l2, THEM, ink.strong, 600, '#E3E7EC', ink.soft, 700, tagR);

  const mid = `<div data-node style="display:flex;align-items:center;justify-content:center;flex:0 0 auto;`
    + `align-self:center;width:34px;height:34px;border-radius:50%;background:${accent};color:${onColor(accent)};`
    + `font-weight:800;font-size:12px;letter-spacing:0.03em;font-family:Montserrat,sans-serif;margin:0 ${space.sm}px">VS</div>`;

  return `<div style="display:flex;align-items:stretch;width:100%;height:100%;background:${layer.l1}">`
    + `${left}${mid}${right}</div>`;
}
