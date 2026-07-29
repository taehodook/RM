// svg.js — SVG 프리미티브 (순수 함수, state 미참조). 좌표형 형태가 공유한다.
// 전부 SVG 조각 문자열을 반환(innerHTML 주입). 색은 호출부에서 인자로 전달.
// 텍스트가 들어가는 노드는 draw가 fo()+card()를 조합한다(svg.js는 card를 모름 → 결합 차단, 원칙①).

const D2R = Math.PI / 180;

// 선 스타일 → stroke-dasharray 속성 문자열. solid=''. 두께에 비례한 패턴(PPT 점선 느낌).
export function dashAttr(style, width = 1.5) {
  if (style === 'dash') return ` stroke-dasharray="${(width * 3.2).toFixed(1)} ${(width * 2.2).toFixed(1)}"`;
  if (style === 'dot') return ` stroke-dasharray="0.1 ${(width * 2.4).toFixed(1)}" stroke-linecap="round"`;
  return '';
}

// 루트 svg 래퍼. viewBox 0 0 w h, 컨테이너 100% 반응형.
export function svg(w, h, inner, extra = '', par = 'xMidYMid meet') {
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="${par}" style="display:block;${extra}">${inner}</svg>`;
}

// foreignObject — SVG 좌표 위에 HTML(card 등)을 올린다. 영역 크기를 그대로 cellW/cellH로 쓰면 card 폰트 자동크기가 맞는다.
export function fo(x, y, w, h, html) {
  return `<foreignObject x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%">${html}</div></foreignObject>`;
}

// 화살촉 3종(합의): tri=정삼각 채움(기본) / open=선 V / block은 arrowLine이 통짜로 처리.
// 끝점(x,y)·진행각(ang) 기준 뒤쪽으로 촉을 그린다.
// mark=true면 data-ah-glyph 표식 — export가 이 촉 도형을 skip하고 몸통 line의 네이티브 화살촉(endArrowType)으로 대체.
// ※ tick(반쪽 갈고리)은 2026-07-02 구현했다가 사용자 기각("구려") — 재발의 금지.
export function arrowHead(x, y, ang, { style = 'tri', color = '#000', width = 2, mark = false } = {}) {
  const hl = 6 + width * 1.7, hw = 3 + width * 1.0;            // 촉 길이·반폭
  const px = Math.sin(ang), py = -Math.cos(ang);              // 진행 수직 단위
  const back = o => [x - hl * Math.cos(ang) + o * px, y - hl * Math.sin(ang) + o * py];
  const [lx, ly] = back(hw), [rx, ry] = back(-hw);
  const m = mark ? ' data-ah-glyph="1"' : '';
  if (style === 'open') {
    return `<path${m} d="M${lx.toFixed(1)} ${ly.toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)} L${rx.toFixed(1)} ${ry.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<path${m} d="M${lx.toFixed(1)} ${ly.toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)} L${rx.toFixed(1)} ${ry.toFixed(1)} Z" fill="${color}"/>`;
}

// PPT 블록 화살표: 두꺼운 막대 몸통 + 넓은 삼각 촉(통짜 폴리곤).
function blockArrow(x1, y1, x2, y2, { color = '#000', width = 2 } = {}) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const bw = width * 0.95, hl = width * 3.4 + 5, hw = width * 2.3 + 3;
  const px = Math.sin(ang), py = -Math.cos(ang);
  const nx = x2 - hl * Math.cos(ang), ny = y2 - hl * Math.sin(ang);
  const pt = (bx, by, o) => `${(bx + o * px).toFixed(1)},${(by + o * py).toFixed(1)}`;
  return `<polygon points="${pt(x1, y1, bw)} ${pt(nx, ny, bw)} ${pt(nx, ny, hw)} ${x2.toFixed(1)},${y2.toFixed(1)} ${pt(nx, ny, -hw)} ${pt(nx, ny, -bw)} ${pt(x1, y1, -bw)}" fill="${color}"/>`;
}

// 직선 화살표. headStyle: tri | open | block. block은 통짜 폴리곤(몸통+촉).
export function arrowLine(x1, y1, x2, y2, { color = '#000', width = 2, head = true, dash = 'solid', headStyle = 'tri' } = {}) {
  if (head && headStyle === 'block' && dash === 'solid') return blockArrow(x1, y1, x2, y2, { color, width });
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ah = head ? ` data-ah="${headStyle}" data-ah-end="1"` : '';   // export가 몸통 line에 네이티브 화살촉(endArrowType) 부여
  let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${dashAttr(dash, width)}${ah}/>`;
  if (head) s += arrowHead(x2, y2, ang, { style: headStyle, color, width, mark: true });
  return s;
}

// 곡선 화살표(2차 베지어). curve=휨 정도. 블록 촉은 곡선엔 부적합 → tri로 폴백.
export function arrowCurve(x1, y1, x2, y2, { color = '#000', width = 2, curve = 0.3, head = true, dash = 'solid', headStyle = 'tri' } = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * curve, cy = my + dx * curve;
  let s = `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}"${dashAttr(dash, width)}/>`;
  if (head) s += arrowHead(x2, y2, Math.atan2(y2 - cy, x2 - cx), { style: headStyle === 'open' ? 'open' : 'tri', color, width });
  return s;
}

