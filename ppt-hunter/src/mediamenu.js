// mediamenu.js - icon/photo quick context menu.
import { S, set } from './state.js';
import { openMediaSwap, setMediaPasteTarget } from './media.js';
import { getManipRoot } from './context.js'; // BUG C: 멀티 분할 시 미디어 인덱스를 활성 구역 지역 인덱스로

const SEL = '[data-el="icon"],[data-el="photo"]';
const LABEL = { icon: '&#50500;&#51060;&#53080;', photo: '&#49324;&#51652;' };
const T = {
  quickEdit: '&#48736;&#47480; &#54200;&#51665;',
  replace: '&#44368;&#52404;',
  size: '&#53356;&#44592;',
  gap: '&#44036;&#44201;',
  round: '&#46181;&#44544;&#44592;',
  delete: '&#49325;&#51228;',
  square: '&#45348;&#47784;',
  circle: '&#50896;',
  none: '&#50630;&#51020;',
  horizontal: '&#51340;&#50864;',
  vertical: '&#49345;&#54616;',
  fit: '&#47582;&#52644;',
};

let menuEl = null;

function closeMenu() {
  if (menuEl) {
    menuEl.remove();
    menuEl = null;
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function stepState(key, delta, lo, hi, digits = 2) {
  const cur = S[key] == null ? 1 : +S[key];
  set({ [key]: +clamp(cur + delta, lo, hi).toFixed(digits) });
}

function mediaTargetFromEvent(e) {
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
  for (const node of path) {
    if (node?.dataset && (node.dataset.el === 'icon' || node.dataset.el === 'photo')) return node;
    if (node?.closest) {
      const hit = node.closest(SEL);
      if (hit) return hit;
    }
  }

  if (typeof document.elementsFromPoint === 'function') {
    for (const node of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (node?.dataset && (node.dataset.el === 'icon' || node.dataset.el === 'photo')) return node;
      if (node?.closest) {
        const hit = node.closest(SEL);
        if (hit) return hit;
      }
    }
  }

  return e.target?.closest?.(SEL) || null;
}

function targetInfo(hit) {
  const type = hit?.dataset?.el;
  if (type !== 'icon' && type !== 'photo') return null;
  const list = [...getManipRoot().querySelectorAll(`[data-el="${type}"]`)]; // BUG C: 지역 인덱스
  const idx = Math.max(0, list.indexOf(hit));
  return { type, idx };
}

function selectedMediaInfo() {
  const sel = typeof window.__shSel === 'function' ? window.__shSel() : null;
  const type = sel?.type === 'icon' || sel?.type === 'photo'
    ? sel.type
    : (S.cell === 'icon' || S.cell === 'photo' ? S.cell : null);
  if (!type) return null;

  const list = [...getManipRoot().querySelectorAll(`[data-el="${type}"]`)]; // BUG C: 지역 인덱스(sel.idx도 지역이라 정합)
  if (!list.length) return null;
  const idx = Math.max(0, Math.min(sel?.type === type ? (sel.idx || 0) : 0, list.length - 1));
  return { type, idx, hit: list[idx] };
}

function applyQuick(type, act) {
  if (act === 'remove') {
    set({ cell: 'text' });
    closeMenu();
    return;
  }
  if (act === 'roundDown') { stepState('mediaRound', -0.1, 0, 2, 2); return; }
  if (act === 'roundUp') { stepState('mediaRound', 0.1, 0, 2, 2); return; }

  if (type === 'icon') {
    if (act === 'sizeDown') { stepState('iconScale', -0.05, 0.5, 1.6, 2); return; }
    if (act === 'sizeUp') { stepState('iconScale', 0.05, 0.5, 1.6, 2); return; }
    if (act === 'gapDown') { stepState('iconGap', -1, 4, 28, 0); return; }
    if (act === 'gapUp') { stepState('iconGap', 1, 4, 28, 0); return; }
    if (act === 'shapeSquare') { set({ iconShape: 'square' }); return; }
    if (act === 'shapeCircle') { set({ iconShape: 'circle' }); return; }
    if (act === 'shapeBare') { set({ iconShape: 'bare' }); return; }
  }

  if (type === 'photo') {
    if (act === 'sizeDown') { stepState('photoScale', -0.05, 0.5, 1.6, 2); return; }
    if (act === 'sizeUp') { stepState('photoScale', 0.05, 0.5, 1.6, 2); return; }
    if (act === 'gapDown') { stepState('photoGap', -1, 2, 28, 0); return; }
    if (act === 'gapUp') { stepState('photoGap', 1, 2, 28, 0); return; }
    if (act === 'fillX') { set({ photoMode: 'fillx' }); return; }
    if (act === 'fillY') { set({ photoMode: 'filly' }); return; }
    if (act === 'fit') { set({ photoMode: 'logo' }); return; }
  }
}

function row(label, minusAct, plusAct) {
  return `<div class="medmenu-qrow"><span>${label}</span><button class="medmenu-qbtn" data-act="${minusAct}">-</button><button class="medmenu-qbtn" data-act="${plusAct}">+</button></div>`;
}

function openMenu(x, y, info, anchorRect) {
  closeMenu();
  const { type, idx } = info;
  const m = document.createElement('div');
  m.className = 'medmenu';
  m.dataset.mediaType = type; m.dataset.mediaIdx = String(idx); // 감사용 메타(교체가 쓸 지역 인덱스 — 동작 무영향)
  const modeBtns = type === 'icon'
    ? `<div class="medmenu-row"><button data-act="shapeSquare">${T.square}</button><button data-act="shapeCircle">${T.circle}</button><button data-act="shapeBare">${T.none}</button></div>`
    : `<div class="medmenu-row"><button data-act="fillX">${T.horizontal}</button><button data-act="fillY">${T.vertical}</button><button data-act="fit">${T.fit}</button></div>`;

  m.innerHTML = `
    <div class="medmenu-head">${LABEL[type]} ${T.quickEdit}</div>
    <button class="medmenu-main" data-act="replace">${T.replace}</button>
    ${row(T.size, 'sizeDown', 'sizeUp')}
    ${row(T.gap, 'gapDown', 'gapUp')}
    ${row(T.round, 'roundDown', 'roundUp')}
    <div class="medmenu-sep"></div>
    ${modeBtns}
    <button class="medmenu-danger" data-act="remove">${T.delete}</button>
  `;

  m.addEventListener('mousedown', e => e.preventDefault());
  m.addEventListener('click', e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'replace') {
      closeMenu();
      setMediaPasteTarget({ type, idx });
      openMediaSwap(type, idx, anchorRect);
      return;
    }
    applyQuick(type, act);
  });

  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
  m.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
  menuEl = m;
}

