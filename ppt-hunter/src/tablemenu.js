// tablemenu.js — 표(table) 셀 블록선택 + 우클릭 컨텍스트 메뉴 (개선계획 D3-1 1단계).
//   표 대분류에서만 활성. 셀을 mousedown→드래그로 사각 블록 선택 → 우클릭 메뉴로 셀 병합/병합 해제/
//   배경색을 지정한다. 상태는 S.user 단일 통로(undo·자동저장 통합):
//     · 병합  = S.user['tblMerges'] = JSON([{r0,c0,r1,c1}])
//     · 배경  = S.user['tblbg:r:c'] = hex
//   렌더 반영·범위밖 병합 무시는 layouts/table.js(activeMerges/parseMerges)가 담당.
//   export 무오염: 선택 하이라이트·메뉴는 #stage 밖(document.body)에 띄워 SVG/PPT clone에 안 섞인다.
import { S, set } from './state.js';
import { tint } from './colors.js';
import { activeMerges, parseMerges, tblDims } from './layouts/table.js';

// tb-merge는 첫 열(c=0)이 구조적 그룹 rowspan이라 사용자 병합 대상에서 제외 → 값 열만 병합.
const minCol = () => (S.variant === 'tblMerge' ? 1 : 0);

let sel = null;          // 현재 선택 { r0,c0,r1,c1 } (정규화됨) 또는 null
let dragging = false;
let dragStart = null;    // { r, c }
let overlay = null;      // 하이라이트 레이어 (document.body 자식, position:fixed)
let menuEl = null;       // 컨텍스트 메뉴 (document.body 자식)

function bodyEl() { return document.getElementById('body'); }
function cellAt(el) {
  const c = el && el.closest ? el.closest('[data-r][data-c]') : null;
  if (!c || !bodyEl()?.contains(c)) return null;
  return { r: +c.dataset.r, c: +c.dataset.c, el: c };
}
function isTable() { return S.cat === 'table'; }

// 선택 정규화 — 시작·현재 좌표로 사각 범위. tb-merge는 c를 값 열로 클램프.
function normSel(a, b) {
  const mc = minCol();
  return {
    r0: Math.min(a.r, b.r), r1: Math.max(a.r, b.r),
    c0: Math.max(mc, Math.min(a.c, b.c)), c1: Math.max(mc, Math.max(a.c, b.c)),
  };
}

