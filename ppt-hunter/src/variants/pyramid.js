// variants/pyramid.js — 계층 대분류(cat id 'pyramid'). 피라미드/깔때기 계열(hir 6종 + 구피라미드).
export const pyramid = {
  id: 'pyramid',
  name: '계층',
  variants: [
    // O/X 2R(2026-06-16, 신규6 풀페어15p): hirSteps 5승0패 전승 → 1위. 이하 승률순 정렬.
    { id: 'hirSteps', name: '계단 층위', layout: 'hir-hirSteps', thumb: 'hirSteps', impl: true, min: 2, max: 5, invariantWaivers: ['photo', 'icon'] },
    { id: 'hirTrap', name: '사다리꼴 피라미드+범례', layout: 'hir-hirTrap', thumb: 'hirTrap', impl: true, min: 2, max: 5, invariantWaivers: ['photo', 'icon'] },
    { id: 'hirNest', name: '둥지 단계', layout: 'hir-hirNest', thumb: 'hirNest', impl: true, min: 2, max: 5, invariantWaivers: ['photo', 'icon'] },
    { id: 'hirFunnel', name: '깔때기+수치', layout: 'hir-hirFunnel', thumb: 'hirFunnel', impl: true, min: 2, max: 5, invariantWaivers: ['photo', 'icon'] },
    { id: 'hirBars', name: '폭 점증 막대', layout: 'hir-hirBars', thumb: 'hirBars', impl: true, min: 2, max: 5, invariantWaivers: ['photo', 'icon'] },
    { id: 'hirRows', name: '레벨 행', layout: 'hir-hirRows', thumb: 'hirRows', impl: true, min: 2, max: 5, invariantWaivers: ['photo', 'icon'] },
    // 기존형(O/X 패자) — hir 6종에 전패
    { id: 'pyramid', name: '피라미드 / 깔때기', layout: 'hi-pyramid', thumb: 'pyramid', impl: true, min: 3, max: 6, invariantWaivers: ['photo', 'icon'],
      panelOpts: { pyrDir: { label: '방향', type: 'seg', choices: ['up', 'down'], def: 'up' } } },
    // 조직도·이슈트리(트리)는 조직·트리 대분류로 부활(2026-07-02, variants/tree.js).
    // 누적 벤(포함 관계)은 부분전체로 이동(2026-07-02 대분류 세분화 — parts.js).
  ],
};
