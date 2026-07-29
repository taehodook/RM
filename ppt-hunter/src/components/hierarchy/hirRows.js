// components/hierarchy/hirRows.js — 계층 "레벨 행" 컴포넌트 (card() 미사용)
// 디자인 방향: 각 층을 가로 행(레벨 배지 L1·L2·… + 키워드/설명 스택)으로 위→아래 나열.
//   층위감 2중 표현(R13): ①행 폭 점증 — L1 좁고(좌측 정렬) 아래로 갈수록 넓어져 계단 실루엣,
//   ②행 면색 농도(위=진함 → 아래=연함). 텍스트는 키워드 위·설명 아래 스택으로 가로 폭을 채우고,
//   설명은 2줄까지 허용(line-clamp)해 빈 면 없이 밀도 확보(R3·R14).
//   키워드+설명이므로 좌측 정렬(R2), 외곽 박스 테두리 없음(R8).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

const KW = ['비전 수립', '핵심 가치', '전략 방향', '실행 과제', '운영 지표'];
// 설명은 행 폭(특히 하위 레벨의 넓은 행)을 2줄로 채울 분량으로 길게(재검수: 빈 면 해소)
const DESC = [
  '조직이 도달하려는 최상위 목표와 존재 이유를 정의해 전사가 같은 방향을 바라보게 한다',
  '의사결정의 기준이 되는 공통 원칙을 정립해 구성원 모두가 같은 잣대로 판단하게 한다',
  '핵심 가치를 실현할 중점 추진 방향을 설정하고 사업부별 우선순위를 정렬한다',
  '전략을 부서별 세부 실행 과제로 구체화하고 담당 조직과 일정을 명확히 배분한다',
  '성과를 측정할 핵심 지표를 정의해 실행 결과를 상시 점검하고 개선에 반영한다',
];

// accent=포인트색 hex, n=층 수(2~5), panelH=영역 높이 px
export function hirRows(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), 5);
  const gap = space.sm;

  // 행 높이: 균등분할하되 상한 140px(R3 — n이 적을 때 큰 칸에 작은 글자 덩그러니 방지).
  // 상한에 걸리면 남는 세로는 컨테이너 justify-content:center로 흡수.
  const rowH = Math.min(140, Math.max(48, (panelH - gap * (m - 1)) / m));

  // 행 높이 연동 폰트(R14: 칸이 커지면 글자도 비례 확대 — 콘텐츠가 행 높이의 60%+ 차지)
  const kwFs = Math.round(Math.min(30, Math.max(14, rowH * 0.2)));
  const dsFs = Math.max(11, Math.round(kwFs * 0.72));
  const bdFs = Math.max(11, Math.round(kwFs * 0.62));
  const badge = Math.round(Math.min(48, Math.max(28, rowH * 0.42)));
  // 설명 줄 수: 행이 충분히 높으면 2줄 "고정"(min-height로 행 간 키워드 시작 높이 통일 — R11)
  const dsLines = rowH >= 76 ? 2 : 1;
  const dsMinH = Math.round(dsFs * 1.4 * dsLines);
  const keep = 'word-break:keep-all;overflow-wrap:break-word'; // R12: 어절 중간 꺾임 금지

  const kwInk = accentInk(accent);   // 연포인트 면 위 키워드 대비 확보
  const bdInk = onColor(accent);     // 배지(원색 면) 위 글자색

  const rows = [...Array(m).keys()].map(i => {
    // 위계① 폭 점증: L1 60% → 최하층 100%, 좌측 정렬(계단 들여쓰기 실루엣)
    const w = 60 + (40 * i) / (m - 1);
    // 위계② 농도: 위(상위 레벨)일수록 진한 면, 아래로 갈수록 연하게.
    // 하한 0.90 — ink.soft(#7A8290) 설명 글자가 3:1 대비를 유지하는 최진(最進) 농도(0.80은 2.73:1로 게이트 탈락).
    const t = 0.90 + (0.96 - 0.90) * (i / (m - 1));
    const bg = tint(accent, t);
    // 우측 끝 레벨 수치 앵커(재검수: 넓은 행의 빈 꼬리 채움) — 행 폭에 비례해 확대,
    // 색은 kwInk(연포인트 면 위 대비 보증)·상한은 행 내부 높이를 넘지 않게.
    const ghostFs = Math.round(Math.min(rowH - space.sm * 2 - 4,
      Math.max(20, rowH * (0.34 + 0.24 * (w - 60) / 40))));
    return `<div data-node style="width:${w}%;flex:1 1 0;min-height:0;max-height:140px;`
      + `display:grid;grid-template-columns:${badge}px minmax(0,1fr) auto;`
      + `align-items:center;column-gap:${space.md}px;`
      + `background:${bg};border-radius:${radius.md}px;`
      + `padding:${space.sm}px ${space.lg}px;box-sizing:border-box;min-width:0">`
      + `<div style="width:${badge}px;height:${badge}px;border-radius:${radius.sm}px;`
      + `background:${accent};color:${bdInk};font-weight:800;font-size:${bdFs}px;`
      + `display:flex;align-items:center;justify-content:center">L${i + 1}</div>`
      // 텍스트 스택: 키워드 위 + 설명 아래(2줄 고정 min-height — 행마다 제목 라인 위치 동일)
      + `<div style="display:flex;flex-direction:column;justify-content:center;`
      + `gap:${space.xs}px;min-width:0;overflow:hidden">`
      + `<div style="font-weight:800;font-size:${kwFs}px;color:${kwInk};line-height:1.2;`
      + `${keep};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${KW[i]}</div>`
      + `<div style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.4;${keep};`
      + `min-height:${dsMinH}px;display:-webkit-box;-webkit-box-orient:vertical;`
      + `-webkit-line-clamp:${dsLines};overflow:hidden">${DESC[i]}</div>`
      + `</div>`
      + `<div style="justify-self:end;font-weight:800;font-size:${ghostFs}px;color:${kwInk};`
      + `line-height:1;letter-spacing:-0.02em">0${i + 1}</div>`
      + `</div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;align-items:flex-start;justify-content:center;`
    + `gap:${gap}px;width:100%;height:100%;background:${layer.l1}">${rows}</div>`;
}
