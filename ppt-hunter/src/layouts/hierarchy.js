import { S } from '../state.js';
import { card } from '../card.js';
import { tint, series, luminance } from '../colors.js';
import { tree as treeDummy } from '../dummy.js';
import { svg, fo, trapezoid, connectV, connectH, dashAttr } from '../svg.js';
import { areaPx, areaPxLive, bodyBox, lineOpts, legend } from '../layout-core.js';
import { hirTrap } from '../components/hierarchy/hirTrap.js';
import { hirBars } from '../components/hierarchy/hirBars.js';
import { hirFunnel } from '../components/hierarchy/hirFunnel.js';
import { hirSteps } from '../components/hierarchy/hirSteps.js';
import { hirNest } from '../components/hierarchy/hirNest.js';
import { hirRows } from '../components/hierarchy/hirRows.js';
import { bulletItems, desc, keyword } from '../content.js';

function drawPyramid() {
  const n = S.count, a = S.accent, A = areaPx();
  const down = (S.pyrDir || 'up') === 'down';
  const cols = series(a, n);
  const W = A.w, H = A.h, cx = W / 2, maxW = W * 0.82, minW = W * 0.26;
  const layerH = H / n;
  const boundary = k => {
    const t = k / n;
    const r = minW + t * (maxW - minW);
    return down ? (maxW + minW - r) : r;
  };
  let inner = '';
  for (let i = 0; i < n; i++) {
    const wTop = boundary(i), wBot = boundary(i + 1);
    const lh = layerH - 6;
    inner += trapezoid(cx, i * layerH + 3, wTop, wBot, lh, cols[i]);
    const foW = Math.min(wTop, wBot) * 0.86;
    const roomy = foW >= 130 && lh >= 60;
    inner += fo(cx - foW / 2, i * layerH + 3, foW, lh,
      card(i, { plain: true, ink: luminance(cols[i]) > 0.3 ? 'dark' : 'light', compact: !roomy, cellW: foW, cellH: lh, extra: 'width:100%;height:100%' }));
  }
  return `<div style="${bodyBox()}">${svg(W, H, inner, 'height:100%')}</div>`;
}

function selectableLine(markup, key = '') {
  if (!markup) return '';
  const attrs = `data-el="line" data-handle="line:corner"${key ? ` data-tree-line="${key}"` : ''}`;
  if (markup.startsWith('<g ')) return markup.replace('<g ', `<g ${attrs} `);
  return `<g ${attrs}>${markup}</g>`;
}

function treeLevelScale() {
  const raw = +S.treeLevelGap;
  return Math.max(0, Math.min(1.35, Number.isFinite(raw) ? raw : 1));
}

function flatTree(n) {
  const children = { 0: [] };
  const depthOf = { 0: 0 };
  const nodes = [0];
  for (let i = 1; i < n; i++) {
    children[0].push(i);
    children[i] = [];
    depthOf[i] = 1;
    nodes.push(i);
  }
  return { root: 0, children, depthOf, nodes, maxDepth: n > 1 ? 1 : 0 };
}

function deepTree(n) {
  if (n <= 1) return flatTree(n);
  const children = { 0: [] };
  const depthOf = { 0: 0 };
  const nodes = [0];
  let next = 1;
  const firstLevel = Math.min(n - 1, Math.max(2, Math.min(4, Math.round((n - 1) / 2))));
  const firstKids = [];
  for (let k = 0; k < firstLevel && next < n; k++) {
    children[next] = [];
    depthOf[next] = 1;
    children[0].push(next);
    firstKids.push(next);
    nodes.push(next++);
  }
  let p = 0;
  while (next < n) {
    const parent = firstKids[p % firstKids.length];
    children[next] = [];
    depthOf[next] = 2;
    children[parent].push(next);
    nodes.push(next++);
    p++;
  }
  return { root: 0, children, depthOf, nodes, maxDepth: Math.max(...nodes.map(id => depthOf[id])) };
}

function configuredTree() {
  const levels = Math.max(1, Math.min(3, Math.round(+S.treeLevels || 3)));
  const strictDeep = S.variant === 'orgDeep' || S.variant === 'issue';
  const l2Count = Math.max(1, Math.min(6, Math.round(+S.treeL2Count || 3)));
  const l3Count = Math.max(0, Math.min(8, Math.round(+S.treeL3Count || 5)));
  const counts = [
    1,
    l2Count,
    strictDeep ? l2Count * l3Count : l3Count,
  ].slice(0, levels);
  const children = {}, depthOf = {}, nodes = [], nodeKey = {}, byDepth = [];
  let seq = 0;
  counts.forEach((count, d) => {
    byDepth[d] = [];
    for (let k = 0; k < count; k++) {
      const id = seq++;
      nodes.push(id); byDepth[d].push(id); children[id] = []; depthOf[id] = d; nodeKey[id] = `d${d}n${k}`;
    }
  });
  const custom = S.treeLinks && typeof S.treeLinks === 'object' ? S.treeLinks : {};
  for (let d = 1; d < levels; d++) {
    const parents = byDepth[d - 1];
    byDepth[d].forEach((child, k) => {
      if (strictDeep && d === 2 && l3Count > 0) {
        const parent = byDepth[1][Math.floor(k / l3Count)] || byDepth[1][k % byDepth[1].length];
        children[parent].push(child);
        return;
      }
      const requested = custom[nodeKey[child]];
      const parent = parents.find(id => nodeKey[id] === requested) ?? parents[k % parents.length];
      children[parent].push(child);
    });
  }
  return { root: byDepth[0][0], roots: byDepth[0], children, depthOf, nodes, nodeKey, maxDepth: levels - 1, configured: true };
}

function genericTreeLayout(t, W, H, horiz) {
  const byDepth = {};
  t.nodes.forEach(id => { (byDepth[t.depthOf[id]] = byDepth[t.depthOf[id]] || []).push(id); });
  const maxD = t.maxDepth;
  const maxGroup = Math.max(...Object.values(byDepth).map(g => g.length));
  const pos = {};
  for (let d = 0; d <= maxD; d++) {
    const ids = byDepth[d] || [];
    ids.forEach((id, k) => {
      const frac = (k + 0.5) / ids.length;
      pos[id] = horiz ? { x: (d + 0.5) / (maxD + 1) * W, y: frac * H } : { x: frac * W, y: (d + 0.5) / (maxD + 1) * H };
    });
  }
  return { pos, maxGroup, maxD };
}

