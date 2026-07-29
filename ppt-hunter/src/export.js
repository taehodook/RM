// export.js — 현재 무대(#stage)를 self-contained SVG로 내보낸다 (MVP 1차).
// 형태마다 렌더가 SVG/HTML(clip-path)/혼합으로 갈리므로, 통일 경로는 "stage 전체를
// foreignObject로 감싸고 computed style을 인라인"하는 방식뿐이다. 브라우저·SVG 뷰어에서
// 화면 그대로 보이고, PPT엔 그림으로 삽입된다. (편집가능 순수 SVG는 형태별 재작성 — 다음 단계)
//
// 한계(MVP): 폰트아이콘(::before)·외부 사진은 best-effort. 텍스트 모드 기준으로 정상.

import { S, notify } from './state.js';
import { graphModel, isNativeGraph, tableModel, isNativeTable } from './chartdata.js';
import { withContext } from './context.js';
import { tint } from './colors.js';

// 페이지 stylesheet에서 @font-face 규칙을 긁어 SVG에 심는다(외부 뷰어 폰트 깨짐 완화).
// CDN(Pretendard·Noto·Tabler)은 @import로 끌어온다 — 인터넷 연결 시 로드된다.
// URL 원본 배열은 래스터 경로(rasterFontCss)가 같은 CSS를 fetch로 직접 읽을 때도 쓴다.
const FONT_CSS_URLS = [
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/tabler-icons/3.34.1/tabler-icons.min.css',
];
const FONT_IMPORT = FONT_CSS_URLS.map(u => `@import url('${u}');`).join('');

// 원본 노드 트리를 따라가며 computed style을 clone 트리에 inline으로 복사(외부 CSS 의존 제거).
function inlineStyles(src, dst) {
  const cs = getComputedStyle(src);
  let s = '';
  for (let i = 0; i < cs.length; i++) {
    const k = cs[i];
    s += `${k}:${cs.getPropertyValue(k)};`;
  }
  dst.setAttribute('style', s);
  const sc = src.children, dc = dst.children;
  for (let i = 0; i < sc.length; i++) inlineStyles(sc[i], dc[i]);
}

