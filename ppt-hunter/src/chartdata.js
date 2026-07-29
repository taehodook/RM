// chartdata.js — 차트/표 통일 데이터 모델 빌더.
// PPT의 "차트 속=엑셀 한 장" 구조를 하나의 모델로 통일한다:
//   { categories:[X축/행 항목], series:[{name, values, color|colors, type, axis}] }
// 화면 렌더·native export가 이 모델을 공유한다(같은 dummy 소스라 숫자 일치).
// 1단계: 그래프 모델만. 표(tableModel)는 다음 단계에서 추가.

import { S } from './state.js';
import { series } from './colors.js';
import { values, ratios, trendSeries, scatterX, scatterY } from './dummy.js';
// scatterX/scatterY는 dummy.js에 이미 존재(재사용) — 여기선 오버라이드 게이터만 얹는다.
import { keyword } from './content.js';
import { attrN, attrLabel, cellVal } from './layouts/table.js';

// ── 수치 오버라이드 게이터 (개선계획 2-B1) ── S.user['num:val:i'] 등이 있으면 더미 대신 그 값.
// 숫자 오버라이드는 Number()+isFinite로 확실히 변환, 없거나 비정상이면 더미 기본값 유지.
function numOr(key, fallback) {
  const raw = S.user[key];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function dataValues(n) {
  return values(n).map((v, i) => numOr(`num:val:${i}`, v));
}
export function dataRatios(n) {
  return ratios(n).map((v, i) => numOr(`num:ratio:${i}`, v));
}
export function dataTrend(n) {
  return trendSeries(n).map((v, i) => numOr(`num:trend:${i}`, v));
}
// 산점도 x·y — 점별 두 축 값. 인라인 편집 오버라이드(num:sx:i / num:sy:i).
export function dataScatterX(n) {
  return scatterX(n).map((v, i) => numOr(`num:sx:${i}`, v));
}
export function dataScatterY(n) {
  return scatterY(n).map((v, i) => numOr(`num:sy:${i}`, v));
}
// 표 셀은 cellVal(layouts/table.js)이 자체적으로 오버라이드를 흡수한다(순환참조 회피) — 얇은 재export.
export function dataCell(i, j) {
  return cellVal(i, j);
}

// 현재 그래프 형태(S.variant) → 통일 모델. 게이지는 native 차트가 없어 여기서 다루지 않는다.
// kind: 'bar'(세로) | 'hbar'(가로) | 'line' | 'pie' — export가 native 차트 종류로 매핑.
export function graphModel() {
  const n = S.count, a = S.accent;
  const cols = series(a, n);
  // 범례(.kw) 편집분(kw:i)도 native 차트 카테고리에 반영 — 화면·PPT 일치.
  const categories = [...Array(n).keys()].map(i => S.user[`kw:${i}`] ?? keyword(i, 1, 'graph'));
  const v = S.variant;

  if (v === 'scatter') {
    // 산점도는 (x,y) 쌍. export는 native 차트를 안 쓰고 walk 트레이서가 SVG를 뽑는다(위 NON_NATIVE_GRAPH).
    // 이 모델은 insights(6-3)만 소비 → 주지표인 Y를 series[0]로, X를 보조 계열로 둔다.
    return { kind: 'scatter', categories, series: [
      { name: 'Y', values: dataScatterY(n), color: a, colors: cols },
      { name: 'X', values: dataScatterX(n) },
    ] };
  }
  if (v === 'pie') {
    return { kind: 'pie', categories, series: [{ name: '비중', values: dataRatios(n), colors: cols }] };
  }
  if (v === 'line') {
    return { kind: 'line', categories, series: [{ name: '추이', values: dataTrend(n), color: a }] };
  }
  // bar / hbar — 단일 계열(1단계). 다계열·콤보는 2단계. colors=조각별 명도(화면 series() 일치).
  return { kind: v === 'hbar' ? 'hbar' : 'bar', categories, series: [{ name: '값', values: dataValues(n), color: a, colors: cols }] };
}

// export가 다룰 수 있는 native 차트(addChart)인지(게이지·graphQuote·scatter 제외).
//   gauge=native 차트 없음(격자 SVG). graphQuote=그래프+화살표+인용카드 혼합이라 #body 통째 차트로 못 바꿈.
//   scatter=native c:scatterChart는 점의 카테고리 라벨("1분기"…)을 표현 못 함(X/Y 값 계열만)
//     → 화면 legend의 라벨이 PPT에서 통째 누락(audit 텍스트누락). walk 트레이서가 SVG 점(→ellipse)·
//       축선·값라벨·legend card를 각각 네이티브 도형/텍스트로 뽑아 라벨 보존(이미지 폴백 아님).
//   위 3종은 walk 트레이서가 개별 요소를 각각 네이티브로 뽑는다.
const NON_NATIVE_GRAPH = new Set(['gauge', 'graphQuote', 'scatter', 'kpiBar']);
export function isNativeGraph() {
  // 핵심설명 패널(quotePanel) 켜짐 = 그래프+화살표+인용카드 혼합 → native 차트가 #body를 통째 덮으면
  // 카드·화살표가 PPT에서 통째 누락(v10.2 실증 회귀) → 트레이서 경로로 강제.
  if (S.quotePanel && S.quotePanel !== 'off') return false;
  return S.cat === 'graph' && !NON_NATIVE_GRAPH.has(S.variant);
}

// ── 표 모델 ── 항목 × 속성 격자를 통일 표현으로. 셀=텍스트(값). 순수 텍스트표 3종만.
const NATIVE_TABLE_VARIANTS = new Set(['tblClean', 'tblZebra', 'tblEmph']);

export function isNativeTable() {
  return S.cat === 'table' && NATIVE_TABLE_VARIANTS.has(S.variant);
}

// { headers:[항목,속성…], rows:[[항목명,셀…]…], zebra, emphCol(0-base 전체열), headerFill }
export function tableModel() {
  const n = S.count, an = attrN(), v = S.variant;
  const headers = ['항목', ...Array.from({ length: an }, (_, j) => attrLabel(j))];
  const rows = [];
  for (let i = 0; i < n; i++) {
    const cells = [];
    for (let j = 0; j < an; j++) cells.push(String(dataCell(i, j)));
    rows.push([S.user[`kw:${i}`] ?? keyword(i, 1, 'table'), ...cells]); // 행이름 편집분(kw:i) 반영
  }
  // 강조열: tblEmph만 속성 1번째(전체열 인덱스 +1). 나머지 -1.
  const emphCol = v === 'tblEmph' ? Math.min(an - 1, 1) + 1 : -1;
  return { headers, rows, zebra: v === 'tblZebra', emphCol, headerFill: true, rowHeaderFill: true };
}
