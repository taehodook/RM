// variants/timeline.js — 타임라인 대분류 2종: 가로(timeline) / 세로(timelinev).
// 2026-07-02 대분류 세분화: 방향별 분리(도식 종류 확충). 기존 cat id 'timeline'은 가로가 승계(참조 파급 최소화).
// 간트 차트 삭제(의뢰인 A7: PM 전용이라 과함). 추세는 그래프 대분류로.
export const timeline = {
  id: 'timeline',
  name: '타임라인(가로)',
  variants: [
    // 중앙선 골격(tl-axis) 공유 — 가로 preset.
    { id: 'center', name: '기본 연혁형', layout: 'tl-axis', thumb: 'center', impl: true, min: 3, max: 7, preset: { tlOrient: 'h', tlSide: 'alt' },
      panelOpts: { tlSide: { label: '배치', type: 'seg', choices: ['alt', 'one'], def: 'alt' } } },
    // 셰브론 밴드(마스터100 C-37): 중앙 셰브론 띠(연도) + 지그재그 카드. O/X 2R 최하위로 후순위.
    { id: 'chevband', name: '단계 셰브론형', layout: 'tl-chevband', thumb: 'chevband', impl: true, min: 2, max: 6,
      panelOpts: {
        chevSide: { label: '카드 배치', type: 'seg', choices: ['alt', 'top', 'bottom'], def: 'alt', labels: { alt: '지그재그', top: '상단', bottom: '하단' } },
        chevEmptyUse: { label: '빈 영역', type: 'seg', choices: ['none', 'subnote', 'kpi', 'owner'], def: 'none', labels: { none: '없음', subnote: '보조메모', kpi: 'KPI', owner: '담당' } },
      } },
    // 원노드 마일스톤(v10.2 D3, ox-review-v102 승인): 수평 관통선 + 번호 원노드 + 외부 틴트 카드.
    //   카드 배치 seg — alt(원 위/아래 교대·짧은 수직 실선) | bottom(전부 하단·점선 드롭) | top(전부 위).
    { id: 'tlnode', name: '마일스톤 노드형', layout: 'tl-node', thumb: 'tlnode', impl: true, min: 2, max: 8,
      preset: { tlNodeMark: 'year' },
      panelOpts: {
        tlNodeSide: { label: '카드 배치', type: 'seg', choices: ['alt', 'bottom', 'top'], def: 'alt', labels: { alt: '상하 교대', bottom: '하단 정렬', top: '상단 정렬' } },
        tlNodeMark: { label: '원 안 표기', type: 'seg', choices: ['year', 'num', 'quarter', 'check', 'initial', 'none'], def: 'year', labels: { num: '번호', year: '연도', quarter: '분기', check: '체크', initial: '이니셜', none: '없음' } },
        tlNodeCardBg: { label: '카드 배경', type: 'seg', choices: ['soft', 'white', 'glass'], def: 'soft', labels: { soft: '연틴트', white: '흰바탕', glass: '반투명' } },
        tlNodeConnector: { label: '연결선', type: 'seg', choices: ['line', 'arrow', 'none'], def: 'line', labels: { line: '선', arrow: '화살표', none: '없음' } },
        tlNodeCardH: { label: '카드 높이', type: 'range', min: 0.5, max: 1.6, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
      } },
    { id: 'periodBand', name: '기간 구간형', layout: 'tl-periodband', thumb: 'periodband', impl: true, min: 2, max: 8,
      invariantWaivers: ['photo', 'icon'],
      preset: { tlBandNote: 'right' },
      panelOpts: {
        tlBandMode: { label: '축 분할', type: 'seg', choices: ['quarter', 'year'], labels: { quarter: '분기', year: '연도' } },
        tlBandNote: { label: '설명열', type: 'seg', choices: ['right', 'bottom', 'off'], labels: { off: '숨김', right: '오른쪽', bottom: '하단' } },
        tlBandYears: { label: '분할 수', type: 'seg', choices: ['2', '3', '4', '5', '6'] },
        tlBandScale: { label: '행 높이', type: 'range', min: 0.75, max: 1.4, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
      } },
    { id: 'roadmapBand', name: '추진 로드맵형', layout: 'tl-roadmapband', thumb: 'roadmapband', impl: true, min: 2, max: 6,
      invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        roadSubCount: { label: '하위 카드', type: 'seg', choices: ['1', '2', '3', '4', '5', '6'], labels: { '1': '1개', '2': '2개', '3': '3개', '4': '4개', '5': '5개', '6': '6개' } },
        roadmapDensity: { label: '정보량', type: 'seg', choices: ['compact', 'balanced', 'rich'], def: 'balanced', labels: { compact: '간결', balanced: '표준', rich: '상세' } },
        roadmapBottom: { label: '하단 정보', type: 'seg', choices: ['none', 'kpi', 'owner', 'note', 'miniPreview'], def: 'none', labels: { none: '없음', kpi: 'KPI', owner: '담당', note: '메모', miniPreview: '다음 미리보기' } },
        roadmapPhaseLabel: { label: '단계 라벨', type: 'seg', choices: ['phase', 'step', 'quarter', 'custom'], def: 'phase', labels: { phase: 'Phase', step: 'STEP', quarter: '분기', custom: 'n단계' } },
        roadPhaseH: { label: 'Phase 높이', type: 'range', min: 0.7, max: 1.5, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
        roadCardH: { label: '카드 높이', type: 'range', min: 0.7, max: 1.5, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
      } },
  ],
};

export const timelinev = {
  id: 'timelinev',
  name: '타임라인(세로)',
  variants: [
    // O/X 2R(2026-06-16, 4종 풀페어6p): tlRail 3승0패 전승 → 1위.
    // 레일 카드(자족형 card() 미사용 → 미디어 면제): 세로 레일+날짜 컬럼(IR 연혁).
    { id: 'tlRail', name: '레일 카드', layout: 'tl-rail', thumb: 'tlRail', impl: true, min: 3, max: 7, invariantWaivers: ['photo', 'icon'],
      preset: { tlRailIcon: 'on' },
      panelOpts: {
        tlRailIcon: { label: '아이콘', type: 'seg', choices: ['on', 'off'], labels: { on: '표시', off: '숨김' } },
        tlRailIconSize: { label: '아이콘 박스', type: 'range', min: 0.7, max: 1.4, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
        tlRailIconGap: { label: '아이콘 간격', type: 'range', min: 0.45, max: 2, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
        tlRailCardGap: { label: '카드 간격', type: 'range', min: 0.45, max: 2, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
      } },
    // 중앙선 골격(tl-axis) 공유 — 세로 preset.
    { id: 'vaxis', name: '세로축', layout: 'tl-axis', thumb: 'vaxis', impl: true, min: 3, max: 7, preset: { tlOrient: 'v' },
      panelOpts: { tlSide: { label: '배치', type: 'seg', choices: ['alt', 'one'], def: 'alt', labels: { alt: '지그재그', one: '한쪽' } } } },
    { id: 'vRoadmapStack', name: '세로 추진계획형', layout: 'tl-vroadmap', thumb: 'vaxis', impl: true, min: 3, max: 6, invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        vRoadSubStyle: { label: '보조설명', type: 'seg', choices: ['bullet', 'desc'], labels: { bullet: '말머리', desc: '설명만' } },
        vRoadSubCount: { label: '하위 수', type: 'seg', choices: ['1', '2', '3', '4'] },
      } },
    { id: 'vChapterBand', name: '챕터 단계형', layout: 'tl-vchapter', thumb: 'tlRail', impl: true, min: 3, max: 6, invariantWaivers: ['photo', 'icon'],
      panelOpts: {
        vChapSubStyle: { label: '하위 형태', type: 'seg', choices: ['box', 'bullet', 'desc'], labels: { box: '항목박스', bullet: '말머리', desc: '설명만' } },
        vChapSubCount: { label: '하위 수', type: 'seg', choices: ['1', '2', '3', '4'] },
      } },
  ],
};
