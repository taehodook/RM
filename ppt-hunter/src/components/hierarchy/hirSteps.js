// components/hierarchy/hirSteps.js — 계층 "계단 층위" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌하→우상 계단형 배치. 채색 계단 카드 m장(단차)만으로 구성 — 배경 타일·받침
//   기둥·보조 띠 등 내용 없는 장식 면은 두지 않는다(R9·R10). 색 농도는 위 단으로 갈수록
//   점증(연→진). 계단 기울기는 칸 폭 대비 단 이동 폭을 줄여(4칸 폭/1칸 이동) 좌상단 공백 최소화.
// R14/R3: 칸 높이는 panelH 풀높이가 아니라 콘텐츠 기반 상한(≤180px)으로 제한하고,
//   블록 전체를 컨테이너 세로 중앙에 배치 — 남는 공간은 칸 "밖" 여백으로 보낸다.
// R11: 칸 내부는 상단 정렬 + 동일 패딩, 설명은 전부 2줄 고정(min-height 확보)으로
//   키워드 시작 높이를 통일한다. 외곽 박스 테두리 없음(R8), 도형은 수평/수직 사각형만.
import { space, radius, layer } from '../../tokens.js';
import { tint, onColor } from '../../colors.js';

// 결정적 더미 — 아래(기반)→위(정점) 상승 단계, 키워드 중복 없음
const KW = ['기반 구축', '역량 강화', '시장 안착', '성장 가속', '시장 선도'];
const DESC = [
  '핵심 인력과 운영 체계를 정비',
  '데이터와 기술 자산을 내재화',
  '주력 제품으로 초기 수요 확보',
  '채널 확장으로 매출 성장 견인',
  '점유율 1위로 업계 기준 제시',
];

// accent=포인트색 hex, n=층 수(2~5), panelH=영역 높이 px
export function hirSteps(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), KW.length);
  const gap = space.sm;

  // 칸 높이 = 콘텐츠 기반 고정값(상한 180px). panelH가 커도 칸을 늘리지 않는다(R14/R3).
  //   floor — 반올림 1px×m이 누적되면 무대 밖으로 삐져나간다(실측 결함).
  //   좁은 구역(멀티도식): 하한(구 48px)을 두면 m칸×48+gap이 구역 높이를 넘겨 삐져나갔다 →
  //   가용 높이/단수로 클램프(하한 제거). 폰트는 아래 kwFs가 14px floor로 지킨다.
  const cardH = Math.floor(
    Math.min(180, Math.max(20, (panelH - gap * (m - 1)) / m))
  );

  // 칸 크기 연동 폰트(한 화면 통일, R14): 키워드 = clamp(칸높이*0.18, 14, 30), 설명 0.72배.
  const kwFs = Math.round(Math.min(30, Math.max(14, cardH * 0.18)));
  const dsFs = Math.max(11, Math.round(kwFs * 0.72));
  const numFs = Math.round(Math.min(34, kwFs * 1.25));
  // R12: 어절 중간 꺾임 금지(keep-all). 키워드 1줄.
  const kb = 'word-break:keep-all;overflow-wrap:break-word';
  const kwLine = `${kb};overflow:hidden;text-overflow:ellipsis;white-space:nowrap`;
  // 패딩: 기본 space.md. 단 칸이 낮으면(좁은 구역) 키워드 줄이 칸을 넘지 않게 자동 축소.
  const padV = Math.min(space.md, Math.max(4, Math.floor((cardH - Math.ceil(kwFs * 1.2)) / 2)));
  // 설명 줄수: 칸 안에 실제로 들어가는 만큼(2→1→0). 전 칸 동일 줄수(R11 — 줄수 통일).
  //   2줄 고정이던 것을 가용높이 기반으로 — 칸이 낮으면 설명이 받침부터 잘려 보였다.
  const dsLh = Math.ceil(dsFs * 1.35);
  const innerH = cardH - padV * 2 - Math.ceil(kwFs * 1.2) - space.xs;
  const dsLines = innerH >= dsLh * 2 ? 2 : innerH >= dsLh ? 1 : 0;
  const dsH = dsLh * dsLines; // dsLines줄분 최소높이 — 줄수 차이로 인한 들쭉날쭉 방지
  const dsClamp = `${kb};display:-webkit-box;-webkit-line-clamp:${dsLines};`
    + `-webkit-box-orient:vertical;overflow:hidden;min-height:${dsH}px;line-height:${dsLh}px`;

  // 기울기 완화: 칸 폭 4칸 / 단 이동 1칸 — 인접 칸이 3칸씩 겹쳐 좌상단 삼각 공백 최소화.
  const span = 4;
  const cols = m - 1 + span;

  const cards = [...Array(m).keys()].map(i => {
    // 농도 점증: 최하단 연(tint 0.66) → 최상단 원색(accent)
    const bg = tint(accent, 0.66 * (1 - i / (m - 1)));
    const fg = onColor(bg); // 면 위 글자 대비 자동(순검정 아님)

    return `<div data-node style="grid-column:${i + 1} / span ${span};grid-row:${m - i};`
      + `display:flex;align-items:flex-start;gap:${space.md}px;`
      + `background:${bg};border-radius:${radius.md}px;`
      + `padding:${padV}px ${space.lg}px;box-sizing:border-box;min-width:0;min-height:0;overflow:hidden">`
      + `<div style="flex:0 0 auto;font-weight:800;font-size:${numFs}px;color:${fg};opacity:.5;line-height:1.2">`
      + `${String(i + 1).padStart(2, '0')}</div>`
      + `<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:${space.xs}px">`
      + `<div style="font-weight:800;font-size:${kwFs}px;color:${fg};line-height:1.2;${kwLine}">${KW[i]}</div>`
      // 낮은 칸(좁은 구역): 설명이 안 들어가면(dsLines=0) 아예 렌더 안 함 — line-clamp:0이 안 먹혀
      //   텍스트가 칸 밖으로 새던 결함 방지(키워드만 표시).
      + (dsLines >= 1 ? `<div style="font-weight:500;font-size:${dsFs}px;color:${fg};opacity:.85;line-height:1.35;${dsClamp}">${DESC[i]}</div>` : '')
      + `</div></div>`;
  }).join('');

  // 블록(계단 전체)을 세로 중앙 배치 — 남는 공간은 칸 밖 여백으로(R3).
  return `<div style="display:flex;align-items:center;width:100%;height:100%;`
    + `background:${layer.l1};box-sizing:border-box">`
    + `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);`
    + `grid-template-rows:repeat(${m},${cardH}px);gap:${gap}px;width:100%">`
    + `${cards}</div></div>`;
}