function groupedTreeLayout(t, W, H, horiz) {
  const pos = {};
  const root = t.root;
  const groups = t.children[root] || [];
  if (!groups.length) return genericTreeLayout(t, W, H, horiz);
  if (!horiz) {
    const rootY = H * 0.13;
    const groupY = H * (t.maxDepth >= 2 ? 0.42 : 0.58);
    const leafY = H * 0.8;
    pos[root] = { x: W / 2, y: rootY };
    groups.forEach((id, idx) => { pos[id] = { x: W * (groups.length === 1 ? 0.5 : (0.12 + (0.76 * idx / (groups.length - 1)))), y: groupY }; });
    groups.forEach((id, idx) => {
      const kids = t.children[id] || [];
      if (!kids.length) return;
      const leftBound = idx === 0 ? W * 0.05 : (pos[groups[idx - 1]].x + pos[id].x) / 2;
      const rightBound = idx === groups.length - 1 ? W * 0.95 : (pos[id].x + pos[groups[idx + 1]].x) / 2;
      const innerL = leftBound + (rightBound - leftBound) * 0.12;
      const innerR = rightBound - (rightBound - leftBound) * 0.12;
      kids.forEach((kid, k) => {
        const frac = kids.length === 1 ? 0.5 : k / (kids.length - 1);
        pos[kid] = { x: innerL + (innerR - innerL) * frac, y: leafY };
      });
    });
  } else {
    const rootX = W * 0.13;
    const groupX = W * (t.maxDepth >= 2 ? 0.42 : 0.58);
    const leafX = W * 0.8;
    pos[root] = { x: rootX, y: H / 2 };
    groups.forEach((id, idx) => { pos[id] = { x: groupX, y: H * (groups.length === 1 ? 0.5 : (0.12 + (0.76 * idx / (groups.length - 1)))) }; });
    groups.forEach((id, idx) => {
      const kids = t.children[id] || [];
      if (!kids.length) return;
      const topBound = idx === 0 ? H * 0.05 : (pos[groups[idx - 1]].y + pos[id].y) / 2;
      const botBound = idx === groups.length - 1 ? H * 0.95 : (pos[id].y + pos[groups[idx + 1]].y) / 2;
      const innerT = topBound + (botBound - topBound) * 0.12;
      const innerB = botBound - (botBound - topBound) * 0.12;
      kids.forEach((kid, k) => {
        const frac = kids.length === 1 ? 0.5 : k / (kids.length - 1);
        pos[kid] = { x: leafX, y: innerT + (innerB - innerT) * frac };
      });
    });
  }
  return { pos, maxGroup: Math.max(groups.length, ...groups.map(id => (t.children[id] || []).length), 1), maxD: t.maxDepth };
}

function treeDepthGroups(t) {
  const byDepth = {};
  t.nodes.forEach(id => { (byDepth[t.depthOf[id]] = byDepth[t.depthOf[id]] || []).push(id); });
  return byDepth;
}

function splitSlot(start, end, count, gapPx) {
  if (count <= 1) return [{ start, end }];
  const total = Math.max(0, end - start);
  const gap = Math.min(Math.max(0, gapPx), total / Math.max(4, count * 3));
  const item = Math.max(1, (total - gap * (count - 1)) / count);
  return Array.from({ length: count }, (_, i) => {
    const s = start + i * (item + gap);
    return { start: s, end: s + item };
  });
}

function slottedTreeLayout(t, W, H, horiz) {
  const byDepth = treeDepthGroups(t);
  const maxD = Math.max(0, t.maxDepth || 0);
  const siblingScale = Math.max(0.55, Math.min(1.8, +S.treeSiblingGap || 1));
  const levelScale = treeLevelScale();
  const pos = {}, slot = {};
  const roots = byDepth[0] || [t.root].filter(v => v != null);
  const mx = W * 0.055, my = H * 0.07;
  const usableW = W - mx * 2, usableH = H - my * 2;
  const levelPos = d => {
    if (maxD <= 0) return horiz ? W / 2 : H / 2;
    const base = (horiz ? mx : my) + (horiz ? usableW : usableH) * (d / maxD);
    const center = (horiz ? W : H) / 2;
    const safeLevelScale = 0.35 + levelScale * 0.65;
    const scaled = center + (base - center) * safeLevelScale;
    const lo = horiz ? mx : my;
    const hi = horiz ? W - mx : H - my;
    return Math.max(lo, Math.min(hi, scaled));
  };

  if (!horiz) {
    const rootSlots = splitSlot(mx, W - mx, roots.length, W * 0.035 * siblingScale);
    roots.forEach((id, i) => {
      const s = rootSlots[i];
      slot[id] = { l: s.start, r: s.end };
      pos[id] = { x: (s.start + s.end) / 2, y: levelPos(0) };
    });
    for (let d = 1; d <= maxD; d++) {
      (byDepth[d - 1] || []).forEach(parent => {
        const kids = (t.children[parent] || []).filter(id => t.depthOf[id] === d);
        if (!kids.length) return;
        const ps = slot[parent] || { l: mx, r: W - mx };
        const gap = Math.max(8, Math.min(42, (ps.r - ps.l) * 0.06 * siblingScale));
        splitSlot(ps.l, ps.r, kids.length, gap).forEach((s, i) => {
          const id = kids[i];
          slot[id] = { l: s.start, r: s.end };
          pos[id] = { x: (s.start + s.end) / 2, y: levelPos(d) };
        });
      });
      const orphans = (byDepth[d] || []).filter(id => !pos[id]);
      if (orphans.length) {
        splitSlot(mx, W - mx, orphans.length, W * 0.035 * siblingScale).forEach((s, i) => {
          const id = orphans[i];
          slot[id] = { l: s.start, r: s.end };
          pos[id] = { x: (s.start + s.end) / 2, y: levelPos(d) };
        });
      }
    }
  } else {
    const rootSlots = splitSlot(my, H - my, roots.length, H * 0.035 * siblingScale);
    roots.forEach((id, i) => {
      const s = rootSlots[i];
      slot[id] = { t: s.start, b: s.end };
      pos[id] = { x: levelPos(0), y: (s.start + s.end) / 2 };
    });
    for (let d = 1; d <= maxD; d++) {
      (byDepth[d - 1] || []).forEach(parent => {
        const kids = (t.children[parent] || []).filter(id => t.depthOf[id] === d);
        if (!kids.length) return;
        const ps = slot[parent] || { t: my, b: H - my };
        const gap = Math.max(8, Math.min(36, (ps.b - ps.t) * 0.06 * siblingScale));
        splitSlot(ps.t, ps.b, kids.length, gap).forEach((s, i) => {
          const id = kids[i];
          slot[id] = { t: s.start, b: s.end };
          pos[id] = { x: levelPos(d), y: (s.start + s.end) / 2 };
        });
      });
      const orphans = (byDepth[d] || []).filter(id => !pos[id]);
      if (orphans.length) {
        splitSlot(my, H - my, orphans.length, H * 0.035 * siblingScale).forEach((s, i) => {
          const id = orphans[i];
          slot[id] = { t: s.start, b: s.end };
          pos[id] = { x: levelPos(d), y: (s.start + s.end) / 2 };
        });
      }
    }
  }

  const spans = Object.values(slot).map(s => horiz ? (s.b - s.t) : (s.r - s.l)).filter(v => Number.isFinite(v) && v > 0);
  return { pos, maxGroup: Math.max(...Object.values(byDepth).map(g => g.length), 1), maxD, minSlot: Math.max(1, Math.min(...spans, horiz ? H : W)) };
}