// 원호 화살표(순환 전용): 두 노드 중심을 잇는 큰 원 둘레를 따라 흐르는 호 + 끝 촉.
// cx,cy=노드 배치 원 중심, R=배치 반지름, a0→a1(deg) 진행. nodeR=노드 반지름(호를 노드 경계에서 시작/끝).
export function arcArrow(cx, cy, R, a0, a1, nodeR, { color = '#000', width = 2, head = true, dash = 'solid', headStyle = 'tri' } = {}) {
  const da = (nodeR / R) / D2R * 1.08;                         // 노드 반지름만큼 각도 여백(겹침 방지)
  const s0 = a0 + da, s1 = a1 - da;
  const p = a => [cx + R * Math.cos(a * D2R), cy + R * Math.sin(a * D2R)];
  const [x0, y0] = p(s0), [x1, y1] = p(s1);
  // 시계방향(sweep=1) 진행각으로 정규화 — 닫는 호(a1이 음수각)에서 large-arc 오판 방지
  let delta = (s1 - s0) % 360; if (delta < 0) delta += 360;
  const large = delta > 180 ? 1 : 0;
  let out = `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${R.toFixed(1)} ${R.toFixed(1)} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${width}"${dashAttr(dash, width)}/>`;
  if (head) {
    const tang = (s1 + 90) * D2R;                              // 호 접선 방향(시계방향 진행)
    out += arrowHead(x1, y1, tang, { style: headStyle === 'open' ? 'open' : 'tri', color, width });
  }
  return out;
}

// 갈매기(▶). dir: right|left|up|down
export function chevron(x, y, size, { color = '#000', dir = 'right' } = {}) {
  const r = { right: 0, down: 90, left: 180, up: 270 }[dir] || 0;
  return `<g transform="translate(${x} ${y}) rotate(${r})"><polygon points="${-size * 0.4},${-size * 0.6} ${size * 0.5},0 ${-size * 0.4},${size * 0.6}" fill="${color}"/></g>`;
}

// 폴리라인 경로 + 끝 화살촉(지그재그·뱀형)
export function arrowPath(points, { color = '#000', width = 2, head = true } = {}) {
  const d = points.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
  let s = `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
  if (head && points.length >= 2) {
    const [px, py] = points[points.length - 2], [x2, y2] = points[points.length - 1];
    const ang = Math.atan2(y2 - py, x2 - px), hl = 7 + width;
    s += `<path d="M${x2} ${y2} L${x2 - hl * Math.cos(ang - 0.42)} ${y2 - hl * Math.sin(ang - 0.42)} M${x2} ${y2} L${x2 - hl * Math.cos(ang + 0.42)} ${y2 - hl * Math.sin(ang + 0.42)}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
  }
  return s;
}

// 극좌표 점 N개 등각 배치. start=-90(12시) 기준 시계방향.
export function polarLayout(cx, cy, r, n, start = -90) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const deg = start + i / n * 360, a = deg * D2R;
    out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), angle: deg });
  }
  return out;
}

// 도넛 세그먼트(채운 부채꼴 띠). a0,a1 = deg, -90(12시) 기준 시계방향 누적 권장.
export function ringSeg(cx, cy, rOuter, rInner, a0, a1, fill) {
  const p = (r, a) => [cx + r * Math.cos(a * D2R), cy + r * Math.sin(a * D2R)];
  const large = Math.abs(a1 - a0) % 360 > 180 ? 1 : 0;
  const [ox0, oy0] = p(rOuter, a0), [ox1, oy1] = p(rOuter, a1);
  const [ix1, iy1] = p(rInner, a1), [ix0, iy0] = p(rInner, a0);
  return `<path d="M${ox0} ${oy0} A${rOuter} ${rOuter} 0 ${large} 1 ${ox1} ${oy1} L${ix1} ${iy1} A${rInner} ${rInner} 0 ${large} 0 ${ix0} ${iy0} Z" fill="${fill}"/>`;
}

