// components/cycle/cyOrbit.js — 순환 "오빗" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌측 닫힌 순환 링 그래픽(번호 디스크 + 시계방향 화살표 + 중심 허브) + 우측 번호 범례.
//   비례 도넛이 아니라 "닫힌 루프"라 순환으로 읽히고, 설명은 범례가 전담 → 방사형 카드 겹침을
//   원천 차단(부분전체 도넛 범례와 동일 안전 구조). 절제된 그래픽(링·화살표)만 사용.
import { space, radius, ink, layer, surface } from '../../tokens.js';
import { tint, onColor } from '../../colors.js';
import { svg, polarLayout, arrowHead } from '../../svg.js';

const KW = ['계획 수립', '실행 / 적용', '점검 / 측정', '개선 / 조정', '확산 / 정착', '재정의', '표준화', '재출발'];
const DESC = [
  '목표·범위 정의', '현장에 단계적 적용', '지표로 결과 측정', '문제점 보완·최적화',
  '성공 사례 전사 확산', '다음 주기 기준 갱신', '프로세스 문서화', '새 사이클 진입',
];

// accent=포인트색 hex, n=항목수(2~8), A={w,h}=영역 px
export function cyOrbit(accent, n, A) {
  const m = Math.min(Math.max(n, 2), KW.length);
  const s = surface(accent);
  const W = A.w, H = A.h;

  // ── 좌측: 순환 링 그래픽 ──
  const sz = Math.min(W * 0.46, H);
  const cx = sz / 2, cy = sz / 2, R = sz * 0.37;
  const dr = Math.max(11, Math.min(sz * 0.075, R * Math.sin(Math.PI / m) * 0.82)); // 디스크 반지름(겹침 방지)
  const pts = polarLayout(cx, cy, R, m, -90);
  let g = `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="none" stroke="${tint(accent, 0.66)}" stroke-width="${Math.max(3, sz * 0.018)}"/>`;
  // 중심 허브
  const hubR = R * 0.42;
  g += `<circle cx="${cx}" cy="${cy}" r="${hubR.toFixed(1)}" fill="${tint(accent, 0.9)}"/>`;
  g += `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-weight="800" font-size="${Math.round(hubR * 0.4)}" fill="${s.numInk}">순환</text>`;
  // 시계방향 화살표(호 중점)
  for (let i = 0; i < m; i++) {
    const a0 = pts[i].angle; let a1 = pts[(i + 1) % m].angle; if (a1 < a0) a1 += 360;
    const mid = (a0 + a1) / 2;
    const mx = cx + R * Math.cos(mid * Math.PI / 180), my = cy + R * Math.sin(mid * Math.PI / 180);
    g += arrowHead(mx, my, (mid + 90) * Math.PI / 180, { style: 'tri', color: tint(accent, -0.05), width: Math.max(2.5, sz * 0.012) });
  }
  // 번호 디스크
  for (let i = 0; i < m; i++) {
    const p = pts[i];
    g += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${dr.toFixed(1)}" fill="${accent}" stroke="${layer.l1}" stroke-width="2.5"/>`;
    g += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-weight="800" font-size="${Math.round(dr * 0.92)}" fill="${onColor(accent)}">${i + 1}</text>`;
  }
  const graphic = `<div style="flex:0 0 ${sz.toFixed(0)}px;display:flex;align-items:center;justify-content:center;min-width:0">${svg(sz, sz, g, 'width:100%;height:auto')}</div>`;

  // ── 우측: 번호 범례(키워드 + 설명) ──
  const rowGap = space.sm;
  const rowH = (H - rowGap * (m - 1)) / m;
  const kwFs = Math.round(Math.min(16, Math.max(12, rowH * 0.30)));
  const descFs = Math.round(Math.max(11, kwFs * 0.80));
  const numSz = Math.round(Math.min(28, Math.max(20, rowH * 0.46)));
  const showDesc = rowH >= 40;
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const spineX = Math.round(numSz / 2 + space.md);
  const rows = [...Array(m).keys()].map(i =>
    `<div data-node style="position:relative;z-index:1;flex:1;min-height:0;display:flex;align-items:center;gap:${space.md}px;`
    + `background:${layer.l2};border:1px solid ${tint(accent, 0.74)};border-radius:${radius.md}px;padding:0 ${space.md}px;overflow:hidden">`
    + `<div style="position:absolute;left:${spineX}px;top:50%;width:${space.md}px;height:1.5px;background:${tint(accent, 0.48)};transform:translateY(-50%);z-index:0"></div>`
    + `<div style="flex:0 0 ${numSz}px;width:${numSz}px;height:${numSz}px;border-radius:50%;background:${accent};`
    + `display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.round(numSz * 0.5)}px;color:${onColor(accent)};position:relative;z-index:1">${i + 1}</div>`
    + `<div style="flex:1;min-width:0;position:relative;z-index:1">`
    + `<div contenteditable="true" style="font-weight:700;font-size:${kwFs}px;color:${ink.strong};line-height:1.2;${ell}">${KW[i]}</div>`
    + (showDesc ? `<div contenteditable="true" style="font-weight:500;font-size:${descFs}px;color:${ink.soft};line-height:1.25;${ell}">${DESC[i]}</div>` : '')
    + `</div></div>`).join('');
  const legend = `<div style="position:relative;flex:1;display:flex;flex-direction:column;gap:${rowGap}px;min-width:0">`
    + `<div style="position:absolute;left:${spineX}px;top:${Math.round(numSz / 2)}px;bottom:${Math.round(numSz / 2)}px;width:2px;background:${tint(accent, 0.72)};border-radius:99px"></div>`
    + rows + `</div>`;

  return `<div style="display:flex;width:100%;height:100%;box-sizing:border-box;gap:${space.lg}px;align-items:stretch;background:${layer.l1}">${graphic}${legend}</div>`;
}
