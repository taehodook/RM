// variants/index.js — 대분류·형태 레지스트리
// 새 형태 = 새 데이터 한 벌 (대원칙 1·4). 여기에 등록만 하면 갤러리·렌더러가 인식한다.

import { compare } from './compare.js';
import { list } from './list.js';
import { process } from './process.js';
import { clist } from './clist.js';
import { cproc } from './cproc.js';
import { contrast } from './contrast.js';
import { timeline, timelinev } from './timeline.js';
import { tree } from './tree.js';
import { cycle } from './cycle.js';
import { parts } from './parts.js';
import { pyramid } from './pyramid.js';
import { matrix } from './matrix.js';
import { swot } from './swot.js';
import { relation } from './relation.js';
import { stat } from './stat.js';
import { graph } from './graph.js';
import { table } from './table.js';
import { map } from './map.js';

// 14대분류 (2026-07-02 대분류 세분화·재배열 — 사용자 결정):
//   관계·대비·계층 승격 / 수치 계열(강조수치·그래프·표·부분전체)은 하단 연속 배치(잘 안 씀 + 수치끼리 묶어 찾기 일관).
//   타임라인 가로/세로 분리 · 조직·트리 신설(hi-tree 부활, 개선계획 4-2 선행).
//   얇은 분류(관계·순환·조직·트리)는 레퍼런스 검증 후 형태 추가 예정(형태 발의 금지).
export const CATEGORIES = [
  { id: 'list', name: '나열', thumb: 'list', enabled: true },
  { id: 'clist', name: '똥글 나열', thumb: 'clist', enabled: true },
  { id: 'process', name: '순서', thumb: 'proc', enabled: true },
  { id: 'cproc', name: '똥글 순서', thumb: 'cproc', enabled: true },
  { id: 'compare', name: '비교', thumb: 'comp', enabled: true },
  { id: 'swot', name: 'SWOT', thumb: 'swot', enabled: true },   // C4: 대분류 승격(2×2는 비교 quad로 잔류)
  { id: 'relation', name: '관계', thumb: 'rel', enabled: true },
  { id: 'contrast', name: '대비', thumb: 'contrast', enabled: true },
  { id: 'pyramid', name: '계층', thumb: 'pyr', enabled: true },
  { id: 'tree', name: '조직·트리', thumb: 'tree', enabled: true },
  { id: 'timeline', name: '타임라인(가로)', thumb: 'time', enabled: true },
  { id: 'timelinev', name: '타임라인(세로)', thumb: 'timev', enabled: true },
  { id: 'cycle', name: '순환', thumb: 'cycle', enabled: true },
  { id: 'stat', name: '강조수치', thumb: 'stat', enabled: true },
  { id: 'graph', name: '그래프', thumb: 'chart', enabled: true },
  { id: 'table', name: '표', thumb: 'table', enabled: true },   // native PPT 표 도입으로 재노출(2026-07-01)
  { id: 'parts', name: '부분전체', thumb: 'parts', enabled: true },
  // 행렬(matrix/swot)·지도(map) 버림(2026-06-16 사용자 결정, 2026-07-02 부활 불요 재확인) — REGISTRY/파일은 추후 구형정리.
];

const REGISTRY = {
  list: list.variants,
  process: process.variants,
  clist: clist.variants,
  cproc: cproc.variants,
  compare: compare.variants,
  swot: swot.variants,
  stat: stat.variants,
  graph: graph.variants,
  contrast: contrast.variants,
  timeline: timeline.variants,
  timelinev: timelinev.variants,
  tree: tree.variants,
  cycle: cycle.variants,
  parts: parts.variants,
  pyramid: pyramid.variants,
  relation: relation.variants,
  matrix: matrix.variants,
  table: table.variants,
  map: map.variants,
};

// variant 선택 필드 기본값 — 기존 4필드(id/name/layout/thumb/impl)만 있어도 동작하도록 머지.
// min/max: 적정 항목수 / recommend: 권장 범위 / needs: 더미 데이터 종류('ratio'|'value'|'level'|'tree'|'waterfall')
// opts: 형태별 패널 옵션 플래그 / seqAware: 순서 특례 / fixedCount: 고정 항목수(SWOT=4 등, count 슬라이더 잠금)
const DEFAULTS = { min: 2, max: 8, recommend: null, needs: [], opts: [], seqAware: false, fixedCount: null };

export function getVariants(cat) {
  return REGISTRY[cat] || [];
}

export function getVariant(cat, variantId) {
  const v = getVariants(cat).find(x => x.id === variantId);
  return v ? { ...DEFAULTS, ...v } : null;
}
