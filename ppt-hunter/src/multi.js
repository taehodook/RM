// multi.js — 멀티 도식 슬라이드 컴포저(#18) Phase 2 v3: 격자 트리 구역 컴포저.
// UX(2026-07-10 사용자 확정):
//   · 패널 구역 메뉴 없음 — 구역 간격은 작업화면 거터의 주황 드래그 핸들로.
//   · 구역 우클릭 → [구역 쪼개기…] 창(가로/세로/여백 ▲▼ 스테퍼) → 그 구역을 격자로 재분할.
//   · 쪼갠 묶음: 1클릭=전체(그룹) 선택 → 다시 클릭=개별 칸 선택. 개별 칸은 우클릭 [구역 삭제].
//   · Ctrl+클릭=같은 묶음 안 다중선택 → 우클릭 [선택 통합](직사각형이면 병합).
//   · 구역 클릭 → 대분류/형태 클릭 → 그 구역에만 삽입(프리셋 무시: 항목4·도형만).
//   · 분할 켜면 기존 도식은 soloPane에 치워두고, "한 장" 복귀 시 복원.
// 구현 원칙: state.js·panel.js·index.html 무수정. 구역 키는 부팅 시 S에 심는다
//   (DEFAULTS 밖 = 형태 전환 리셋 제외, S 안 = undo·자동저장 자동 편승).
// 모델: S.zGrid = 격자 트리. grid={rows[fr],cols[fr],gap,cells[]}, cell={r,c,rs,cs,off?,content,sub}.
//   S = "활성 칸(leaf)"의 도식 상태(기존 패널·리사이즈·편집이 무변경으로 활성 칸에 작동).
//   선택 상태(그룹/다중)는 일시적이라 모듈 로컬(undo 오염 방지).
import { S, set } from './state.js';
import { render } from './renderer.js';
import { withContext, snapshotState } from './context.js';
import { bodyPx } from './layout-core.js';
import { MEASURED } from './formmeta-measured.js';   // A-2 실측 최소 크기(스텁이면 {} = 차단 없음)

// 세그 노출은 3개(한 장·가로분할=좌우·세로분할=상하). 'wide' 프리셋은 저장분 호환용으로만 유지.
const MODES = [['off', '한 장'], ['half', '가로분할'], ['rows', '세로분할']];
const ZONE_COL = '#d3d9e0';          // 구역 테두리·사이 선(중립 회색 — 도식의 검정 선과 구분)
const SEL_COL = '#ff7e36';           // 그룹/다중 선택 표시(UI 주황)
const FRESH = JSON.parse(JSON.stringify(snapshotState())); // state.js 기본값(부팅 초입 순정 S)

