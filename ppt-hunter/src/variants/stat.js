// variants/stat.js — 강조·수치 대분류. 값 편집성과 PPT 네이티브 도형 안정성을 우선한다.
const statGridOpts = {
  statViz: { label: '보조 시각요소', type: 'seg', choices: ['delta', 'bar', 'donut', 'gauge', 'spark', 'none'] },
  statAlign: { label: '숫자 정렬', type: 'seg', choices: ['left', 'center', 'right'] },
  statNumScale: { label: '수치 크기', type: 'range', min: 0.55, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  statDescScale: { label: '보조설명 크기', type: 'range', min: 0.65, max: 1.55, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  statDeltaScale: { label: '배지 크기', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  statCardScale: { label: '카드 크기', type: 'range', min: 0.72, max: 1, step: 0.02, def: 1, fmt: v => Math.round(v * 100) + '%' },
};
const growthOpts = {
  growthAlign: { label: '세로 정렬', type: 'seg', choices: ['bottom', 'center'], labels: { bottom: '아래 맞춤', center: '중앙 맞춤' } },
  growthLeftScale: { label: '왼쪽 원 크기', type: 'range', min: 0.55, max: 1.45, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  growthRightScale: { label: '오른쪽 원 크기', type: 'range', min: 0.7, max: 1.35, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  growthLeftX: { label: '왼쪽 원 위치', type: 'range', min: -140, max: 140, step: 1, def: 0, fmt: v => v },
  growthRightX: { label: '오른쪽 원 위치', type: 'range', min: -140, max: 140, step: 1, def: 0, fmt: v => v },
  growthRound: { label: '원↔네모', type: 'range', min: 0, max: 1, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  growthTextScale: { label: '원 안 글씨', type: 'range', min: 0.55, max: 1.65, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  growthKeywordScale: { label: '키워드 크기', type: 'range', min: 0.55, max: 1.65, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  growthBridgeScale: { label: '중앙 그라데이션', type: 'range', min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
};
const badgeOpts = {
  resultBadgeStyle: { label: '원 표현', type: 'seg', choices: ['fill', 'ring', 'soft'], labels: { fill: '채움', ring: '테두리', soft: '연한 면' } },
  resultBadgeScale: { label: '원 크기', type: 'range', min: 0.55, max: 1.45, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  resultBadgeNumScale: { label: '원 안 수치', type: 'range', min: 0.55, max: 1.7, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  resultBadgeLineLen: { label: '원-카드 선 길이', type: 'range', min: 0, max: 42, step: 1, def: 12, fmt: v => v + 'px' },
  resultBadgeBody: { label: '본문 하단', type: 'seg', choices: ['text', 'photo'], labels: { text: '본문만', photo: '하단 사진' } },
  resultBadgeBodyScale: { label: '본문카드 높이', type: 'range', min: 0.65, max: 1.35, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
};
const quoteOpts = {
  quoteStatPos: { label: '수치·본문 순서', type: 'seg', choices: ['top', 'bottom'], labels: { top: '수치 위', bottom: '본문 위' } },
  quoteCardScale: { label: '전체 높이', type: 'range', min: 0.52, max: 0.9, step: 0.02, def: 0.7, fmt: v => Math.round(v * 100) + '%' },
  quoteBodyScale: { label: '본문카드 높이', type: 'range', min: 0.6, max: 1.4, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  quoteStatScale: { label: '수치 크기', type: 'range', min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  quoteGlyphScale: { label: '인용부호 크기', type: 'range', min: 0.6, max: 1.5, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
  quoteSourceScale: { label: '출처 크기', type: 'range', min: 0.7, max: 1.5, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },
};
export const stat = {
  id: 'stat',
  name: '강조수치',
  variants: [
    // 강조수치는 수치+키워드+설명만(의뢰인 A4: 아이콘·사진 제거) → 미디어 invariant 면제
    // O/X 3R 확정: 도넛형(수치를 감싸는 닫힌 링)이 강조수치 최적 → 정식 형태로 분리·기본 1순위 승격.
    { id: 'donut', name: '도넛 강조', layout: 'st-donut', thumb: 'statdonut', impl: true, min: 2, max: 4,
      invariantWaivers: ['photo', 'icon'] },
    { id: 'gauge', name: '게이지 강조', layout: 'st-gauge', thumb: 'grgauge', impl: true, min: 2, max: 4,
      invariantWaivers: ['photo', 'icon'] },
    { id: 'bignum', name: '빅넘버 카드', layout: 'st-bignum', thumb: 'bignum', impl: true, min: 2, max: 4,
      preset: { statGrid: 'row' }, invariantWaivers: ['icon'], panelOpts: { bignumLayout: { label: '4개 배치', type: 'seg', choices: ['column', 'grid'], labels: { column: '세로형', grid: '격자형' }, when: s => s.count === 4 }, statNumScale: statGridOpts.statNumScale, statDescScale: statGridOpts.statDescScale, statDeltaScale: statGridOpts.statDeltaScale, statCardScale: statGridOpts.statCardScale } },
    { id: 'bignumhero', name: '빅넘버 (히어로)', layout: 'st-bignum-hero', thumb: 'bignumhero', impl: true, min: 2, max: 4,
      preset: { statGrid: 'row' }, invariantWaivers: ['photo', 'icon'] },
    { id: 'growth', name: '점점 크게', layout: 'st-growth', thumb: 'growth', impl: true, min: 2, max: 2, fixedCount: 2,
      preset: { statGrid: 'row' }, invariantWaivers: ['photo', 'icon'], panelOpts: growthOpts },
    { id: 'kpi', name: 'KPI 4×2 카드', layout: 'st-kpi', thumb: 'kpi4', impl: true, min: 4, max: 8,
      preset: { statGrid: 'quad' }, invariantWaivers: ['photo', 'icon'], panelOpts: statGridOpts },
    { id: 'badge', name: '원형 결과 배지', layout: 'st-badge', thumb: 'badge72', impl: true, min: 2, max: 8, invariantWaivers: ['photo', 'icon'], panelOpts: badgeOpts },
    { id: 'quote', name: '인용구 + 수치', layout: 'st-quote', thumb: 'quote76', impl: true, min: 2, max: 4, invariantWaivers: ['photo', 'icon'], panelOpts: quoteOpts },
  ],
};