// 열린 호(순환 화살표 링 등).
export function arc(cx, cy, r, a0, a1, { color = '#000', width = 3 } = {}) {
  const p = a => [cx + r * Math.cos(a * D2R), cy + r * Math.sin(a * D2R)];
  const large = Math.abs(a1 - a0) % 360 > 180 ? 1 : 0;
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `<path d="M${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
}

// 노드 원 + 중앙 라벨(짧은 텍스트). 긴 텍스트는 fo()+card(compact)를 쓸 것.
export function node(cx, cy, r, { fill = '#fff', stroke = '#000', strokeW = 2, label = '', labelColor = '#333', fontSize = 12 } = {}) {
  const t = label ? `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" font-weight="700" fill="${labelColor}">${label}</text>` : '';
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>${t}`;
}

// 둥근 막대
export function bar(x, y, w, h, { fill = '#000', r = 4 } = {}) {
  return `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${r}" fill="${fill}"/>`;
}

// 상단만 둥근 막대 (하단 직각 — 축에서 솟음). r=머리 반경.
export function topBar(x, y, w, h, r, fill) {
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  const X = x.toFixed(1), Y = y.toFixed(1), R = r.toFixed(1);
  const X2 = (x + w).toFixed(1), XR = (x + r).toFixed(1), X2R = (x + w - r).toFixed(1);
  const YR = (y + r).toFixed(1), YB = (y + h).toFixed(1);
  return `<path d="M${X} ${YB} L${X} ${YR} Q${X} ${Y} ${XR} ${Y} L${X2R} ${Y} Q${X2} ${Y} ${X2} ${YR} L${X2} ${YB} Z" fill="${fill}"/>`;
}

// 사다리꼴(피라미드 층/깔때기). 중심 cx, 위변 wTop, 아래변 wBot, y~y+h.
export function trapezoid(cx, y, wTop, wBot, h, fill) {
  const x1 = cx - wTop / 2, x2 = cx + wTop / 2, x3 = cx + wBot / 2, x4 = cx - wBot / 2;
  return `<polygon points="${x1},${y} ${x2},${y} ${x3},${y + h} ${x4},${y + h}" fill="${fill}"/>`;
}

// 누적막대. segments=[{len, fill}] (len=픽셀). vertical이면 len=세로 길이(위→아래 누적).
export function stackedBar(x, y, w, h, segments, { vertical = false } = {}) {
  let off = 0, out = '';
  segments.forEach(s => {
    if (vertical) { out += `<rect x="${x}" y="${y + off}" width="${w}" height="${s.len}" fill="${s.fill}"/>`; off += s.len; }
    else { out += `<rect x="${x + off}" y="${y}" width="${s.len}" height="${h}" fill="${s.fill}"/>`; off += s.len; }
  });
  return out;
}

// ㄱ자 직각 연결선(조직도 부모↓자식)
// vector-effect: 비등방(preserveAspectRatio=none) svg 안에서도 선 두께 일정(io/vio 밴드 등). meet 모드엔 무해.
const NSS = ' vector-effect="non-scaling-stroke"';
export function elbow(x1, y1, x2, y2, { color = '#000', width = 1.5, dash = 'solid' } = {}) {
  const my = (y1 + y2) / 2;
  return `<path d="M${x1} ${y1} V${my} H${x2} V${y2}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${dashAttr(dash, width)} data-conn="z" data-bend="V" data-p0="${x1},${y1}" data-p1="${x2},${y2}"/>`;
}

// 1→N 수직 분기선(부모 한 점 → 자식 여럿)
export function connectV(parentX, parentY, childXs, childY, { color = '#000', width = 1.5, dash = 'solid' } = {}) {
  if (!childXs.length) return '';
  const da = dashAttr(dash, width);
  const my = (parentY + childY) / 2;
  const minX = Math.min(...childXs), maxX = Math.max(...childXs);
  let s = `<path d="M${parentX} ${parentY} V${my}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${da}/>`;
  s += `<path d="M${minX} ${my} H${maxX}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${da}/>`;
  childXs.forEach(cx => { s += `<path d="M${cx} ${my} V${childY}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${da}/>`; });
  return `<g data-conn="branch" data-bend="V" data-parent="${parentX},${parentY}" data-main="${childY}" data-children="${childXs.join('|')}">${s}</g>`;
}

// 1→N 수평 분기선(가로 조직도: 부모 한 점 → 오른쪽 자식 여럿)
export function connectH(parentX, parentY, childYs, childX, { color = '#000', width = 1.5, dash = 'solid' } = {}) {
  if (!childYs.length) return '';
  const da = dashAttr(dash, width);
  const mx = (parentX + childX) / 2;
  const minY = Math.min(...childYs), maxY = Math.max(...childYs);
  let s = `<path d="M${parentX} ${parentY} H${mx}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${da}/>`;
  s += `<path d="M${mx} ${minY} V${maxY}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${da}/>`;
  childYs.forEach(cy => { s += `<path d="M${mx} ${cy} H${childX}" fill="none" stroke="${color}" stroke-width="${width}"${NSS}${da}/>`; });
  return `<g data-conn="branch" data-bend="H" data-parent="${parentX},${parentY}" data-main="${childX}" data-children="${childYs.join('|')}">${s}</g>`;
}

