// textmenu.js - quick right-click editing for text-like stage elements.
// The menu lives outside #stage, so export walkers do not pick it up.
import { S, set } from './state.js';
import { weightsOf, WEIGHT_LABEL } from './fonts.js';

const SEL = '[data-el="kw"],[data-el="desc"],[data-el="num"],[data-el="label"]';
const ALIGN_KEY = { kw: 'kwAlign', desc: 'descAlign', label: 'labelAlign' };
const WEIGHT_KEY = { kw: 'kwWeight', desc: 'descWeight', num: 'numWeight', label: 'labelWeight' };
const SCALE_KEY = { kw: 'kwScale', desc: 'descScale' };
const DEFAULT_W = { kw: 700, desc: 400, num: 800, label: 800 };
// 채널별 굵기 드롭다운이 참조할 폰트 — 라벨(STEP 01 등)은 Montserrat 정굵기, 나머지는 현재 본문 폰트.
const WEIGHT_FONT = { label: 'Montserrat' };
const fontForChannel = ch => WEIGHT_FONT[ch] || S.font;
const CH_LABEL = { kw: '키워드', desc: '보조설명', num: '번호', label: '라벨' };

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

function applyAlign(channels, align) {
  const patch = {};
  for (const ch of channels) {
    if (ch === 'num') patch.numPos = align === 'left' ? 'l' : align === 'center' ? 'c' : 'r';
    else if (ALIGN_KEY[ch]) patch[ALIGN_KEY[ch]] = align;
  }
  if (Object.keys(patch).length) set(patch);
}

function applyWeight(channels, w) {
  const patch = {};
  for (const ch of channels) {
    if (WEIGHT_KEY[ch]) patch[WEIGHT_KEY[ch]] = w;
  }
  if (Object.keys(patch).length) set(patch);
}

function stepState(key, delta, lo, hi, digits = 2) {
  const cur = S[key] == null ? 1 : +S[key];
  set({ [key]: +clamp(cur + delta, lo, hi).toFixed(digits) });
}

function applyQuick(channels, act) {
  const patch = {};
  const addScale = delta => {
    for (const ch of channels) {
      const key = SCALE_KEY[ch];
      if (!key) continue;
      const cur = S[key] == null ? 1 : +S[key];
      patch[key] = +clamp(cur + delta, 0.6, 2).toFixed(2);
    }
  };

  if (act === 'sizeDown') addScale(-0.05);
  if (act === 'sizeUp') addScale(0.05);
  if (Object.keys(patch).length) {
    set(patch);
    return;
  }

  if (act === 'kwGapDown' && channels.includes('kw')) stepState('kwGap', -1, 0, 20, 0);
  if (act === 'kwGapUp' && channels.includes('kw')) stepState('kwGap', 1, 0, 20, 0);
  if (act === 'descLineDown' && channels.includes('desc')) stepState('descLh', -0.05, 0.85, 2, 2);
  if (act === 'descLineUp' && channels.includes('desc')) stepState('descLh', 0.05, 0.85, 2, 2);
}

function targetChannels(fromEl) {
  const norm = arr => [...new Set(arr.map(t => (t === 'num' && (S.numPos || 'inline') === 'inline') ? 'kw' : t))];
  const sel = (typeof window.__shSel === 'function' && window.__shSel()) || {};
  const keep = t => t === 'kw' || t === 'desc' || t === 'num' || t === 'label';

  if (sel.level === 'set' && Array.isArray(sel.set)) {
    const cs = sel.set.filter(keep);
    if (cs.length) return norm(cs);
  }
  if (sel.type && keep(sel.type)) return norm([sel.type]);
  if (fromEl) {
    const m = fromEl.closest(SEL);
    if (m) return norm([m.dataset.el]);
  }
  return [];
}