export function initMediaMenu() {
  const stage = document.getElementById('stage');
  if (!stage) return;

  document.addEventListener('contextmenu', e => {
    let hit = mediaTargetFromEvent(e);
    let info = targetInfo(hit);
    // 텍스트 요소(라벨·키워드·설명·번호)를 직접 우클릭하면 미디어 메뉴로 가로채지 않는다 —
    //   아이콘 선택 상태의 selectedMediaInfo 폴백이 STEP 라벨 굵기 우클릭을 삼키던 문제(textmenu에 양보).
    const onText = e.target?.closest?.('[data-el="kw"],[data-el="desc"],[data-el="num"],[data-el="label"]');
    if (!hit || !info) {
      if (onText) return;
      const fallback = selectedMediaInfo();
      if (fallback && stage.contains(e.target)) {
        hit = fallback.hit;
        info = { type: fallback.type, idx: fallback.idx };
      }
    }

    const inStage = !!hit && (stage.contains(hit) || !!hit.closest?.('#stage'));
    if (!hit || !inStage || !info) return;

    e.preventDefault();
    e.stopPropagation();
    const x = e.clientX;
    const y = e.clientY;
    const rect = hit.getBoundingClientRect();
    setTimeout(() => openMenu(x, y, info, rect), 0);
  }, true);

  document.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (menuEl && !menuEl.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
  }, true);
}
