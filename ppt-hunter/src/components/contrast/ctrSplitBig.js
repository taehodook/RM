// components/contrast/ctrSplitBig.js — 대비(AS-IS/TO-BE) "대형 분할 대비" 컴포넌트 (card() 미사용)
// 디자인 방향: 화면을 좌우 대형 면으로 양분. 좌 AS-IS=중립(l2) 면, 우 TO-BE=연포인트(l3) 면.
//   각 면 = 헤더 + 키워드 리스트(흰 행 카드, 좌우 동일 구조). 강조는 면색·글자색 진하기로만(R7 대등).
//   중앙에 굵은 → 원형 배지 1개로 전환(변화) 뉘앙스 — 절제(R10), 사선 path 없이 글리프 사용.
// IR 기준: 외곽 테두리 0(면색·여백 구역, R8), 키워드만이라 센터 정렬(R2), 순검정 금지, 폰트 ≥11px.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor } from '../../colors.js';

// 결정적 더미: 좌(현재 문제)·우(개선 모습) — 행끼리 짝, 키워드 전부 상이(중복 금지)
const ASIS = ['수기 입력', '부서별 단절', '월 단위 집계', '경험 의존 판단', '잦은 오류', '느린 대응'];
const TOBE = ['자동 수집', '전사 통합', '실시간 집계', '데이터 기반 판단', '오류 최소화', '즉시 대응'];

// accent=포인트색 hex, n=항목수(2~6, 좌우 각 n개), panelH=영역 높이 px
export function ctrSplitBig(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), ASIS.length);
  const l3 = tint(accent, 0.88);          // 우 분할면(연포인트) — TO-BE 강조
  const l2 = layer.l2;                     // 좌 분할면(중립 회색) — AS-IS
  const toInk = ink.strong;                // 우 키워드 글자 — 흰 행 카드 위라 쌩검정(#000). TO-BE 강조는 면색·헤더·굵기가 담당
  const headFgR = onColor(accent);         // 우 헤더(풀필 accent 위)

  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const headH = 40;
  const pad = space.xl;                    // 면 내부 패딩(좌우 동일) — 꼭지점 정사각형(R3)
  const rowGap = space.md;                 // 행 카드 사이 여백(좌우 동일) — 숨통 확보

  // 면 내부 가용 높이 → 행 높이/폰트 (좌우 동일 계산식 = 대칭, 원칙③ 폰트 통일)
  const innerH = panelH - headH - space.md - pad * 2;
  const rowH = Math.max(34, (innerH - rowGap * (m - 1)) / m);
  const fs = Math.round(Math.min(20, Math.max(13, rowH * 0.28)));

  // 한 면(side)을 그리는 공통 함수 — 좌/우가 똑같은 방식으로 처리됨(R7 대등의 핵심)
  // bg=분할면색, vals=키워드 배열, kwInk=키워드 글자색, kwWeight=굵기, head*=헤더, tag=헤더 라벨
  const side = (bg, vals, kwInk, kwWeight, headBg, headFg, tag) => {
    const header =
      `<div data-node data-el="label" contenteditable="true" style="display:flex;align-items:center;justify-content:center;height:${headH}px;`
      + `flex:0 0 auto;background:${headBg};border-radius:${radius.md}px;margin-bottom:${space.md}px;`
      + `font-weight:800;font-size:14px;letter-spacing:0.04em;color:${headFg};`
      + `font-family:Montserrat,sans-serif;padding:0 ${space.md}px;${ell}">${tag}</div>`;

    // 행 = 흰 카드 + 키워드 1개(센터, R2). 좌우 면 동일 레이아웃 — 차이는 글자색·굵기뿐.
    const rows = [...Array(m).keys()].map(i => {
      const mb = i < m - 1 ? `margin-bottom:${rowGap}px` : '';
      return `<div data-node data-handle="card:corner" style="display:flex;align-items:center;justify-content:center;`
        + `flex:1 1 0;min-height:0;background:${layer.l1};border-radius:${radius.md}px;`
        + `padding:${space.sm}px ${space.lg}px;${mb}">`
        + `<span class="kw" data-el="kw" contenteditable="true" style="max-width:100%;font-size:${fs}px;font-weight:${kwWeight};`
        + `color:${kwInk};line-height:1.25;text-align:center;${ell}">${vals[i]}</span></div>`;
    }).join('');

    return `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;flex:1 1 0;min-width:0;height:100%;`
      + `background:${bg};border-radius:${radius.lg}px;padding:${pad}px">${header}${rows}</div>`;
  };

  // 좌 AS-IS(중립 면 + 회색 헤더 + 보조톤 키워드) / 우 TO-BE(연포인트 면 + 풀필 헤더 + 진한 키워드)
  const left  = side(l2, ASIS, ink.soft,  600, '#E3E7EC', ink.soft, 'AS-IS');
  const right = side(l3, TOBE, toInk,     800, accent,    headFgR,  'TO-BE');

  // 중앙 전환 배지 — 굵은 → 1개(원형 풀필). 사선 path 대신 글리프라 게이트 안전.
  const mid = `<div data-node data-handle="line:corner" style="display:flex;align-items:center;justify-content:center;flex:0 0 auto;`
    + `align-self:center;width:44px;height:44px;border-radius:50%;background:${accent};color:${onColor(accent)};`
    + `font-weight:800;font-size:22px;line-height:1;margin:0 ${space.sm}px">&#8594;</div>`;

  return `<div style="display:flex;align-items:stretch;width:100%;height:100%;background:${layer.l1}">`
    + `${left}${mid}${right}</div>`;
}