function orgDeepGridLayout(t, W, H) {
  const byDepth = treeDepthGroups(t);
  const root = byDepth[0]?.[0];
  const l2 = (byDepth[1] || []).slice(0, 6);
  const pos = {}, size = {}, slot = {};
  const siblingScale = Math.max(0.55, Math.min(1.8, +S.treeSiblingGap || 1));
  const levelScale = treeLevelScale();
  const mx = W * 0.035;
  const topH = Math.max(42, Math.min(62, H * 0.13));
  const l2H = Math.max(38, Math.min(58, H * 0.13 * Math.max(0.82, Math.min(1.2, +S.treeNodeH || 1))));
  const gapX = Math.max(8, Math.min(18, W * 0.014 * siblingScale));
  const colN = Math.max(1, l2.length);
  const colW = (W - mx * 2 - gapX * (colN - 1)) / colN;
  const cardW = Math.max(52, colW);
  const rootW = Math.min(Math.max(cardW * 1.18, 170), W * 0.34);
  const yRoot = Math.max(topH / 2, H * 0.07);
  const yL2 = H * (0.26 + (levelScale - 1) * 0.06);
  const l3Top = yL2 + l2H / 2 + Math.max(24, H * 0.07 * levelScale);
  const l3Bottom = H - Math.max(8, H * 0.035);

  if (root != null) {
    pos[root] = { x: W / 2, y: yRoot };
    size[root] = { w: rootW, h: topH };
  }
  l2.forEach((id, i) => {
    const x0 = mx + i * (colW + gapX);
    slot[id] = { l: x0, r: x0 + colW };
    pos[id] = { x: x0 + colW / 2, y: yL2 };
    size[id] = { w: cardW, h: l2H };
  });

  l2.forEach(parent => {
    const kids = (t.children[parent] || []).slice(0, 8);
    if (!kids.length) return;
    const ps = slot[parent];
    const k = kids.length;
    const cols = k <= 4 ? 1 : 2;
    const rows = k <= 4 ? k : Math.ceil(k / 2);
    const innerGapX = cols === 1 ? 0 : Math.max(5, Math.min(8, colW * 0.05));
    const innerGapY = Math.max(6, Math.min(10, H * 0.018));
    const itemW = Math.max(42, (ps.r - ps.l - innerGapX * (cols - 1)) / cols);
    const availH = Math.max(30, l3Bottom - l3Top);
    const itemH = Math.max(30, Math.min(52, (availH - innerGapY * (rows - 1)) / rows));
    kids.forEach((id, idx) => {
      const col = cols === 1 ? 0 : idx % 2;
      const row = cols === 1 ? idx : Math.floor(idx / 2);
      const x = ps.l + col * (itemW + innerGapX) + itemW / 2;
      const y = l3Top + row * (itemH + innerGapY) + itemH / 2;
      pos[id] = { x, y };
      size[id] = { w: itemW, h: itemH };
    });
  });

  return { pos, size, maxD: Math.min(2, t.maxDepth || 0), maxGroup: Math.max(colN, 1), strictOrg: true };
}

function issueDeepGridLayout(t, W, H) {
  const byDepth = treeDepthGroups(t);
  const root = byDepth[0]?.[0];
  const l2 = (byDepth[1] || []).slice(0, 6);
  const pos = {}, size = {}, slot = {};
  const siblingScale = Math.max(0.55, Math.min(1.8, +S.treeSiblingGap || 1));
  const levelScale = treeLevelScale();
  const l3RowsMode = S.treeL3Rows === 'one' ? 'one' : 'two';
  const my = H * 0.055;
  const rootW = Math.max(112, Math.min(168, W * 0.15));
  const rootH = Math.max(44, Math.min(62, H * 0.12));
  const l2W = Math.max(100, Math.min(138, W * 0.14));
  const gapY = Math.max(14, Math.min(22, H * 0.022 * siblingScale));
  const rowN = Math.max(1, l2.length);
  const rowH = (H - my * 2 - gapY * (rowN - 1)) / rowN;
  const l2H = Math.max(32, Math.min(46, rowH * 0.5 * Math.max(0.82, Math.min(1.15, +S.treeNodeH || 1))));
  const xRoot = Math.max(rootW / 2, W * 0.075);
  const xL2 = W * (0.245 + (levelScale - 1) * 0.035);
  const l3Left = xL2 + l2W / 2 + Math.max(34, W * 0.055 * levelScale);
  const l3Right = W - Math.max(24, W * 0.035);

  if (root != null) {
    pos[root] = { x: xRoot, y: H / 2 };
    size[root] = { w: rootW, h: rootH };
  }
  l2.forEach((id, i) => {
    const y0 = my + i * (rowH + gapY);
    slot[id] = { t: y0, b: y0 + rowH };
    pos[id] = { x: xL2, y: y0 + rowH / 2 };
    size[id] = { w: l2W, h: l2H };
  });

  l2.forEach(parent => {
    const kids = (t.children[parent] || []).slice(0, 8);
    if (!kids.length) return;
    const ps = slot[parent];
    const k = kids.length;
    const cols = k <= 4 ? k : l3RowsMode === 'two' ? 4 : k;
    const rows = k <= 4 ? 1 : l3RowsMode === 'two' ? Math.ceil(k / 4) : 1;
    const l3Gap = Math.max(10, Math.min(18, Math.min(W, H) * 0.018 * siblingScale));
    const innerGapX = l3Gap;
    const innerGapY = rows === 1 ? 0 : l3Gap;
    const availW = Math.max(60, l3Right - l3Left);
    const itemW = Math.max(44, Math.min(k <= 4 ? 162 : 116, (availW - innerGapX * (cols - 1)) / cols));
    const availH = Math.max(30, ps.b - ps.t);
    const itemH = Math.max(k <= 4 ? 44 : 26, Math.min(k <= 4 ? 60 : 36, (availH - innerGapY * (rows - 1)) / rows));
    const blockW = itemW * cols + innerGapX * (cols - 1);
    const blockH = itemH * rows + innerGapY * (rows - 1);
    const startX = l3Left;
    const startY = ps.t + (rowH - blockH) / 2;
    kids.forEach((id, idx) => {
      const col = idx % cols;
      const row = rows === 1 ? 0 : Math.floor(idx / cols);
      const x = startX + col * (itemW + innerGapX) + itemW / 2;
      const y = startY + row * (itemH + innerGapY) + itemH / 2;
      pos[id] = { x, y };
      size[id] = { w: itemW, h: itemH };
    });
    // keep the 5-item special compact instead of stretching a phantom column.
    void blockW;
  });

  return { pos, size, maxD: Math.min(2, t.maxDepth || 0), maxGroup: Math.max(rowN, 1), strictOrg: true, strictHoriz: true };
}

