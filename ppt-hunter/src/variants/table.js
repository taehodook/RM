// variants/table.js — 표(table) 대분류. 순수 텍스트표 3종만(2026-07-01 사용자 결정 — 도형 계열 전량 삭제).
//   미니멀(tblClean)·줄무늬(tblZebra)·강조 열표(tblEmph). 도형(알약·체크·하베이볼·배지)은 표 본질(텍스트
//   분류·값)에 안 맞아 기각(design-corrections #1). native PPT 표로 export.
//   삭제된 골격(basic/check/harvey/badge/price/matrixtbl)의 draw 함수·LAYOUTS 항목은 layouts/table.js에 보존(구형정리 대기).
//   미디어(사진/아이콘)는 면제 → invariantWaivers:['photo','icon']. 속성 열 수(attrCount 2~5) panelOpts seg.
export const table = {
  id: 'table',
  name: '표',
  variants: [
    // ── 신형 텍스트표 3종(2026-06-17 재설계). 순수 텍스트·도형 없음·세로선 없음·하단 포인트선. ──
    { id: 'tblClean', name: '미니멀 표', layout: 'tb-clean', thumb: 'tblclean', impl: true,
      min: 2, max: 8, recommend: [3, 6], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        attrCount: { label: '속성 열 수', type: 'seg', choices: ['2', '3', '4', '5'], def: '3' },
      } },
    { id: 'tblZebra', name: '줄무늬 표', layout: 'tb-zebra', thumb: 'tblzebra', impl: true,
      min: 2, max: 8, recommend: [3, 6], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        attrCount: { label: '속성 열 수', type: 'seg', choices: ['2', '3', '4', '5'], def: '3' },
      } },
    { id: 'tblEmph', name: '강조 열표', layout: 'tb-emph', thumb: 'tblemph', impl: true,
      min: 2, max: 8, recommend: [3, 6], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        attrCount: { label: '속성 열 수', type: 'seg', choices: ['2', '3', '4', '5'], def: '3' },
      } },
    { id: 'tblLabel', name: '사진 라벨표', layout: 'tb-label', thumb: 'tbllabel', impl: true,
      min: 2, max: 6, recommend: [3, 5], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        attrCount: { label: '속성 열 수', type: 'seg', choices: ['2'], def: '2' },
      } },
    // 라벨병합 매트릭스(#10, 레퍼 IR 0015N0 p15) — 첫 열 세로 병합 그룹 라벨 + 우측 값 셀.
    { id: 'tblMerge', name: '라벨병합 표', layout: 'tb-merge', thumb: 'tblmerge', impl: true,
      min: 3, max: 8, recommend: [4, 6], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        attrCount: { label: '속성 열 수', type: 'seg', choices: ['2', '3', '4', '5'], def: '3' },
        mergeGroups: { label: '병합 그룹 수', type: 'seg', choices: ['auto', '2', '3'], def: 'auto' },
      } },
  ],
};