const paneStateOf = () => snapshotState();
const freshPane = () => JSON.parse(JSON.stringify(FRESH));
const splitOn = () => S.split !== 'off' && !!S.zGrid;
const clampN = (v, lo, hi, d) => { const n = +v; return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const deep = o => JSON.parse(JSON.stringify(o));

// ── 격자 트리 헬퍼 ──
function newGrid(nRows, nCols, gap) {
  return { rows: Array(nRows).fill(1), cols: Array(nCols).fill(1), gap,
    cells: Array.from({ length: nRows * nCols }, (_, k) => (
      { r: Math.floor(k / nCols), c: k % nCols, rs: 1, cs: 1, content: null, sub: null })) };
}
const PRESETS = {
  half: () => newGrid(1, 2, 14),
  wide: () => { const g = newGrid(1, 2, 14); g.cols = [2, 1]; return g; },
  rows: () => newGrid(2, 1, 14),
};
const parsePath = s => s === '' || s == null ? [] : String(s).split('.').map(Number);
function cellAt(root, pathStr) {
  let g = root, cell = null;
  for (const i of parsePath(pathStr)) { cell = g && g.cells[i]; if (!cell) return null; g = cell.sub; }
  return cell;
}
function gridOf(root, pathStr) { // path의 칸이 속한 grid
  const p = parsePath(pathStr);
  let g = root;
  for (const i of p.slice(0, -1)) { g = g.cells[i]?.sub; if (!g) return null; }
  return g;
}

// 일시 선택 상태(모듈 로컬 — undo 대상 아님)
let groupSel = null;            // '묶음 전체선택' 중인 부모 칸 path(문자열)
const multiSel = new Set();     // Ctrl 다중선택된 leaf path들(같은 부모 한정)
let pendingInsert = 0;

// ── 부팅 ──
export function initMulti() {
  if (!('split' in S)) {
    Object.assign(S, { split: 'off', zGrid: null, activePath: '', soloPane: null,
      zonePad: 12, zoneRound: 1, zoneBorder: 'line', zoneLine: 'off' });
  }
  injectComposeCss();
  buildStageSeg();
  buildZoneMenu();
  for (const id of ['gallery', 'variants']) {
    document.getElementById(id)?.addEventListener('click', () => {
      if (splitOn()) pendingInsert = performance.now();
    }, true);
  }
  window.__SHM = { setSplit, activate, renderAll, splitCell, mergeCells, removeCell, splitZoneV };
}

// ── 분할 켜기/끄기 ──
export function setSplit(mode) {
  const cur = splitOn() ? S.split : 'off';
  if (mode === cur) return;
  groupSel = null; multiSel.clear();
  if (mode === 'off') {
    const patch = { split: 'off', zGrid: null, activePath: '', soloPane: null };
    if (S.soloPane) Object.assign(patch, S.soloPane);   // 치워둔 단일 도식 복원
    set(patch);
    return;
  }
  const patch = { split: mode, zGrid: PRESETS[mode](), activePath: '0' };
  if (cur === 'off') patch.soloPane = paneStateOf();     // 분할 시작 — 기존 도식 스태시
  set(patch);
}

// ── 칸 활성화(선택) ──
export function activate(pathStr) {
  if (!splitOn() || pathStr === S.activePath) return;
  syncDown();
  const target = cellAt(S.zGrid, pathStr);
  if (!target || target.off || target.sub) return;
  set(target.content ? { activePath: pathStr, ...target.content } : { activePath: pathStr });
  // 선택 상태(resize.js 지역)는 구역-지역 개념이라 구역이 바뀌면 무효 → 이벤트로 느슨하게 통지(순환 import 방지)
  document.dispatchEvent(new CustomEvent('sh:zoneswitch'));
}
function syncDown(inserting) {
  const leaf = cellAt(S.zGrid, S.activePath);
  if (leaf && !leaf.sub && !leaf.off && (inserting || leaf.content)) leaf.content = paneStateOf();
}

// ── 트리 편집(전부 set 경유 = undo 1건) ──
export function splitCell(pathStr, nCols, nRows, gap) {
  const z = deep(S.zGrid);
  const cell = cellAt(z, pathStr);
  if (!cell || cell.off) return;
  cell.sub = newGrid(clampN(nRows, 1, 6, 2), clampN(nCols, 1, 6, 2), clampN(gap, 0, 40, 12));
  if (cell.content) { cell.sub.cells[0].content = cell.content; cell.content = null; } // 기존 도식은 첫 칸으로
  groupSel = null; multiSel.clear();
  set({ zGrid: z, activePath: `${pathStr}.0` });
}
export function removeCell(pathStr) {
  const z = deep(S.zGrid);
  const cell = cellAt(z, pathStr);
  if (!cell) return;
  cell.off = true; cell.content = null; cell.sub = null;
  groupSel = null; multiSel.delete(pathStr);
  set({ zGrid: z, activePath: S.activePath === pathStr ? '' : S.activePath });
}
export function mergeCells(pathStrs) {
  if (!pathStrs || pathStrs.length < 2) return false;
  const parent = pathStrs[0].split('.').slice(0, -1).join('.');
  if (!pathStrs.every(p => p.split('.').slice(0, -1).join('.') === parent)) return false;
  const z = deep(S.zGrid);
  const cells = pathStrs.map(p => cellAt(z, p));
  if (cells.some(c => !c || c.off || c.sub)) return false;
  // 선택 bbox가 빈틈없는 직사각형인지 검증(구멍 있으면 병합 불가)
  const r0 = Math.min(...cells.map(c => c.r)), r1 = Math.max(...cells.map(c => c.r + c.rs));
  const c0 = Math.min(...cells.map(c => c.c)), c1 = Math.max(...cells.map(c => c.c + c.cs));
  const area = cells.reduce((a, c) => a + c.rs * c.cs, 0);
  if (area !== (r1 - r0) * (c1 - c0)) return false;
  const keep = cells[0];
  keep.r = r0; keep.c = c0; keep.rs = r1 - r0; keep.cs = c1 - c0;
  keep.content = cells.find(c => c.content)?.content || null;
  for (const c of cells.slice(1)) { c.off = true; c.content = null; }
  groupSel = null; multiSel.clear();
  set({ zGrid: z, activePath: pathStrs[0] });
  return true;
}

// 구역 삽입 정규화: 진입 프리셋 무시 — 기본값 + 지금 고른 형태 + 항목4·도형만.
function applyZoneDefaults() {
  const keep = { cat: S.cat, variant: S.variant };
  Object.assign(S, freshPane(), keep, { count: 4, textMode: 'none', cell: 'text', user: {} });
}

// ── 렌더 루프 ──
export function renderAll() {
  const body = document.getElementById('body');
  syncSplitUI();
  document.body.classList.toggle('shMulti', splitOn());
  if (!splitOn()) {
    document.body.classList.remove('shCompose');
    if (body.dataset.multi) { body.removeAttribute('style'); delete body.dataset.multi; }
    render();
    return;
  }
  const inserting = pendingInsert && (performance.now() - pendingInsert < 300);
  pendingInsert = 0;
  if (inserting) {
    const leaf = cellAt(S.zGrid, S.activePath);
    if (leaf && !leaf.sub && !leaf.off) applyZoneDefaults();
  }
  syncDown(inserting);
  const activeLeaf = cellAt(S.zGrid, S.activePath);
  document.body.classList.toggle('shCompose', !(activeLeaf && activeLeaf.content));

  body.dataset.multi = '1';
  body.style.cssText = 'position:relative;width:100%;height:100%;min-height:0';
  body.innerHTML = '';
  renderGrid(S.zGrid, body, '');
}

function renderGrid(grid, container, prefix) {
  container.style.display = 'grid';
  container.style.gridTemplateColumns = grid.cols.map(f => `${f}fr`).join(' ');
  container.style.gridTemplateRows = grid.rows.map(f => `${f}fr`).join(' ');
  container.style.gap = `${grid.gap}px`;
  const round = Math.round(12 * clampN(S.zoneRound, 0, 2, 1));
  const pad = clampN(S.zonePad, 0, 60, 12);

  grid.cells.forEach((cell, i) => {
    if (cell.off) return;                                  // 삭제된 칸 = 빈 자리
    const pathStr = prefix ? `${prefix}.${i}` : String(i);
    const active = pathStr === S.activePath;
    const inGroup = groupSel && pathStr.startsWith(groupSel + '.');
    const inMulti = multiSel.has(pathStr);
    const shell = document.createElement('div');
    shell.dataset.zone = pathStr;
    const outline = inMulti || inGroup ? `2.5px solid ${SEL_COL}`
      : active ? `2px solid ${S.accent}` : '1.5px dashed #cfd5dc';
    shell.style.cssText = `position:relative;min-width:0;min-height:0;display:flex;box-sizing:border-box;`
      + `grid-row:${cell.r + 1} / span ${cell.rs};grid-column:${cell.c + 1} / span ${cell.cs};`
      + `border-radius:${round}px;`
      + (S.zoneBorder === 'line' && !cell.sub ? `border:1.5px solid ${ZONE_COL};` : '')
      + `outline:${outline};outline-offset:2px`;
    container.appendChild(shell);

    if (cell.sub) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:relative;flex:1 1 auto;min-width:0;min-height:0';
      shell.appendChild(wrap);
      renderGrid(cell.sub, wrap, pathStr);
    } else {
      const inner = document.createElement('div');
      inner.dataset.zoneBody = pathStr;                    // export(export.js)가 구역별 native 차트/표 좌표·스킵 기준으로 사용
      // 채움 방식은 구역별(cell.pad): 0=테두리에 딱 맞게 / n=여백. 미설정이면 전역 기본.
      const cellPad = cell.pad != null ? clampN(cell.pad, 0, 60, pad) : pad;
      inner.style.cssText = `position:relative;flex:1 1 auto;min-width:0;min-height:0;margin:${cellPad}px`;
      shell.appendChild(inner);
      if (cell.content || active) {
        if (cell.content) {
          const nom = bodyPx();
          const dim = (inner.clientWidth > 0 && inner.clientHeight > 0)
            ? { w: inner.clientWidth, h: inner.clientHeight }
            : { w: Math.round(nom.w / grid.cols.length), h: Math.round(nom.h / grid.rows.length) };
          // A-2 한계치 안내(2026-07-10 확정): 구역이 형태 실측 최소 크기(MEASURED) 미달이면
          //   깨진 도식 대신 안내 고스트. cell.content는 보존 — 구역을 다시 넓히면 자동 복원.
          const st = active ? S : cell.content;
          const mm = MEASURED[`${st.cat}/${st.variant}`];
          if (mm && typeof mm.minW === 'number' && typeof mm.minH === 'number'
            && (dim.w + 2 < mm.minW || dim.h + 2 < mm.minH)) { // +2px = 반올림·서브픽셀 허용(경계 구역 과차단 방지)
            inner.dataset.zoneBlocked = '1';                 // export.js visitZones가 native emit 스킵 기준으로 사용
            inner.innerHTML = blockedGhost();
          } else {
            const ctx = active ? { paneDim: dim } : { ...cell.content, paneDim: dim };
            withContext(ctx, () => render(inner));
            if (!active) {
              inner.querySelectorAll('[contenteditable]').forEach(n => n.removeAttribute('contenteditable'));
              document.getElementById('iconAlert')?.remove();
            }
          }
        } else { inner.innerHTML = ghost(true, cellPad === 0); wireFillToggle(inner, pathStr); }
      } else inner.innerHTML = ghost(false);
      if (!active) shell.appendChild(makeCover(pathStr));
      if (active && cell.content) shell.appendChild(makeHeightHandle(pathStr)); // 아래변 드래그 → 비움/채움
      if (active) { // 코너(대각)·우변(가로) 리사이즈 — 빈 구역도 크기 조절 가능
        shell.appendChild(makeCornerHandle(pathStr));
        shell.appendChild(makeEdgeHandle(pathStr));
      }
    }
  });
  drawGutters(grid, container, prefix);
}

