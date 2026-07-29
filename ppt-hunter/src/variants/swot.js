// variants/swot.js — SWOT 대분류(C4 승격). 강점·약점·기회·위협 4분면 고정.
//   3형태: basic(2×2 분면·허브 재설계) / bands(세로 밴드) / iconHeader(아이콘 헤더 4분면).
//   모두 항목=공통 card 경유(원칙①). 골격 함수는 layouts/compare.js swot 구역.
//   basic 허브 재설계(v10.2): swotHub 옵션(hub 허브원/label 미니알약/none) — 비교 quad와 독립된 SWOT 전용 키.
//   우측 열(약점 W·위협 T)은 텍스트 우측 정렬(스펙 확정). 좌측 열(S·O)은 좌측 정렬.
export const swot = {
  id: 'swot',
  name: '강점·약점·기회·위협',
  variants: [
    { id: 'basic', name: '기본 SWOT', layout: 'swot-quad', thumb: 'swot', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        swotHub: { label: '중앙 표시', type: 'seg', choices: ['hub', 'label', 'none'], def: 'none',
          labels: { hub: '허브원', label: '미니라벨', none: '없음' } },
        cmpQuadBg: { label: '분면 배경', type: 'seg', choices: ['tint', 'photo'], def: 'tint' } } },
    { id: 'swotBands', name: '전략 행형', layout: 'swot-rows', thumb: 'swotr', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'] },
    { id: 'swotIconHeader', name: '카드 헤더형', layout: 'swot-cards', thumb: 'swotc', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        swotTint: { label: '틴트 색', type: 'seg', choices: ['uniform', 'diag'], def: 'uniform',
          labels: { uniform: '통일', diag: '대각' } } } },
    { id: 'swotCross', name: '내외부 십자축', layout: 'swot-cross', thumb: 'swotx', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'] },
    { id: 'swotDiag', name: 'TOWS 전략형', layout: 'swot-diag', thumb: 'swot', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'] },
    { id: 'swotLabel', name: '대문자 라벨형', layout: 'swot-label', thumb: 'swotc', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'] },
  ],
};

const swotContentOpts = {
  swotBodyMode: { label: '본문 구성', type: 'seg', choices: ['both', 'desc', 'chips'], labels: { both: '설명+칩', desc: '설명만', chips: '칩만' }, def: 'both' },
  swotDescMode: { label: '설명 형식', type: 'seg', choices: ['desc', 'bullet'], labels: { desc: '문장', bullet: '말머리' }, def: 'desc' },
  swotChipCount: { label: '칩 개수', type: 'seg', choices: ['2', '3', '4', '5', '6'], def: '4' },
  swotChipLayout: { label: '칩 배치', type: 'seg', choices: ['auto', 'split', 'grid'], labels: { auto: '자동', split: '분할', grid: '격자' }, def: 'auto' },
};
swot.variants.forEach(v => {
  if (['basic', 'swotBands', 'swotIconHeader'].includes(v.id)) v.panelOpts = { ...(v.panelOpts || {}), ...swotContentOpts };
  if (['swotDiag', 'swotLabel'].includes(v.id)) v.panelOpts = {
    ...(v.panelOpts || {}),
    swotLeftMode: { label: '왼쪽', type: 'seg', choices: ['kw', 'icon'], labels: { kw: '키워드', icon: '아이콘' }, def: 'kw' },
    swotRightMode: { label: '오른쪽', type: 'seg', choices: ['desc', 'kw', 'both'], labels: { desc: '설명', kw: '키워드', both: '키워드+설명' }, def: 'desc' },
    swotLeftW: { label: '키워드·아이콘 너비', type: 'range', min: 0.6, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  };
});
