// variants/process.js — 순서 대분류. ★ 2026-06-17 card 기반 재작성(원칙① 복원).
//   형태 = 배치 골격, 칸은 공통 card(cell 토글·슬라이더 자동). invariantWaivers 제거(셰브론만 유지 — 도형이라 미디어 불가).
// v10.2 동그라미(원형) 칸은 별도 대분류로 분리됨 — 옵션 사전은 circlelib.js, variant는 variants/cproc.js.
//   순서 본체는 이제 네모(rect) 기본만 다룬다.

export const process = {
  id: 'process',
  name: '순서',
  variants: [
    { id: 'prcNum', name: '큰 번호 단계', layout: 'prc-prcNum', thumb: 'prcNum', impl: true, min: 2, max: 6,
      panelOpts: { numScale: { label: '번호 크기', type: 'range', min: 0.25, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' } } }, // v15.4 1-6: 하한 50%→25% / 순서 기본 변주(2026-07-05)
    { id: 'prcArrow', name: '카드+삼각 연결자', layout: 'prc-prcArrow', thumb: 'prcArrow', impl: true, min: 2, max: 6, seqAware: true,
      panelOpts: { emphasizeLast: { label: '결과 강조', type: 'toggle', def: true } } },
    { id: 'prcBar', name: '진행 바 단계', layout: 'prc-prcBar', thumb: 'prcBar', impl: true, min: 2, max: 6,
      panelOpts: { barDotScale: { label: '단계 점 크기', type: 'range', min: 0.5, max: 1.3, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' } } },
    { id: 'prcChev', name: '셰브론 밴드', layout: 'process-chevron', thumb: 'prcChev', impl: true, min: 2, max: 6, seqAware: true,
      invariantWaivers: ['photo', 'icon'] },  // 셰브론 도형이 곧 칸 배경 → 미디어 waiver(card plain)
    { id: 'prcVert', name: '세로 타임라인 단계', layout: 'prc-prcVert', thumb: 'prcVert', impl: true, min: 2, max: 6 },
    { id: 'prcStair', name: '점증 단계 카드', layout: 'prc-prcStair', thumb: 'prcStair', impl: true, min: 2, max: 6,
      panelOpts: {
        stairBadge: { label: '단계 배지', type: 'toggle', def: false },
        stairBadgePos: { label: '배지 위치', type: 'seg', choices: ['straddle', 'above'], def: 'straddle' },  // straddle=카드 상단변 반걸침 / above=카드 위 여백에 떠 있음
        stairBadgeSize: { label: '배지 크기', type: 'range', min: 0.6, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' },  // P4 배지 지름 배율
        stairBadgeGap: { label: '배지 오프셋', type: 'range', min: 0, max: 28, step: 1, def: 8, fmt: v => v },  // straddle=걸침 정도, above=카드 위 여백 (R3 step 1 스무스)
      } },
    { id: 'prcSnake', name: '스네이크 진행', layout: 'prc-prcSnake', thumb: 'prcSnake', impl: true, min: 5, max: 8, seqAware: true,
      panelOpts: {
        snakeShape: { label: '진행 패턴', type: 'seg', choices: ['snake', 'z'], def: 'snake' },  // 레퍼 IR 814250 p05 (ㄹ자 | Z자·복귀선 없음)
        snakeGap: { label: '카드 가로 간격', type: 'range', min: 8, max: 48, step: 2, def: 16, fmt: v => v },  // 화살표 길이 연동. snakeGapY=0이면 세로도 이 값과 연동
        snakeGapY: { label: '카드 세로 간격', type: 'range', min: 0, max: 48, step: 2, def: 0, fmt: v => v === 0 ? '가로 연동' : v },  // P1: 0=가로(snakeGap) 연동, >0=세로만 분리
        snakeArrowPad: { label: '화살표 여백', type: 'range', min: 0, max: 16, step: 1, def: 0, fmt: v => v },  // P3: 화살표 양끝↔카드 여백
      } },
    { id: 'prcHubOverlap', name: '단계+허브 겹침', layout: 'prc-prcHubOverlap', thumb: 'prcHubOverlap', impl: true, min: 4, max: 8, seqAware: true },  // 상단 단계행+하단 2열그리드+중앙 원형허브 겹침(레퍼 IR 381620 p05)
    // 화살표 연쇄(chain)는 prcArrow와 중복이라 삭제(2026-06-18) — 결과강조는 prcArrow 토글로 흡수.
  ],
};
