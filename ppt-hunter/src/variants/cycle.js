// variants/cycle.js — 순환 대분류. 승인된 공개형 4종(A 노드 링 / B 균등 분할 / C 정N각 / D 리본 N각).
export const cycle = {
  id: 'cycle',
  name: '순환',
  variants: [
    { id: 'ring', name: '노드 링', layout: 'cy-ring', thumb: 'ring', impl: true, min: 3, max: 8, invariantWaivers: ['photo'],
      panelOpts: {
        cycleNodeMode: { label: '노드 내용', type: 'seg', choices: ['iconKw', 'desc', 'cards'], def: 'iconKw',
          labels: { iconKw: '아이콘+키워드', desc: '보조설명', cards: '오른쪽 본문카드' } },
        cycleFlowMark: { label: '순환 표시', type: 'seg', choices: ['arrow', 'dot', 'none'], def: 'arrow',
          labels: { arrow: '화살표', dot: '점', none: '없음' } },
        cycleFlowScale: { label: '표시 크기', type: 'range', min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
        center: { label: '중심 허브', type: 'toggle', def: false },
        hubScale: { label: '허브 크기', type: 'range', min: 0.45, max: 1, step: 0.05, def: 0.6, fmt: v => Math.round(v * 100) + '%' },
      } },
    { id: 'cySegmentRing', name: '균등 분할 도넛링', layout: 'cy-segments', thumb: 'cySegmentRing', impl: true, min: 3, max: 8,
      invariantWaivers: ['photo', 'icon'] },
    { id: 'cyPolygon', name: '정N각형 루프', layout: 'cy-polygon', thumb: 'cyPolygon', impl: true, min: 3, max: 8,
      invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        cycleSideCards: { label: '오른쪽 본문카드', type: 'toggle', def: true },
        cycleFlowMark: { label: '순환 표시', type: 'seg', choices: ['arrow', 'dot', 'none'], def: 'arrow',
          labels: { arrow: '화살표', dot: '점', none: '없음' } },
        cycleFlowScale: { label: '표시 크기', type: 'range', min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
      } },
    { id: 'cyRibbon', name: '리본 N각 루프', layout: 'cy-ribbon', thumb: 'cyRibbon', impl: true, min: 3, max: 8,
      invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        cycleSideCards: { label: '오른쪽 본문카드', type: 'toggle', def: true },
        cycleFlowMark: { label: '순환 표시', type: 'seg', choices: ['arrow', 'dot', 'none'], def: 'arrow',
          labels: { arrow: '화살표', dot: '점', none: '없음' } },
        cycleFlowScale: { label: '표시 크기', type: 'range', min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
      } },
  ],
};