// ── 활성 구역 아래변 드래그: 위로 줄이면 "비울까요/채울까요" — 채움=아래에 새 빈 구역 생성 ──
function makeHeightHandle(pathStr) {
  const bar = document.createElement('div');
  bar.dataset.uiLayer = '1';
  bar.title = '위로 드래그해서 구역 높이 줄이기';
  bar.style.cssText = 'position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);width:34px;height:7px;'
    + `border-radius:99px;background:${SEL_COL};cursor:ns-resize;z-index:8;box-shadow:0 0 0 2px #fff`;
  bar.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const shell = bar.parentElement;
    const rect = shell.getBoundingClientRect();
    // 드래그 프리뷰: 가이드 선 + 아래 영역 딤(실제 분할은 선택 후)
    const guide = document.createElement('div');
    guide.dataset.uiLayer = '1';
    guide.style.cssText = `position:absolute;left:0;right:0;top:100%;height:0;border-top:2px dashed ${SEL_COL};z-index:9;pointer-events:none`;
    const dim = document.createElement('div');
    dim.dataset.uiLayer = '1';
    dim.style.cssText = 'position:absolute;left:0;right:0;top:100%;bottom:0;background:rgba(255,126,54,.08);z-index:7;pointer-events:none';
    shell.append(guide, dim);
    let ratio = 1;
    const move = ev => {
      ratio = clampN((ev.clientY - rect.top) / rect.height, 0.15, 1, 1);
      guide.style.top = dim.style.top = `${(ratio * 100).toFixed(1)}%`;
    };
    const up = ev => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (ratio >= 0.92) { guide.remove(); dim.remove(); return; }   // 거의 안 줄임 = 취소
      // pointerup 직후 발생하는 click이 문서 레벨 팝업닫기에 잡힌다 → 그 click이 지나간 다음 틱에 연다.
      const r = Math.round(ratio * 100) / 100;
      setTimeout(() => openFillPrompt(ev.clientX, ev.clientY, pathStr, r, () => { guide.remove(); dim.remove(); }), 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  return bar;
}
function openFillPrompt(x, y, pathStr, ratio, cancel) {
  closeZonePopups();
  const dlg = document.createElement('div');
  dlg.id = 'zoneSplitDlg';
  dlg.style.cssText = `position:fixed;left:${Math.max(8, x - 90)}px;top:${y + 8}px;z-index:91;background:#fff;`
    + 'border:1px solid #e2e5ea;border-radius:12px;box-shadow:0 10px 32px rgba(15,23,42,.2);padding:12px 14px;font-size:12px';
  dlg.addEventListener('click', e => e.stopPropagation());
  dlg.innerHTML = '<div style="font-weight:800;margin-bottom:9px;color:#1c2430">아래쪽을 어떻게 할까요?</div>'
    + '<div style="display:flex;gap:6px">'
    + `<button id="zfFill" style="border:0;border-radius:7px;background:${SEL_COL};color:#fff;font-weight:700;padding:7px 11px;cursor:pointer">새 구역 채우기</button>`
    + '<button id="zfEmpty" style="border:1.5px solid #e2e5ea;border-radius:7px;background:#fff;color:#5b6472;font-weight:600;padding:7px 11px;cursor:pointer">비워두기</button>'
    + '<button id="zfNo" style="border:1.5px solid #e2e5ea;border-radius:7px;background:#fff;color:#aab2be;padding:7px 9px;cursor:pointer">취소</button></div>';
  document.body.appendChild(dlg);
  const done = fill => { cancel(); closeZonePopups(); if (fill != null) splitZoneV(pathStr, ratio, fill); };
  dlg.querySelector('#zfFill').addEventListener('click', () => done(true));
  dlg.querySelector('#zfEmpty').addEventListener('click', () => done(false));
  dlg.querySelector('#zfNo').addEventListener('click', () => done(null));
}
// 세로 2분할 적용: 위=기존 도식, 아래=새 빈 구역(fill) 또는 빈 공간(!fill=off)
export function splitZoneV(pathStr, ratio, fill) {
  const z = deep(S.zGrid);
  const cell = cellAt(z, pathStr);
  if (!cell || cell.off || cell.sub) return;
  const parentGap = gridOf(z, pathStr)?.gap ?? 12;
  cell.sub = newGrid(2, 1, parentGap);
  cell.sub.rows = [ratio, Math.round((1 - ratio) * 100) / 100];
  cell.sub.cells[0].content = cell.content;
  if (!fill) cell.sub.cells[1].off = true;
  cell.content = null;
  groupSel = null; multiSel.clear();
  set({ zGrid: z, activePath: `${pathStr}.0` });
}

function ghost(active, fit) {
  // 활성 빈 구역: 대분류 넣기 전에 "채움 방식"을 구역별로 먼저 고른다(테두리에 딱 맞게 / 여백 있게).
  const fillBtns = active
    ? `<div style="display:flex;gap:5px;margin-top:4px">`
      + fillBtn('fit', '테두리에 딱 맞게', fit) + fillBtn('pad', '여백 있게', !fit) + `</div>`
    : '';
  return `<div data-ui-layer="1" style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;`
    + `justify-content:center;gap:7px;color:#aab2be;font-size:12px;font-weight:600;text-align:center">`
    + `<i class="ti ti-shape-plus" style="font-size:24px;opacity:.7"></i>`
    + `<div>${active ? '왼쪽에서 대분류를 고르면<br>이 구역에 들어갑니다' : '클릭해서 선택 · 우클릭으로 쪼개기'}</div>`
    + fillBtns + `</div>`;
}
// A-2 차단 고스트: 구역이 형태 최소 크기 미달일 때. data-ui-layer="1"(빈 값 금지 — A-3에서
//   빈 값 속성이 export 진리성 검사를 못 통과해 PPT로 새는 버그 전례) → walk 자동 제외.
function blockedGhost() {
  return `<div data-ui-layer="1" style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;`
    + `justify-content:center;gap:7px;color:#aab2be;font-size:12px;font-weight:600;text-align:center;`
    + `padding:8px;box-sizing:border-box">`
    + `<i class="ti ti-arrows-maximize" style="font-size:22px;opacity:.7"></i>`
    + `<div>구역이 좁아 이 도식을 표시할 수 없어요<br>구역을 넓히거나 간단한 형태로 바꿔주세요</div></div>`;
}

function fillBtn(mode, label, on) {
  return `<button data-zfill="${mode}" style="border:1.5px solid ${on ? SEL_COL : '#e2e5ea'};`
    + `color:${on ? SEL_COL : '#8a93a0'};background:#fff;border-radius:7px;padding:4px 9px;`
    + `font-size:11px;font-weight:700;cursor:pointer">${label}</button>`;
}
function wireFillToggle(inner, pathStr) {
  inner.querySelectorAll('[data-zfill]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const z = deep(S.zGrid);
    const cell = cellAt(z, pathStr);
    if (!cell) return;
    cell.pad = b.dataset.zfill === 'fit' ? 0 : clampN(S.zonePad, 0, 60, 12);
    set({ zGrid: z });
  }));
}

