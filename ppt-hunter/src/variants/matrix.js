// variants/matrix.js — 행렬 대분류. SWOT 6골격(SmartArt matrix 계열).
//   기존 2×2축(quad) 변주는 SWOT로 완전 교체. 6골격 = layouts/swot.js의 draw 함수.
//   count(N)는 4분면에 round-robin 분배(골격 내부) → count 슬라이더 유효(권장 4·8).
//   미디어(사진/아이콘)는 SWOT 본질이 텍스트 분류라 면제 → invariantWaivers:['photo','icon'].
export const matrix = {
  id: 'matrix',
  name: '행렬',
  variants: [
    // quadHub(E1, 레퍼 ir_484590 p17): 2×2 교차점 원형 허브 토글 — 2×2 골격 4종만(cross=축 프레임, rows=4행 제외).
    { id: 'swot-quad', name: 'SWOT 2×2', layout: 'swot-quad', thumb: 'swot', impl: true,
      min: 4, max: 8, recommend: [4, 8], invariantWaivers: ['photo', 'icon'],
      panelOpts: { quadHub: { label: '중앙 허브', type: 'toggle', def: false } } },
    { id: 'swot-cross', name: 'SWOT 십자축', layout: 'swot-cross', thumb: 'swotx', impl: true,
      min: 4, max: 8, recommend: [4, 8], invariantWaivers: ['photo', 'icon'] },
    { id: 'swot-cards', name: 'SWOT 카드', layout: 'swot-cards', thumb: 'swotc', impl: true,
      min: 4, max: 8, recommend: [4, 8], invariantWaivers: ['photo', 'icon'],
      panelOpts: { quadHub: { label: '중앙 허브', type: 'toggle', def: false } } },
    { id: 'swot-rows', name: 'SWOT 4행', layout: 'swot-rows', thumb: 'swotr', impl: true,
      min: 4, max: 8, recommend: [4, 8], invariantWaivers: ['photo', 'icon'] },
    { id: 'swot-diag', name: 'SWOT 대각', layout: 'swot-diag', thumb: 'swotd', impl: true,
      min: 4, max: 8, recommend: [4, 8], invariantWaivers: ['photo', 'icon'],
      panelOpts: { quadHub: { label: '중앙 허브', type: 'toggle', def: false } } },
    { id: 'swot-label', name: 'SWOT 머리글자', layout: 'swot-label', thumb: 'swotl', impl: true,
      min: 4, max: 8, recommend: [4, 8], invariantWaivers: ['photo', 'icon'],
      panelOpts: { quadHub: { label: '중앙 허브', type: 'toggle', def: false } } },
  ],
};
