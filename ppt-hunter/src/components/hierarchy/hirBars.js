// components/hierarchy/hirBars.js — 계층 "폭 점증 막대" 컴포넌트 (card() 미사용)
// 디자인 방향: 위→아래로 폭이 점점 넓어지는 가운데정렬 막대(피라미드 실루엣).
//   각 막대 안 키워드 센터(R2), 색 농도는 아래로 갈수록 점증(연→진).
//   막대 균일 높이·균일 간격. 설명은 막대 높이가 충분할 때만 키워드 아래 센터로.
//   외곽 박스 테두리 없음(R8) — 구역은 면 색·여백으로만 구분.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor } from '../../colors.js';

// 결정적 더미 — 층위(위=정점/추상 → 아래=기반/구체), 키워드 중복 없음
const KW = ['비전', '핵심 전략', '실행 과제', '운영 체계', '기반 인프라'];
const DESC = [
  '조직이 지향하는 최상위 목표',
  '목표 달성을 위한 우선순위 방향',
  '연간 단위로 추진하는 구체 과제',
  '과제를 뒷받침하는 프로세스와 조직',
  '전사 공통의 시스템·데이터 기반',
];

// accent=포인트색 hex, n=층 수(2~5), panelH=영역 높이 px
export function hirBars(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), KW.length);

  const gap = space.sm;                                  // 막대 간 일정 간격
  const barH = Math.max(48, (panelH - gap * (m - 1)) / m); // 균일 높이

  // 막대 높이에 맞춘 폰트(한 화면 통일·칸 크기 연동). 최소 11px 준수.
  const kwFs = Math.round(Math.min(21, Math.max(13, barH * 0.24)));
  const dsFs = Math.round(Math.max(11, kwFs * 0.7));
  const showDesc = barH >= 58;                           // 높이 부족하면 키워드만(깨짐 방지)
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

  const bars = [...Array(m).keys()].map(i => {
    // 폭 점증: 최상단 46% → 최하단 100% (가운데정렬)
    const w = m === 1 ? 100 : 46 + (54 * i) / (m - 1);
    // 농도 점증: 최상단 연(tint 0.66) → 최하단 원색(accent)
    const bg = tint(accent, 0.66 * (1 - i / (m - 1)));
    const fg = onColor(bg);                              // 면 위 글자 대비 자동(순검정 아님)

    // 높이: 고정 px 대신 flex 균등분할(panelH는 추정치 — 실제 #body보다 클 수 있어 고정 px는 무대밖 위험)
    return `<div data-node style="width:${w}%;flex:1 1 0;min-height:0;`
      + `display:flex;flex-direction:column;justify-content:center;align-items:center;`
      + `gap:${space.xs}px;background:${bg};border-radius:${radius.sm}px;`
      + `padding:${space.sm}px ${space.lg}px;box-sizing:border-box;min-width:0">`
      + `<div style="max-width:100%;font-weight:800;font-size:${kwFs}px;color:${fg};line-height:1.2;${ell}">${KW[i]}</div>`
      + (showDesc
        ? `<div style="max-width:100%;font-weight:500;font-size:${dsFs}px;color:${fg};opacity:.82;line-height:1.3;${ell}">${DESC[i]}</div>`
        : '')
      + `</div>`;
  }).join('');

  return `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;`
    + `gap:${gap}px;width:100%;height:100%;background:${layer.l1}">${bars}</div>`;
}