function quickButtons(channels) {
  const canScale = channels.some(ch => SCALE_KEY[ch]);
  const canKwGap = channels.includes('kw');
  const canDescLine = channels.includes('desc');
  if (!canScale && !canKwGap && !canDescLine) return '';

  const btn = (act, label) => `<button class="txtmenu-qbtn" data-act="${act}">${label}</button>`;
  let html = '<div class="txtmenu-sep"></div><div class="txtmenu-head">빠른 조정</div>';
  if (canScale) {
    html += `<div class="txtmenu-qrow"><span>크기</span>${btn('sizeDown', '-')} ${btn('sizeUp', '+')}</div>`;
  }
  if (canKwGap) {
    html += `<div class="txtmenu-qrow"><span>키워드 간격</span>${btn('kwGapDown', '-')} ${btn('kwGapUp', '+')}</div>`;
  }
  if (canDescLine) {
    html += `<div class="txtmenu-qrow"><span>줄간격</span>${btn('descLineDown', '-')} ${btn('descLineUp', '+')}</div>`;
  }
  return html;
}

function openMenu(x, y, channels) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'txtmenu';
  const names = [...new Set(channels)].map(c => CH_LABEL[c] || c).join('·');
  const alignBtns = [
    ['left', '왼쪽', 'M2 4h12M2 8h8M2 12h12'],
    ['center', '가운데', 'M2 4h12M4 8h8M2 12h12'],
    ['right', '오른쪽', 'M2 4h12M6 8h8M2 12h12'],
  ].map(([al, lbl, d]) =>
    `<button class="txtmenu-item" data-align="${al}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="${d}"/></svg><span>${lbl}</span></button>`
  ).join('');

  let html = `<div class="txtmenu-head">${names} 정렬</div><div class="txtmenu-row">${alignBtns}</div>`;
  html += quickButtons(channels);

  const wChannels = channels.filter(c => WEIGHT_KEY[c]);
  const weights = weightsOf(fontForChannel(wChannels[0]));
  if (wChannels.length && weights.length) {
    const curW = +S[WEIGHT_KEY[wChannels[0]]] || DEFAULT_W[wChannels[0]];
    const opts = weights.map(w => `<option value="${w}"${w === curW ? ' selected' : ''}>${WEIGHT_LABEL[w]} · ${w}</option>`).join('');
    html += `<div class="txtmenu-sep"></div><div class="txtmenu-head">${names} 굵기</div><select class="txtmenu-wsel">${opts}</select>`;
  }

  m.innerHTML = html;
  m.addEventListener('mousedown', e => {
    if (!e.target.closest('select')) e.preventDefault();
  });
  m.addEventListener('click', e => {
    const ab = e.target.closest('[data-align]');
    if (ab) {
      applyAlign(channels, ab.dataset.align);
      closeMenu();
      return;
    }
    const qb = e.target.closest('[data-act]');
    if (qb) {
      applyQuick(channels, qb.dataset.act);
    }
  });
  m.addEventListener('change', e => {
    const sel = e.target.closest('.txtmenu-wsel');
    if (sel) {
      applyWeight(channels, +sel.value);
      closeMenu();
    }
  });

  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
  m.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
  menuEl = m;
}

export function initTextMenu() {
  const stage = document.getElementById('stage');
  if (!stage) return;

  stage.addEventListener('contextmenu', e => {
    const hit = e.target.closest(SEL);
    if (!hit) return;
    const channels = targetChannels(e.target);
    if (!channels.length) return;
    e.preventDefault();
    openMenu(e.clientX, e.clientY, channels);
  });

  document.addEventListener('mousedown', e => {
    if (menuEl && !menuEl.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
  }, true);
  window.addEventListener('scroll', closeMenu, true);

  const KMAP = { l: 'left', e: 'center', r: 'right' };
  document.addEventListener('keydown', e => {
    if (!e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const al = KMAP[e.key.toLowerCase()];
    if (!al) return;
    const channels = targetChannels(null);
    if (!channels.length) return;
    e.preventDefault();
    applyAlign(channels, al);
  });
}
