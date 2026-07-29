// variants/clist.js — 똥글 나열(원형 칸 전용 대분류). 렌더는 나열 layout 공유(cellShape:circle preset).
import { CIRCLE_BASE_OPTS, CIRCLE_BOX_OPTS } from '../circlelib.js';
export const clist = {
  id: 'clist',
  name: '똥글 나열',
  variants: [
    // v15.4 0-2: 원형 그리드/가로행/단계 렌더는 전부 drawCircleGrid로 귀결 → 골격은 1개.
    //   v15.8 분할: 항목박스·프레임 유무로 3변주(preset 초기값만 다르고 렌더는 S.cellBox/S.frame 상태로 결정).
    //   결론묶음(CONCL_OPTS) 패널 노출 제거 — 코드(layouts/list.js)는 유지, 패널만 차단.
    { id: 'cgrid', name: '원형 나열', layout: 'lst-lstCard', thumb: 'cgrid', impl: true, min: 2, max: 8,
      preset: { cellShape: 'circle', cellBox: 'off', frame: 'off' }, panelOpts: { ...CIRCLE_BASE_OPTS } },
    // 2026-07-07: 사용자 확정 기본옵션(사진1·2) 반영 — cellBoxH 0.73·circleStyle 'tint'(박스), frame 'fill'+circleStyle 'line'+circleLabel 'stepEn'(박스+테두리).
    { id: 'cgridBox', name: '항목 박스', layout: 'lst-lstCard', thumb: 'cgridBox', impl: true, min: 2, max: 8,
      preset: { cellShape: 'circle', cellBox: 'gray', frame: 'off', cellBoxH: 0.73, circleStyle: 'tint' }, panelOpts: { ...CIRCLE_BOX_OPTS, ...CIRCLE_BASE_OPTS } },
    { id: 'cgridFrame', name: '박스+테두리', layout: 'lst-lstCard', thumb: 'cgridFrame', impl: true, min: 2, max: 8,
      preset: { cellShape: 'circle', cellBox: 'tint', frame: 'fill', circleStyle: 'line', circleLabel: 'stepEn' }, panelOpts: { ...CIRCLE_BOX_OPTS, ...CIRCLE_BASE_OPTS } },
  ],
};
