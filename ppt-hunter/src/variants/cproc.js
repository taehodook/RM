// variants/cproc.js — 똥글 순서(원형 칸 전용 대분류). 렌더는 순서 layout 공유(cellShape:circle preset).
import { CIRCLE_CELL_OPTS, CIRCLE_PROC, CIRCLE_BAR, CIRCLE_COMBO } from '../circlelib.js';
export const cproc = {
  id: 'cproc',
  name: '똥글 순서',
  variants: [
    { id: 'cArrow', name: '원형 화살표 체인', layout: 'prc-prcArrow', thumb: 'cArrow', impl: true, min: 2, max: 6, seqAware: true,
      preset: { cellShape: 'circle' }, panelOpts: { ...CIRCLE_CELL_OPTS, ...CIRCLE_PROC } },
    { id: 'cNum', name: '원형 큰 번호', layout: 'prc-prcNum', thumb: 'cNum', impl: true, min: 2, max: 6,
      preset: { cellShape: 'circle', circleNum: true }, invariantWaivers: ['icon', 'photo'],   // 원 안 큰 번호 강제 → 아이콘/사진 대체(P2-7)
      panelOpts: { numScale: { label: '번호 크기', type: 'range', min: 0.25, max: 1.8, step: 0.05, def: 1, fmt: v => Math.round(v * 100) + '%' }, ...CIRCLE_CELL_OPTS, ...CIRCLE_PROC } }, // v15.4 1-6: 하한 50%→25%
    { id: 'cBar', name: '원형 진행선', layout: 'prc-prcBar', thumb: 'cBar', impl: true, min: 2, max: 6,
      // v15.4 0-6: barDotScale 제거 — 원형 진행선은 circleBarLine(선 기반)이라 단계 점이 없다(죽은 옵션이었음).
      preset: { cellShape: 'circle' }, panelOpts: { ...CIRCLE_CELL_OPTS, ...CIRCLE_BAR } },
    // C9·R9: 원+카드 결합을 별도 골격 형태로 승격(형태=골격 원칙). preset이 circleCard:true를 켜 drawCircleCardCombine 렌더.
    //   연결선(CIRCLE_PROC)은 카드결합엔 무의미(drawCircleCardCombine이 안 그림) → 넣지 않음.
    { id: 'cCombo', name: '원+카드 결합', layout: 'prc-prcArrow', thumb: 'cCombo', impl: true, min: 2, max: 6,
      preset: { cellShape: 'circle', circleCard: true }, panelOpts: { ...CIRCLE_CELL_OPTS, ...CIRCLE_COMBO } },
  ],
};
