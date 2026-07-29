// components/hierarchy/hirTrap.js — 계층 "사다리꼴 피라미드+범례" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌측 사다리꼴 적층 피라미드(위 좁고 아래 넓음, 층별 색 농도 차)
//   + 우측 층별 키워드+설명 범례 행(연한 면, 피라미드 층과 수평 정렬).
//   사다리꼴은 clip-path, 안에는 번호만. 외곽 테두리 없음(R8), 범례는 키워드+설명이라 좌측 정렬(R2).
// 균일 최우선: 모든 층 같은 높이, 피라미드 층과 범례 행이 1:1 수평 정렬, 간격 일정.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, accentInk, onColor } from '../../colors.js';

const KW = ['비전 수립', '전략 설계', '운영 체계', '실행 과제', '성과 측정'];
const DESC = [
  '조직이 도달할 장기 목표를 명확히 정의',
  '목표 달성을 위한 핵심 방향을 구체화',
  '부서별 역할과 자원 배분 기준을 정립',
  '현장에서 수행할 세부 업무를 배치',
  '지표 기반으로 진행 상황을 점검',
];

// accent=포인트색 hex, n=층수(2~5), panelH=영역 높이 px
export function hirTrap(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), KW.length);

  const kwInk = accentInk(accent);
  const legendBg = tint(accent, 0.92);          // 범례 행 연한 면
  const gap = space.sm;                          // 층 간 간격(피라미드·범례 공통)
  const rowH = Math.max(48, (panelH - gap * (m - 1)) / m);

  // 층 높이에 맞춘 폰트(원칙③: 한 화면 통일, 칸 크기 연동)
  const kwFs = Math.round(Math.min(19, Math.max(13, rowH * 0.24)));
  const dsFs = Math.round(Math.max(11, kwFs * 0.74));
  const numFs = Math.round(Math.min(22, Math.max(13, rowH * 0.30)));
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  // 사다리꼴 폭: 맨 위 층이 가장 좁고 아래로 갈수록 100%까지 넓어짐.
  // i층(0=최상단)의 윗변/아랫변 비율 — 층 경계가 이어지도록 윗변(i) = 아랫변(i-1).
  const topW = i => 34 + (66 * i) / m;          // % (최상단 윗변 34%, 최하단 아랫변 100%)
  const botW = i => 34 + (66 * (i + 1)) / m;

  // 층별 색 농도: 위가 진하고 아래로 갈수록 연하게(중요도 위계).
  const shade = i => (m === 1 ? 0 : tintStep(i, m));
  function tintStep(i, total) {
    return (0.55 * i) / (total - 1);            // 0(원색) → 0.55(연색)
  }

  const rows = [...Array(m).keys()].map(i => {
    const fill = tint(accent, shade(i));
    const numInk = onColor(fill);                 // 면 위 글자 대비 자동(흰 고정 금지 — 밝은 면 저대비 방지)
    const tIn = ((100 - topW(i)) / 2).toFixed(2);
    const bIn = ((100 - botW(i)) / 2).toFixed(2);

    // 좌: 사다리꼴 층(번호만) — 배경+clip-path를 가진 면 "안에" 번호를 둔다
    //   (배경을 형제로 깔면 글자의 실제 배경이 면이 아니라 캔버스로 계산돼 대비가 깨진다)
    const trap =
      `<div style="height:100%;background:${fill};`
      + `clip-path:polygon(${tIn}% 0%, ${100 - Number(tIn)}% 0%, ${100 - Number(bIn)}% 100%, ${bIn}% 100%);`
      + `display:flex;align-items:center;justify-content:center;">`
      + `<span style="font-weight:800;font-size:${numFs}px;color:${numInk};line-height:1;">${i + 1}</span>`
      + `</div>`;

    // 우: 범례 행(키워드+설명, 좌측 정렬) — 피라미드 층과 같은 높이로 수평 정렬
    const legend =
      `<div style="display:flex;flex-direction:column;justify-content:center;gap:${space.xs}px;`
      + `background:${legendBg};border-radius:${radius.md}px;padding:${space.sm}px ${space.lg}px;min-width:0;height:100%;box-sizing:border-box;">`
      + `<div style="font-weight:800;font-size:${kwFs}px;color:${kwInk};line-height:1.2;${ell}">${KW[i]}</div>`
      + `<div style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.32;${ell}">${DESC[i]}</div>`
      + `</div>`;

    // 높이: 고정 px 대신 flex 균등분할(panelH는 추정치 — 실제 #body보다 클 수 있어 고정 px는 무대밖 위험)
    return `<div data-node style="display:grid;grid-template-columns:38fr 62fr;gap:${space.lg}px;flex:1 1 0;min-height:0;">`
      + trap + legend + `</div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;justify-content:center;gap:${gap}px;`
    + `width:100%;height:100%;background:${layer.l1};">${rows}</div>`;
}

// 참고: topW/botW가 층 경계에서 일치(윗변(i)=아랫변(i-1))하므로 적층 시 빈틈 없이 이어진다.
