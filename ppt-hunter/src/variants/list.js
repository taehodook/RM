// variants/list.js — 나열 대분류. ★ 2026-06-17 card 기반 재작성(원칙① 복원).
//   형태 = 배치 골격, 칸은 공통 card(cell 토글로 글자/아이콘/사진, 슬라이더 자동).
//   lstIcon 폐지 → '아이콘 카드'는 균등 카드(lstCard) + 칸내용 '아이콘'으로 표현(중복 제거).
//   invariantWaivers 제거: 이제 photo/icon 정상 지원(card가 처리).

// v10.2 동그라미(원형) 칸은 별도 대분류로 분리됨 — 옵션 사전은 circlelib.js(CIRCLE_CELL_OPTS 등),
//   variant는 variants/clist.js·cproc.js. 나열/순서 본체는 이제 네모(rect) 기본만 다룬다.

// (#12) 결론바 옵션 5종 — lstCard·lstRow·원형 나열(clist/cgrid) 공용. 중복 정의 금지, spread(...CONCL_OPTS)로 사용.
export const CONCL_OPTS = {
  conclusion: { label: '결론 묶음', type: 'toggle', def: false }, // 브라켓+결론바
  conclStyle: { label: '브라켓 스타일', type: 'seg', choices: ['bracket', 'tick'], def: 'bracket' }, // C2
  conclRound: { label: '결론바 둥글기', type: 'range', min: 0, max: 2, step: 0.05, def: 1 },         // L6(R3) step 0.05
  conclW: { label: '결론바 좌우폭', type: 'range', min: 40, max: 100, step: 1, def: 100, fmt: v => v + '%' }, // L6(R3) step 1%
  conclH: { label: '결론바 높이', type: 'range', min: 28, max: 120, step: 1, def: 54, fmt: v => v },   // L6(R3) 28~120 step 1
};

export const list = {
  id: 'list',
  name: '나열',
  variants: [
    { id: 'lstCard', name: '균등 카드', layout: 'lst-lstCard', thumb: 'row', impl: true, min: 2, max: 8,
      panelOpts: {
        gridSpan: { label: '중앙 확장', type: 'toggle', def: false },   // (3) 첫 칸 2×2 확대
        ...CONCL_OPTS,
      } },
    { id: 'lstRow', name: '가로 행', layout: 'lst-lstRow', thumb: 'vrow', impl: true, min: 2, max: 8,
      panelOpts: {
        ...CONCL_OPTS,
      } },
    { id: 'lstStep', name: '단계 번호', layout: 'lst-lstStep', thumb: 'num', impl: true, min: 2, max: 8,
      panelOpts: { stepNumW: { label: '번호 크기', type: 'range', min: 0.5, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' } } }, // v15.4 1-2
    { id: 'lstLabel', name: '라벨 리스트', layout: 'lst-lstLabel', thumb: 'lstlabel', impl: true, min: 3, max: 8,
      preset: { lstMediaW: 1.35 },
      panelOpts: {
        lstLabelKind: { label: '라벨 종류', type: 'seg', choices: ['sq', 'icon', 'kw', 'photo'], def: 'sq' }, // C1②
        lstMediaW: { label: '라벨 너비', type: 'range', min: 0.8, max: 2.4, step: 0.05, def: 1.35, fmt: v => Math.round(v * 100) + '%' },
        lstLabelScale: { label: '라벨 글씨 크기', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 0.85, fmt: v => Math.round(v * 100) + '%' }, // v15.4 1-3: 키워드 라벨 글씨(기본 작게 — 세로 깨짐 방지)
        lstSepLen: { label: '구분선 길이', type: 'range', min: 30, max: 100, step: 1, def: 100, fmt: v => v + '%' }, // v15.4 1-3: 행 사이 구분선 길이
        lstRowGap: { label: '행 세로 여백', type: 'range', min: 4, max: 24, step: 2, def: 10, fmt: v => v },   // C1③
        lstLabelGap: { label: '라벨 가로 여백', type: 'range', min: 6, max: 32, step: 2, def: 12, fmt: v => v }, // C1④
      } },
    { id: 'lstLogo', name: '로고 그리드', layout: 'lst-lstCard', thumb: 'lstlogo', impl: true, min: 4, max: 8,
      preset: { cell: 'photo', photoMode: 'logo', logoBorder: 'solid', count: 6 }, invariantWaivers: ['icon'], // v15.4 1-4: 기본 = 실선 테두리·6개
      panelOpts: { logoBorder: { label: '테두리', type: 'seg', choices: ['none', 'solid', 'dash'], def: 'solid' }, // v15.4 1-4: 기본 실선
        logoBorderW: { label: '테두리 두께', type: 'range', min: 0.5, max: 4, step: 0.25, def: 1, fmt: v => v } } }, // L7: 테두리 두께(pt) — card.js logo 분기 반영
    { id: 'lstPortfolio', name: '포트폴리오 리스트', layout: 'lst-lstPortfolio', thumb: 'lstpf', impl: true, min: 4, max: 8,
      panelOpts: {
        pfGroups: { label: '행(그룹) 수', type: 'range', min: 2, max: 4, step: 1, def: 3, fmt: v => v + '행' }, // L3: seg→range(2~4). 구 'auto'/문자열 값 하위호환(pfRowCount)
        pfSplit: { label: '행 배분', type: 'seg', choices: ['auto', 'even', 'topHeavy'], def: 'auto' }, // L3: 자동(위적게)|균등|위많이
        pfRowGap: { label: '행 세로 여백', type: 'range', min: 8, max: 48, step: 1, def: 18, fmt: v => v }, // L2: 행 사이 세로 여백(기본 2배+)
        pfLabelStyle: { label: '라벨 스타일', type: 'seg', choices: ['plain', 'line', 'fill'], def: 'line' }, // v15.4 1-5: 기본 테두리 | 무테 | 색채움 박스
        pfLabelScale: { label: '라벨 글씨 크기', type: 'range', min: 0.7, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' }, // v15.4 1-5
        pfLabelGap: { label: '라벨 가로 여백', type: 'range', min: 8, max: 40, step: 2, def: 16, fmt: v => v }, // 라벨↔행카드 간격
        pfRowLine: { label: '행 구분선', type: 'seg', choices: ['dash', 'solid', 'off'], def: 'dash' }, // 행 사이 가로선(라벨 영역까지)
      } },
    { id: 'mece', name: 'MECE 그룹', layout: 'list-mece', thumb: 'gmece', impl: true, min: 3, max: 8,
      panelOpts: { meceGroups: { label: '묶음 수', type: 'seg', choices: ['auto', '2', '3'], def: 'auto' } } },
  ],
};

const lstStepVariant = list.variants.find(v => v.id === 'lstStep');
if (lstStepVariant) {
  lstStepVariant.panelOpts = {
    ...(lstStepVariant.panelOpts || {}),
    stepNumW: { label: '번호 상자 너비', type: 'range', min: 0.5, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
    stepNumTextScale: { label: '번호 글자 크기', type: 'range', min: 0.5, max: 2, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
    stepNumGap: { label: '번호-카드 간격', type: 'range', min: 2, max: 52, step: 1, def: 14, fmt: v => v },
  };
}
