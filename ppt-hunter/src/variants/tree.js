// variants/tree.js — 조직·트리 대분류
const treeCommonOpts = {
  treeNodeH: { type: 'range', label: '본문카드 높이', min: 0.7, max: 1.5, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  treeNodeW: { type: 'range', label: '노드 너비', min: 0.65, max: 1.35, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  treeSiblingGap: { type: 'range', label: '조직 간 여백', min: 0.55, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  treeLevelGap: { type: 'range', label: '상하 단계 간격', min: 0, max: 1.35, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  treeLineMode: { type: 'seg', label: '연결선', choices: ['all', 'none'], labels: { all: '전체 표시', none: '전체 없음' }, def: 'all' },
};

const deepTreeOpts = {
  treeLevels: { type: 'range', label: '단계 수', min: 1, max: 3, step: 1, def: 3, fmt: v => v + '단' },
  treeL2Count: { type: 'range', label: '2단 항목 수', min: 1, max: 6, step: 1, def: 3, fmt: v => v + '개' },
  treeL3Count: { type: 'range', label: '3단 항목 수/2단별', min: 1, max: 8, step: 1, def: 5, fmt: v => v + '개' },
};

const issueDeepOpts = {
  ...deepTreeOpts,
  treeL3Rows: { type: 'seg', label: '3단 5개 이상', choices: ['one', 'two'], labels: { one: '1줄', two: '2줄(4×2)' }, def: 'two' },
};

const orgSystemOpts = {
  orgSubMode: { type: 'seg', label: '하위 영역', choices: ['list', 'chips', 'none'], labels: { list: '목록', chips: '칩', none: '없음' } },
  orgLineStyle: { type: 'seg', label: '연결선 스타일', choices: ['dot', 'solid', 'dash'], labels: { dot: '점선', solid: '실선', dash: '파선' } },
  orgHeaderH: { type: 'range', label: '헤더카드 높이', min: 0.65, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  orgHeaderW: { type: 'range', label: '헤더카드 너비', min: 0.65, max: 1.25, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  orgCardH: { type: 'range', label: '본문카드 높이', min: 0.7, max: 1.5, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  orgCardW: { type: 'range', label: '본문카드 너비', min: 0.65, max: 1.25, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  orgSubH: { type: 'range', label: '하단영역 높이', min: 0.65, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  orgSubW: { type: 'range', label: '하단영역 너비', min: 0.65, max: 1.25, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
};

export const tree = {
  id: 'tree',
  name: '조직·트리',
  variants: [
    {
      id: 'org',
      name: '조직도',
      layout: 'hi-tree',
      thumb: 'org',
      impl: true,
      min: 3,
      max: 8,
      invariantWaivers: ['photo', 'icon'],
      preset: { treeOrient: 'v', treeMode: 'flat' },
      panelOpts: {
        treeOrient: { type: 'seg', label: '방향', choices: ['v', 'h'], labels: { v: '세로', h: '가로' } },
        ...treeCommonOpts,
      },
    },
    {
      id: 'orgDeep',
      name: '다단 조직도',
      layout: 'hi-tree',
      thumb: 'org',
      impl: true,
      min: 5,
      max: 15,
      invariantWaivers: ['photo', 'icon'],
      preset: { treeOrient: 'v', treeMode: 'deep', count: 9, treeLevels: 3, treeL2Count: 3, treeL3Count: 5 },
      panelOpts: {
        ...deepTreeOpts,
        ...treeCommonOpts,
      },
    },
    {
      id: 'orgSystem',
      name: '조직 체계도',
      layout: 'hi-orgsystem',
      thumb: 'org',
      impl: true,
      min: 3,
      max: 5,
      invariantWaivers: ['photo', 'icon'],
      preset: { orgSubMode: 'list', orgLineStyle: 'dot' },
      panelOpts: orgSystemOpts,
    },
    {
      id: 'issue',
      name: '이슈 트리',
      layout: 'hi-tree',
      thumb: 'issue',
      impl: true,
      min: 3,
      max: 15,
      invariantWaivers: ['photo', 'icon'],
      preset: { treeOrient: 'h', treeMode: 'deep', treeLevels: 3, treeL2Count: 3, treeL3Count: 5, treeL3Rows: 'two' },
      panelOpts: {
        ...issueDeepOpts,
        ...treeCommonOpts,
      },
    },
  ],
};
