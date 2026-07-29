// components/contrast/ctrFade.js — 대비 "흐림 대비" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌(AS-IS) 톤 다운 — 회색 면 + 회색 글자 / 우(TO-BE) 선명 — 연포인트 면 + accent 글자.
//   양쪽 면·구조·크기 완전 동일(R7 좌우 대등), 톤(색 진하기)으로만 차등.
//   중앙은 행마다 절제된 → 전환 표시. 외곽 박스 테두리 없음(R8), 키워드+설명이므로 좌측 정렬(R2).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, accentInk, luminance } from '../../colors.js';

// 결정적 더미 — 좌우 행이 1:1 대응(문제 ↔ 해결), 키워드 전부 상이
const AS_KW = ['수기 입력', '분산 관리', '지연 보고', '단순 집계', '개별 대응', '사후 점검'];
const AS_DS = [
  '담당자가 엑셀에 직접 입력',
  '부서별 자료가 따로 보관',
  '월말에야 실적 확인 가능',
  '합계 수준의 단순 통계',
  '문의마다 제각각 처리',
  '문제 발생 후 원인 추적',
];
const TO_KW = ['자동 수집', '통합 관리', '실시간 보고', '심층 분석', '일괄 대응', '사전 예방'];
const TO_DS = [
  '시스템이 데이터를 자동 적재',
  '단일 플랫폼에서 일원화',
  '대시보드로 즉시 확인',
  '패턴 기반 인사이트 도출',
  '표준 프로세스로 일괄 처리',
  '이상 징후를 미리 감지',
];

// accent=포인트색 hex, n=항목수(2~6, 좌우 각 n개), panelH=영역 높이 px
export function ctrFade(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), 6);

  const fadeBg = layer.l2;           // 좌: 회색 면(톤 다운)
  const vividBg = tint(accent, 0.88); // 우: 연포인트 면(선명)
  const aInk = accentInk(accent);     // 우 헤더·화살표 톤(흰 캔버스 위 accent 잉크)
  // 우 키워드는 연포인트 면 위 — 면이 near-white(밝은 액센트)면 쌩검정(#000), 유채색 채움이면 accent 잉크 유지
  const kwInk = luminance(vividBg) > 0.85 ? ink.strong : aInk;

  const gap = space.md;
  const headH = 30;
  const rowH = Math.max(52, (panelH - headH - gap * m) / m);

  // 행 높이에 맞춘 폰트(원칙③: 좌우·행 전부 동일 크기)
  const kwFs = Math.round(Math.min(19, Math.max(13, rowH * 0.24)));
  const dsFs = Math.max(11, Math.round(kwFs * 0.72));
  const headFs = Math.max(12, Math.round(kwFs * 0.78));

  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const clamp2 =
    'overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2';

  // 좌우 공통 행 골격 — 톤만 인자로 받음(면색·키워드색)
  const row = (bg, kwColor, kw, ds) =>
    `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;justify-content:center;gap:${space.xs}px;`
    + `background:${bg};border-radius:${radius.md}px;padding:${space.sm}px ${space.lg}px;min-width:0;min-height:0">`
    + `<div data-el="kw" contenteditable="true" style="font-weight:800;font-size:${kwFs}px;color:${kwColor};line-height:1.2;${ell}">${kw}</div>`
    + `<div data-el="desc" contenteditable="true" style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.32;${clamp2}">${ds}</div>`
    + `</div>`;

  const head = (color, label) =>
    `<div data-node data-el="label" contenteditable="true" style="display:flex;align-items:center;justify-content:center;`
    + `font-weight:800;font-size:${headFs}px;letter-spacing:1px;color:${color};${ell}">${label}</div>`;

  const arrow =
    `<div data-handle="line:corner" style="display:flex;align-items:center;justify-content:center;`
    + `font-weight:700;font-size:${kwFs + 2}px;color:${aInk};line-height:1">&#8594;</div>`;

  const cells = [head(ink.soft, 'AS-IS'), '<div></div>', head(aInk, 'TO-BE')];
  for (let i = 0; i < m; i++) {
    cells.push(row(fadeBg, ink.soft, AS_KW[i], AS_DS[i]));
    cells.push(arrow);
    cells.push(row(vividBg, kwInk, TO_KW[i], TO_DS[i]));
  }

  return `<div style="display:grid;grid-template-columns:1fr 44px 1fr;`
    + `grid-template-rows:${headH}px repeat(${m},1fr);gap:${gap}px;`
    + `width:100%;height:100%;background:${layer.l1}">${cells.join('')}</div>`;
}
