// variants/relation.js — 관계 대분류 (마스터100 E 신설). 중앙수렴 허브(E-60).
// 수렴 깔때기(한패스형)·모식도+콜아웃은 P3 양산 후보.
export const relation = {
  id: 'relation',
  name: '관계',
  variants: [
    { id: 'hub', name: '중앙수렴 허브', layout: 'rel-hub', thumb: 'hub', impl: true, min: 2, max: 8 },
    { id: 'funnel', name: '수렴 깔때기 (위→중앙→아래)', layout: 'rel-funnel', thumb: 'funnel', impl: true, min: 3, max: 8 },
    // 입출력 허브(#5·#6, 레퍼 IR 465480 p24·494120 p14): 좌우(io)/상하(vio) 카드군 → 중앙 허브 수렴. ioLeftN·ioRightN 독립 분배.
    // io/vio: 좌/우(상/하) 개수를 독립 슬라이더 2개로. 둘 다 조작해야 독립 적용(미설정=count 자동분배 폴백 → 게이트 count 호환).
    { id: 'io', name: '입출력 허브 (좌→중앙→우)', layout: 'rel-io', thumb: 'relio', impl: true, min: 3, max: 8,
      panelOpts: {
        ioLeftN: { label: '좌측 개수', type: 'range', min: 1, max: 7, step: 1, def: 2 },
        ioRightN: { label: '우측 개수', type: 'range', min: 1, max: 7, step: 1, def: 2 },
        hubW: { label: '허브 폭', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1 },
        hubH: { label: '허브 높이', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1 },
      } },
    { id: 'vio', name: '상하 수렴 허브 (상+하→중앙)', layout: 'rel-vio', thumb: 'relvio', impl: true, min: 3, max: 8,
      panelOpts: {
        ioLeftN: { label: '상단 개수', type: 'range', min: 1, max: 7, step: 1, def: 2 },
        ioRightN: { label: '하단 개수', type: 'range', min: 1, max: 7, step: 1, def: 2 },
        hubW: { label: '허브 폭', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1 },
        hubH: { label: '허브 높이', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1 },
      } },
    // 방사 허브(D1v3, 4차 판정 확정): 중앙 허브 + 요인 카드, 연결선 절대 없음. 항목 4/6/8(짝수, 홀수 내림).
    //   배치 seg 2모드 — 정렬형(4=상하좌우/6=좌3우3/8=좌4우4, 좌우대칭·세로등간격) /
    //   원형(12시부터 시계방향 등각, 단 카드 y는 등간격 스냅 = 세로 등간격 보정, D1v3 목업 결함 교정).
    //   허브 = 포인트색 채움 + 흰 텍스트. 요인 = 공통 card()(relation io/vio와 동일 규약). radial* 키는 state.js 미정의 → layout에서 def 폴백.
    { id: 'radial', name: '방사 허브 (중앙+요인)', layout: 'rel-radial', thumb: 'radial', impl: true, min: 4, max: 8,
      panelOpts: {
        radialSeg: { label: '배치', type: 'seg', choices: ['align', 'circle'], labels: { align: '정렬형', circle: '원형' } },
        radialGap: { label: '허브↔카드 간격', type: 'range', min: 150, max: 320, step: 2, def: 235, fmt: v => Math.round(v) },
        hubShape: { label: '허브 모양(원↔네모)', type: 'range', min: 0, max: 1, step: 0.02, def: 1, fmt: v => v >= 0.85 ? '동그라미' : v <= 0.15 ? '네모' : '둥근네모' },
        hubSize: { label: '허브 크기(원)', type: 'range', min: 0.6, max: 1.5, step: 0.02, def: 1 },
        hubW: { label: '허브 폭(네모류)', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1 },
        hubH: { label: '허브 높이(네모류)', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1 },
      } },
  ],
};