// 무대 → SVG 문자열. (검증·다운로드가 공유)
// fontCss: <style>에 심을 폰트 CSS — 기본은 CDN @import(다운로드/검증 경로),
// 래스터(PNG 복사) 경로는 rasterFontCss()의 data: 인라인 CSS를 넘긴다(외부 참조=canvas 오염).
// SVG는 XML이라 raw 삽입되는 <style> 안의 '&'는 '&amp;'로 이스케이프해야 한다(URL 쿼리의 &display 등).
export function buildStageSVG(fontCss = FONT_IMPORT) {
  const stage = document.getElementById('stage');
  const r = stage.getBoundingClientRect();
  const W = Math.round(r.width), H = Math.round(r.height);

  const clone = stage.cloneNode(true);
  inlineStyles(stage, clone);
  clone.querySelectorAll('[contenteditable]').forEach(e => e.removeAttribute('contenteditable'));
  clone.querySelector('.badge')?.remove();             // 편집 안내 배지는 산출물에서 제외
  clone.querySelector('#bizBadge')?.remove();          // 비즈니스 문의 배지도 제외
  clone.querySelector('#bizMini')?.remove();
  clone.querySelector('#iconAlert')?.remove();         // 아이콘 전환 제안 팝업도 제외
  clone.querySelectorAll('[data-ui-layer]').forEach(e => e.remove()); // R4 캔버스 핸들 레이어(UI 전용) 제외
  // 루트는 위치/그림자/모서리 둥글기를 정리해 슬라이드 면으로만 남긴다.
  clone.style.cssText += `;position:static;margin:0;box-shadow:none;border-radius:0;width:${W}px;height:${H}px;transform:none;`;

  const inner = new XMLSerializer().serializeToString(clone);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<style>${fontCss.replace(/&/g, '&amp;')}</style>` +
    `<foreignObject x="0" y="0" width="${W}" height="${H}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${H}px">${inner}</div>` +
    `</foreignObject></svg>`;
}

// ── PPTX 직접 생성 (편집 가능 — DOM 트레이싱) ───────────────────────────────
// 화면에 렌더된 #stage를 순회하며 각 요소를 PPT 네이티브 도형·텍스트박스로 출력한다.
// SVG 우회 없이 PPT가 텍스트 줄바꿈·폰트를 직접 다루므로 받자마자 편집된다.
// 형태 불문(카드 박스 + 텍스트) 동작하는 범용 트레이서 — 실증 1차(나열 카드).

const SVGNS = 'http://www.w3.org/2000/svg';
// 색 문자열 → PPT hex.
//   ★ 크롬은 color-mix() 결과를 rgb() 가 아니라 `color(srgb r g b / a)` 로 돌려주고 **성분이 0~1 실수**다.
//   예전 파서는 숫자만 긁어 0~255 정수로 읽어 0.90 → 0 이 되면서 연한 포인트색이 전부 **검정**으로
//   내보내졌다(사용자 실측 2026-07-27: 설명 프레임이 까맣게, 24번 구분선 color(srgb 0 .44 .29 / .3) → 000000).
const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));
const rgb2hex = (s) => {
  const str = String(s || '');
  const cm = /^color\(\s*srgb\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)/.exec(str);
  const nums = cm ? [+cm[1] * 255, +cm[2] * 255, +cm[3] * 255] : (str.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  if (nums.length < 3 || nums.some(n => !Number.isFinite(n))) return null;
  return ((clamp255(nums[0]) << 16) | (clamp255(nums[1]) << 8) | clamp255(nums[2])).toString(16).padStart(6, '0').toUpperCase();
};
// 알파(0~1). `color(srgb r g b / a)` 와 `rgba(r,g,b,a)` 양쪽 지원. 없으면 1.
const alphaOf = (s) => {
  const str = String(s || '');
  const m = /\/\s*([\d.]+)\s*\)/.exec(str) || /rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/.exec(str);
  const a = m ? +m[1] : 1;
  return Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1;
};
// 알파를 PPT 투명도(%)로. 불투명이면 undefined(옵션 미포함).
const transpOf = (s) => { const a = alphaOf(s); return a < 0.999 ? Math.round((1 - a) * 100) : undefined; };
const isNumericString = (v) => /^[-+]?[\d,.]+(?:\.\d+)?\s*(?:%|배|억|조|원|명|건|개|M|B|K)?$/i.test(String(v ?? '').trim());
const growthMessage = (vals) => {
  if (!vals || vals.length < 2) return null;
  const start = Number(vals[0]), end = Number(vals[vals.length - 1]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0) return null;
  const multiple = end / start;
  const pct = (end - start) / start * 100;
  const cagr = (Math.pow(multiple, 1 / Math.max(1, vals.length - 1)) - 1) * 100;
  if (pct >= 0) {
    const mul = multiple.toFixed(multiple >= 10 ? 1 : 2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    return `${mul}배 성장  +${Math.round(pct)}% 상승 · CAGR ${Math.round(cagr)}%`;
  }
  return `${Math.abs(Math.round(pct))}% 감소  ${multiple.toFixed(2).replace(/(\.\d)0$/, '$1')}배 수준 · CAGR ${Math.round(cagr)}%`;
};
const isPaint = (c) => c && c !== 'transparent' && !/rgba\(0, 0, 0, 0\)/.test(c) && !/255, 255, 255/.test(c);
const hasInk = (c) => !!c && c !== 'none' && c !== 'transparent' && !/rgba\(0, 0, 0, 0\)/.test(c) && alphaOf(c) > 0;
const PPT_DIMS = Object.freeze({
  r169: { w: 13.333, h: 7.5 }, // PowerPoint 와이드스크린(16:9)
  r43: { w: 10, h: 7.5 },      // PowerPoint 표준(4:3)
});
const pptDims = ratio => PPT_DIMS[ratio] || PPT_DIMS.r169;

// 페이퍼로지는 굵기별로 폰트 파일이 분리돼("페이퍼로지 N Weight", 한글명) PC에 설치된다.
// 웹 @font-face는 "Paperlogy"(Regular 1종)뿐이라 굵은 글씨는 faux-bold — PPT엔 그 이름이 없어 폴백된다.
// → 선택 폰트가 페이퍼로지면 실제 weight를 설치 굵기명으로 치환해 매칭시킨다(굵기는 폰트명이 담당→bold:false).
const PAPERLOGY_W = { 100: '1 Thin', 200: '2 ExtraLight', 300: '3 Light', 400: '4 Regular', 500: '5 Medium', 600: '6 SemiBold', 700: '7 Bold', 800: '8 ExtraBold', 900: '9 Black' };
const resolveFont = (fam, weight) => {
  const first = (fam || '').split(',')[0].replace(/["']/g, '').trim();
  const w = Math.max(100, Math.min(900, Math.round((parseInt(weight, 10) || 400) / 100) * 100));
  if (/^Paperlogy$/i.test(first)) return { face: `페이퍼로지 ${PAPERLOGY_W[w]}`, bold: false };
  // 지마켓산스도 굵기별 분리 설치("Gmarket Sans TTF Bold/Medium/Light"). 웹명("Gmarket Sans")→설치명 치환(없으면 PPT 폴백).
  if (/Gmarket/i.test(first)) return { face: `Gmarket Sans TTF ${w >= 700 ? 'Bold' : 'Medium'}`, bold: false }; // 키워드(700↑)=Bold, 본문=Medium
  return { face: first || 'Pretendard', bold: w >= 600 };
};

// ── R3: buildPptx를 create/emit/finalize로 분리 — 다장 emit(buildDeckPptx)이 한 문서에 슬라이드를 순차 emit ──
// createPptxDocument: PPTX 문서 + 레이아웃(현재 무대 비율)만 만든다. emit 로직은 없음.
export function createPptxDocument(ratio = S.ratio) {
  const { w: IN_W, h: IN_H } = pptDims(ratio);
  const pptx = new window.PptxGenJS();
  pptx.defineLayout({ name: 'SH', width: IN_W, height: IN_H });
  pptx.layout = 'SH';
  return pptx;
}

// finalizePptx: 누적된 슬라이드를 blob으로 마감.
export function finalizePptx(pptx) {
  return pptx.write({ outputType: 'blob' });
}

// emitStageToSlide: 현재 무대(#stage)를 pptx에 슬라이드 1장으로 emit. (기존 buildPptx 본체 — 로직 이동만, 변경 없음)
export async function emitStageToSlide(pptx) {
  const stage = document.getElementById('stage');
  const sr = stage.getBoundingClientRect();
  const SW = sr.width, SH = sr.height;
  const { w: IN_W, h: IN_H } = pptDims(S.ratio);
  const sc = IN_W / SW;                          // px → inch
  const pt = (px) => parseFloat(px) * sc * 72;   // px → point(폰트)
  const warns = [];

  const slide = pptx.addSlide();

  // 화면(px) → 슬라이드 좌상단 기준 inch
  const ix = (px) => (px - sr.left) * sc;
  const iy = (px) => (px - sr.top) * sc;
  // SVG 사용자좌표 한 점 → 슬라이드 inch (CTM 적용)
  const svgPt = (el, ux, uy) => {
    const root = el.ownerSVGElement || el;
    const m = el.getScreenCTM();
    const p = root.createSVGPoint(); p.x = ux; p.y = uy;
    const s = p.matrixTransform(m);
    return [ix(s.x), iy(s.y)];
  };
  // 다각형(inch 점 배열) → custGeom 도형
  const emitPoly = (pts, fill, line, close = true) => {
    if (pts.length < 2) return;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
    if (w <= 0 && h <= 0) return;
    const points = pts.map((p, i) => ({ x: +(p[0] - minX).toFixed(3), y: +(p[1] - minY).toFixed(3), ...(i === 0 ? { moveTo: true } : {}) }));
    if (close) points.push({ close: true });
    slide.addShape('custGeom', { x: minX, y: minY, w: Math.max(w, 0.001), h: Math.max(h, 0.001), points, fill, line });
  };
  // 여러 링(서브패스)을 한 custGeom에 담는다. 링의 감김 방향을 반대로 주면 nonzero winding 규칙에 따라
  //   안쪽이 뚫린다 — PowerPoint 기본도형 '액자'(prstGeom frame)의 preset 정의와 같은 방식이다.
  //   ★왜 prstGeom frame을 안 쓰나: pptxgenjs 3.12.0의 avLst 직렬화는 rectRadius(name="adj")·
  //     angleRange(adj1/adj2)·arcThicknessRatio(adj3)만 낸다. frame의 두께 조절값(adj1)을 제대로
  //     넣을 통로가 없어 기본 12.5%로 굳는다(우리 두께는 ~2%). → 서브패스 2개 custGeom으로 재현.
  //     결과는 <a:solidFill>을 가진 편집 가능한 단일 도형이라 PPT에서 "도형 채우기"로 색을 바꿀 수 있다.
  const emitRings = (rings, fill, line) => {
    const all = rings.flat();
    if (all.length < 3) return;
    const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
    if (w <= 0 || h <= 0) return;
    const points = [];
    for (const ring of rings) {
      ring.forEach((p, i) => points.push({ x: +(p[0] - minX).toFixed(3), y: +(p[1] - minY).toFixed(3), ...(i === 0 ? { moveTo: true } : {}) }));
      points.push({ close: true });
    }
    slide.addShape('custGeom', { x: minX, y: minY, w, h, points, fill, line });
  };
  // 헤드 액자(head-editor e18-center-frame): 화면은 CSS border지만 PPT에선 "선"이 아니라
  //   가운데가 뚫린 채움 도형(액자) 하나로 내보낸다.
  const emitFrameShape = (el, cs, r) => {
    const bw = parseFloat(cs.borderTopWidth) || 0;
    if (!(bw > 0) || r.width <= 2 * bw || r.height <= 2 * bw) return;
    const color = hasInk(cs.borderTopColor) ? rgb2hex(cs.borderTopColor) : null;
    const L = ix(r.left), R = ix(r.right), T = iy(r.top), B = iy(r.bottom);
    const l2 = ix(r.left + bw), r2 = ix(r.right - bw), t2 = iy(r.top + bw), b2 = iy(r.bottom - bw);
    emitRings([
      [[L, T], [R, T], [R, B], [L, B]],        // 바깥 — 시계방향(화면 좌표계 y↓)
      [[l2, t2], [l2, b2], [r2, b2], [r2, t2]], // 안쪽 — 반시계방향 → 구멍
    ], color ? { color } : { type: 'none' }, { type: 'none' });
  };
  // 반투명(예: 24번 구분선 = 포인트색 30%)은 PPT transparency 로 넘긴다 — 색만 넘기면 원본보다 진해진다.
  const fillOf = (c) => {
    if (!hasInk(c)) return { type: 'none' };
    const hex = rgb2hex(c);
    if (!hex) return { type: 'none' };
    const tr = transpOf(c);
    return tr == null ? { color: hex } : { color: hex, transparency: tr };
  };
  const lineOf = (c, wPx) => {
    if (!hasInk(c) || !rgb2hex(c)) return { type: 'none' };
    const tr = transpOf(c);
    const ln = { color: rgb2hex(c), width: Math.max(pt(wPx) || 0.75, 0.25) };
    return tr == null ? ln : { ...ln, transparency: tr };
  };
  // 네이티브 선 한 세그먼트(inch 두 점) → PPT line 도형. dash·화살촉 옵션(양끝 독립).
  const emitLine = ([ax, ay], [bx, by], ln, { dash, begin, end } = {}) => {
    if (ax === bx && ay === by) return;
    const line = { ...ln };
    if (dash && dash !== 'solid') line.dashType = dash;
    if (begin) line.beginArrowType = begin;
    if (end) line.endArrowType = end;
    // flipH/flipV로 시작=(ax,ay)·끝=(bx,by) 코너를 맞춘다 → begin/end 화살촉이 올바른 끝에 붙음.
    slide.addShape('line', { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay), line, flipH: ax > bx, flipV: ay > by });
  };
  // ── §P0 꺾은선 네이티브 커넥터 ── SVG elbow/branch → PowerPoint bentConnector3(편집가능 단일 도형).
  // 직선이면 네이티브 line. 꺾이면 bentConnector3 프리셋을 flip/rotate로 의도 경로에 정확히 맞춘다(탐색 증명됨).
  const emitElbowConnector = ([ax, ay], [bx, by], ln, dash, bend) => {
    const dxR = Math.abs(bx - ax), dyR = Math.abs(by - ay), EPS = 0.02; // inch
    if (dxR < EPS || dyR < EPS) { emitLine([ax, ay], [bx, by], ln, { dash }); return; } // 실질 직선 → 네이티브 line
    const cX = (ax + bx) / 2, cY = (ay + by) / 2, my = (ay + by) / 2, mx = (ax + bx) / 2;
    // 의도한 Z 폴리라인(4점): V=수직먼저, H=수평먼저
    const want = bend === 'V' ? [[ax, ay], [ax, my], [bx, my], [bx, by]]
                              : [[ax, ay], [mx, ay], [mx, by], [bx, by]];
    const Z0 = [[0, 0], [0.5, 0], [0.5, 1], [1, 1]]; // bentConnector3 정규 경로(TL→BR, 꺾임 50%)
    let found = null;
    for (const rot of [0, 90, 180, 270]) {
      const extW = rot % 180 === 0 ? dxR : dyR, extH = rot % 180 === 0 ? dyR : dxR;
      const offX = cX - extW / 2, offY = cY - extH / 2, a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      for (const fH of [0, 1]) { for (const fV of [0, 1]) {
        const got = Z0.map(([x, y]) => { const X = fH ? 1 - x : x, Y = fV ? 1 - y : y; const px = offX + X * extW, py = offY + Y * extH, dx = px - cX, dy = py - cY; return [cX + dx * c - dy * s, cY + dx * s + dy * c]; });
        if (got.every((p, i) => Math.abs(p[0] - want[i][0]) < 1e-4 && Math.abs(p[1] - want[i][1]) < 1e-4)) { found = { rot, flipH: !!fH, flipV: !!fV, offX, offY, extW, extH }; break; }
      } if (found) break; }
      if (found) break;
    }
    if (!found) { console.warn('[pptx] bentConnector 매칭 실패 — custGeom 폴백'); emitPoly(want, { type: 'none' }, ln, false); return; }
    const line = { ...ln }; if (dash && dash !== 'solid') line.dashType = dash;
    slide.addShape('bentConnector3', { x: found.offX, y: found.offY, w: found.extW, h: found.extH, rotate: found.rot, flipH: found.flipH, flipV: found.flipV, line });
  };
  // elbow path(data-conn="z") 한 개 → 커넥터 하나
  const emitZConn = (el) => {
    const cs = getComputedStyle(el);
    const [x1, y1] = el.dataset.p0.split(',').map(Number), [x2, y2] = el.dataset.p1.split(',').map(Number);
    emitElbowConnector(svgPt(el, x1, y1), svgPt(el, x2, y2), lineOf(cs.stroke, cs.strokeWidth || 1), dashFromCs(cs), el.dataset.bend || 'V');
  };
  // connectV/connectH 묶음(<g data-conn="branch">) → 부모→자식마다 커넥터 하나(트렁크는 겹쳐 시각 공유)
  const emitBranchConn = (el) => {
    const path = el.querySelector('path'), cs = getComputedStyle(path || el);
    const ln = lineOf(cs.stroke, cs.strokeWidth || 1), dash = dashFromCs(cs), bend = el.dataset.bend;
    const [px, py] = el.dataset.parent.split(',').map(Number), main = Number(el.dataset.main);
    for (const k of el.dataset.children.split('|').map(Number)) {
      const [cx, cy] = bend === 'V' ? [k, main] : [main, k]; // V: child=(childX,childY) / H: child=(childX,childY)
      emitElbowConnector(svgPt(el, px, py), svgPt(el, cx, cy), ln, dash, bend);
    }
  };
  // svg headStyle → PPT 화살촉 타입(닫힌 어휘). block은 통짜 폴리곤이라 별도(custGeom 유지).
  const AH_MAP = { tri: 'triangle', open: 'arrow', stealth: 'stealth', diamond: 'diamond', oval: 'oval' };
  // computed style → PPT dashType 정밀 매핑. dasharray 수치를 stroke-width 배수로 판정해
  // PPT 프리셋(sysDot=점 / sysDash=촘촘대시 / dash=파선 / lgDash=긴파선 / dashDot=대시점)에 대응.
  const dashFromCs = (cs) => {
    const da = (cs.strokeDasharray || '').trim();
    if (!da || da === 'none') return 'solid';
    const w = parseFloat(cs.strokeWidth) || 1;
    const nums = da.split(/[\s,]+/).map(parseFloat).filter(n => !isNaN(n));
    if (!nums.length) return 'solid';
    const [seg, gap = seg] = nums;
    if (seg <= w * 0.75) return 'sysDot';        // 점선(둥근점 포함 — dashAttr dot=0.1 세그)
    if (nums.length >= 4) return 'dashDot';      // 긴-짧 교대 패턴 = 대시-점
    if (seg >= w * 6) return 'lgDash';           // 긴 파선
    if (seg <= w * 1.5 && gap <= w * 1.5) return 'sysDash'; // 짧고 촘촘한 대시(사각점선 룩)
    return 'dash';                               // 기본 파선(dashAttr dash=3.2w/2.2w)
  };
  // 직선 path의 d → subpath 배열([{pts:[[x,y]..], closed}]). M마다 새 subpath로 끊어 서브패스 엉킴 차단.
  const parseSubpaths = (d) => {
    const toks = d.match(/[MLHVZmlhvz]|-?[\d.]+/g) || [];
    const subs = []; let cur = null, cx = 0, cy = 0, sx = 0, sy = 0, cmd = '';
    for (let i = 0; i < toks.length;) {
      const t = toks[i];
      if (/[MLHVZmlhvz]/.test(t)) {
        i++;
        if (/[Mm]/.test(t)) { const rel = t === 'm'; const nx = +toks[i++], ny = +toks[i++]; cx = rel ? cx + nx : nx; cy = rel ? cy + ny : ny; sx = cx; sy = cy; cur = { pts: [[cx, cy]], closed: false }; subs.push(cur); cmd = rel ? 'l' : 'L'; continue; }
        if (/[Zz]/.test(t)) { if (cur) { cur.closed = true; cx = sx; cy = sy; } cmd = ''; continue; }
        cmd = t; continue;
      }
      const rel = cmd === cmd.toLowerCase();
      if (/[lL]/.test(cmd)) { const nx = +toks[i++], ny = +toks[i++]; cx = rel ? cx + nx : nx; cy = rel ? cy + ny : ny; }
      else if (/[hH]/.test(cmd)) { const nx = +toks[i++]; cx = rel ? cx + nx : nx; }
      else if (/[vV]/.test(cmd)) { const ny = +toks[i++]; cy = rel ? cy + ny : ny; }
      else { i++; continue; }
      if (cur) cur.pts.push([cx, cy]);
    }
    return subs;
  };

  // 곡선 subpath를 "명령 단위"로 폴리라인 샘플. 각 명령(A/C/Q)의 끝점은 d 문자열의 정확한 좌표로
  // 박아 넣는다 → 같은 좌표를 공유하는 이웃 도형(도넛 조각의 방사 엣지 등)과 꼭짓점이 일치.
  // 명령 중간만 임시 path의 getPointAtLength로 2px 간격 샘플(문서에 붙여야 동작 → host에 잠깐 append).
  const sampleCurvedSub = (subD, host) => {
    const out = [];
    let x = 0, y = 0, sx = 0, sy = 0;
    const pushCmd = (absCmd, ex, ey) => {
      const tmp = document.createElementNS(SVGNS, 'path');
      tmp.setAttribute('d', `M${x} ${y}${absCmd}`);
      tmp.setAttribute('fill', 'none'); tmp.setAttribute('stroke', 'none');
      host.appendChild(tmp);
      try {
        const len = tmp.getTotalLength();
        const steps = Math.max(1, Math.min(90, Math.round(len / 2)));
        for (let k = 1; k <= steps; k++) { const p = tmp.getPointAtLength(len * k / steps); out.push([p.x, p.y]); }
      } finally { tmp.remove(); }
      out[out.length - 1] = [ex, ey]; // 끝점 = d의 정확한 값(샘플 오차 제거)
      x = ex; y = ey;
    };
    const re = /([A-Za-z])([^A-Za-z]*)/g;
    let m;
    while ((m = re.exec(subD))) {
      const c = m[1], n = (m[2].match(/-?[\d.]+(?:e-?\d+)?/gi) || []).map(Number);
      const rel = c >= 'a';
      switch (c.toUpperCase()) {
        case 'M': { x = rel ? x + n[0] : n[0]; y = rel ? y + n[1] : n[1]; sx = x; sy = y; out.push([x, y]);
          for (let k = 2; k + 1 < n.length; k += 2) { const ex = rel ? x + n[k] : n[k], ey = rel ? y + n[k + 1] : n[k + 1]; out.push([ex, ey]); x = ex; y = ey; } break; }
        case 'L': for (let k = 0; k + 1 < n.length; k += 2) { const ex = rel ? x + n[k] : n[k], ey = rel ? y + n[k + 1] : n[k + 1]; out.push([ex, ey]); x = ex; y = ey; } break;
        case 'H': for (const v of n) { const ex = rel ? x + v : v; out.push([ex, y]); x = ex; } break;
        case 'V': for (const v of n) { const ey = rel ? y + v : v; out.push([x, ey]); y = ey; } break;
        case 'Z': out.push([sx, sy]); x = sx; y = sy; break;
        case 'A': for (let k = 0; k + 6 <= n.length; k += 7) { const ex = rel ? x + n[k + 5] : n[k + 5], ey = rel ? y + n[k + 6] : n[k + 6]; pushCmd(`A${n[k]} ${n[k + 1]} ${n[k + 2]} ${n[k + 3]} ${n[k + 4]} ${ex} ${ey}`, ex, ey); } break;
        case 'C': for (let k = 0; k + 5 < n.length; k += 6) { const a1 = rel ? x + n[k] : n[k], b1 = rel ? y + n[k + 1] : n[k + 1], a2 = rel ? x + n[k + 2] : n[k + 2], b2 = rel ? y + n[k + 3] : n[k + 3], ex = rel ? x + n[k + 4] : n[k + 4], ey = rel ? y + n[k + 5] : n[k + 5]; pushCmd(`C${a1} ${b1} ${a2} ${b2} ${ex} ${ey}`, ex, ey); } break;
        case 'Q': for (let k = 0; k + 3 < n.length; k += 4) { const qx = rel ? x + n[k] : n[k], qy = rel ? y + n[k + 1] : n[k + 1], ex = rel ? x + n[k + 2] : n[k + 2], ey = rel ? y + n[k + 3] : n[k + 3]; pushCmd(`Q${qx} ${qy} ${ex} ${ey}`, ex, ey); } break;
        default: break; // S/T 미사용 — 발생 시 무시(정상 산출엔 없음)
      }
    }
    return out;
  };

  const emitText = (el, cs, r, txt, anchor) => {
    // 연결자 글리프(▶ ► 등)는 폰트에 없을 수 있어(페이퍼로지 등 안 나옴) 삼각형 도형으로 그린다 — 글리프 금지 교훈.
    if (/^[▶►▸‣➤]$/.test(txt)) {
      const g = (parseFloat(cs.fontSize) || 16) * sc * 0.95; // ▶ 글리프 시각크기 보정(0.72=과소, 1.1=과대)
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      slide.addShape('triangle', { x: ix(cx) - g / 2, y: iy(cy) - g / 2, w: g, h: g, rotate: 90, fill: { color: rgb2hex(cs.color) || '888888' } });
      return;
    }
    // flex 중앙정렬 컨테이너(번호 배지 등)의 글자는 세로/가로 가운데로. 아니면 기존(위·textAlign).
    const flexC = !anchor && /flex/.test(cs.display) && cs.alignItems === 'center';
    const align = anchor === 'middle' ? 'center' : anchor === 'end' ? 'right'
      : (flexC && cs.justifyContent === 'center') ? 'center'
      : cs.textAlign === 'center' ? 'center' : cs.textAlign === 'right' ? 'right' : 'left';
    // HTML 텍스트는 fit-content 폭(예: 키워드 73px)이면 PPT 폰트 대체 시 줄바꿈→겹침.
    // 부모 안쪽(우측 패딩까지) 폭으로 넓혀 한 줄을 보장한다. 좌측정렬은 좌측 고정+우측 확장.
    let boxW = r.width;
    // 번호 배지(.cardnum)·고정 라벨 박스(data-nogrow: 헤드 캡슐/탭)는 폭 확장 금지
    //   — 확장+가운데정렬이면 박스가 요소 중심 기준으로 대칭 확장돼 좌측이 부모/슬라이드 밖으로 밀린다.
    const pcsDisplay = el.parentElement ? getComputedStyle(el.parentElement).display : '';
    // 그리드 셀 텍스트(KPI 막대 라벨 등)는 확장 금지 — 부모=행 전체라 텍스트박스가 옆 칸(막대·값)까지
    // 덮어 화면 폭과 달라지던 결함. 화면에서 보이는 셀 폭 그대로 내보낸다(2026-07-28 피드백).
    if (!anchor && el.parentElement && !el.classList.contains('cardnum') && !el.dataset.nogrow
      && !/grid/.test(pcsDisplay)) {
      const pr = el.parentElement.getBoundingClientRect();
      const padR = parseFloat(getComputedStyle(el.parentElement).paddingRight) || 0;
      let rightX = pr.right - padR;
      // 키워드가 번호와 같은 inline 컨테이너에 갇혀 폭이 좁으면 줄바꿈된다(G마켓 등 넓은 폰트) → 카드(celltext) 우측까지 넓힌다.
      const ct = el.closest('.celltext');
      if (ct) rightX = Math.max(rightX, ct.getBoundingClientRect().right - padR);
      // 같은 카드 안 오른쪽 아이콘/사진이 있으면 그 왼쪽까지만 넓힌다(텍스트박스가 미디어를 덮어 겹치던 것 방지).
      const nd = el.closest('[data-node]'), md = nd && nd.querySelector('.cellmedia');
      if (md) { const mr = md.getBoundingClientRect(); if (mr.left > r.left + 4) rightX = Math.min(rightX, mr.left - 6); }
      boxW = Math.max(r.width, rightX - r.left);
    }
    // 가운데 정렬은 요소 중심 고정 대칭 확장 — 우측으로만 넓히면 kwW/descW 축소 시 PPT에서 우측 치우침.
    const boxX = (align === 'center' && boxW > r.width) ? (r.left + r.right) / 2 - boxW / 2 : r.left;
    const rf = resolveFont(cs.fontFamily, cs.fontWeight);
    slide.addText(txt, {
      x: ix(boxX), y: iy(r.top), w: Math.max(boxW * sc, 0.3), h: Math.max(r.height * sc, 0.14),
      margin: 0, valign: (anchor || flexC) ? 'middle' : 'top', wrap: true, fit: 'none', lineSpacingMultiple: 1.15,
      fontFace: rf.face, // 무대 선택 폰트 — 설치명으로 치환(페이퍼로지=굵기별 분리)
      fontSize: pt(cs.fontSize), bold: rf.bold,
      color: rgb2hex(cs.color) || '222222', align,
    });
  };

  // ── native 차트 emit — 그래프 대분류에서 #body를 PPT 삽입-차트로 대체 ──
  const hexOf = (c) => c && c[0] === '#' ? c.slice(1).toUpperCase() : (rgb2hex(c) || '4A86E8');
  const emitChart = (m, rg) => {
    const s0 = m.series[0];
    const data = [{ name: s0.name, labels: m.categories, values: s0.values }];
    const box = { x: +rg.x.toFixed(3), y: +rg.y.toFixed(3), w: +rg.w.toFixed(3), h: +rg.h.toFixed(3) };
    const face = resolveFont(S.font, 400).face;        // 무대 선택 폰트를 차트 요소에도 적용
    // 화면 미니멀에 맞춤: 값(세로)축·격자선 숨김, 항목축 라벨만 유지, 데이터라벨 표시.
    const base = {
      ...box, showTitle: false,
      catAxisLabelColor: '595959', catAxisLabelFontFace: face, catAxisLabelFontSize: 10,
      valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
      dataLabelFontFace: face, dataLabelFontSize: 11, dataLabelColor: '404040',
    };
    if (m.kind === 'pie') {
      const donutStyle = S.donutStyle || 'classic';
      const hole = donutStyle === 'slim' ? Math.max(S.pieDonutSize || 50, 72)
        : donutStyle === 'center' ? Math.max(S.pieDonutSize || 50, 58)
        : (S.pieDonutSize || 50);
      slide.addChart(S.pieDonut ? 'doughnut' : 'pie', data, {
        ...box, showTitle: false, showLegend: true, legendPos: 'r', legendFontFace: face, legendFontSize: 11,
        showPercent: true, showValue: false, dataLabelFontFace: face, dataLabelFontSize: 11, dataLabelColor: 'FFFFFF',
        chartColors: (s0.colors || []).map(hexOf),
        holeSize: S.pieDonut ? Math.round(hole) : 0,
      });
    } else if (m.kind === 'line') {
      // 선·표식·라벨은 line 타입이 담당(area 타입은 선·마커 미표시). 아래 채움은 area 타입을 겹쳐
      // 콤보로 복원(native는 그라데이션 불가 → 단색 반투명 근사). 마커 흰채움은 native 미지원(계열색 고정) → 테두리만.
      const fillHex = hexOf(s0.color);
      const lineOpt = {
        chartColors: [fillHex], showLegend: false, showValue: true, dataLabelPosition: 't',
        lineDataSymbol: (S.lineMarkerType === 'none') ? 'none' : 'circle',
        lineDataSymbolSize: 7, lineDataSymbolLineSize: 2, lineDataSymbolLineColor: fillHex,
        lineSize: Math.round(S.lineStrokeW || 2),
      };
      const charts = [];
      if (S.lineArea) charts.push({ type: 'area', data, options: { chartColors: [fillHex], chartColorsOpacity: [25], showLegend: false, showValue: false } });
      charts.push({ type: 'line', data, options: lineOpt });
      charts.length > 1 ? slide.addChart(charts, base) : slide.addChart('line', data, { ...base, ...lineOpt });
    } else {
      slide.addChart('bar', data, {
        ...base, barDir: m.kind === 'hbar' ? 'bar' : 'col',
        showLegend: false, showValue: true, dataLabelPosition: 'outEnd',
        chartColors: (s0.colors || [s0.color]).map(hexOf),
      });
      if (m.kind !== 'hbar' && S.growthNote) {
        const msg = growthMessage(s0.values);
        if (msg) {
          const col = hexOf(tint(S.accent, -0.08));
          const x1 = box.x + box.w * 0.14, x2 = box.x + box.w * 0.86;
          const y = box.y + box.h * 0.12, tick = box.h * 0.035;
          const ln = { color: col, width: 1.1, beginArrowType: 'none', endArrowType: 'none' };
          slide.addShape('line', { x: x1, y, w: 0, h: tick, line: ln });
          slide.addShape('line', { x: x1, y, w: x2 - x1, h: 0, line: ln });
          slide.addShape('line', { x: x2, y, w: 0, h: tick, line: ln });
          slide.addText(msg, {
            x: box.x + box.w * 0.26, y: Math.max(box.y, y - 0.28), w: box.w * 0.48, h: 0.22,
            margin: 0, fontFace: face, fontSize: 10.5, bold: true,
            color: col, align: 'center', fit: 'shrink',
          });
        }
      }
    }
  };

  // ── native 표 emit — 표 대분류에서 #body를 PPT 삽입-표로 대체. 확정 룩(순수 텍스트·세로 괘선
  //    없음·행 아래 옅은 가로선·맨 아래 포인트 굵은선). design-corrections #1.
  const emitTable = (m, rg) => {
    const face = resolveFont(S.font, 400).face;
    const aHex = hexOf(S.accent);
    const lightHex = hexOf(tint(S.accent, 0.9));   // zebra/강조열 옅은 면
    const lightAltHex = hexOf(tint(S.accent, 0.94));
    const lineHex = hexOf(tint(S.accent, 0.72));   // 행 구분선
    const headBd = hexOf(tint(S.accent, 0.4));     // 헤더 하단선
    const headInk = '000000';                      // 표 머리글·항목명(키워드역) 쌩검정 #000 — 화면(table.js) 동기화
    const valInk = hexOf(tint(S.accent, -0.2));
    const none = { type: 'none' };
    const an = m.headers.length - 1;

    const trows = [];
    // 헤더행 — 채움(headerFill) 또는 순수 텍스트+하단선.
    trows.push(m.headers.map((h, c) => ({
      text: h,
      options: {
        align: c === 0 ? 'left' : 'center', valign: 'middle', bold: true, fontFace: face, fontSize: 12,
        color: m.headerFill ? 'FFFFFF' : headInk,
        fill: { color: m.headerFill ? aHex : 'FFFFFF' },
        border: [none, none, { type: 'solid', pt: 1.5, color: m.headerFill ? aHex : headBd }, none],
      },
    })));
    // 데이터행 — 항목명(좌·굵게) + 값(중앙). 맨 아래행만 포인트 굵은선, 강조열/줄무늬는 옅은 면.
    m.rows.forEach((r, i) => {
      const last = i === m.rows.length - 1;
      const zeb = m.zebra && i % 2 === 1;
      const bottom = last ? { type: 'solid', pt: 1.5, color: aHex } : { type: 'solid', pt: 0.75, color: lineHex };
      trows.push(r.map((cell, c) => {
        const emph = c === m.emphCol, first = c === 0, numeric = !first && isNumericString(cell);
        return {
          text: String(cell),
          options: {
            align: first ? 'left' : numeric ? 'right' : 'left', valign: 'middle', bold: first || emph, fontFace: face, fontSize: 13,
            color: first || emph ? headInk : valInk,
            fill: { color: first && m.rowHeaderFill ? (zeb ? lightAltHex : lightHex) : emph || zeb ? lightHex : 'FFFFFF' },
            border: [none, none, bottom, none],
          },
        };
      }));
    });

    const firstW = rg.w * 0.34;
    const colW = [+firstW.toFixed(3), ...Array(an).fill(+((rg.w - firstW) / an).toFixed(3))];
    slide.addTable(trows, {
      x: +rg.x.toFixed(3), y: +rg.y.toFixed(3), w: +rg.w.toFixed(3),
      colW, rowH: +(rg.h / trows.length).toFixed(3), margin: [2, 5, 2, 5],
      border: { type: 'none' }, valign: 'middle', autoPage: false,
    });
  };

  // 그래프/표 구역을 native 차트/표로 채우고, 그 컨테이너 서브트리는 walk에서 스킵(헤더·배경만 트레이싱).
  //   단일 도식 = #body 하나. 멀티 분할(S.split≠off & zGrid) = 각 구역 inner([data-zone-body])마다
  //   그 구역 상태(활성=현재 S, 비활성=cell.content)로 판정·모델·좌표를 뽑아 자기 자리에 emit.
  const nativeSkip = new Set();
  const emitNativeInto = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    const rg = { x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc };
    if (isNativeGraph()) { emitChart(graphModel(), rg); nativeSkip.add(el); }
    else if (isNativeTable()) { emitTable(tableModel(), rg); nativeSkip.add(el); }
  };
  const isMulti = S.split && S.split !== 'off' && S.zGrid;
  if (!isMulti) {
    const bodyEl = document.getElementById('body');
    if (bodyEl) emitNativeInto(bodyEl);
  } else {
    // zGrid 리프 순회(off 제외·sub 재귀). 비활성 구역은 withContext로 그 구역 상태에서 판정·모델링.
    const visitZones = (grid, prefix) => {
      grid.cells.forEach((cell, i) => {
        if (cell.off) return;
        const path = prefix ? `${prefix}.${i}` : String(i);
        if (cell.sub) { visitZones(cell.sub, path); return; }
        // content 없는 칸은 화면도 고스트만 렌더(multi.js renderGrid) — export도 emit 금지.
        //   cell.content||{}로 넘기면 S 스위칭이 안 돼 활성 구역이 그래프일 때 빈 구역마다 유령 차트가 깔린다.
        if (!cell.content) return;
        const innerEl = document.querySelector(`[data-zone-body="${path}"]`);
        if (!innerEl) return;
        // A-2 구역 크기 미달 차단: 화면이 안내 고스트뿐(multi.js) — native emit도 금지(유령 차트 가드).
        //   고스트 자체는 data-ui-layer라 walk에서 자동 제외된다.
        if (innerEl.dataset.zoneBlocked) return;
        const ctx = path === S.activePath ? {} : cell.content;
        withContext(ctx, () => emitNativeInto(innerEl));
      });
    };
    visitZones(S.zGrid, '');
  }

  // 사용자 교체 아이콘(data-usericon) SVG 래스터 작업 — 이미지 로드가 비동기라 walk(동기)에서 좌표만 모으고 뒤에서 일괄 처리.
  const iconRasterTasks = [];
  // D1 사진 자르기 래스터 작업 — 크롭된 사진을 셀 기준으로 캔버스에 그려 PNG로(화면=PPT 동일 크롭). walk에서 수집, 뒤에서 처리.
  const photoCropRasterTasks = [];
  const walk = (el) => {
    if (nativeSkip.has(el)) return;
    if (el.classList?.contains('badge')) return;
    if (el.getAttribute?.('data-ah-glyph')) return; // 화살촉 글리프 도형 skip → 몸통 line의 네이티브 endArrowType이 대체
    if (el.id === 'bizBadge' || el.id === 'bizMini' || el.id === 'iconAlert') return; // 배지·팝업은 산출물 제외
    if (el.dataset?.uiLayer) return; // R4 캔버스 핸들 레이어(UI 전용) — PPT에 미포함
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
    const r = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();

    // §P0 꺾은선 커넥터 — 일반 path/line 처리보다 먼저 가로챈다(조각 분리·custGeom 방지)
    if (el.dataset?.conn === 'branch') { emitBranchConn(el); return; }
    if (el.dataset?.conn === 'z') { emitZConn(el); return; }

    if (el.namespaceURI === SVGNS) {
      // ── SVG 도형 ──
      if (tag === 'circle' || tag === 'ellipse') {
        slide.addShape('ellipse', { x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc, fill: fillOf(cs.fill), line: lineOf(cs.stroke, cs.strokeWidth) });
      } else if (tag === 'rect') {
        const rad = parseFloat(el.getAttribute('rx')) * sc || 0;
        slide.addShape(rad ? 'roundRect' : 'rect', { x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc, rectRadius: Math.min(rad, Math.min(r.width, r.height) * sc / 2), fill: fillOf(cs.fill), line: lineOf(cs.stroke, cs.strokeWidth) });
      } else if (tag === 'line') {
        const x1 = +el.getAttribute('x1'), y1 = +el.getAttribute('y1'), x2 = +el.getAttribute('x2'), y2 = +el.getAttribute('y2');
        const [ax, ay] = svgPt(el, x1, y1), [bx, by] = svgPt(el, x2, y2);
        const opt = { dash: dashFromCs(cs) };
        const ah = el.getAttribute('data-ah');   // arrowLine이 붙인 화살촉 표식 → 네이티브 endArrowType
        if (ah) { const t = AH_MAP[ah] || 'triangle'; if (el.getAttribute('data-ah-end')) opt.end = t; if (el.getAttribute('data-ah-begin')) opt.begin = t; }
        emitLine([ax, ay], [bx, by], lineOf(cs.stroke, cs.strokeWidth || 1), opt);
      } else if (tag === 'polygon' || tag === 'polyline') {
        const pts = (el.getAttribute('points') || '').trim().split(/\s+|,/).map(Number);
        const arr = []; for (let i = 0; i + 1 < pts.length; i += 2) arr.push(svgPt(el, pts[i], pts[i + 1]));
        emitPoly(arr, fillOf(cs.fill), lineOf(cs.stroke, cs.strokeWidth), tag === 'polygon');
      } else if (tag === 'path') {
        const d = el.getAttribute('d') || '';
        if (/[csqtaCSQTA]/.test(d)) {
          // 곡선 포함(도넛 조각·게이지 호·스파크 등) → 경로를 샘플링해 다각형 custGeom으로.
          // bbox 사각형 근사(구버전)는 도넛이 네모로 깨졌다 — 샘플 다각형은 시각적으로 곡선과 동일.
          // ★명령(A/C/Q) 단위로 샘플: 꼭짓점(명령 끝점)은 d의 정확한 좌표를 그대로 쓴다.
          //   경로 전체 균일 샘플은 모서리를 최대 반 스텝 잘라먹어 인접 조각 사이가 벌어졌다(도넛 이음 갭 실측 1.6px).
          const fill = fillOf(cs.fill), ln = lineOf(cs.stroke, cs.strokeWidth);
          const strokeOnly = !hasInk(cs.fill) && hasInk(cs.stroke);
          for (const subD of d.split(/(?=[Mm])/).filter(s => s.trim())) {
            const ptsUser = sampleCurvedSub(subD, el.parentNode);
            if (ptsUser.length < 2) continue;
            const pts = ptsUser.map(([ux, uy]) => svgPt(el, ux, uy)); // 원본 el의 CTM으로 변환
            const closed = /[Zz]\s*$/.test(subD.trim());
            if (strokeOnly) {
              emitPoly(pts, { type: 'none' }, dashFromCs(cs) !== 'solid' ? { ...ln, dashType: dashFromCs(cs) } : ln, closed);
            } else {
              // 인접 면(도넛 조각 등)의 AA 헤어라인 차단 — 같은 색 0.5pt 외곽선으로 반폭 확장.
              const seam = fill.color ? { color: fill.color, width: 0.5 } : { type: 'none' };
              emitPoly(pts, fill, hasInk(cs.stroke) ? ln : seam, true);
            }
          }
        } else {
          const subs = parseSubpaths(d);
          const isLine = !hasInk(cs.fill) && hasInk(cs.stroke); // fill 없고 stroke만 = 선(커넥터·구분자) → 네이티브 line
          if (isLine) {
            const ln = lineOf(cs.stroke, cs.strokeWidth || 1), dash = dashFromCs(cs);
            for (const sp of subs) {
              const P = sp.pts.map(([ux, uy]) => svgPt(el, ux, uy));
              if (P.length === 2) { // 단일 직선 한 획 → PPT 네이티브 line(진짜 직선 도형)
                emitLine(P[0], P[1], ln, { dash });
              } else if (P.length > 2) { // 꺾인 단일 경로(ㄱ자·ㄷ자) → 열린 custGeom 하나 = '꺾여도 하나의 선'(조각 분리 금지)
                const lnW = dash !== 'solid' ? { ...ln, dashType: dash } : ln;
                emitPoly(P, { type: 'none' }, lnW, sp.closed);
              }
            }
          } else { // 면 도형(fill) → custGeom 유지(subpath별 — 서브패스 엉킴 차단)
            for (const sp of subs) emitPoly(sp.pts.map(([ux, uy]) => svgPt(el, ux, uy)), fillOf(cs.fill), lineOf(cs.stroke, cs.strokeWidth), sp.closed);
          }
        }
      } else if (tag === 'text') {
        const txt = el.textContent.trim();
        if (txt) emitText(el, cs, r, txt, cs.textAnchor);
        return; // tspan 자식은 처리 안 함
      }
      [...el.children].forEach(walk);
      return;
    }

    // ── HTML 요소 ──
    // 헤드 액자 — 일반 배경박스 분기(테두리 있는 빈 사각형 = 윤곽선)보다 먼저 가로챈다.
    if (el.dataset && el.dataset.pptShape === 'frame') { emitFrameShape(el, cs, r); return; }
    // 카드 내부 구분선(data-divider): border-top 박스 대신 네이티브 가로 line 하나로.
    if (el.getAttribute && el.getAttribute('data-divider')) {
      const bw = parseFloat(cs.borderTopWidth) || 1;
      const y = iy(r.top + bw / 2);
      const dash = cs.borderTopStyle === 'dashed' ? 'dash' : cs.borderTopStyle === 'dotted' ? 'sysDot' : 'solid';
      emitLine([ix(r.left), y], [ix(r.right), y], lineOf(cs.borderTopColor, cs.borderTopWidth), { dash });
      return;
    }
    // 카드 사이 세로 구분자(data-divider-v): border-left 박스 → 네이티브 세로 line.
    if (el.getAttribute && el.getAttribute('data-divider-v')) {
      const bw = parseFloat(cs.borderLeftWidth) || 1;
      const x = ix(r.left + bw / 2);
      const dash = cs.borderLeftStyle === 'dashed' ? 'dash' : cs.borderLeftStyle === 'dotted' ? 'sysDot' : 'solid';
      emitLine([x, iy(r.top)], [x, iy(r.bottom)], lineOf(cs.borderLeftColor, cs.borderLeftWidth), { dash });
      return;
    }
    // 폰트아이콘(tabler <i class="ti">) — 글리프는 ::before 콘텐츠라 텍스트 노드 순회에서 통누락됐다.
    // PPT엔 tabler 폰트가 없어 텍스트로도 못 보낸다 → 캔버스에 글리프를 그려 투명 PNG로 삽입.
    // 칩 배경(부모 div)은 기존대로 네이티브 도형 → 색은 PPT에서 수정 가능, 글리프만 그림.
    if (tag === 'i' && (el.classList.contains('ti') || /tabler/i.test(cs.fontFamily))) {
      const pc = getComputedStyle(el, '::before');
      const ch = (pc.content || '').replace(/^["']|["']$/g, '');
      if (ch && ch !== 'none' && r.width > 1 && r.height > 1) {
        const px = Math.max(parseFloat(pc.fontSize) || parseFloat(cs.fontSize) || 16, 8);
        const RS = 3; // 3배 래스터(선명도)
        const cvs = document.createElement('canvas');
        cvs.width = Math.ceil(r.width * RS); cvs.height = Math.ceil(r.height * RS);
        const ctx = cvs.getContext('2d');
        ctx.font = `${px * RS}px ${pc.fontFamily || 'tabler-icons'}`;
        ctx.fillStyle = cs.color;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ch, cvs.width / 2, cvs.height / 2);
        slide.addImage({ data: cvs.toDataURL('image/png'), x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc });
      }
      return;
    }
    // 사용자 교체 사진(<img>): src가 dataURL이라 그대로 addImage. 자식 없음 → 바로 반환.
    //   D1 자르기-채우기: img에 transform(scale+translate) 크롭이 걸렸으면 getBoundingClientRect가
    //   확대된 박스를 돌려줘 그대로 addImage하면 셀 밖으로 삐져나온다 → 셀([data-el=photo], overflow:hidden)
    //   기준으로 크롭 결과를 캔버스에 그려(화면과 픽셀 동일) 그 PNG를 셀 크기로 addImage. (raster 태스크로 비동기 처리)
    if (tag === 'img') {
      // 프레임(G1) 있으면 img의 실제 클립 컨테이너 = [data-photo-frame](축소된 보이는 창). 없으면 셀([data-el=photo]).
      //   getBoundingClientRect가 프레임의 실제 화면 rect를 돌려주므로 export 클립 기준이 자동 동기화된다.
      const frameEl = el.closest('[data-photo-frame]');
      const cropEl = frameEl || el.closest('[data-el="photo"]');
      const hasCrop = getComputedStyle(el).transform !== 'none';
      // 프레임만 있고 줌·팬 없는 경우(transform none)도 부분영역 클립은 래스터 경로로 재현해야 화면과 일치.
      if (el.src && cropEl && (hasCrop || frameEl)) {
        const cellR = cropEl.getBoundingClientRect();
        if (cellR.width > 1 && cellR.height > 1) {
          const objFit = /contain/.test(getComputedStyle(el).objectFit) ? 'contain' : 'cover';
          photoCropRasterTasks.push({ src: el.src, transform: getComputedStyle(el).transform, objFit, cellR });
        }
        return;
      }
      if (el.src && r.width > 1 && r.height > 1) {
        slide.addImage({ data: el.src, x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc });
      }
      return;
    }
    // 사용자 교체 아이콘(data-usericon 안 인라인 SVG): SVG→data:URI→Image→canvas(3배)→투명 PNG addImage.
    //   ★blob URL 금지·data:URI 로드(메모리 교훈). 자식 svg는 이 경로가 대체하므로 walk 스킵(중복 방지).
    if (el.getAttribute && el.getAttribute('data-usericon') != null) {
      const svgEl = el.querySelector('svg');
      if (svgEl && r.width > 1 && r.height > 1) {
        iconRasterTasks.push({ svgMarkup: new XMLSerializer().serializeToString(svgEl), color: cs.color, r });
      }
      return; // 자식 svg 순회 안 함
    }
    // 도형+글자 단일 개체(data-shapetext): 기간 구간형 노트 카드 등 — 배경 도형과 텍스트박스를
    // 따로 쪼개지 않고 PPT '도형 안 텍스트' 개체 하나로 내보낸다(2026-07-29 피드백: 개체 하나로 선택·이동).
    if (el.dataset?.shapetext != null && r.width > 1 && r.height > 1) {
      const t = el.querySelector('[data-el]') || el;
      const tcs = getComputedStyle(t);
      const rf = resolveFont(tcs.fontFamily, tcs.fontWeight);
      const stHasBorder = parseFloat(cs.borderTopWidth) > 0 && hasInk(cs.borderTopColor);
      const rad = Math.min(parseFloat(cs.borderTopLeftRadius) * sc || 0, Math.min(r.width, r.height) * sc / 2);
      slide.addText(t.textContent.trim(), {
        shape: rad > 0.005 ? 'roundRect' : 'rect', rectRadius: rad,
        x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc,
        fill: fillOf(cs.backgroundColor),
        line: stHasBorder ? lineOf(cs.borderTopColor, cs.borderTopWidth) : { type: 'none' },
        // pptxgenjs margin 단위=pt. 패딩 0(번호 배지 등 소형 도형)은 0 그대로 — ||6 폴백이면 6pt 여백이
        // 20pt짜리 배지 안 글자를 눌러버린다. 폴백 6은 패딩을 못 읽었을 때만.
        margin: (Number.isFinite(parseFloat(cs.paddingLeft)) ? parseFloat(cs.paddingLeft) : 6) * sc * 72,
        valign: 'middle', align: tcs.textAlign === 'center' ? 'center' : 'left',
        wrap: true, lineSpacingMultiple: 1.15,
        fontFace: rf.face, fontSize: pt(tcs.fontSize), bold: rf.bold,
        color: rgb2hex(tcs.color) || '222222',
      });
      return; // 텍스트까지 도형 하나에 담았다 — 자식 순회 안 함
    }
    const clip = cs.clipPath;
    if (clip && clip.startsWith('polygon')) {        // clip-path 다각형(깔때기·피라미드 등)
      const inner = clip.slice(clip.indexOf('(') + 1, clip.lastIndexOf(')'));
      const pts = inner.split(',').map(s => {
        const [px, py] = s.trim().split(/\s+/);
        const fx = px.endsWith('%') ? r.left + parseFloat(px) / 100 * r.width : r.left + parseFloat(px);
        const fy = py.endsWith('%') ? r.top + parseFloat(py) / 100 * r.height : r.top + parseFloat(py);
        return [ix(fx), iy(fy)];
      });
      emitPoly(pts, fillOf(cs.backgroundColor), { type: 'none' });
    } else {
      // 배경 박스 — 흰색 포함 모든 불투명 배경을 그린다(흰 카드·04의 흰 번호배지가 isPaint=흰색제외로 통째 누락됐던 버그).
      // 단 stage 루트는 슬라이드 면 자체이므로 그리지 않는다(바깥 둥근 판=껍데기 제거. buildStageSVG가 루트를 슬라이드면으로 두는 것과 일관).
      const bgHex = hasInk(cs.backgroundColor) ? rgb2hex(cs.backgroundColor) : null;
      const hasBorder = parseFloat(cs.borderTopWidth) > 0 && hasInk(cs.borderTopColor);
      if ((bgHex || hasBorder) && el !== stage && r.width > 0 && r.height > 0) {
        const cap = Math.min(r.width, r.height) * sc / 2;
        const tlr = Math.min(parseFloat(cs.borderTopLeftRadius) * sc || 0, cap);
        const blr = Math.min(parseFloat(cs.borderBottomLeftRadius) * sc || 0, cap);
        const fill = fillOf(cs.backgroundColor);   // 반투명·color(srgb) 대응은 fillOf 가 담당
        // border-width:0(번호 배지·아이콘/사진 배경 등)엔 선을 그리지 않는다. lineOf가 width 0을 0.75pt로 올려
        // 테두리 없는 배경에 유령 선이 생기던 버그 → hasBorder일 때만 선.
        const line = hasBorder ? lineOf(cs.borderTopColor, cs.borderTopWidth) : { type: 'none' };
        const x = ix(r.left), y = iy(r.top), w = r.width * sc, h = r.height * sc;
        // v10.2 동그라미 칸(circledisc): circleRound에 따라 원(ellipse)↔둥근네모(roundRect)로 분기.
        //   circleRound≈1이면 네이티브 ellipse, 그 미만이면 roundRect(코너반경=단변×circleRound×0.5). 곡선 path 금지 규칙 준수.
        //   그 외 요소: 4모서리 반경이 최소변 절반에 근접(≥48%)하면 원형 배지·칩 → ellipse.
        const rawR = parseFloat(cs.borderTopLeftRadius) || 0;
        const isDisc = el.classList?.contains('circledisc');
        const cRound = isDisc ? Math.max(0, Math.min(1, S.circleRound == null ? 1 : +S.circleRound)) : 1;
        // ellipse 승격은 가로세로가 거의 같은 요소(배지·칩)만. 알약형(pill, border-radius:99px에
        // 한 변이 긴 트랙·바·핸들)은 ellipse로 보내면 렌즈꼴로 뭉개진다 → roundRect(반경=짧은변/2)로
        // 떨어뜨려 "두꺼운 직선 + 양끝 둥근 끝단"을 재현한다(기간 구간형 export 뭉개짐 수정).
        const aspect = Math.min(r.width, r.height) > 0
          ? Math.max(r.width, r.height) / Math.min(r.width, r.height) : 1;
        const isEllipse = (isDisc && cRound >= 0.98)
          || (!isDisc && rawR > 0 && rawR >= Math.min(r.width, r.height) * 0.48 && aspect <= 1.25);
        if (isEllipse) {
          slide.addShape('ellipse', { x, y, w, h, fill, line });
        } else if (isDisc) {
          // circleRound<1: 네이티브 roundRect(코너반경=단변×circleRound×0.5). rectRadius 0이면 각(rect).
          const rr = Math.min(w, h) * cRound * 0.5;
          slide.addShape(rr > 0.005 ? 'roundRect' : 'rect', { x, y, w, h, rectRadius: rr, fill, line });
        } else {
        // rectRadius:0은 pptxgenjs가 falsy로 무시해 roundRect 프리셋 기본둥글기(~16.7%)가 적용된다
        // → 각(0)일 땐 rect로 분기(카드·하단 액센트바가 지혼자 둥글어지던 버그).
        const rnd = tlr > 0.005 || blr > 0.005;
        slide.addShape(rnd ? 'roundRect' : 'rect', { x, y, w, h, rectRadius: Math.max(tlr, blr), fill, line });
        // 상단만 둥근 띠(헤더블록): roundRect 위에 하단 절반을 같은색 rect로 덮어 상단2둥근 재현(카드 모서리와 딱 맞춤).
        if (rnd && blr < 0.005 && bgHex) slide.addShape('rect', { x, y: y + h / 2, w, h: h / 2, fill });
        // 하단만 둥근 탭(헤드 번호 탭): 같은 방식으로 상단 절반을 덮어 하단2둥근 재현.
        else if (rnd && tlr < 0.005 && bgHex) slide.addShape('rect', { x, y, w, h: h / 2, fill });
        }
      }
    }
    // 불릿 본문(ul.desc): li를 개별 박스로 쪼개지 말고 한 텍스트박스 + PPT 네이티브 글머리(• U+2022)로.
    if (tag === 'ul' && el.classList.contains('desc')) {
      const lis = [...el.children].filter(c => c.tagName === 'LI' && c.textContent.trim());
      if (lis.length) {
        const pr = el.parentElement ? el.parentElement.getBoundingClientRect() : r;
        const padR = el.parentElement ? (parseFloat(getComputedStyle(el.parentElement).paddingRight) || 0) : 0;
        let rightX = pr.right - padR;
        const nd = el.closest('[data-node]'), md = nd && nd.querySelector('.cellmedia');
        if (md) { const mr = md.getBoundingClientRect(); if (mr.left > r.left + 4) rightX = Math.min(rightX, mr.left - 6); }
        const rf = resolveFont(cs.fontFamily, cs.fontWeight);
        const addBulletBox = (group, left, top, width, height) => {
          const items = group.map(li => ({ text: li.textContent.trim(), options: { bullet: { code: '2022', indent: 10 }, breakLine: true } }));
          slide.addText(items, {
            x: ix(left), y: iy(top), w: Math.max(width * sc, 0.3), h: Math.max(height * sc, 0.14),
            margin: 0, valign: 'top', wrap: true, fit: 'resize', lineSpacingMultiple: 1.4,
            fontFace: rf.face, fontSize: pt(cs.fontSize), bold: rf.bold,
            color: rgb2hex(cs.color) || '222222', align: 'left',
          });
        };

        // CSS 다열 말머리는 열별 네이티브 텍스트박스로 내보내야 PPT에서도 다시 세로 1열로 풀리지 않는다.
        const requestedCols = Math.max(1, +el.dataset.bulletColumns || 1);
        if (requestedCols > 1) {
          const groups = [];
          for (const li of lis) {
            const lr = li.getBoundingClientRect();
            let group = groups.find(g => Math.abs(g.left - lr.left) < 3);
            if (!group) { group = { left: lr.left, right: lr.right, top: lr.top, bottom: lr.bottom, lis: [] }; groups.push(group); }
            group.right = Math.max(group.right, lr.right);
            group.top = Math.min(group.top, lr.top);
            group.bottom = Math.max(group.bottom, lr.bottom);
            group.lis.push(li);
          }
          groups.sort((a, b) => a.left - b.left);
          for (let gi = 0; gi < groups.length; gi++) {
            const g = groups[gi];
            const nextLeft = groups[gi + 1]?.left ?? rightX;
            const width = Math.max(g.right - g.left, nextLeft - g.left - 4);
            addBulletBox(g.lis, g.left, g.top, width, Math.max(r.bottom - g.top, g.bottom - g.top));
          }
        } else {
          const boxW = Math.max(r.width, rightX - r.left);
          addBulletBox(lis, r.left, r.top, boxW, r.height);
        }
      }
      return; // li 개별 walk 스킵 → 쪼개짐 방지
    }
    const txt = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (txt) emitText(el, cs, r, txt, null);

    [...el.children].forEach(walk);
  };
  walk(stage);

  // 사용자 교체 아이콘 SVG 래스터 — data:URI로 로드해 canvas(3배) 투명 PNG로 addImage(blob URL 금지).
  //   currentColor 아이콘은 로드 전 svg 루트에 color/fill을 주입해 색을 고정한다(SVG는 CSS color 상속 불가).
  await Promise.all(iconRasterTasks.map(({ svgMarkup, color, r }) => new Promise((res) => {
    let markup = svgMarkup;
    // <svg ...> 여는 태그에 color·fill 강제 주입 → 내부 currentColor가 이 색으로 렌더.
    markup = markup.replace(/<svg\b/i, `<svg color="${color}" fill="${color}" style="color:${color}"`);
    const data = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    const im = new Image();
    im.onload = () => {
      try {
        const RS = 3;
        const cvs = document.createElement('canvas');
        cvs.width = Math.ceil(r.width * RS); cvs.height = Math.ceil(r.height * RS);
        const ctx = cvs.getContext('2d');
        ctx.drawImage(im, 0, 0, cvs.width, cvs.height);
        slide.addImage({ data: cvs.toDataURL('image/png'), x: ix(r.left), y: iy(r.top), w: r.width * sc, h: r.height * sc });
      } catch { /* 래스터 실패 시 스킵 */ }
      res();
    };
    im.onerror = () => res();
    im.src = data;
  })));

  // D1 사진 자르기 래스터 — 셀(W×H)을 캔버스로 두고 CSS와 동일한 파이프라인을 재현: object-fit(cover/contain)로
  //   원본을 셀에 배치 → transform:scale(s)translate(Tpx) 를 center 기준으로 적용 → 캔버스가 셀 밖을 클립.
  //   화면 img의 computed transform matrix(a,b,c,d,e,f)에서 s=a, 셀-로컬 translate Tpx=(e/a,f/a) 추출(원저작 scale(s)translate(t)=[s,0,0,s,s·tx,s·ty]).
  await Promise.all(photoCropRasterTasks.map(({ src, transform, objFit, cellR }) => new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      try {
        const RS = 2; // 2배 래스터(선명도)
        const W = cellR.width, H = cellR.height;
        const cvs = document.createElement('canvas');
        cvs.width = Math.ceil(W * RS); cvs.height = Math.ceil(H * RS);
        const ctx = cvs.getContext('2d');
        ctx.scale(RS, RS);
        // transform 파싱 — matrix[a,b,c,d,e,f]. 비등방 scale(sx,sy)translate(tx,ty)=[sx,0,0,sy,sx·tx,sy·ty].
        //   sx=a, sy=d, tx=e/sx, ty=f/sy. transform none(프레임만)이면 항등(1,1,0,0).
        const m = (transform.match(/matrix\(([^)]+)\)/) || [])[1];
        let sx = 1, sy = 1, tx = 0, ty = 0;
        if (m) { const n = m.split(',').map(parseFloat); sx = n[0] || 1; sy = n[3] || 1; tx = (n[4] || 0) / sx; ty = (n[5] || 0) / sy; }
        // CSS transform: center 기준 scale(sx,sy) 후 translate(Tpx). 캔버스도 동일 순서로.
        ctx.translate(W / 2, H / 2);
        ctx.scale(sx, sy);
        ctx.translate(tx, ty);
        ctx.translate(-W / 2, -H / 2);
        // object-fit 배치: cover=max배율·중앙크롭, contain=min배율·중앙레터박스.
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const f = objFit === 'contain' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
        const dw = iw * f, dh = ih * f;
        ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
        slide.addImage({ data: cvs.toDataURL('image/png'), x: ix(cellR.left), y: iy(cellR.top), w: W * sc, h: H * sc });
      } catch (e) { warns.push('photocrop:' + (e && e.message)); }
      res();
    };
    im.onerror = () => res();
    im.src = src;
  })));

  if (warns.length) console.warn('[pptx] 근사 처리:', warns.length, warns.slice(0, 5));
}

// 기존 단일 export — create/emit/finalize를 순서로 부르는 래퍼. 단일 export 동작 바이트 동일(회귀 0).
export async function buildPptx() {
  const pptx = createPptxDocument();
  await emitStageToSlide(pptx);
  return finalizePptx(pptx);
}

// ── R3 다장 emit — 장별 상태 스냅샷 배열을 한 PPTX 문서에 순차 emit(1장 파일 사후 병합 아님) ──
// states: [{ state: <S 직렬화 스냅샷 — {v,s} 자동저장 래퍼 또는 raw S 객체>,
//            head?: {title, sub, index, alt} }, ...]
// 동작: ①현재 S·무대 제목/부연 보관 → 원소마다 ②스냅샷을 S에 적용(applySnap 미러 — 아래 근거) ③head 제목·부연 반영
//   ④동기 렌더 후 emitStageToSlide ⑤전부 끝나면 원래 S·제목/부연 복원·재렌더.
// 적용 함수 선택(근거): state.js의 공개 복원 경로 restoreSaved는 set()→pushUndo를 거쳐 매 장 중간상태가
//   사용자 undo 스택에 쌓인다(N장이면 N건 오염). 대신 undo 적용부 applySnap의 스냅샷 스왑 패턴(키 삭제+Object.assign
//   +notify)을 미러링해 undo 오염 없이 적용한다. 본체(state.js) 수정 없음. 레거시 마이그레이션(SWOT/cycle)은
//   deck 스냅샷이 라이브 앱 산출이라 불필요하므로 생략.
// 실패한 장은 건너뛰고 결과에 담는다. 반환: { ok, emitted, failed:[{index, error}], blob }.
export async function buildDeckPptx(states = [], opts = {}) {
  const stage = document.getElementById('stage');
  const titleEl = stage.querySelector('.head .title');
  const subEl = stage.querySelector('.head .sub');
  const indexEl = stage.querySelector('.head .head-index-num');
  const altEl = stage.querySelector('.head .head-tab-alt');

  // 원래 상태·DOM 제목 보관(제목/부연은 DOM에 살아 S 복원만으론 안 돌아옴 → 별도 원복).
  const origSnap = JSON.stringify(S);
  const origTitle = titleEl ? titleEl.textContent : null;
  const origSub = subEl ? subEl.textContent : null;
  const origIndex = indexEl ? indexEl.textContent : null;
  const origAlt = altEl ? altEl.textContent : null;

  // {v,s} 자동저장 래퍼 / {s} / raw S 객체 모두 수용 → raw S-유사 객체로 정규화.
  const normalize = (state) => (state && typeof state === 'object')
    ? (state.s && typeof state.s === 'object' ? state.s : state) : {};
  // applySnap 미러 — S에 없는 키는 지우고, 스냅샷을 덮어쓴 뒤 동기 통지(subscribe(renderAll)).
  const applySnapshot = (state, forcedRatio) => {
    const o = normalize(state);
    for (const k of Object.keys(S)) if (!(k in o)) delete S[k];
    Object.assign(S, o);
    if (forcedRatio) S.ratio = forcedRatio;
    notify();
  };

  // PowerPoint 문서 하나는 모든 장이 같은 판형이어야 한다. 첫 장 판형을 덱 전체에 적용한다.
  const deckRatio = normalize(states[0]?.state).ratio === 'r43' ? 'r43' : 'r169';
  const pptx = createPptxDocument(deckRatio);
  const failed = [];
  let emitted = 0;
  for (let i = 0; i < states.length; i++) {
    const entry = states[i] || {};
    try {
      applySnapshot(entry.state, deckRatio); // ② 스냅샷 적용 → ④ 동기 렌더
      if (entry.head) {                  // ③ 제목·부연 반영(렌더 후라 syncTitle이 덮지 않음)
        if (titleEl && entry.head.title != null) titleEl.textContent = entry.head.title;
        if (subEl && entry.head.sub != null) subEl.textContent = entry.head.sub;
        if (indexEl && entry.head.index != null) indexEl.textContent = entry.head.index;
        if (altEl && entry.head.alt != null) altEl.textContent = entry.head.alt;
      }
      await emitStageToSlide(pptx);      // 재렌더는 동기(notify→renderAll) — 별도 대기 불필요
      emitted++;
    } catch (e) {
      failed.push({ index: i, error: (e && e.message) || String(e) });
    }
  }

  // ⑤ 원래 S·제목/부연 복원 후 재렌더.
  applySnapshot(origSnap ? JSON.parse(origSnap) : {});
  if (titleEl && origTitle != null) titleEl.textContent = origTitle;
  if (subEl && origSub != null) subEl.textContent = origSub;
  if (indexEl && origIndex != null) indexEl.textContent = origIndex;
  if (altEl && origAlt != null) altEl.textContent = origAlt;

  const blob = await finalizePptx(pptx);
  return { ok: failed.length === 0, emitted, failed, blob };
}

// ── 토스트 — 하단 중앙 안내(내보내기·복사 공용). 2초 뒤 자동 소멸. 스타일=.shtoast(style.css).
let _toast = null, _toastT = 0;
export function showToast(msg) {
  if (!_toast) { _toast = document.createElement('div'); _toast.className = 'shtoast'; document.body.appendChild(_toast); }
  _toast.textContent = msg;
  requestAnimationFrame(() => _toast.classList.add('on'));
  clearTimeout(_toastT);
  _toastT = setTimeout(() => _toast.classList.remove('on'), 2000);
}

// 선택 폰트가 설치형(지마켓산스·페이퍼로지)이면 PPT 완료 토스트에 폰트 설치 안내 한 줄.
function fontNotice() {
  const first = (S.font || '').split(',')[0].replace(/["']/g, '').trim();
  if (/Gmarket/i.test(first)) return ' — 이 PPT는 지마켓산스 폰트가 설치돼 있어야 예쁘게 보여요';
  if (/Paperlogy/i.test(first)) return ' — 이 PPT는 페이퍼로지 폰트가 설치돼 있어야 예쁘게 보여요';
  return '';
}

// 버튼을 진행 상태(스피너+라벨)로 바꾸고, 원복 함수를 돌려준다.
function btnBusy(id, label) {
  const btn = document.getElementById(id);
  if (!btn) return () => {};
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<i class="ti ti-loader-2 shspin"></i>${label}`;
  return () => { btn.disabled = false; btn.innerHTML = orig; };
}