function treeNodeFo(id, p, nodeW, nodeH, filled = false, meta = {}) {
  if (meta.strictOrg) {
    const depth = meta.depth ?? 0;
    const a = S.accent;
    const isRoot = depth === 0;
    const isL2 = depth === 1;
    const bg = isRoot ? a : isL2 ? '#dfe7f1' : '#edf3f8';
    const bd = isRoot ? a : isL2 ? '#9fb5cf' : '#aec1d6';
    const ink = isRoot ? (luminance(a) > 0.42 ? '#000' : '#fff') : '#000';
    // 폰트는 계층과 무관하게 통일한다(원칙③ — 한 화면 kw끼리 편차 ≤1px). 계층 강조는
    //   채움색·테두리·글자 굵기로만 준다(옛 depth별 fs 차등은 폰트편차 게이트 위반).
    const fs = meta.kwFs || Math.max(12, Math.min(16, nodeH * 0.3));
    const weight = isRoot ? 850 : isL2 ? 820 : 740;
    const radius = isRoot ? 13 : isL2 ? 12 : 10;
    const label = meta.label != null ? meta.label : keyword(id, S.kwAmt, S.cat);
    const issueDetail = meta.strictHoriz && depth === 2 && (meta.siblingCount || 0) <= 4;
    const padX = Math.max(8, Math.min(14, nodeW * 0.08));
    const padY = issueDetail ? Math.max(6, Math.min(9, nodeH * 0.13)) : 0;
    const align = issueDetail ? 'flex-start' : 'center';
    const detailFs = Math.max(11, Math.min(12.5, fs));
    const kwStyle = issueDetail
      ? `font-size:${fs.toFixed(1)}px;font-weight:820;color:${ink};line-height:1.08;text-align:left;letter-spacing:-.04em;white-space:nowrap;overflow:hidden;text-overflow:clip;width:100%;`
      : `font-size:${fs.toFixed(1)}px;font-weight:${weight};color:${ink};line-height:1.12;text-align:center;letter-spacing:-.04em;word-break:keep-all;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;`;
    // 보조설명은 near-white(연틴트) 카드 위이므로 #000 고정(kw·desc 검정 규칙).
    const detail = issueDetail
      ? `<div contenteditable="true" class="desc" data-el="desc" style="font-size:${detailFs.toFixed(1)}px;font-weight:500;color:#000;line-height:1.18;text-align:left;width:100%;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:clip;margin-top:3px">${orgEsc(desc(2, S.cat, Math.max(24, Math.floor(nodeW / 4))))}</div>`
      : '';
    const inner = `<div data-node data-tree-node="${meta.key || id}" data-tree-depth="${depth}" data-handle="treeCard:box" style="width:100%;height:100%;box-sizing:border-box;background:${bg};border:1.5px solid ${bd};border-radius:${radius}px;display:flex;flex-direction:column;align-items:${align};justify-content:center;padding:${padY}px ${padX}px;overflow:hidden">`
      + `<div contenteditable="true" class="kw" data-el="kw" style="${kwStyle}">${orgEsc(label)}</div>${detail}`
      + `</div>`;
    return fo(p.x - nodeW / 2, p.y - nodeH / 2, nodeW, nodeH, inner);
  }
  const roomy = nodeW >= 130 && nodeH >= 60;
  const cardHtml = card(id, {
    compact: !roomy,
    noMedia: true,
    filled,
    cellW: nodeW,
    cellH: nodeH,
    extra: 'width:100%;height:100%',
  }).replace(' data-handle="card:corner"', '');
  const inner = `<div data-tree-node="${meta.key || id}" data-tree-depth="${meta.depth ?? 0}" data-handle="treeCard:box" style="width:100%;height:100%">${cardHtml}</div>`;
  return fo(p.x - nodeW / 2, p.y - nodeH / 2, nodeW, nodeH, inner);
}

function treeKey(t, id) {
  return t.nodeKey?.[id] || String(id);
}

function hiddenTreeLink(t, parent, child) {
  const hidden = S.treeHiddenLinks && typeof S.treeHiddenLinks === 'object' ? S.treeHiddenLinks : {};
  return !!hidden[`${treeKey(t, parent)}>${treeKey(t, child)}`];
}

function treeHitPathV(parentX, parentY, childX, childY, key) {
  const my = (parentY + childY) / 2;
  return `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="M${parentX} ${parentY} V${my} H${childX} V${childY}" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>`;
}

