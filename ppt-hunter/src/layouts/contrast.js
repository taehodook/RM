// layouts/contrast.js — 대비 대분류. split2(좌우)는 compare.js와 공유(LAYOUTS에 이미 등록), 여기선 상하 대비.
import { S } from '../state.js';
import { areaPx, areaPxLive, bodyBox } from '../layout-core.js';
import { ctrPanel } from '../components/contrast/ctrPanel.js';
import { ctrRows } from '../components/contrast/ctrRows.js';
import { ctrFade } from '../components/contrast/ctrFade.js';
import { ctrTopBot } from '../components/contrast/ctrTopBot.js';
import { ctrNumPair } from '../components/contrast/ctrNumPair.js';
import { ctrSplitBig } from '../components/contrast/ctrSplitBig.js';

// ── 컴포넌트 기반 대비 형태 ──
// v15.4: 대칭 패널은 6개째부터 세로 공간이 부족 → 행별 전환(ctrRows)으로 자동 스위치.
function draw_ctrPanel() {
  const n = Math.min(S.count, 6), a = S.accent;
  if (S.count >= 6) { const A = areaPxLive(); return `<div style="${bodyBox()}">${ctrRows(a, n, A.h, S.textMode, S.cardScale, A.w)}</div>`; }
  const A = areaPx(); return `<div style="${bodyBox()}">${ctrPanel(a, n, A.h, S.textMode, S.cardScale, A.w)}</div>`;
}
function draw_ctrRows() { const n = Math.min(S.count, 6), a = S.accent, A = areaPxLive(); return `<div style="${bodyBox()}">${ctrRows(a, n, A.h, S.textMode, S.cardScale, A.w)}</div>`; }
function draw_ctrFade() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${ctrFade(a, n, A.h)}</div>`; }
function draw_ctrTopBot() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${ctrTopBot(a, n, A.h)}</div>`; }
function draw_ctrNumPair() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${ctrNumPair(a, n, A.h)}</div>`; }
function draw_ctrSplitBig() { const n = Math.min(S.count, 6), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${ctrSplitBig(a, n, A.h)}</div>`; }

export const layouts = {
  'ctr-ctrPanel': draw_ctrPanel,
  'ctr-ctrRows': draw_ctrRows,
  'ctr-ctrFade': draw_ctrFade,
  'ctr-ctrTopBot': draw_ctrTopBot,
  'ctr-ctrNumPair': draw_ctrNumPair,
  'ctr-ctrSplitBig': draw_ctrSplitBig,
};