function makeCover(pathStr) {
  const cover = document.createElement('div');
  cover.dataset.uiLayer = '1';
  cover.dataset.zoneCover = pathStr;
  cover.style.cssText = 'position:absolute;inset:0;z-index:6;cursor:pointer;background:transparent';
  cover.addEventListener('click', e => {
    e.stopPropagation();
    onZoneClick(pathStr, e);
  });
  return cover;
}

// 선택 계층: 하위 칸은 1클릭=묶음 전체 → 2클릭=개별. Shift/Ctrl+클릭=같은 격자 안 다중선택(PPT식).
const parentOf = pathStr => parsePath(pathStr).slice(0, -1).join('.');
function onZoneClick(pathStr, e) {
  const p = parsePath(pathStr);
  const parent = parentOf(pathStr);
  if (e.ctrlKey || e.shiftKey) {
    // 다른 격자의 선택이 남아 있으면 리셋(통합은 같은 격자 안에서만 성립)
    if (multiSel.size && parentOf([...multiSel][0]) !== parent) multiSel.clear();
    // PPT처럼: 활성 칸이 같은 격자면 첫 Shift클릭부터 [활성+클릭] 2개가 선택되게 시드
    if (!multiSel.size && S.activePath && S.activePath !== pathStr && parentOf(S.activePath) === parent) {
      multiSel.add(S.activePath);
    }
    multiSel.has(pathStr) ? multiSel.delete(pathStr) : multiSel.add(pathStr);
    groupSel = null;
    renderAll();
    return;
  }
  multiSel.clear();
  if (p.length > 1 && groupSel !== parent) { groupSel = parent; renderAll(); return } // 1클릭=묶음
  groupSel = null;
  activate(pathStr);                                                                   // 2클릭(또는 최상위)=개별
}