function treeHitPathH(parentX, parentY, childX, childY, key) {
  const mx = (parentX + childX) / 2;
  return `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="M${parentX} ${parentY} H${mx} V${childY} H${childX}" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>`;
}

function treePathV(parentX, parentY, childX, childY, key, { color = '#000', width = 1.5, dash = 'solid' } = {}) {
  const my = (parentY + childY) / 2;
  const d = `M${parentX} ${parentY} V${my} H${childX} V${childY}`;
  const da = dashAttr(dash, width);
  return `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="${d}" fill="none" stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"${da}/>`
    + `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="${d}" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>`;
}

function treeBusPathV(parentId, childIds, pos, size, key, { color = '#000', width = 1.5, dash = 'solid' } = {}, { rootBus = false } = {}) {
  const p = pos[parentId], ps = size[parentId] || { w: 0, h: 0 };
  const kids = childIds
    .map(id => {
      const cp = pos[id], cs = size[id] || { w: 0, h: 0 };
      return cp ? { id, x: cp.x, y: cp.y - cs.h / 2 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.x - b.x);
  if (!p || !kids.length) return '';
  const startY = p.y + ps.h / 2;
  const topY = Math.min(...kids.map(k => k.y));
  const gap = Math.max(10, topY - startY);
  const busY = rootBus ? startY + gap * 0.45 : startY + Math.min(Math.max(gap * 0.42, 10), 22);
  const minX = Math.min(...kids.map(k => k.x));
  const maxX = Math.max(...kids.map(k => k.x));
  const da = dashAttr(dash, width);
  let d = `M${p.x} ${startY} V${busY}`;
  if (Math.abs(maxX - minX) > 0.5) d += ` M${minX} ${busY} H${maxX}`;
  kids.forEach(k => { d += ` M${k.x} ${busY} V${k.y}`; });
  return `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="${d}" fill="none" stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"${da}/>`
    + `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="${d}" fill="none" stroke="transparent" stroke-width="15" pointer-events="stroke"/>`;
}

function treeBusPathH(parentId, childIds, pos, size, key, { color = '#000', width = 1.5, dash = 'solid' } = {}, { rootBus = false } = {}) {
  const p = pos[parentId], ps = size[parentId] || { w: 0, h: 0 };
  const kids = childIds
    .map(id => {
      const cp = pos[id], cs = size[id] || { w: 0, h: 0 };
      return cp ? { id, x: cp.x - cs.w / 2, y: cp.y } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.y - b.y);
  if (!p || !kids.length) return '';
  const startX = p.x + ps.w / 2;
  const leftX = Math.min(...kids.map(k => k.x));
  const gap = Math.max(10, leftX - startX);
  const busX = rootBus ? startX + gap * 0.45 : startX + Math.min(Math.max(gap * 0.42, 10), 24);
  const minY = Math.min(...kids.map(k => k.y));
  const maxY = Math.max(...kids.map(k => k.y));
  const da = dashAttr(dash, width);
  let d = `M${startX} ${p.y} H${busX}`;
  if (Math.abs(maxY - minY) > 0.5) d += ` M${busX} ${minY} V${maxY}`;
  kids.forEach(k => { d += ` M${busX} ${k.y} H${k.x}`; });
  return `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="${d}" fill="none" stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"${da}/>`
    + `<path data-el="line" data-handle="line:corner" data-tree-line="${key}" d="${d}" fill="none" stroke="transparent" stroke-width="15" pointer-events="stroke"/>`;
}

function orgTopColumnKids(kids, pos) {
  const cols = new Map();
  kids.forEach(id => {
    const p = pos[id];
    if (!p) return;
    const key = Math.round(p.x);
    const cur = cols.get(key);
    if (!cur || p.y < cur.y) cols.set(key, { id, y: p.y });
  });
  return [...cols.values()].sort((a, b) => pos[a.id].x - pos[b.id].x).map(v => v.id);
}

function issueLeftRowKids(kids, pos) {
  const rows = new Map();
  kids.forEach(id => {
    const p = pos[id];
    if (!p) return;
    const key = Math.round(p.y);
    const cur = rows.get(key);
    if (!cur || p.x < cur.x) rows.set(key, { id, x: p.x });
  });
  return [...rows.values()].sort((a, b) => pos[a.id].y - pos[b.id].y).map(v => v.id);
}

// 다단 조직도(orgDeep·issue)는 노드가 최대 ~50개라 keyword 풀(8개) 순환으로는 더미가 중복된다
//   (게이트 더미중복0 위반). 계층별로 서로 다른 실무명을 부여해 전 노드 라벨을 유일하게 만든다.
//   대표(1) / 본부(≤6) / 팀(본부명+번호) — (본부인덱스, 팀번호)가 유일하므로 라벨도 유일.
function strictOrgLabels(t) {
  const byDepth = treeDepthGroups(t);
  const DIV = ['경영지원본부', '영업본부', '개발본부', '마케팅본부', '재무본부', '인사본부', '전략본부', '기술본부'];
  const DIVS = ['경영지원', '영업', '개발', '마케팅', '재무', '인사', '전략', '기술'];
  const label = {};
  (byDepth[0] || []).forEach((id, i) => { label[id] = i === 0 ? '대표이사' : `공동대표 ${i + 1}`; });
  const l2 = byDepth[1] || [];
  const l2idx = new Map();
  l2.forEach((id, j) => { l2idx.set(id, j); label[id] = DIV[j % DIV.length]; });
  const parentOf = {};
  Object.keys(t.children || {}).forEach(pid => (t.children[pid] || []).forEach(c => { parentOf[c] = +pid; }));
  const cnt = {};
  (byDepth[2] || []).forEach(id => {
    const p = parentOf[id];
    const j = l2idx.has(p) ? l2idx.get(p) : 0;
    const k = (cnt[p] = (cnt[p] || 0) + 1);
    label[id] = `${DIVS[j % DIVS.length]} ${k}팀`;
  });
  return label;
}

function drawTree() {
  const n = S.count, a = S.accent, A = areaPx();
  const horiz = S.variant === 'issue' ? true : S.variant === 'orgDeep' ? false : (S.treeOrient || 'v') === 'h';
  const mode = S.variant === 'org' ? 'flat' : (S.variant === 'orgDeep' || S.variant === 'issue') ? 'deep' : (S.treeMode || 'grouped');
  const configured = mode === 'deep' && ['orgDeep', 'issue'].includes(S.variant);
  const t = mode === 'flat' ? flatTree(n) : mode === 'deep' ? (configured ? configuredTree() : deepTree(n)) : treeDummy(n);
  const W = A.w, H = A.h;
  const layout = S.variant === 'orgDeep' && mode === 'deep' ? orgDeepGridLayout(t, W, H)
    : S.variant === 'issue' && mode === 'deep' ? issueDeepGridLayout(t, W, H)
      : slottedTreeLayout(t, W, H, horiz);
  const pos = layout.pos;
  const maxGroup = layout.maxGroup || 1;
  const maxD = layout.maxD || 1;
  const hMul = Math.max(0.7, Math.min(1.5, +S.treeNodeH || 1));
  const wMul = Math.max(0.65, Math.min(1.35, +S.treeNodeW || 1));
  // 노드 최소 너비는 판형에 비례(좁은 구역에선 88px 하한이 슬롯을 넘어 형제끼리 겹친다 → W*0.26로 완화).
  const wFloor = Math.min(88, W * 0.26);
  const nodeW = layout.strictOrg ? 0 : (horiz ? Math.min(250, W / Math.max(maxD + 1, 2) * 0.72) : Math.min(250, Math.max(wFloor, (layout.minSlot || W / Math.max(maxGroup, 2)) * 0.82))) * wMul;
  const nodeHBase = layout.strictOrg ? 0 : (horiz ? Math.min(124, Math.max(52, (layout.minSlot || H / Math.max(maxGroup, 2)) * 0.46)) : H / Math.max(maxD + 1, 2) * 0.34);
  const nodeH = Math.max(46, Math.min(126, nodeHBase * hMul));
  // 무대밖0: 슬롯 배치는 노드 중심만 잡아 카드 절반이 본문 밖으로 나갈 수 있다(뿌리는 상단·잎은 하단).
  //   중심을 카드 반지름만큼 안으로 물려 카드 bbox가 본문(0..W, 0..H) 안에 들어오게 실측 클램프한다.
  //   격자형(strictOrg)은 자체 여백으로 이미 안에 들어오고 노드별 size가 달라 제외.
  if (!layout.strictOrg) {
    const clX = nodeW / 2 + 1, clY = nodeH / 2 + 1;
    t.nodes.forEach(id => {
      const p = pos[id];
      if (!p) return;
      p.x = Math.max(clX, Math.min(W - clX, p.x));
      p.y = Math.max(clY, Math.min(H - clY, p.y));
    });
  }
  const strictLabels = layout.strictOrg ? strictOrgLabels(t) : null;
  let strictKwFs = 0;
  if (layout.strictOrg) {
    let minH = Infinity;
    t.nodes.forEach(id => { const s = layout.size && layout.size[id]; if (s && s.h > 0) minH = Math.min(minH, s.h); });
    if (!Number.isFinite(minH)) minH = nodeH;
    strictKwFs = Math.max(12, Math.min(16, minH * 0.3));
  }
  const lineOpt = lineOpts({ minW: 1, extra: { color: tint(a, 0.45) } });
  let inner = '';
  if ((S.treeLineMode || 'all') !== 'none') {
    t.nodes.forEach(id => {
      const kids = (t.children[id] || []).filter(ch => pos[ch] && !hiddenTreeLink(t, id, ch));
      if (!kids.length || !pos[id]) return;
      const p = pos[id];
      const groupKey = `${treeKey(t, id)}>*`;
      if (layout.strictOrg) {
        const depth = t.depthOf[id] || 0;
        const shownKids = depth === 1
          ? (layout.strictHoriz ? issueLeftRowKids(kids, pos) : orgTopColumnKids(kids, pos))
          : kids;
        inner += layout.strictHoriz
          ? treeBusPathH(id, shownKids, pos, layout.size || {}, groupKey, lineOpt, { rootBus: depth === 0 })
          : treeBusPathV(id, shownKids, pos, layout.size || {}, groupKey, lineOpt, { rootBus: depth === 0 });
      } else if (horiz) {
        const startX = p.x + nodeW / 2, childX = pos[kids[0]].x - nodeW / 2;
        inner += selectableLine(connectH(startX, p.y, kids.map(ch => pos[ch].y), childX, lineOpt), groupKey);
        kids.forEach(ch => { inner += treeHitPathH(startX, p.y, pos[ch].x - nodeW / 2, pos[ch].y, `${treeKey(t, id)}>${treeKey(t, ch)}`); });
      } else {
        const startY = p.y + nodeH / 2, childY = pos[kids[0]].y - nodeH / 2;
        inner += selectableLine(connectV(p.x, startY, kids.map(ch => pos[ch].x), childY, lineOpt), groupKey);
        kids.forEach(ch => { inner += treeHitPathV(p.x, startY, pos[ch].x, pos[ch].y - nodeH / 2, `${treeKey(t, id)}>${treeKey(t, ch)}`); });
      }
    });
  }
  t.nodes.forEach(id => {
    if (!pos[id]) return;
    const sz = layout.size?.[id] || { w: nodeW, h: nodeH };
    const parentKids = Object.values(t.children || {}).find(kids => Array.isArray(kids) && kids.includes(id)) || [];
    inner += treeNodeFo(id, pos[id], sz.w, sz.h, t.depthOf[id] === 0, {
      key: t.nodeKey?.[id],
      depth: t.depthOf[id],
      strictOrg: layout.strictOrg,
      strictHoriz: layout.strictHoriz,
      siblingCount: parentKids.length,
      label: strictLabels ? strictLabels[id] : undefined,
      kwFs: strictKwFs || undefined,
    });
  });
  return `<div style="${bodyBox()}">${svg(W, H, inner, 'height:100%')}</div>`;
}

function orgEsc(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function orgTitleBox(label, { filled = false, fs = 19, color = null, handle = 'card:corner', el = 'kw' } = {}) {
  const a = color || S.accent;
  const bg = filled ? a : '#fff';
  const ink = filled ? (luminance(a) > 0.42 ? '#000' : '#fff') : '#000';
  const bd = filled ? a : tint(a, -0.12);
  // 컨테이너에는 kw 마커를 달지 않는다 — 실제 키워드 텍스트는 안쪽 .kw div다. 컨테이너에 data-el="kw"를
  //   달면 게이트가 상속색(near-white 위 비검정)·상속 폰트를 kw로 오인해 검정·폰트편차 위반을 낸다.
  //   orgHeader 등 kw가 아닌 el은 직접조작 선택용으로 남긴다(게이트는 kw/desc만 검사).
  const elAttr = el && el !== 'kw' ? ` data-el="${el}"` : '';
  return `<div data-node${elAttr} data-handle="${handle}" style="width:100%;height:100%;box-sizing:border-box;background:${bg};border:1.8px solid ${bd};display:flex;align-items:center;justify-content:center;padding:0 14px;overflow:hidden">`
    + `<div contenteditable="true" class="kw" data-el="kw" style="font-size:${Math.max(17, fs)}px;font-weight:850;color:${ink};line-height:1.15;text-align:center;word-break:keep-all;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${orgEsc(label)}</div>`
    + `</div>`;
}

function orgListBox(i, h, { soft = false, cols = 1 } = {}) {
  const items = bulletItems(i, Math.max(3, Math.min(5, +S.descAmt || 4)));
  const fs = Math.max(11, Math.min(14, h * 0.11));
  const bg = soft ? tint(S.accent, 0.86) : '#f1f2f4';
  const li = items.map(t => `<li contenteditable="true" style="break-inside:avoid;margin:0 0 6px">${orgEsc(t)}</li>`).join('');
  return `<div data-node data-handle="orgCard:box" style="width:100%;height:100%;box-sizing:border-box;background:${bg};border:0;padding:${Math.max(10, h * 0.12)}px ${Math.max(13, h * 0.15)}px;overflow:hidden">`
    + `<ul class="desc" data-el="desc" style="margin:0;padding-left:1.1em;font-size:${fs.toFixed(1)}px;font-weight:500;color:#000;line-height:1.42;${cols > 1 ? `column-count:${cols};column-gap:18px;` : 'display:flex;flex-direction:column;'}overflow:hidden">${li}</ul>`
    + `</div>`;
}

function orgDeptBlock(i, x, y, w, headerH, listH, subH, color, subMode) {
  const titles = ['전략기획팀', '운영지원팀', '성과관리팀', '고객지원팀', '데이터분석팀'];
  const title = titles[i] || `실행 조직 ${i + 1}`;
  const parts = [];
  const scaledW = key => Math.max(w * 0.65, Math.min(w * 1.25, w * Math.max(0.65, Math.min(1.25, +S[key] || 1))));
  const headerW = scaledW('orgHeaderW'), cardW = scaledW('orgCardW'), subW = scaledW('orgSubW');
  const centeredX = ww => x + (w - ww) / 2;
  parts.push(fo(centeredX(headerW), y, headerW, headerH, orgTitleBox(title, { filled: true, fs: 18, color, handle: 'orgHeader:box', el: 'orgHeader' })));
  parts.push(fo(centeredX(cardW), y + headerH + 8, cardW, listH, orgListBox(i, listH, { soft: false, cols: cardW > 240 && (+S.descAmt || 4) >= 5 ? 2 : 1 })));
  if (subMode !== 'none' && subH > 18) {
    const subItems = i === 0 ? ['전략 수립', '시장 조사', '사업 기획']
      : i === 1 ? ['프로젝트 운영', '예산 관리', '일정 관리']
      : i === 2 ? ['KPI 관리', '리포트', '개선 과제']
      : ['고객 응대', '현장 작업', '전문 자문'];
    const fs = Math.max(11, Math.min(13.5, subH * 0.14));
    const chips = subMode === 'chips';
    const inner = chips
      ? `<div style="display:flex;flex-wrap:wrap;gap:7px;align-content:flex-start">${subItems.map(t => `<span contenteditable="true" style="display:inline-flex;border-radius:999px;background:#fff;border:1px solid ${tint(color, 0.52)};padding:5px 9px;font-size:${fs}px;font-weight:700;color:#000">${orgEsc(t)}</span>`).join('')}</div>`
      : `<ul class="desc" data-el="desc" style="margin:0;padding-left:1.1em;font-size:${fs}px;line-height:1.55;color:#000">${subItems.map(t => `<li contenteditable="true">${orgEsc(t)}</li>`).join('')}</ul>`;
    parts.push(fo(centeredX(subW), y + headerH + 8 + listH + 10, subW, subH,
      `<div data-node data-handle="orgSubCard:box" style="width:100%;height:100%;box-sizing:border-box;background:${tint(color, 0.78)};padding:12px 15px;overflow:hidden">${inner}</div>`));
  }
  return parts.join('');
}

function drawOrgSystem() {
  const n = Math.max(3, Math.min(5, S.count));
  const a = S.accent, A = areaPx();
  const W = A.w, H = A.h;
  const lo = lineOpts({ minW: 1, extra: { color: tint(a, -0.15), dash: S.orgLineStyle || S.lineStyle || 'dot' } });
  const topH = Math.max(32, Math.min(54, H * 0.13));
  const midH = Math.max(32, Math.min(50, H * 0.12));
  const gapTop = Math.max(12, H * 0.035);
  const topW = Math.min(W * 0.48, 360);
  const midW = Math.min(W * 0.5, 380);
  const topX = (W - topW) / 2, topY = 0;
  const midX = (W - midW) / 2, midY = topY + topH + gapTop * 1.3;
  const branchY = midY + midH + Math.max(18, H * 0.055);
  const colGap = Math.max(10, Math.min(22, W * 0.018));
  const colW = (W - colGap * (n - 1)) / n;
  const headerH = Math.max(34, Math.min(82, H * 0.15 * Math.max(0.65, Math.min(1.6, +S.orgHeaderH || 1))));
  const blockY = branchY + Math.max(12, H * 0.035);
  const subMode = S.orgSubMode || 'list';
  const wantSub = subMode !== 'none';
  const avail = H - blockY;
  const subBase = wantSub ? Math.max(44, Math.min(94, avail * 0.28)) : 0;
  const subH = wantSub ? Math.max(34, Math.min(avail * 0.48, subBase * Math.max(0.65, Math.min(1.6, +S.orgSubH || 1)))) : 0;
  const listMax = Math.max(58, avail - headerH - (wantSub ? subH + 18 : 8));
  const listBase = Math.max(58, listMax * 0.9);
  const listH = Math.max(58, Math.min(listMax, listBase * Math.max(0.7, Math.min(1.5, +S.orgCardH || 1))));
  const colors = [tint(a, 0.05), tint(a, 0.14), tint(a, 0.22), tint(a, -0.08), tint(a, 0.3)];
  const stroke = `stroke="${lo.color}" stroke-width="${lo.width}" stroke-linecap="square" vector-effect="non-scaling-stroke"${dashAttr(lo.dash, lo.width)}`;
  let inner = '';
  inner += fo(topX, topY, topW, topH, orgTitleBox(S.orgTopLabel || '최고 의사결정', { filled: true, fs: 18, color: a }));
  inner += fo(midX, midY, midW, midH, orgTitleBox(S.orgMidLabel || '전사 총괄 조직', { filled: false, fs: 18, color: a }));
  const centerX = W / 2;
  inner += `<line data-handle="line:corner" x1="${centerX}" y1="${topY + topH}" x2="${centerX}" y2="${midY}" ${stroke}/>`;
  inner += `<line data-handle="line:corner" x1="${centerX}" y1="${midY + midH}" x2="${centerX}" y2="${branchY}" ${stroke}/>`;
  const firstCx = colW / 2, lastCx = W - colW / 2;
  inner += `<line data-handle="line:corner" x1="${firstCx}" y1="${branchY}" x2="${lastCx}" y2="${branchY}" ${stroke}/>`;
  for (let i = 0; i < n; i++) {
    const x = i * (colW + colGap);
    const cx = x + colW / 2;
    inner += `<line data-handle="line:corner" x1="${cx}" y1="${branchY}" x2="${cx}" y2="${blockY}" ${stroke}/>`;
    if (wantSub && i < n - 1) {
      const subY = blockY + headerH + 8 + listH + 10;
      inner += `<line data-handle="line:corner" x1="${cx}" y1="${blockY + headerH + 8 + listH}" x2="${cx}" y2="${subY}" ${stroke}/>`;
    }
    inner += orgDeptBlock(i, x, blockY, colW, headerH, listH, wantSub && i < n - 1 ? subH : 0, colors[i], subMode);
  }
  return `<div style="${bodyBox()}">${svg(W, H, inner, 'height:100%', 'xMidYMid meet')}</div>`;
}

function drawConcentric() {
  const n = S.count, a = S.accent, A = areaPx();
  const cols = series(a, n);
  const sz = Math.min(A.w * 0.5, A.h);
  const cx = sz / 2, cy = A.h / 2;
  let inner = '';
  for (let i = 0; i < n; i++) { const r = sz * 0.46 * ((n - i) / n); inner += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${cols[i]}"/>`; }
  const ring = `<div style="flex:0 0 ${sz.toFixed(0)}px;display:flex;align-items:center">${svg(sz, A.h, inner, 'height:100%')}</div>`;
  const legRoomy = A.h / n - 8 >= 56;
  const leg = legend(n, cols, a, A, { noMedia: true, compact: !legRoomy });
  return `<div style="${bodyBox()};display:flex;gap:16px;align-items:center">${ring}${leg}</div>`;
}

function drawStackVen() {
  const n = S.count, a = S.accent, A = areaPx();
  const cols = series(a, n);
  const sz = Math.min(A.w * 0.5, A.h);
  const maxR = sz / 2, cx = sz / 2;
  const baseY = A.h / 2 + maxR;
  let inner = '';
  for (let i = n - 1; i >= 0; i--) {
    const r = maxR * (i + 1) / n;
    inner += `<circle cx="${cx}" cy="${(baseY - r).toFixed(1)}" r="${r.toFixed(1)}" fill="${cols[i]}"/>`;
  }
  const numFs = Math.max(12, Math.min(17, (2 * maxR / n) * 0.34));
  for (let i = 0; i < n; i++) {
    const yMid = baseY - maxR * (2 * i + 1) / n;
    const tc = luminance(cols[i]) > 0.3 ? tint(a, -0.5) : '#fff';
    inner += `<text x="${cx}" y="${yMid.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${numFs.toFixed(1)}" font-weight="800" fill="${tc}">${String(i + 1).padStart(2, '0')}</text>`;
  }
  const ven = `<div style="flex:0 0 ${sz.toFixed(0)}px;display:flex;align-items:center">${svg(sz, A.h, inner, 'height:100%')}</div>`;
  const legRoomy = A.h / n - 8 >= 56;
  const numChip = i => {
    const tc = luminance(cols[i]) > 0.3 ? tint(a, -0.5) : '#fff';
    return `<div style="flex:0 0 22px;height:22px;border-radius:6px;background:${cols[i]};color:${tc};font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center">${String(i + 1).padStart(2, '0')}</div>`;
  };
  const leg = legend(n, cols, a, A, { noMedia: true, compact: !legRoomy, chip: numChip });
  return `<div style="${bodyBox()};display:flex;gap:${S.donutGap}px;align-items:center">${ven}${leg}</div>`;
}

function draw_hirTrap() { const n = Math.min(S.count, 5), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${hirTrap(a, n, A.h)}</div>`; }
function draw_hirBars() { const n = Math.min(S.count, 5), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${hirBars(a, n, A.h)}</div>`; }
function draw_hirFunnel() { const n = Math.min(S.count, 5), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${hirFunnel(a, n, A.h)}</div>`; }
function draw_hirSteps() { const n = Math.min(S.count, 5), a = S.accent, A = areaPxLive(); return `<div style="${bodyBox()}">${hirSteps(a, n, A.h)}</div>`; }
function draw_hirNest() { const n = Math.min(S.count, 5), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${hirNest(a, n, A.h)}</div>`; }
function draw_hirRows() { const n = Math.min(S.count, 5), a = S.accent, A = areaPx(); return `<div style="${bodyBox()}">${hirRows(a, n, A.h)}</div>`; }

export const layouts = {
  'hi-pyramid': drawPyramid, 'hi-tree': drawTree, 'hi-concentric': drawConcentric, 'hi-stackven': drawStackVen,
  'hi-orgsystem': drawOrgSystem,
  'hir-hirTrap': draw_hirTrap,
  'hir-hirBars': draw_hirBars,
  'hir-hirFunnel': draw_hirFunnel,
  'hir-hirSteps': draw_hirSteps,
  'hir-hirNest': draw_hirNest,
  'hir-hirRows': draw_hirRows,
};
