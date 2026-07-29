// smartPreset.js — 형태 진입 기본값 엔진.
// 대분류/형태를 누를 때 직전 작업 상태를 끌고 가지 않고, 해당 형태에 맞는 추천 진입값을 만든다.

const ENTRY_VARIANT = {
  list: 'lstCard',
  clist: 'cgrid',
  process: 'prcArrow',
  cproc: 'cArrow',
  compare: 'vs',
  swot: 'basic',
  relation: 'hub',
  contrast: 'ctrPanel',
  pyramid: 'hirSteps',
  tree: 'orgSystem',
  timeline: 'tlnode',
  timelinev: 'tlRail',
  cycle: 'ring',
  stat: 'donut',
  graph: 'kpiBar',
  table: 'tblLabel',
  parts: 'donut',
  map: 'tile',
};

const USER_PRESET_KEY = 'slidehunter.entryPresets.v1';

const NEUTRAL_COUNT = 4;

// 코드 정본 진입 프리셋 — 사용자가 presetSetup 화면에서 직접 튜닝해 저장한 값(디자인 교정 #11).
// 적용 순서: variant+count → vMeta.preset → CODE_ENTRY_PRESETS(이것) → localStorage 저장본(개인 오버라이드가 최상위).
// cat/variant는 getEntryPreset이 재지정하므로 여기선 생략. count는 clampPresetToVariant가 min/max/fixedCount로 조정.
// 수집 미완 대분류(timeline 가로·cycle·stat·graph·table·parts·map, timelinev 일부)는 항목 없음 → vMeta.preset fallback.
const CODE_ENTRY_PRESETS = {
  // list
  'list/lstCard': { count: 6, cell: "icon", textMode: "both", iconPos: "br", cardBg: "white", cardNum: "square", iconScale: 1.4 },
  'list/lstRow': { count: 3, cell: "photo", textMode: "both", descAmt: 3, textAlign: "right", kwAlign: "left", descAlign: "left", photoMode: "fillx", cardWidth: 0.5213270142180095, cardRound: 0.7, bodyMode: "bullet", photoScale: 0.95, photoW: 1.5, kwScale: 1.174026628923995, descScale: 1.0906913785922532, divider: "dash" },
  'list/lstStep': { count: 4, cell: "text", textMode: "both", descAmt: 4, cardWidth: 0.5, cardRound: 0, cardEdge: "r", cardHeader: "bar", kwScale: 1.2136222910216719 },
  'list/lstLabel': { count: 5, cell: "text", textMode: "desc", cardWidth: 0.5, cardRound: 1.1, bodyMode: "bullet", cardBg: "white", descScale: 1.3202416918429003, lstLabelKind: "kw", lstRowGap: 12, lstLabelGap: 18 },
  'list/lstLogo': { count: 8, cell: "photo", textMode: "both", photoMode: "logo", logoBorder: "solid", cardBg: "gray" },
  'list/lstPortfolio': { count: 8, cell: "text", textMode: "both", bodyMode: "bullet", cardNum: "square", photoW: 0.8475585549821358, kwScale: 1.110638493691759, descScale: 1.2077922077922079, pfRowGap: 17, pfLabelStyle: "fill", pfLabelGap: 8, divider: "dash" },
  'list/mece': { count: 8, cell: "text", textMode: "desc", descAmt: 5, bodyMode: "bullet", cardBg: "white", descScale: 1.6675047950884891, frame: "tint", meceGroups: "3" },
  // clist
  'clist/cgrid': { count: 5, cell: "icon", textMode: "both", textAlign: "right", mediaRound: 0.9, iconScale: 0.8330047523616882, kwScale: 1.7574404203415277, descScale: 0.930467273953209, descW: 0.8592209709673143, cellShape: "circle", circleStyle: "fill", circleLabel: "stepEn", labelWeight: 600, circleGapKD: 6.5, circleVarFill: "gray", circleLabelScale: 0.6, circleLabelShiftY: -8.9, circleShiftY: -74, accent: "#7A43D1" },  // 사용자 재튜닝 2026-07-23
  'clist/cgridBox': { count: 4, cell: "photo", textMode: "both", textAlign: "right", photoGap: 11, mediaRound: 2, photoScale: 1.6, kwScale: 1.2135959420500333, descScale: 0.9163435180033891, descW: 0.9053627760252366, cellBox: "gray", cellBoxH: 0.51, cellShape: "circle", circleStyle: "tint", circleLabel: "stepKo", circleScale: 0.9, circleShiftY: -8, kwGap: 4 },
  'clist/cgridFrame': { count: 4, cell: "icon", textMode: "both", textAlign: "right", kwScale: 1.2828282828282829, descW: 0.9393939393939394, frame: "fill", frameEven: true, cellBox: "tint", cellShape: "circle", circleLabel: "stepEn", circleKwPos: "below", circleScale: 1.3, circleShiftY: -2 },
  // process
  'process/prcNum': { count: 3, cell: "photo", textMode: "both", descAmt: 5, conn: "line", numScale: 0.3029085872576177, cardScale: 0.9057142857142859, cardRound: 0, cardEdge: "b", cardBg: "gray", cardHeader: "bar", stackOrder: ["num","kw","media"], photoH: 0.9793217535153019, kwScale: 0.873828700198488, descScale: 0.8243543627147001, kwW: 0.8990037585609526, kwGap: 6, divider: "dash" },
  'process/prcArrow': { count: 4, cell: "text", textMode: "both", descAmt: 4, kwAlign: "center", descAlign: "left", cardScale: 0.4657142857142857, cardRound: 1.3, bodyMode: "bullet", cardHeader: "full", frameEven: true, frameB: 167 },
  'process/prcBar': { count: 4, cell: "icon", textMode: "both", descAmt: 4, iconPos: "br", cardScale: 0.6742857142857144, cardBg: "white", cardShadow: "soft", iconScale: 1.3, kwScale: 1.1261831751622722, descScale: 1.0872817905293726 },
  'process/prcChev': { count: 4, cell: "text", textMode: "both", kwAmt: 3, kwAlign: "center", descAlign: "center", chevGap: 2, chevSharp: 0.4, cardScale: 0.30857142857142855, kwScale: 1.0422963396331018 },
  'process/prcVert': { count: 4, cell: "text", textMode: "both", kwAmt: 3, descAmt: 4, cardWidth: 0.5, cardBg: "gray", kwScale: 1.2430564187564237, descScale: 0.846875, frameRound: 0, descLh: 1.3 },
  'process/prcStair': { count: 5, cell: "icon", textMode: "both", iconPos: "br", cardScale: 0.64, cardBg: "gray", cardNum: "num", kwScale: 1.3166666666666667, descScale: 1.340625 },
  'process/prcSnake': { count: 6, cell: "text", textMode: "both", kwAmt: 3, descAmt: 4, kwAlign: "center", descAlign: "center", cardScale: 0.8628571428571429, cardRound: 0, cardBg: "white", cardHeader: "full", kwScale: 0.9278745252697056, descScale: 0.9412741219759438, snakeGap: 40 },
  'process/prcHubOverlap': { count: 8, cell: "text", textMode: "both", kwAmt: 3, cardWidth: 0.92, cardRound: 0, cardBg: "gray", cardHeader: "bar", descScale: 0.8818970342929935 },
  // cproc
  'cproc/cArrow': { count: 4, cell: "text", textMode: "both", lineW: 0.25, kwScale: 0.8357239921485732, descW: 0.6994818652849741, cellBoxRound: 1.2, cellBoxH: 0.65, cellBoxShiftY: 24, cellShape: "circle", circleStyle: "gray", circleGapCT: 8.5, circleGapKD: 3, circleSepHead: 0.55, circleBadge: true, circleBadgeSize: 0.6, circleBadgeOff: -0.5, circleScale: 0.84, circleShiftY: 56, descShiftY: 60, kwGap: 10.04, accent: "#F0B429" },  // 사용자 재튜닝 2026-07-23
  'cproc/cNum': { count: 4, cell: "text", textMode: "both", textAlign: "right", numScale: 0.35, cardScale: 0.7374005305039788, kwScale: 1.5887199524335343, descScale: 0.8290155440414508, descW: 0.8624457145393489, frame: "gray", frameEven: true, frameB: 102, cellBoxH: 0.79, cellShape: "circle", circleBorderW: 1.3, circleNum: true, circleSep: "dot", circleSepHead: 0.5, circleVar: "grow", circleScale: 0.92 },
  'cproc/cBar': { count: 4, cell: "icon", textMode: "both", mediaRound: 0.7, kwScale: 1.3523316062176165, descScale: 1.0733524355300859, kwW: 0.7564766839378239, descW: 0.7772020725388601, cellBoxRound: 0.85, cellBoxH: 0.43, cellBoxShiftY: -20, cellShape: "circle", circleBorderW: 1.4, circleLabel: "stepEn", circleKwPos: "below", circleBarW: 1.15, circleScale: 0.88, circleShiftY: 15, kwGap: 17.78 },
  'cproc/cCombo': { count: 5, cell: "text", textMode: "both", descW: 0.9132524182120634, cellShape: "circle", circleStyle: "fill", circleCard: true, circleScale: 0.5 },
  // compare
  'compare/vs': { count: 5, cell: "icon", textMode: "both", iconPos: "br", iconScale: 1.275, kwScale: 1.115819209039548, descScale: 1.0536723163841808 },
  'compare/cmpBadgeSym': { count: 5, cell: "text", textMode: "both", cardWidth: 0.7654028436018957 },
  'compare/cols': { count: 4, cell: "photo", textMode: "both", emphasize: "idx", empIdx: 3, kwGap: 0, divider: "dot" },
  'compare/badge': { count: 4, cell: "text", textMode: "both", kwAlign: "center", descAlign: "center", descScale: 1.2524752475247525, descW: 0.8861386138613861, frameEven: true, cmpBadgeScale: 0.782122905027933 },
  'compare/pros': { count: 6, cell: "icon", textMode: "both", iconPos: "br", cardWidth: 0.7417061611374407, bodyMode: "bullet", cardNum: "square", kwScale: 1.143558110192065, descScale: 1.1436031331592689 },
  'compare/vsgroup': { count: 4, cell: "photo", textMode: "both", photoGap: 17.4, cardNum: "num", photoW: 1.0145772594752185, kwScale: 0.8107000819393649, frame: "gray" },
  'compare/bidir': { count: 5, cell: "text", textMode: "kw", kwAmt: 3, descAmt: 1, kwAlign: "center", descAlign: "center", cardScale: 0.9098143236074271, cardWidth: 0.5876777251184835, frame: "gray" },
  'compare/quad': { count: 4, cell: "text", textMode: "kw", kwAmt: 3, cardScale: 0.8620689655172413, cardWidth: 0.6327014218009479, cardBare: true, cmpQuadHub: "gap" },
  // swot
  'swot/basic': { count: 4, cell: "text", textMode: "desc", descAmt: 6, cardBg: "white", frame: "fill", frameEven: true },
  'swot/swotBands': { count: 4, cell: "text", textMode: "both" },
  'swot/swotIconHeader': { count: 4, cell: "text", textMode: "both" },
  // graph/table verification presets
  'graph/kpiBar': { count: 5, accent: "#00704A", cardWidth: 1, cardScale: 1, vAlign: "top", quotePanel: "off" },
  'graph/bar': { count: 5, accent: "#00704A", cardWidth: 1, cardScale: 1, growthNote: true, quotePanel: "3", quoteArrow: "none" },
  'graph/pie': { count: 6, accent: "#00704A", pieDonut: true, donutStyle: "center", pieDonutSize: 64, quotePanel: "off" },
  'table/tblLabel': { count: 5, accent: "#00704A", attrCount: "2", cardWidth: 1, cardScale: 1 },
  'table/tblClean': { count: 5, accent: "#00704A", attrCount: "4", cardWidth: 1, cardScale: 1 },
  // relation
  'relation/hub': { count: 6, cell: "text", textMode: "both", descAmt: 5, cardBg: "gray", cardNum: "square", kwScale: 1.0500242477023356, descScale: 1.13125, kwGap: 6.98 },
  'relation/funnel': { count: 5, cell: "icon", textMode: "both", iconPos: "mr", lineStyle: "dash", lineColor: "gray", cardScale: 0.9018567639257294, cardWidth: 0.8436018957345971, bodyMode: "bullet", iconShape: "bare", cardNum: "num" },
  'relation/io': { count: 4, cell: "text", textMode: "both", descAmt: 4, cardRound: 0, cardBg: "white", cardHeader: "bar", kwScale: 1.2547094133896182, descScale: 1.0136334322885299, ioLeftN: 3, ioRightN: 4, hubW: 1.15, hubH: 1.6, descLh: 1.3, kwGap: 6, divider: "dot" },
  'relation/vio': { count: 4, cell: "text", textMode: "kw", descAmt: 5, textAlign: "right", kwAlign: "center", descAlign: "center", cardBg: "white", kwScale: 1.3361208742374662, descScale: 1.1144426349905803, kwW: 0.8357311719013847, frame: "gray", frameEven: true, ioLeftN: 3, ioRightN: 5, gapLine: "plus" },
  'relation/radial': { count: 8, cell: "text", textMode: "both", cardNum: "square", kwScale: 1.286744373271728 },
  // contrast
  'contrast/ctrPanel': { count: 4, cell: "text", textMode: "both" },
  'contrast/ctrRows': { count: 4, cell: "text", textMode: "both" },
  'contrast/ctrFade': { count: 4, cell: "text", textMode: "both" },
  'contrast/ctrTopBot': { count: 4, cell: "text", textMode: "both", fscale: 0.76 },
  'contrast/ctrNumPair': { count: 4, cell: "text", textMode: "both" },
  'contrast/ctrSplitBig': { count: 4, cell: "text", textMode: "both" },
  // pyramid
  'pyramid/hirSteps': { count: 5, cell: "text", textMode: "both", descAmt: 4, cardWidth: 0.6723718224903059, accent: "#8A63D2" },  // 사용자 재튜닝 2026-07-23
  'pyramid/hirTrap': { count: 4, cell: "text", textMode: "both", divider: "solid" },
  'pyramid/hirNest': { count: 4, cell: "text", textMode: "both" },
  'pyramid/hirFunnel': { count: 4, cell: "text", textMode: "both" },
  'pyramid/hirBars': { count: 4, cell: "text", textMode: "both", cardWidth: 0.6777251184834123 },
  'pyramid/hirRows': { count: 4, cell: "text", textMode: "both", cardWidth: 0.7417061611374407 },
  'pyramid/pyramid': { count: 5, cell: "text", textMode: "both", kwAlign: "center", descAlign: "center", cardWidth: 0.8815165876777251, kwScale: 2, descScale: 2 },
  // timelinev (부분 — tlRail·vaxis 미수집)
  'tree/org': { count: 4, cell: "text", textMode: "both", descAmt: 4, treeMode: "flat", treeOrient: "v", cardBg: "gray", cardRound: 0.7 },
  'tree/orgSystem': { count: 4, cell: "text", textMode: "both", descAmt: 3, accent: "#2F9E44" },  // 사용자 재튜닝 2026-07-23(구 orgSubMode/orgLineStyle 등은 기본값 복귀)
  'timeline/center': { count: 5, cell: "text", textMode: "both", descAmt: 3, tlOrient: "h", tlSide: "alt", tlDotShape: "round", tlDotFill: "ring", tlLineLen: 0.92, kwScale: 1.05, descScale: 0.95 },
  'timeline/chevband': { count: 5, cell: "text", textMode: "both", descAmt: 3, chevSharp: 0.85, chevGap: 1.1, chevConn: 0.22, kwScale: 1.05 },
  'timeline/tlnode': { count: 5, cell: "text", textMode: "both", descAmt: 3, tlNodeSide: "alt", tlNodeMark: "year", cardBg: "gray", cardRound: 0.9, kwScale: 1.05, descScale: 0.95 },
  'timeline/periodBand': { count: 5, cell: "text", textMode: "both", descAmt: 3, tlBandMode: "quarter", tlBandNote: "right", tlBandYears: "4", tlBandScale: 1.02 },
  'timeline/roadmapBand': { count: 4, cell: "text", textMode: "both", roadSubCount: "3", roadPhaseH: 1.05, roadCardH: 1, accent: "#0B6E4F" },
  'timelinev/tlRail': { count: 4, cell: "text", textMode: "both", accent: "#6C5CE7" },  // 사용자 저장 2026-07-23
  'timelinev/vRoadmapStack': { count: 4, cell: "text", textMode: "both", lineW: 1.25, cardWidth: 0.7748815165876777, vRoadSubStyle: "desc" },
  'timelinev/vChapterBand': { count: 4, cell: "text", textMode: "both" },
  'cycle/ring': { count: 4, cell: "icon", textMode: "kw" },  // 사용자 재튜닝 2026-07-23(구 세부옵션·accent는 기본값 복귀)
  'cycle/cySegmentRing': { count: 6, cell: "text", textMode: "both", accent: "#00704A" },
  'cycle/cyPolygon': { count: 5, cell: "text", textMode: "both", cycleSideCards: true, cycleFlowMark: "arrow", cycleFlowScale: 1, accent: "#00704A" },
  'cycle/cyRibbon': { count: 5, cell: "text", textMode: "both", cycleSideCards: true, cycleFlowMark: "arrow", cycleFlowScale: 1, accent: "#00704A" },
};

