// components/contrast/ctrTopBot.js — 대비 "상하 대비" 컴포넌트 (card() 미사용)
// 디자인 방향: 위 행 = AS-IS(중립 면 l2) / 아래 행 = TO-BE(연포인트 면), 사이에 아래방향 전환 표시(↓).
//   상하 행 구조 완전 동일(같은 grid 열·같은 카드 크기·같은 정렬) → R7 대등 면 처리.
//   TO-BE 강조는 색 진하기로만(연포인트 면 + accent 키워드 + accent 라벨 칩).
//   외곽 박스 테두리 없음(R8). 키워드+설명이므로 좌측 정렬(R2). 전환 표시는 텍스트 ↓(사선 SVG 금지 회피).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk, luminance } from '../../colors.js';

// 결정적 더미 — AS-IS/TO-BE 키워드·설명 모두 서로 다른 어휘(중복 금지)
const AS_KW = ['수작업 입력', '분산 관리', '사후 대응', '부서 단절', '경험 의존', '고정 비용'];
const AS_DS = [
  '담당자가 엑셀에 직접 기록',
  '자료가 부서별 폴더에 흩어짐',
  '장애 발생 후에야 원인 파악',
  '메일로만 오가는 늦은 공유',
  '담당자 감에 기댄 의사결정',
  '사용량과 무관한 일괄 지출',
];
const TO_KW = ['자동 수집', '통합 플랫폼', '사전 예측', '실시간 협업', '데이터 기반', '종량 과금'];
const TO_DS = [
  'API 연동으로 실시간 자동 적재',
  '단일 대시보드에서 한눈에 관리',
  '이상 징후를 미리 감지해 차단',
  '공동 작업 공간에서 즉시 소통',
  '지표 근거로 빠르게 판단',
  '쓴 만큼만 내는 유연한 구조',
];

// accent=포인트색 hex, n=항목수(2~6, 좌우 각 n개 → 상하 각 n개), panelH=영역 높이 px
export function ctrTopBot(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), 6);

  const toBg = tint(accent, 0.88);   // TO-BE 카드 연포인트 면
  const toInk = accentInk(accent);   // TO-BE 화살표 톤(흰 캔버스 위 accent 잉크)
  // TO-BE 키워드는 연포인트 카드 위 — 면이 near-white(밝은 액센트)면 쌩검정(#000), 유채색 채움이면 accent 잉크 유지
  const toKwInk = luminance(toBg) > 0.85 ? ink.strong : toInk;
  const labelOn = onColor(accent);   // accent 풀필 칩 위 글자색

  const gap = space.md;
  const midH = 26;                                            // 전환 표시 띠 높이
  const labelW = 62;                                          // 행 라벨 칩 폭
  const avail = Math.max(72, (panelH - midH - gap * 2) / 2);  // 행당 쓸 수 있는 최대 높이

  // R14: 가용 높이 비례 폰트(원칙③: 상·하 행 동일 크기). 열이 많을수록 칸 폭이 좁아지므로 상한을 같이 낮춘다.
  const kwFs = Math.round(Math.min(30 - (m - 2) * 3, Math.max(14, avail * 0.2)));
  const dsFs = Math.round(Math.max(11, kwFs * 0.72));
  const lbFs = 12;
  const kwLineH = Math.round(kwFs * 1.22);
  const dsLineH = Math.round(dsFs * 1.36);
  const padV = space.lg;

  // R3: 칸 높이 = 콘텐츠 기반 고정값(키워드 1줄 + 설명 2줄 + 패딩) — panelH에 칸을 꽉 채우지 않는다.
  //     남는 공간은 align-content:center로 칸 "밖" 여백으로 보낸다(칸 안이 비면 안 됨).
  //     좁은 열(m=6)은 키워드가 어절 단위로 2줄까지 꺾일 수 있어 1줄 여유를 더 준다.
  const kwLines = m >= 6 ? 2 : 1;
  const contentH = padV * 2 + kwLineH * kwLines + space.xs + dsLineH * 2;
  const cardH = Math.round(Math.min(avail, contentH));

  // R12: 한글 어절 중간 꺾임 금지 — 어절(공백) 단위로만 줄바꿈
  const keepAll = 'word-break:keep-all;overflow-wrap:break-word';
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const clamp2 = `overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;${keepAll}`;

  // 카드 1장 — 상·하 동일 구조, 면색·키워드색만 다름.
  // R11: 두 행 모두 상단 정렬(flex-start) + 동일 패딩 → 키워드 시작 높이가 행 전체에서 일치.
  //      설명은 2줄 고정(clamp2 + 2줄분 min-height) → 줄수 차이로 제목이 들쭉하지 않는다.
  const cell = (kw, ds, bg, kwColor) =>
    `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;justify-content:flex-start;gap:${space.xs}px;`
    + `background:${bg};border-radius:${radius.md}px;padding:${padV}px ${space.lg}px;`
    + `min-width:0;min-height:0;width:100%;height:100%;overflow:hidden;box-sizing:border-box">`
    + `<div data-el="kw" contenteditable="true" style="font-weight:800;font-size:${kwFs}px;color:${kwColor};line-height:1.22;${clamp2}">${kw}</div>`
    + `<div data-el="desc" contenteditable="true" style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.36;min-height:${dsLineH * 2}px;${clamp2}">${ds}</div>`
    + `</div>`;

  // 행 라벨 칩 — AS-IS 중립 / TO-BE accent 풀필(색 진하기로만 강조). 칩 글자만 세로 중앙.
  const chip = (txt, bg, fg) =>
    `<div data-node data-el="label" contenteditable="true" style="display:flex;align-items:center;justify-content:center;background:${bg};`
    + `border-radius:${radius.sm}px;min-width:0;min-height:0;width:100%;height:100%;box-sizing:border-box">`
    + `<div style="font-weight:800;font-size:${lbFs}px;letter-spacing:0.4px;color:${fg};${ell}">${txt}</div>`
    + `</div>`;

  const topCells = [...Array(m).keys()]
    .map(i => cell(AS_KW[i], AS_DS[i], layer.l2, ink.strong)).join('');
  const botCells = [...Array(m).keys()]
    .map(i => cell(TO_KW[i], TO_DS[i], toBg, toKwInk)).join('');

  // 전환 띠 — 각 열 중앙에 절제된 아래 화살표(텍스트 글리프, 사선 SVG 불필요)
  const arrows = `<div style="grid-column:2 / span ${m};display:grid;`
    + `grid-template-columns:repeat(${m},1fr);gap:${gap}px;align-items:center">`
    + [...Array(m).keys()].map(() =>
        `<div data-handle="line:corner" style="text-align:center;font-size:15px;font-weight:800;color:${toInk};line-height:1">&#8595;</div>`
      ).join('')
    + `</div>`;

  // R3: 행 높이를 콘텐츠 기반 cardH로 고정하고 블록 전체를 세로 중앙 배치 — 잉여 공간은 칸 밖으로.
  return `<div style="display:grid;grid-template-columns:${labelW}px repeat(${m},1fr);`
    + `grid-template-rows:${cardH}px ${midH}px ${cardH}px;align-content:center;`
    + `gap:${gap}px;width:100%;height:100%;background:${layer.l1}">`
    + chip('AS-IS', layer.l2, ink.soft)
    + topCells
    + `<div></div>` + arrows
    + chip('TO-BE', accent, labelOn)
    + botCells
    + `</div>`;
}
