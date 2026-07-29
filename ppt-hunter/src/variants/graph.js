// variants/graph.js — 그래프 대분류. 실측 차트 5종 (barRound·area는 옵션으로 흡수).
// 그래프는 수치+키워드만(아이콘·사진 무의미) → 미디어 invariant 면제. 항목 내용은 공통 legend card(원칙①).

// B5: 전 그래프 variant 공통 인용 패널 옵션(구 graphQuote variant 승격). 켜면 그래프 좌측 축소 →
// 화살표 → 우측 세로 인용카드 2~3(공통 card 경유). 화살표 스타일 선택.
const QUOTE_OPTS = {
  quotePanel: { label: '핵심설명 카드', type: 'seg', choices: ['off', '2', '3', '4'] },  // G-Q1: 4 추가
  // G-Q2: 화살표 재설계 3안 — line(가는실선+정삼각촉) / block(PPT 블록도형) / dline(이중선+촉).
  quoteArrow: { label: '연결 표시', type: 'seg', choices: ['none', 'line', 'block', 'dline'],
    labels: { none: '구분선', line: '실선', block: '블록', dline: '이중선' } },
};

// G-Y1: 값축 수평 눈금선 — 막대·가로막대·꺾은선·산점도 공통(파이·게이지 제외). yGrid on 시만 색·굵기 노출.
const GRID_OPTS = {
  yGrid:      { label: '눈금선',       type: 'toggle' },
  yGridColor: { label: '눈금선 색',    type: 'seg',   choices: ['gray', 'soft', 'ink'],
    labels: { gray: '회색', soft: '연포인트', ink: '잉크' } },
  yGridW:     { label: '눈금선 굵기',  type: 'range', min: 0.25, max: 2, step: 0.25, fmt: v => v },
};

export const graph = {
  id: 'graph',
  name: '그래프',
  variants: [
    {
      id: 'bar', name: '세로 막대', layout: 'gr-bar', thumb: 'grbar', impl: true,
      min: 2, max: 8, needs: ['value'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        barRound: { label: '둥근머리', type: 'toggle' },
        growthNote: { label: '성장 메시지', type: 'toggle' },
        ...GRID_OPTS,
        ...QUOTE_OPTS,
      },
    },
    {
      id: 'hbar', name: '가로 막대', layout: 'gr-hbar', thumb: 'grhbar', impl: true,
      min: 2, max: 8, needs: ['value'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        barRound: { label: '둥근머리', type: 'toggle' },
        ...GRID_OPTS,
        ...QUOTE_OPTS,
      },
    },
    {
      id: 'kpiBar', name: 'KPI 막대', layout: 'gr-kpibar', thumb: 'grkpibar', impl: true,
      min: 3, max: 6, needs: ['value'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        barRound: { label: '둥근머리', type: 'toggle' },
      },
    },
    {
      id: 'line', name: '꺾은선', layout: 'gr-line', thumb: 'grline', impl: true,
      min: 2, max: 8, needs: ['value'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        lineArea:       { label: '영역 채움',  type: 'toggle' },
        lineMarkerType: { label: '표식 종류',  type: 'seg',   choices: ['fill', 'open', 'none'] },
        lineMarkerSize: { label: '표식 크기',  type: 'range', min: 2, max: 10, step: 0.5, fmt: v => v },
        lineStrokeType: { label: '선 종류',    type: 'seg',   choices: ['solid', 'dash', 'dot'] },
        lineStrokeW:    { label: '선 굵기',    type: 'range', min: 1, max: 6,  step: 0.5, fmt: v => v },
        ...GRID_OPTS,
        ...QUOTE_OPTS,
      },
    },
    {
      id: 'pie', name: '파이', layout: 'gr-pie', thumb: 'grpie', impl: true,
      min: 3, max: 6, needs: ['ratio'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        pieDonut:     { label: '중간 뚫림 (도넛)', type: 'toggle' },
        donutStyle:   { label: '도넛 스타일',       type: 'seg', choices: ['classic', 'center', 'slim'],
          labels: { classic: '기본', center: '센터', slim: '슬림' } },
        pieDonutSize: { label: '뚫림 크기',        type: 'range', min: 20, max: 75, step: 5, fmt: v => v + '%' },
        ...QUOTE_OPTS,
      },
    },
    {
      id: 'gauge', name: '반원 게이지', layout: 'gr-gauge', thumb: 'grgauge', impl: true,
      min: 2, max: 6, needs: ['value'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        gaugeRound: { label: '끝단 둥글게', type: 'toggle' },
      },
    },
    {
      id: 'scatter', name: '산점도', layout: 'gr-scatter', thumb: 'grscatter', impl: true,
      min: 4, max: 10, needs: ['value'], invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        growthNote:     { label: '성장률 주석',  type: 'toggle' },
        scatterDotR:    { label: '점 크기',      type: 'range', min: 0.5, max: 3.5, step: 0.1, fmt: v => v + '×' },  // G-S1 상한 2→3.5
        scatterLabelFs: { label: '라벨 폰트',    type: 'range', min: 9,   max: 18,  step: 1,   fmt: v => v }, // G-S1
        ...GRID_OPTS,
        ...QUOTE_OPTS,
      },
    },
  ],
};