function keyOf(cat, variantId) {
  return `${cat}/${variantId}`;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function canUseStorage() {
  try { return typeof localStorage !== 'undefined'; } catch { return false; }
}

function migrateLegacyCyclePresets(map) {
  const out = { ...map };
  let changed = false;
  const move = (oldId, newId, extra = {}) => {
    const oldKey = keyOf('cycle', oldId), newKey = keyOf('cycle', newId);
    const legacy = out[oldKey];
    if (!legacy) return;
    if (!out[newKey]) out[newKey] = { ...legacy, ...extra, cat: 'cycle', variant: newId };
    delete out[oldKey];
    changed = true;
  };
  // 충돌 시 이미 저장된 새 ID가 최우선이다. 그다음 구 공개 기본형(cyOrbit), 특수형 순으로 1회 이관한다.
  move('cyOrbit', 'ring');
  move('cyHubSide', 'ring', { cycleNodeMode: 'cards', center: true });
  move('cySpiral', 'cyRibbon');
  move('ringContrast', 'ring');
  return { map: out, changed };
}

function readUserPresetMap() {
  if (!canUseStorage()) return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(USER_PRESET_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    const migrated = migrateLegacyCyclePresets(parsed);
    if (migrated.changed) localStorage.setItem(USER_PRESET_KEY, JSON.stringify(migrated.map));
    return migrated.map;
  } catch {
    return {};
  }
}

function writeUserPresetMap(map) {
  if (!canUseStorage()) return false;
  localStorage.setItem(USER_PRESET_KEY, JSON.stringify(map));
  return true;
}

function presetKey(cat, variantId) {
  return keyOf(cat, variantId);
}

export function getSavedEntryPresets() {
  return readUserPresetMap();
}

export function getSavedEntryPreset(cat, variantId) {
  return readUserPresetMap()[presetKey(cat, variantId)] || null;
}

export function saveEntryPreset(settings) {
  if (!settings?.cat || !settings?.variant) return false;
  const map = readUserPresetMap();
  map[presetKey(settings.cat, settings.variant)] = {
    ...settings,
    savedAt: new Date().toISOString(),
  };
  return writeUserPresetMap(map);
}

export function clearEntryPreset(cat, variantId) {
  const map = readUserPresetMap();
  const key = presetKey(cat, variantId);
  if (!map[key]) return false;
  delete map[key];
  return writeUserPresetMap(map);
}

export function exportEntryPresetBundle() {
  const presets = readUserPresetMap();
  return {
    version: 1,
    type: 'slidehunter-entry-presets',
    exportedAt: new Date().toISOString(),
    presets,
  };
}

export function getCategoryDefaultVariant(cat, variants = []) {
  const preferred = ENTRY_VARIANT[cat];
  const found = preferred && variants.find(v => v.id === preferred && v.impl !== false);
  return found || variants.find(v => v.impl !== false) || variants[0] || null;
}

export function getRecommendedCount(cat, variantId, vMeta) {
  if (vMeta?.fixedCount) return vMeta.fixedCount;
  const min = vMeta?.min || 2;
  const max = vMeta?.max || 8;
  return clamp(NEUTRAL_COUNT, min, max);
}

export function normalizeHeaderPreset(preset) {
  const out = { ...preset };
  if (!['none', 'full', 'bar'].includes(out.cardHeader)) out.cardHeader = 'none';
  if (out.cardHeader === 'bar') {
    out.cardRound = 0;
    out.mediaRound = 0;
    out.cellBoxRound = 0;
    out.frameRound = 0;
  }
  return out;
}

export function clampPresetToVariant(preset, vMeta) {
  const out = { ...preset };
  if (vMeta) {
    out.count = vMeta.fixedCount
      ? vMeta.fixedCount
      : clamp(out.count ?? getRecommendedCount('', '', vMeta), vMeta.min || 2, vMeta.max || 8);
  }
  return out;
}

export function getEntryPreset(cat, variantId, vMeta, currentState = {}) {
  const count = getRecommendedCount(cat, variantId, vMeta);
  let patch = {
    variant: variantId,
    count,
    ...(vMeta?.preset || {}),
  };

  if (cat === 'table') {
    patch.count = currentState.count && currentState.cat === 'table' ? currentState.count : count;
  }
  const codeDefault = CODE_ENTRY_PRESETS[keyOf(cat, variantId)];
  if (codeDefault) {
    patch = { ...patch, ...codeDefault, cat, variant: variantId };
  }
  const saved = getSavedEntryPreset(cat, variantId);
  if (saved) {
    const { savedAt, ...savedPatch } = saved;
    patch = { ...patch, ...savedPatch, cat, variant: variantId };
  }
  // 구 프리셋은 말머리 개수를 descAmt로 저장했다. 진입 시 한 번만 독립 값으로 옮겨 기존 모양을 보존한다.
  if (patch.bodyMode === 'bullet' && patch.bulletAmt == null) {
    patch.bulletAmt = clamp(+patch.descAmt || 2, 2, 6);
  }
  return clampPresetToVariant(normalizeHeaderPreset(patch), vMeta);
}