// blob → 파일 저장(다운로드 앵커 공용)
function saveBlob(blob, ext) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const ts = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  a.href = url;
  a.download = `slidehunter-${ts}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadPptx() {
  const done = btnBusy('btnDownloadPptx', '생성 중…');
  try {
    const blob = await buildPptx();
    saveBlob(blob, 'pptx');
    showToast('PPT 저장 완료' + fontNotice());
  } catch (e) {
    console.error('[pptx] 생성 실패:', e);
    showToast('PPT 생성에 실패했어요 — 잠시 후 다시 시도해주세요');
  } finally {
    done();
  }
}

// 여러 장을 한 파일로 저장. 장별 실패는 건너뛰고 성공한 장은 그대로 내려받는다.
export async function downloadDeckPptx(entries = []) {
  const done = btnBusy('btnDownloadPptx', `${entries.length}장 생성 중…`);
  try {
    const result = await buildDeckPptx(entries);
    if (!result.emitted) throw new Error('내보낼 슬라이드가 없습니다.');
    saveBlob(result.blob, 'pptx');
    const skipped = result.failed.length ? ` · ${result.failed.length}장 제외` : '';
    showToast(`${result.emitted}장 PPT 저장 완료${skipped}` + fontNotice());
    return result;
  } catch (e) {
    console.error('[pptx] 다중 슬라이드 생성 실패:', e);
    showToast('PPT 생성에 실패했어요 — 잠시 후 다시 시도해주세요');
    return null;
  } finally {
    done();
  }
}

// ── 래스터용 폰트 CSS — @font-face의 폰트 파일을 data: URL로 인라인한 self-contained CSS.
// SVG를 <img>로 로드하는 격리 문서는 외부 fetch가 막혀 @import가 무용지물이고(폰트 전부 폴백),
// 외부 참조 선언만으로도 Chrome이 canvas를 오염(taint) 처리해 toBlob이 SecurityError로 죽는다
// → 페이지가 실제 로드한 폰트 파일만 골라 data:로 전부 인라인한다(외부 참조 0 = 오염 없음).
let _rasterCss = null; // 성공 시 캐시(1회만 빌드) — 실패는 캐시 안 함(다음 클릭 때 재시도)
export async function rasterFontCss() {
  if (_rasterCss !== null) return _rasterCss;
  try {
    // a. 페이지가 실제 로드한 폰트 파일 URL — CDN CSS(unicode-range 서브셋 수백 블록)를 전부
    //    인라인하면 수십MB라, 화면이 실제 쓴 서브셋만 유지하기 위한 기준.
    const loaded = new Set(performance.getEntriesByType('resource')
      .map(e => e.name).filter(u => /\.(woff2?|ttf|otf)(\?|$)/i.test(u)));
    // b. @font-face 블록 수집 — ① CDN CSS 3종 fetch(모두 CORS 허용) ② 같은 출처 시트(로컬 /폰트/*)
    const faces = []; // { css, base: url() 상대경로 기준 }
    await Promise.all(FONT_CSS_URLS.map(async (u) => {
      try {
        const t = await (await fetch(u)).text();
        for (const m of t.match(/@font-face\s*{[^}]*}/g) || []) faces.push({ css: m, base: u });
      } catch (e) { /* CDN 실패 → 해당 폰트만 폴백 */ }
    }));
    for (const sh of document.styleSheets) {
      try {
        for (const rule of sh.cssRules) {
          if (rule instanceof CSSFontFaceRule) faces.push({ css: rule.cssText, base: sh.href || location.href });
        }
      } catch (e) { /* cross-origin 시트는 cssRules 접근이 throw → 스킵(CDN은 위 fetch가 담당) */ }
    }
    // c~d. 로드된 파일을 쓰는 블록만 유지, url(...)을 fetch→data:로 치환(HTTP 캐시 히트라 빠름)
    const toDataURL = (blob) => new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(blob);
    });
    const out = [];
    for (const f of faces) {
      try {
        const urls = [...f.css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(m => m[2]).filter(u => !/^data:/.test(u));
        if (!urls.length) { out.push(f.css); continue; }        // url() 없음(local()만) → 외부 참조 없어 그대로
        const abs = urls.map(u => { try { return new URL(u, f.base).href; } catch (e) { return null; } }).filter(Boolean);
        // 아이콘 폰트(tabler)는 글리프 담당이라 로드 기록이 없어도(성능 버퍼 유실 대비) 반드시 포함.
        const pick = abs.find(u => loaded.has(u)) || (/tabler/i.test(f.css) ? abs[0] : null);
        if (!pick) continue;                                    // 화면이 안 쓴 서브셋 → 버림
        const data = await toDataURL(await (await fetch(pick)).blob());
        out.push(f.css.replace(/src\s*:[^;}]*/i, `src:url(${data})`));
      } catch (e) { /* 블록 하나 실패 → 그 폰트만 폴백, 나머지 계속 */ }
    }
    _rasterCss = out.join('\n');
    return _rasterCss;
  } catch (e) {
    console.warn('[copy] 폰트 인라인 실패 — 폴백 폰트로 진행:', e);
    return ''; // 폰트 폴백은 감수, taint 없이 PNG는 항상 나오게
  }
}

// ── 이미지 클립보드 복사 — 무대를 PNG로 렌더해 클립보드에. PPT에 Ctrl+V로 바로 붙는 용도.
// SVG 다운로드 경로(buildStageSVG)를 재사용하되 폰트는 rasterFontCss()의 data: 인라인 CSS로
// (외부 @import는 canvas 오염 + 격리 문서에서 로드 불가). Image→canvas(2배 해상도) 래스터화.
// 투명 PNG는 PPT에서 사고나므로 배경은 흰색으로 채운다.
async function stageToPngBlob() {
  await document.fonts.ready;                     // 폰트 미로드 상태로 그리면 글자가 깨진다 → 로드 대기
  const stage = document.getElementById('stage');
  const r = stage.getBoundingClientRect();
  const W = Math.round(r.width), H = Math.round(r.height);
  const svg = buildStageSVG(await rasterFontCss());
  // blob: URL은 Chrome이 foreignObject SVG를 내용 불문 canvas 오염 처리(toBlob=SecurityError)
  // → data: URI로 로드해야 clean (실측: blob=TAINT / data=CLEAN).
  const img = await new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('SVG 이미지 로드 실패'));
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const cv = document.createElement('canvas');
  cv.width = W * 2; cv.height = H * 2;            // 2배 해상도(선명도)
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('PNG 변환 실패')), 'image/png'));
}

export async function copyStageImage() {
  const done = btnBusy('btnCopyImg', '복사 중…');
  try {
    const blob = await stageToPngBlob();
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast('이미지를 복사했어요 — PPT에 Ctrl+V로 붙여넣으세요');
        return;
      } catch (e) { /* 권한 거부 등 → PNG 저장 폴백 */ }
    }
    saveBlob(blob, 'png');
    showToast('복사가 지원되지 않는 브라우저예요 — PNG로 저장할게요');
  } catch (e) {
    if (e && e.name === 'SecurityError') {
      // 캔버스 오염(taint) — 이 브라우저에선 PNG 추출이 원천 불가 → SVG 파일로 폴백.
      console.warn('[copy] 캔버스 오염 — SVG 저장 폴백:', e);
      downloadStageSVG();
      showToast('이 브라우저는 이미지 복사를 지원하지 않아요 — SVG 파일로 저장했어요. PPT에 끌어넣으면 됩니다');
    } else {
      console.error('[copy] 이미지 생성 실패:', e);
      showToast('이미지 생성에 실패했어요 — 잠시 후 다시 시도해주세요');
    }
  } finally {
    done();
  }
}

export function downloadStageSVG() {
  const svg = buildStageSVG();
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const ts = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  a.href = url;
  a.download = `slidehunter-${ts}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