// ── 하이라이트 오버레이 (body 자식·fixed) — 선택된 셀들의 뷰포트 사각을 파란 반투명으로 덮는다. ──
function ensureOverlay() {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'tblSelOverlay';
  overlay.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:55';
  document.body.appendChild(overlay);
  return overlay;
}
function clearOverlay() { if (overlay) overlay.innerHTML = ''; }
function paintOverlay() {
  const ov = ensureOverlay();
  ov.innerHTML = '';
  if (!sel) return;
  const cells = selectedCells();
  const acc = S.accent || '#00704A';
  for (const el of cells) {
    const r = el.getBoundingClientRect();
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`
      + `background:${tint(acc, 0.55)}66;outline:2px solid ${acc};outline-offset:-1px;box-sizing:border-box`;
    ov.appendChild(box);
  }
}

// 현재 선택 사각에 실제 존재하는 셀 DOM(병합 anchor 포함, covered는 DOM에 없음)을 모은다.
function selectedCells() {
  if (!sel) return [];
  const out = [];
  const nodes = bodyEl()?.querySelectorAll('[data-r][data-c]') || [];
  for (const el of nodes) {
    const r = +el.dataset.r, c = +el.dataset.c;
    const rs = (el.style.gridRow.match(/span\s+(\d+)/) || [, 1])[1] | 0 || 1;
    const cs = (el.style.gridColumn.match(/span\s+(\d+)/) || [, 1])[1] | 0 || 1;
    // 셀이 차지하는 범위가 선택 사각과 겹치면 포함(병합 anchor는 span만큼 확장 판정).
    const er = r + rs - 1, ec = c + cs - 1;
    if (r <= sel.r1 && er >= sel.r0 && c <= sel.c1 && ec >= sel.c0) out.push(el);
  }
  return out;
}

// ── 컨텍스트 메뉴 ──────────────────────────────────────────────────────────
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function swatchColors() {
  const a = S.accent || '#00704A';
  // 셀 배경으로 읽히는 연~중 틴트 + 중립 회색. onColor 대비는 텍스트가 짙어 문제 없음.
  return [tint(a, 0.86), tint(a, 0.72), tint(a, 0.55), tint(a, 0.3), '#eef1f4', '#dfe3e8'];
}

function openMenu(x, y) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'tblmenu';
  const canMerge = sel && (sel.r1 > sel.r0 || sel.c1 > sel.c0);
  const overlapsMerge = activeMerges().some(g =>
    sel && g.r0 <= sel.r1 && g.r1 >= sel.r0 && g.c0 <= sel.c1 && g.c1 >= sel.c0);
  const swatches = swatchColors().map(c =>
    `<button class="tblmenu-sw" data-bg="${c}" style="background:${c}" title="${c}"></button>`).join('');
  m.innerHTML =
    `<button class="tblmenu-item" data-act="merge"${canMerge ? '' : ' disabled'}>셀 병합</button>`
    + `<button class="tblmenu-item" data-act="unmerge"${overlapsMerge ? '' : ' disabled'}>병합 해제</button>`
    + `<div class="tblmenu-sep"></div>`
    + `<div class="tblmenu-label">배경색</div>`
    + `<div class="tblmenu-sws">${swatches}`
    + `<button class="tblmenu-sw tblmenu-none" data-bg="" title="없음"></button></div>`;
  document.body.appendChild(m);
  // 화면 밖으로 나가지 않게 위치 보정
  const mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.min(x, window.innerWidth - mw - 6) + 'px';
  m.style.top = Math.min(y, window.innerHeight - mh - 6) + 'px';
  menuEl = m;
  m.addEventListener('mousedown', e => e.stopPropagation()); // 메뉴 클릭이 바깥클릭 해제로 안 새게
  m.addEventListener('click', e => {
    const it = e.target.closest('[data-act]');
    if (it && !it.disabled) { doAction(it.dataset.act); return; }
    const sw = e.target.closest('[data-bg]');
    if (sw) { applyBg(sw.dataset.bg); }
  });
}

// ── 액션: 병합 / 병합 해제 / 배경 ─────────────────────────────────────────
function doAction(act) {
  if (act === 'merge') mergeSel();
  else if (act === 'unmerge') unmergeSel();
  closeMenu();
}

function mergeSel() {
  if (!sel || (sel.r1 === sel.r0 && sel.c1 === sel.c0)) return;
  // 선택과 겹치는 기존 병합은 제거하고 새 병합으로 대체(중첩 병합 방지).
  const kept = parseMerges().filter(g => {
    const r0 = Math.min(g.r0, g.r1), r1 = Math.max(g.r0, g.r1);
    const c0 = Math.min(g.c0, g.c1), c1 = Math.max(g.c0, g.c1);
    return !(r0 <= sel.r1 && r1 >= sel.r0 && c0 <= sel.c1 && c1 >= sel.c0);
  });
  kept.push({ r0: sel.r0, c0: sel.c0, r1: sel.r1, c1: sel.c1 });
  writeMerges(kept);
  clearSelection();
}

function unmergeSel() {
  const kept = parseMerges().filter(g => {
    const r0 = Math.min(g.r0, g.r1), r1 = Math.max(g.r0, g.r1);
    const c0 = Math.min(g.c0, g.c1), c1 = Math.max(g.c0, g.c1);
    return !(sel && r0 <= sel.r1 && r1 >= sel.r0 && c0 <= sel.c1 && c1 >= sel.c0);
  });
  writeMerges(kept);
  clearSelection();
}

// tblMerges 기록 — 빈 배열이면 키 삭제(더미 상태로 복귀). set() 경유 → undo 1건.
function writeMerges(list) {
  const user = { ...S.user };
  if (list.length) user['tblMerges'] = JSON.stringify(list);
  else delete user['tblMerges'];
  set({ user });
}

// 배경 적용 — 선택된 논리 셀 전체(사각 범위 r×c)에 tblbg 지정/해제. 빈 hex = 해제(더미 복귀).
function applyBg(hex) {
  if (!sel) { closeMenu(); return; }
  const user = { ...S.user };
  for (let r = sel.r0; r <= sel.r1; r++) {
    for (let c = sel.c0; c <= sel.c1; c++) {
      const key = `tblbg:${r}:${c}`;
      if (hex) user[key] = hex; else delete user[key];
    }
  }
  set({ user });
  closeMenu();
  clearSelection();
}

// ── 선택 상태 관리 ─────────────────────────────────────────────────────────
function clearSelection() { sel = null; dragging = false; dragStart = null; clearOverlay(); }

// ── 배선 ──────────────────────────────────────────────────────────────────
export function initTableMenu() {
  const stage = document.getElementById('stage');
  if (!stage || stage.__tblMenuBound) return;
  stage.__tblMenuBound = true;

  // 드래그 시작 — 셀 위에서만. 편집 중(contenteditable 포커스)엔 선택 안 시작(텍스트 편집 우선).
  document.addEventListener('mousedown', e => {
    if (!isTable()) { return; }
    if (e.button !== 0) return;                 // 좌클릭만 드래그 시작
    if (menuEl && menuEl.contains(e.target)) return;
    const hit = cellAt(e.target);
    if (!hit) { if (!(menuEl && menuEl.contains(e.target))) { clearSelection(); closeMenu(); } return; }
    // 셀 안 글자를 더블클릭 편집하려는 경우와 충돌하지 않게: 단일 mousedown은 선택 시작만 하고
    // 텍스트 편집(contenteditable)은 그대로 동작한다(preventDefault 안 함).
    dragging = true;
    dragStart = { r: hit.r, c: hit.c };
    sel = null;                 // 실제 드래그(다른 셀로 이동)해야 선택 확정 — 단순 클릭·편집과 비충돌
    closeMenu();
    clearOverlay();
  });

  document.addEventListener('mousemove', e => {
    if (!dragging || !isTable()) return;
    const hit = cellAt(e.target);
    if (!hit) return;
    if (hit.r === dragStart.r && hit.c === dragStart.c && !sel) return; // 아직 같은 셀 → 선택 미확정
    sel = normSel(dragStart, hit);
    paintOverlay();
  });

  document.addEventListener('mouseup', () => { if (dragging) dragging = false; });

  // 우클릭 — 표 셀 위에서만 커스텀 메뉴(기본 메뉴 차단). 선택 없으면 클릭한 셀 1칸을 선택으로.
  document.addEventListener('contextmenu', e => {
    if (!isTable()) return;
    const hit = cellAt(e.target);
    if (!hit) return;                           // 표 밖 우클릭은 브라우저 기본 메뉴 유지
    e.preventDefault();
    const inSel = sel && hit.r >= sel.r0 && hit.r <= sel.r1 && hit.c >= sel.c0 && hit.c <= sel.c1;
    if (!inSel) { sel = normSel({ r: hit.r, c: hit.c }, { r: hit.r, c: hit.c }); }
    paintOverlay();
    openMenu(e.clientX, e.clientY);
  });

  // 바깥 클릭 → 메뉴·선택 해제. 스크롤/리사이즈 → 오버레이 desync 방지로 해제.
  document.addEventListener('mousedown', e => {
    if (menuEl && !menuEl.contains(e.target)) closeMenu();
  }, true);
  window.addEventListener('scroll', () => { closeMenu(); clearSelection(); }, true);
  window.addEventListener('resize', () => { closeMenu(); clearSelection(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); clearSelection(); } });

  // 대분류가 표가 아니게 되면 선택·메뉴 정리(구독).
  import('./state.js').then(({ subscribe }) => subscribe(() => {
    if (!isTable()) { closeMenu(); clearSelection(); }
    else if (sel) paintOverlay();  // 재렌더 후 하이라이트 재배치
  }));
}
