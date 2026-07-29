// components/contrast/ctrNumPair.js — 대비 "짝 카드 전환" 컴포넌트 (card() 미사용)
// 디자인 방향: 항목별 [AS-IS 작은 카드 → TO-BE 작은 카드] 짝을 세로로 나열.
//   좌(AS-IS)는 중립 면(l2), 우(TO-BE)는 연포인트 면 — 양쪽 모두 대등한 면 처리(R7),
//   강조는 색 진하기로만. 중앙 화살표는 모든 행 동일 위치·동일 크기(정렬 일관).
//   외곽 박스 테두리 없음(R8). 키워드+설명이므로 카드 내부 좌측 정렬(R2).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, accentInk, luminance } from '../../colors.js';

// 결정적 더미 — AS-IS/TO-BE 짝 (키워드·설명 모두 서로 다름)
const AS_KW = ['수기 입력', '부서 단절', '사후 대응', '단일 채널', '경험 의존', '고정 비용'];
const AS_DS = [
  '엑셀 수작업으로 오류가 잦음',
  '정보가 팀별로 흩어져 중복 작업',
  '문제 발생 후에야 원인 추적',
  '오프라인 매장에만 의존한 판매',
  '담당자 감에 기대는 의사결정',
  '수요와 무관한 고정 지출 구조',
];
const TO_KW = ['자동 수집', '통합 협업', '사전 예측', '옴니 채널', '데이터 기반', '탄력 운영'];
const TO_DS = [
  '시스템 연동으로 입력 오류 제거',
  '단일 플랫폼에서 실시간 공유',
  '이상 징후를 미리 감지해 차단',
  '온·오프라인을 아우르는 접점 확대',
  '지표 중심의 객관적 의사결정',
  '사용량에 맞춰 비용 자동 조절',
];
// 수치 슬롯 — 같은 지표 라벨을 양쪽에 두고 값만 대비(우측 면 채움 + 전환 효과 정량화)
const VLB = ['입력 오류율', '공유 소요', '대응 시점', '판매 접점', '예측 적중', '비용 지수'];
const AS_VAL = ['12%', '2일', '+6h', '1개', '54%', '100'];
const TO_VAL = ['1%', '실시간', '-30m', '4개', '88%', '68'];

// accent=포인트색 hex, n=항목수(2~6, 좌우 각 n개), panelH=영역 높이 px
export function ctrNumPair(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), AS_KW.length);

  const toBg = tint(accent, 0.86);   // TO-BE 연포인트 면 (AS-IS보다 진해 강조)
  const toKw = accentInk(accent);    // TO-BE 라벨·수치·화살표 톤(accent 잉크)
  // TO-BE 키워드는 연포인트 카드 위 — 면이 near-white(밝은 액센트)면 쌩검정(#000), 유채색 채움이면 accent 잉크 유지
  const toKwInk = luminance(toBg) > 0.85 ? ink.strong : toKw;
  const arrowW = 44;                 // 중앙 전환 열 — 모든 행 동일 폭(정렬 일관)

  const gap = space.sm;              // 행 간 일정 간격
  const headH = 22;                  // 컬럼 라벨 행
  // R3: 행 높이 상한(150px) — n이 적어도 큰 칸에 작은 글자 덩그러니 금지.
  //     남는 세로 공간은 align-content:center로 흡수(블록 전체를 세로 중앙에).
  const rowCap = 150;
  const rowH = Math.min(rowCap, Math.max(52, (panelH - headH - gap * m) / m));

  // R14: 칸 크기 연동 폰트(원칙③) — 키워드 = clamp(행높이*0.2, 13, 26), 설명은 0.72배
  const kwFs = Math.round(Math.min(26, Math.max(13, rowH * 0.2)));
  const dsFs = Math.round(Math.max(11, kwFs * 0.72));
  const vlFs = Math.round(Math.min(30, Math.max(15, rowH * 0.26))); // 수치 슬롯(키워드보다 약간 큼)
  const vbFs = Math.max(11, Math.round(kwFs * 0.58));               // 수치 위 지표 라벨
  const arFs = Math.round(Math.min(24, Math.max(14, rowH * 0.24)));
  // R12: 한글 어절 중간 꺾임 금지 + 설명은 2줄까지 허용해 가로 폭 활용(R4)
  const ka = 'word-break:keep-all;overflow-wrap:break-word';
  const ell = `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${ka}`;
  const clamp2 = `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;${ka}`;

  // 카드: [좌] 키워드+설명(남는 폭 전부) / [우] 지표 라벨+수치 슬롯 — 가로 면 전체 사용
  const cardStyle = bg =>
    `display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:${space.md}px;`
    + `background:${bg};border-radius:${radius.md}px;padding:${space.sm}px ${space.lg}px;min-width:0;min-height:0`;

  const labStyle =
    `display:flex;align-items:flex-end;justify-content:center;`
    + `font-weight:800;font-size:12px;letter-spacing:0.08em;line-height:1`;

  // 헤더 행: AS-IS / (빈 전환 열) / TO-BE
  const head =
    `<div data-node data-el="label" contenteditable="true" style="${labStyle};color:${ink.soft}">AS-IS</div>`
    + `<div></div>`
    + `<div data-node data-el="label" contenteditable="true" style="${labStyle};color:${toKw}">TO-BE</div>`;

  // 좌측 텍스트 묶음(키워드 1줄 + 설명 2줄) — flex:1로 남는 폭 전부 차지
  const textCol = (kw, kwColor, ds) =>
    `<div style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:${space.xs}px">`
    + `<div data-el="kw" contenteditable="true" style="font-weight:800;font-size:${kwFs}px;color:${kwColor};line-height:1.25;${ell}">${kw}</div>`
    + `<div data-el="desc" contenteditable="true" style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.35;${clamp2}">${ds}</div>`
    + `</div>`;
  // 우측 수치 슬롯(지표 라벨 + 값) — 휑하던 우측 면 채움
  const valCol = (val, valColor, i) =>
    `<div data-el="stat" style="flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;gap:2px">`
    + `<div contenteditable="true" style="font-weight:600;font-size:${vbFs}px;color:${ink.soft};line-height:1;letter-spacing:0.02em;${ka};white-space:nowrap">${VLB[i]}</div>`
    + `<div contenteditable="true" style="font-weight:800;font-size:${vlFs}px;color:${valColor};line-height:1.1;white-space:nowrap">${val}</div>`
    + `</div>`;

  const rows = [...Array(m).keys()].map(i => {
    const asCard =
      `<div data-node data-handle="card:corner" style="${cardStyle(layer.l2)}">`
      + textCol(AS_KW[i], ink.strong, AS_DS[i])
      + valCol(AS_VAL[i], ink.strong, i)
      + `</div>`;
    const arrow =
      `<div data-handle="line:corner" style="display:flex;align-items:center;justify-content:center;`
      + `font-weight:700;font-size:${arFs}px;color:${toKw};line-height:1">&#8594;</div>`;
    const toCard =
      `<div data-node data-handle="card:corner" style="${cardStyle(toBg)}">`
      + textCol(TO_KW[i], toKwInk, TO_DS[i])
      + valCol(TO_VAL[i], toKw, i)
      + `</div>`;
    return asCard + arrow + toCard;
  }).join('');

  return `<div style="display:grid;grid-template-columns:1fr ${arrowW}px 1fr;`
    + `grid-template-rows:${headH}px repeat(${m},minmax(0,${Math.round(rowH)}px));align-content:center;`
    + `gap:${gap}px ${space.sm}px;`
    + `width:100%;height:100%;background:${layer.l1}">${head}${rows}</div>`;
}
