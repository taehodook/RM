// variants/compare.js — 비교 대분류. 형태만 다른 변주는 패널 옵션으로 흡수.
//   cols: emphasize(강조) / bidir·badge: 수치 골격(미디어 면제) / pros·vsgroup: 좌우 분배(공통 card)
//   table(cmp-table)·quad(cmp-quad) draw는 layouts/compare.js에 남겨둠(matrix가 cmp-quad 참조). variants에선 제거.
export const compare = {
  id: 'compare',
  name: '비교',
  variants: [
    // O/X 결과(2026-06-16): cmpBand·cmpBadgeSym > vs > vspro·cmpSplit(패자→폐기)
    // 중앙 mode로 대등(VS)·전후(AS-IS→TO-BE 화살표)·우위(◁) 통합 — 구 대비 ab 흡수
    { id: 'vs', name: 'A vs B (2분할)', layout: 'split2', thumb: 'vs', impl: true, min: 2, max: 8,
      panelOpts: { mode: { label: '중앙', type: 'seg', choices: ['vs', 'arrow', 'plain'], def: 'vs' }, // v15.4 1-10: chev(◁ 우위) 제거
        fade: { label: '좌측 흐림', type: 'toggle', def: false },
        rival: { label: '대결 색대비', type: 'toggle', def: false } } },
    // 비교 전용 컴포넌트(자족형, card() 미사용) → 미디어 invariant 면제 — O/X 승자
    // v15.4 0-4: '면 구역 대비(cmpBand)' 삭제 — 그 룩(좌 라벨 색채움+흰 굵은글씨)은 대칭 배지 헤더로 이식.
    { id: 'cmpBadgeSym', name: '대칭 배지', layout: 'cmp-cmpBadgeSym', thumb: 'cmpBadgeSym', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'vspro', name: 'A vs B (고퀄)', layout: 'split2-pro', thumb: 'vs', impl: false, min: 2, max: 6, recommend: [4, 5], invariantWaivers: ['photo', 'icon'] },
    { id: 'cols', name: '다열 비교', layout: 'cmp-cols', thumb: 'cols', impl: true, min: 2, max: 6, recommend: [3, 4],
      preset: { emphasize: 'center', cell: 'photo', count: 4 }, // v15.4 1-8: 기본 4개·사진·중앙 강조
      panelOpts: { emphasize: { label: '강조', type: 'seg', choices: ['none', 'center'], def: 'center' } } },
    // 배지%: 수치+키워드+설명 골격(원 안 수치 = 골격 소관) → 미디어 invariant 면제
    { id: 'badge', name: '비교 배지 %', layout: 'cmp-badge', thumb: 'badgecmp', impl: true, min: 2, max: 4, invariantWaivers: ['photo', 'icon'] },
    // 장단점·좌우그룹: 항목이 공통 card → 미디어 정상(면제 없음)
    { id: 'pros', name: '장단점 2열', layout: 'cmp-pros', thumb: 'pros', impl: true, min: 2, max: 8, recommend: [4, 6],
      panelOpts: { prosNegColor: { label: '단점 색', type: 'seg', choices: ['red', 'amber', 'slate'], def: 'red', labels: { red: '빨강', amber: '앰버', slate: '슬레이트' } } } }, // v15.4 1-9
    { id: 'vsgroup', name: '좌우 그룹 + 중앙', layout: 'cmp-vsgroup', thumb: 'vsgroup', impl: true, min: 2, max: 8, recommend: [4, 6] },
    // v15.4 0-5: 양방향 막대(bidir) — 퀄 미달로 변주 목록 맨 아래 2번째(2×2 앞)로 위치만 이동.
    { id: 'bidir', name: '양방향 막대', layout: 'cmp-bidir', thumb: 'bidir', impl: true, min: 2, max: 6, recommend: [3, 5], invariantWaivers: ['photo', 'icon'] },
    // 2×2 매트릭스 — 4영역 고정. #24 중앙 원형 허브(gap·overlap 쌍선언)·#32 사진배경(레퍼 IR 394800 p06·092790 p16)
    //   SWOT은 대분류(cat='swot')로 승격 이전(C4). 번호배지(cmpQuadBadge)는 확정 탈락(B1).
    { id: 'quad', name: '2×2 매트릭스', layout: 'cmp-quad', thumb: 'matrix', impl: true, min: 4, max: 4, fixedCount: 4, invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        cmpQuadHub: { label: '중앙 허브', type: 'seg', choices: ['off', 'gap', 'overlap'], def: 'off' },
        cmpQuadBg: { label: '분면 배경', type: 'seg', choices: ['tint', 'photo'], def: 'tint' } } },
    // 비교 전용 컴포넌트(폐기·대기 목록)
    { id: 'cmpScore', name: '점수 막대 대비', layout: 'cmp-cmpScore', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpCard', name: '두 카드 대조', layout: 'cmp-cmpCard', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpCheck', name: '체크/엑스 대비', layout: 'cmp-cmpCheck', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] }, // 폐기: 여백 과다(R3)+1승 하위
    // 폐기(비대칭 에러): 우측(경쟁) 면 처리 누락 — 좌우 비대칭. 좌우 대등 면처리 강제 후 재생성 필요.
    { id: 'cmpMetric', name: '수치 대비', layout: 'cmp-cmpMetric', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpStripe', name: '교차 스트라이프', layout: 'cmp-cmpStripe', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    // 폐기(0승 또는 O/X 패자 또는 검수 불합격)
    { id: 'cmpDual', name: '대칭 2카드', layout: 'cmp-cmpDual', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpBarSym', name: '대칭 막대', layout: 'cmp-cmpBarSym', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpDot', name: '대칭 점수 원', layout: 'cmp-cmpDot', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpRow', name: '행 면 대칭', layout: 'cmp-cmpRow', thumb: 'vs', impl: false, defer2: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'cmpSplit', name: '대칭 분할면', layout: 'cmp-cmpSplit', thumb: 'vs', impl: false, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    // 보류 (2차): 데이터 입력 없이는 껍데기(마리메코) / 조절 불가 장식(벤)
    { id: 'mekko', name: '마리메코', layout: 'cmp-mekko', thumb: 'mekko', impl: false, defer2: true, min: 3, max: 6, needs: ['ratio'] },
    { id: 'venn', name: '벤다이어그램', layout: 'cmp-venn', thumb: 'venn', impl: false, defer2: true, min: 2, max: 3 },
  ],
};