// 격자 좌표(픽토그램·와플). area 안에 count칸을 cols 열로. 반환 [{x,y,w,h}]
export function gridCells(x, y, w, h, count, cols, gap = 3) {
  const rows = Math.ceil(count / cols);
  const cw = (w - gap * (cols - 1)) / cols;
  const ch = (h - gap * (rows - 1)) / rows;
  const out = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    out.push({ x: x + c * (cw + gap), y: y + r * (ch + gap), w: cw, h: ch });
  }
  return out;
}

// ㄷ자 대괄호(등 1획 + 양끝 짧은 팔 2획). 직선 3획만 — 나열/발산 말단 묶기(#12 브라켓+결론바).
// (x,y)=등의 시작 모서리. len=등 길이. dir=팔이 향하는 방향(묶는 대상 쪽): left|right|up|down.
//   left/right → 등은 수직(y~y+len), 팔은 수평. up/down → 등은 수평(x~x+len), 팔은 수직.
// non-scaling-stroke: 게이트가 선 두께 일관성을 보므로 명시(기존 파일은 미사용 → 신규 함수에만 부여).
export function bracket(x, y, len, dir = 'right', { color = '#000', width = 1.5, arm = 8, dash = 'solid' } = {}) {
  const da = dashAttr(dash, width);
  const vertical = dir === 'left' || dir === 'right';
  const sign = (dir === 'left' || dir === 'up') ? -1 : 1;   // 팔이 향하는 부호
  let d;
  if (vertical) {                                            // 등=수직, 팔=수평
    const X = x, Y0 = y, Y1 = y + len, ax = x + sign * arm;
    d = `M${ax.toFixed(1)} ${Y0.toFixed(1)} H${X.toFixed(1)} V${Y1.toFixed(1)} H${ax.toFixed(1)}`;
  } else {                                                   // 등=수평, 팔=수직
    const Y = y, X0 = x, X1 = x + len, ay = y + sign * arm;
    d = `M${X0.toFixed(1)} ${ay.toFixed(1)} V${Y.toFixed(1)} H${X1.toFixed(1)} V${ay.toFixed(1)}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"${da}/>`;
}

// 강조 콜아웃: 원본 영역(srcRect)에 강조 테두리 + 확대 프레임(dstRect) 테두리를 90도 꺾임 연결선으로 잇는다.
// srcRect/dstRect = {x,y,w,h}. 연결선은 기존 elbow() 재사용(사선 금지 — 대각 원본을 직교로 순화).
//   두 사각의 가장 가까운 변 중점끼리 잇되, elbow가 축정렬(V/H/V)로 꺾어 90도만 나온다.
// non-scaling-stroke: 프레임 두 테두리에도 부여(게이트 두께 일관성).
export function calloutFrame(srcRect, dstRect, { color = '#000', width = 1.5, dash = 'dash', frameWidth = 2 } = {}) {
  const rect = (r) => `<rect x="${r.x}" y="${r.y}" width="${Math.max(0, r.w)}" height="${Math.max(0, r.h)}" fill="none" stroke="${color}" stroke-width="${frameWidth}" vector-effect="non-scaling-stroke"/>`;
  const cxOf = r => r.x + r.w / 2, cyOf = r => r.y + r.h / 2;
  // 두 사각의 상대 위치로 연결 변(중점) 선택 — 지배축(더 큰 중심 간격)으로 붙는 변을 고른다.
  const s = srcRect, t = dstRect;
  const dx = cxOf(t) - cxOf(s), dy = cyOf(t) - cyOf(s);
  let p0, p1;
  if (Math.abs(dx) >= Math.abs(dy)) {                        // 좌우 배치 → 좌/우 변 중점
    p0 = dx >= 0 ? [s.x + s.w, cyOf(s)] : [s.x, cyOf(s)];
    p1 = dx >= 0 ? [t.x, cyOf(t)] : [t.x + t.w, cyOf(t)];
  } else {                                                   // 상하 배치 → 상/하 변 중점
    p0 = dy >= 0 ? [cxOf(s), s.y + s.h] : [cxOf(s), s.y];
    p1 = dy >= 0 ? [cxOf(t), t.y] : [cxOf(t), t.y + t.h];
  }
  const link = elbow(p0[0], p0[1], p1[0], p1[1], { color, width, dash });
  return rect(s) + rect(t) + link;
}
