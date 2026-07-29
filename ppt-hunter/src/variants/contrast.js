// variants/contrast.js — 대비 대분류. 상하·셰브론변화·전환 고유골격만.
//   좌우(split2) 대비는 비교 vs로 흡수(중앙 mode=arrow/chev) — 골격 중복 제거.
export const contrast = {
  id: 'contrast',
  name: '대비',
  variants: [
    // v15.4 0-3: '셰브론 변화(chevflow)' 삭제 — 순서 prcChev와 layout('process-chevron')이 동일해 중복.
    { id: 'ctrPanel', name: '대칭 패널 전환', layout: 'ctr-ctrPanel', thumb: 'ctrPanel', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'ctrRows', name: '행별 전환', layout: 'ctr-ctrRows', thumb: 'ctrRows', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'ctrFade', name: '흐림 대비', layout: 'ctr-ctrFade', thumb: 'ctrFade', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'ctrTopBot', name: '상하 대비', layout: 'ctr-ctrTopBot', thumb: 'ctrTopBot', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'ctrNumPair', name: '짝 카드 전환', layout: 'ctr-ctrNumPair', thumb: 'ctrNumPair', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'ctrSplitBig', name: '대형 분할 대비', layout: 'ctr-ctrSplitBig', thumb: 'ctrSplitBig', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
  ],
};