// ESC: 팝업 → 다중/묶음 선택 → 활성 칸 순으로 해제(PPT식 단계 해제). 텍스트 편집 중엔 양보.
function escClear(e) {
  if (!splitOn() || (e.target && e.target.isContentEditable)) return;
  if (groupSel || multiSel.size) { groupSel = null; multiSel.clear(); renderAll(); return; }
  if (S.activePath) {
    syncDown(); set({ activePath: '' });
    document.dispatchEvent(new CustomEvent('sh:zoneswitch')); // 활성 해제도 구역 전환 — 지역 선택 상태 무효
  }
}

// ── 거터: 사이 선 + 트랙(행높이/열너비) 경계 핸들 + 여백(gap) 핸들 ──
// 긴 막대(중앙) = 경계 드래그로 양옆/위아래 트랙 크기 조절("위에꺼끼리·왼쪽꺼끼리 높이/너비 조절").
// 작은 점(거터 끝) = 여백(gap) 조절.
function drawGutters(grid, container, prefix) {
  const W = container.clientWidth, H = container.clientHeight;
  if (!W || !H) return;
  const gap = grid.gap;
  const lineOn = S.zoneLine && S.zoneLine !== 'off';
  const centers = (frs, size) => {
    const total = frs.reduce((a, b) => a + b, 0), usable = size - gap * (frs.length - 1);
    let acc = 0; const out = [];
    for (let k = 0; k < frs.length - 1; k++) { acc += frs[k]; out.push({ k: k + 1, pos: usable * acc / total + gap * k + gap / 2 }); }
    return out;
  };
  const mk = (css, title) => {
    const d = document.createElement('div');
    d.dataset.uiLayer = '1';
    if (title) d.title = title;
    d.style.cssText = css;
    container.appendChild(d);
    return d;
  };
  centers(grid.cols, W).forEach(({ k, pos }) => {
    if (lineOn) mk(`position:absolute;left:${(pos - 0.5).toFixed(1)}px;top:0;bottom:0;width:0;border-left:1px ${S.zoneLine} ${ZONE_COL};pointer-events:none`);
    dragWire(mk(`position:absolute;left:${(pos - 3.5).toFixed(1)}px;top:50%;transform:translateY(-50%);width:7px;height:30px;`
      + `border-radius:99px;background:${SEL_COL};cursor:ew-resize;z-index:8;box-shadow:0 0 0 2px #fff`, '드래그해서 좌우 너비 조절'),
    'x', d => trackDrag(grid, 'cols', k, d, W)).dataset.ztrack = 'cols';
    dragWire(mk(`position:absolute;left:${(pos - 5).toFixed(1)}px;top:6px;width:10px;height:10px;border-radius:50%;`
      + `background:#fff;border:2.5px solid ${SEL_COL};cursor:ew-resize;z-index:8`, '드래그해서 여백 조절'),
    'x', d => { grid.gap = clampN(grid.gap0 + d, 0, 60, grid.gap); }).dataset.zgap = 'x';
  });
  centers(grid.rows, H).forEach(({ k, pos }) => {
    if (lineOn) mk(`position:absolute;top:${(pos - 0.5).toFixed(1)}px;left:0;right:0;height:0;border-top:1px ${S.zoneLine} ${ZONE_COL};pointer-events:none`);
    dragWire(mk(`position:absolute;top:${(pos - 3.5).toFixed(1)}px;left:50%;transform:translateX(-50%);height:7px;width:30px;`
      + `border-radius:99px;background:${SEL_COL};cursor:ns-resize;z-index:8;box-shadow:0 0 0 2px #fff`, '드래그해서 위아래 높이 조절'),
    'y', d => trackDrag(grid, 'rows', k, d, H)).dataset.ztrack = 'rows';
    dragWire(mk(`position:absolute;top:${(pos - 5).toFixed(1)}px;left:6px;width:10px;height:10px;border-radius:50%;`
      + `background:#fff;border:2.5px solid ${SEL_COL};cursor:ns-resize;z-index:8`, '드래그해서 여백 조절'),
    'y', d => { grid.gap = clampN(grid.gap0 + d, 0, 60, grid.gap); }).dataset.zgap = 'y';
  });
}
// 경계 k 이동: 드래그 px → fr 재배분(k-1 트랙 ↔ k 트랙, 최소 0.12fr 보장)
function trackDrag(grid, key, k, deltaPx, sizePx) {
  const frs = grid[`${key}0`];                      // 드래그 시작 시점 스냅샷
  const total = frs.reduce((a, b) => a + b, 0);
  const usable = sizePx - grid.gap * (frs.length - 1);
  const dFr = deltaPx / usable * total;
  const a = frs[k - 1] + dFr, b = frs[k] - dFr;
  if (a < 0.12 || b < 0.12) return;
  const next = [...frs];
  next[k - 1] = Math.round(a * 1000) / 1000;
  next[k] = Math.round(b * 1000) / 1000;
  grid[key] = next;
}
// 코너/우변 리사이즈: 활성 칸이 속한 격자의 열(과 행) fr을 대각(또는 가로 전용)으로 조정.
// 경계 선택 — 뒤(오른쪽/아래) 경계가 있으면 그걸(정방향), 없으면 앞(왼쪽/위) 경계를(부호반전:
// 앞 경계를 앞으로 밀면 칸이 커지므로). 1트랙뿐이라 경계가 없으면 그 축은 무시(null).
function frBoundary(start, span, len) {
  if (start + span < len) return { k: start + span, sign: 1 };
  if (start > 0) return { k: start, sign: -1 };
  return null;
}
function zoneResize(pathStr, dx, dy, w, h, withRows) {
  const grid = gridOf(S.zGrid, pathStr);
  const cell = grid && cellAt(S.zGrid, pathStr);
  if (!grid || !cell) return;
  const bx = frBoundary(cell.c, cell.cs, grid.cols.length);
  if (bx) trackDrag(grid, 'cols', bx.k, dx * bx.sign, w);
  if (withRows) {
    const by = frBoundary(cell.r, cell.rs, grid.rows.length);
    if (by) trackDrag(grid, 'rows', by.k, dy * by.sign, h);
  }
}
// 핸들(el)→shell→컨테이너 순. 컨테이너 크기가 trackDrag의 usable 기준(px).
function contSize(el) {
  const cont = el.parentElement?.parentElement;
  return { w: cont?.clientWidth || 0, h: cont?.clientHeight || 0 };
}
// 활성 구역 우하단 대각 리사이즈(cols·rows 동시).
function makeCornerHandle(pathStr) {
  const el = document.createElement('div');
  el.dataset.uiLayer = '1';
  el.dataset.zcorner = '1';
  el.title = '드래그해서 구역 크기 조절(대각)';
  el.style.cssText = 'position:absolute;right:-6px;bottom:-6px;width:11px;height:11px;border-radius:3px;'
    + `background:${SEL_COL};cursor:nwse-resize;z-index:9;box-shadow:0 0 0 2px #fff`;
  dragWire(el, 'xy', (d, ctx) => zoneResize(pathStr, d.dx, d.dy, ctx.w, ctx.h, true), () => contSize(el));
  return el;
}
// 활성 구역 우변 가로 전용 리사이즈(cols만). 아래변은 makeHeightHandle이 차지.
function makeEdgeHandle(pathStr) {
  const el = document.createElement('div');
  el.dataset.uiLayer = '1';
  el.dataset.zedge = 'x';
  el.title = '드래그해서 구역 좌우 너비 조절';
  el.style.cssText = 'position:absolute;right:-4px;top:50%;transform:translateY(-50%);width:7px;height:30px;'
    + `border-radius:99px;background:${SEL_COL};cursor:ew-resize;z-index:9;box-shadow:0 0 0 2px #fff`;
  dragWire(el, 'x', (d, ctx) => zoneResize(pathStr, d, 0, ctx.w, ctx.h, false), () => contSize(el));
  return el;
}
// 드래그 공통 배선: 라이브 미리보기(직접 mutate) → 놓으면 set() 커밋 = undo 1건.
// axis 'x'|'y'=단일축(apply(delta)), 'xy'=대각(apply({dx,dy})). onStart는 pointerdown 시점
// 컨텍스트(예: 컨테이너 크기)를 캡처해 apply 2번째 인자로 넘긴다. move는 delta만 갱신하고
// rAF 한 프레임에 한 번만 apply+renderAll(구역 많을 때 매 move 전체 재렌더 버벅임 방지).
function dragWire(el, axis, apply, onStart) {
  // (반환값에 식별 속성을 달 수 있게 el을 돌려준다)
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX, sy = e.clientY;
    const ctx = onStart ? onStart() : null;
    const pre = deep(S.zGrid);
    // 시작 스냅샷을 대상 grid 객체에 심는다(trackDrag·gap이 참조). 커밋/취소 시 제거.
    walkGrids(S.zGrid, g => { g.rows0 = [...g.rows]; g.cols0 = [...g.cols]; g.gap0 = g.gap; });
    let raf = 0, last = null;
    const flush = () => {
      raf = 0;
      if (last == null) return;
      apply(last, ctx);
      renderAll();
    };
    const move = ev => {
      last = axis === 'xy' ? { dx: ev.clientX - sx, dy: ev.clientY - sy }
        : (axis === 'x' ? ev.clientX - sx : ev.clientY - sy);
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (raf) { cancelAnimationFrame(raf); flush(); }   // 대기 중 프레임 있으면 마지막 위치 확정
      walkGrids(S.zGrid, g => { delete g.rows0; delete g.cols0; delete g.gap0; });
      const after = S.zGrid;
      S.zGrid = pre;                                // 되돌린 뒤 set → pushUndo가 "이전" 스냅샷을 갖게
      set({ zGrid: after });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  return el;
}
function walkGrids(grid, fn) {
  fn(grid);
  for (const c of grid.cells) if (c.sub) walkGrids(c.sub, fn);
}

// ── 구역 우클릭 → 쪼개기 창 직행(메뉴 없음). 삭제·통합은 창 하단 상황별 버튼. ──
function buildZoneMenu() {
  document.addEventListener('contextmenu', e => {
    if (!splitOn()) return;
    const shell = e.target.closest('[data-zone]');
    if (!shell) return;
    const pathStr = shell.dataset.zone;
    const leaf = cellAt(S.zGrid, pathStr);
    // 활성 칸의 "도식 내용" 위 우클릭은 기존 텍스트/미디어 메뉴에 양보(빈 칸·비활성 칸만)
    if (pathStr === S.activePath && leaf?.content && !e.target.closest('[data-ui-layer]')) return;
    e.preventDefault();
    openSplitDialog(e.clientX, e.clientY, pathStr);
  });
  document.addEventListener('click', () => closeZonePopups());
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const hadPopup = !!document.getElementById('zoneSplitDlg');
    closeZonePopups();
    if (!hadPopup) escClear(e);                    // 팝업이 없었을 때만 선택 해제 단계로
  });
}
function closeZonePopups() {
  document.getElementById('zoneSplitDlg')?.remove();
}
// px ↔ cm: PPT 16:9 슬라이드 폭 33.867cm를 현재 무대 폭에 대응(다운로드 시 실제 cm와 일치).
const SLIDE_CM = 33.867;
function pxPerCm() {
  const w = document.getElementById('stage')?.clientWidth;
  return w ? w / SLIDE_CM : 26;
}
function openSplitDialog(x, y, pathStr) {
  closeZonePopups();
  const grid = gridOf(S.zGrid, pathStr);
  const p = parsePath(pathStr);
  const gapCm = Math.round(((grid ? grid.gap : 12) / pxPerCm()) * 10) / 10;
  const dlg = document.createElement('div');
  dlg.id = 'zoneSplitDlg';
  dlg.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:91;background:#fff;border:1px solid #e2e5ea;`
    + 'border-radius:12px;box-shadow:0 10px 32px rgba(15,23,42,.2);padding:12px 14px;font-size:12px;width:172px';
  dlg.addEventListener('click', e => e.stopPropagation());
  const num = (id, label, val, min, max, step) =>
    `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">`
    + `<label style="font-weight:600;color:#5b6472">${label}</label>`
    + `<input id="${id}" type="number" min="${min}" max="${max}" step="${step || 1}" value="${val}" `
    + `style="width:62px;padding:4px 6px;border:1.5px solid #e2e5ea;border-radius:7px;font-size:12px;font-weight:700;text-align:center"></div>`;
  // 다중선택 중 우클릭 = 통합이 1순위 동작(PPT식) — 통합 버튼을 맨 위에 크게.
  const mergeBtn = multiSel.size >= 2
    ? `<button id="zsMerge" style="width:100%;border:0;border-radius:7px;background:${SEL_COL};color:#fff;`
      + `font-weight:700;padding:8px 0;cursor:pointer;margin-bottom:10px">선택 ${multiSel.size}칸 통합</button>`
    : '';
  dlg.innerHTML = `<div style="font-weight:800;margin-bottom:10px;color:#1c2430">구역 쪼개기</div>`
    + mergeBtn
    + num('zsCols', '가로 (칸)', 2, 1, 6)
    + num('zsRows', '세로 (칸)', 2, 1, 6)
    + num('zsGap', '여백 (cm)', gapCm, 0, 1.5, 0.1)
    + `<div style="display:flex;gap:6px;margin-top:4px">`
    + `<button id="zsOk" style="flex:1;border:1.5px solid ${SEL_COL};border-radius:7px;background:${multiSel.size >= 2 ? '#fff' : SEL_COL};color:${multiSel.size >= 2 ? SEL_COL : '#fff'};font-weight:700;padding:7px 0;cursor:pointer">쪼개기</button>`
    + `<button id="zsNo" style="border:1.5px solid #e2e5ea;border-radius:7px;background:#fff;color:#5b6472;padding:7px 10px;cursor:pointer">취소</button></div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('#zsMerge')?.addEventListener('click', () => {
    const ok = mergeCells([...multiSel]);
    closeZonePopups();
    if (!ok) alert('붙어 있는 직사각형 모양만 통합할 수 있습니다');
  });
  // 하위 칸이면 삭제 링크
  if (p.length > 1) {
    const foot = document.createElement('div');
    foot.style.cssText = 'margin-top:9px';
    const a = document.createElement('span');
    a.textContent = '이 구역 삭제';
    a.style.cssText = 'font-size:11px;font-weight:700;color:#e8472a;cursor:pointer;text-decoration:underline';
    a.addEventListener('click', e => { e.stopPropagation(); closeZonePopups(); removeCell(pathStr); });
    foot.appendChild(a);
    dlg.appendChild(foot);
  }
  dlg.querySelector('#zsOk').addEventListener('click', () => {
    const gapPx = Math.round(clampN(+dlg.querySelector('#zsGap').value, 0, 1.5, 0.5) * pxPerCm());
    splitCell(pathStr, +dlg.querySelector('#zsCols').value, +dlg.querySelector('#zsRows').value, gapPx);
    closeZonePopups();
  });
  dlg.querySelector('#zsNo').addEventListener('click', () => closeZonePopups());
}

// 구역 삽입 시 프리셋 무시용 — renderAll에서 호출되는 위치 유지
// ── 컴포즈 모드 CSS(빈 구역 선택 중: 대분류/형태 갤러리만) ──
function injectComposeCss() {
  if (document.getElementById('shMultiCss')) return;
  const st = document.createElement('style');
  st.id = 'shMultiCss';
  st.textContent = [
    'body.shCompose .panel > .sec{display:none !important}',
    'body.shCompose .panel > .sec:has(#gallery){display:block !important}',
    'body.shCompose .panel > .sec:has(#variants){display:block !important}',
  ].join('\n');
  document.head.appendChild(st);
}

// ── 무대 우상단 미니 세그(분할 진입/복귀) ──
function buildStageSeg() {
  const stage = document.getElementById('stage');
  if (!stage || document.getElementById('splitSeg')) return;
  const seg = document.createElement('div');
  seg.id = 'splitSeg';
  seg.dataset.uiLayer = '1';
  seg.style.cssText = 'position:absolute;top:6px;right:8px;z-index:30;display:flex;gap:2px;'
    + 'background:rgba(255,255,255,.92);border:1px solid #e2e5ea;border-radius:8px;padding:2px;'
    + 'font-size:11px;opacity:.45;transition:opacity .15s';
  seg.addEventListener('mouseenter', () => { seg.style.opacity = '1'; });
  seg.addEventListener('mouseleave', () => { seg.style.opacity = '.45'; });
  for (const [m, label] of MODES) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.split = m;
    b.style.cssText = 'border:0;border-radius:6px;padding:3px 8px;cursor:pointer;background:transparent;font-weight:700;color:#5b6472';
    b.addEventListener('click', () => setSplit(m));
    seg.appendChild(b);
  }
  stage.appendChild(seg);
}
export function syncSplitUI() {
  const seg = document.getElementById('splitSeg');
  if (!seg) return;
  const cur = splitOn() ? S.split : 'off';
  seg.querySelectorAll('button').forEach(b => {
    const on = b.dataset.split === cur;
    b.style.background = on ? 'var(--ui,#ff7e36)' : 'transparent';
    b.style.color = on ? '#fff' : '#5b6472';
  });
}
