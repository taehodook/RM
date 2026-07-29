// deck.js — 일반 편집 화면의 다중 슬라이드 관리.
// 각 장은 전체 S 스냅샷과 헤드 문구를 독립 보관하고, 여러 장이면 한 PPTX로 내보낸다.
import { S, notify, subscribe, clearHistory } from './state.js';
import { syncControls } from './panel.js';
import { CATEGORIES, getVariant } from './variants/index.js';
import { downloadPptx, downloadDeckPptx, showToast } from './export.js';

const STORE_KEY = 'slidehunter:deck:v1';
const THEME_KEYS = ['accent', 'accentManual', 'font', 'ratio', 'headTemplate', 'headLayouts'];
const deep = value => JSON.parse(JSON.stringify(value));
const now = () => Date.now();

function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `slide-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readHead() {
  const stage = document.getElementById('stage');
  const text = sel => stage?.querySelector(sel)?.textContent || '';
  return {
    title: text('.head .title'),
    sub: text('.head .sub'),
    index: text('.head .head-index-num'),
    alt: text('.head .head-tab-alt'),
  };
}

function writeHead(head = {}) {
  const stage = document.getElementById('stage');
  const put = (sel, value) => {
    const el = stage?.querySelector(sel);
    if (el && value != null) el.textContent = value;
  };
  put('.head .title', head.title);
  put('.head .sub', head.sub);
  put('.head .head-index-num', head.index);
  put('.head .head-tab-alt', head.alt);
}

function stateSnapshot() {
  return deep({ ...S, previewPos: null });
}

function loadStored() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!data || data.v !== 1 || !Array.isArray(data.slides) || !data.slides.length) return null;
    const slides = data.slides.filter(x => x && x.id && x.state && x.head);
    if (!slides.length) return null;
    // 제거된 1:1 판형의 기존 덱은 표준 4:3으로 이관한다.
    slides.forEach(slide => {
      if (slide.state.ratio === 'r11') slide.state.ratio = 'r43';
    });
    return { v: 1, activeId: slides.some(x => x.id === data.activeId) ? data.activeId : slides[0].id, slides };
  } catch {
    return null;
  }
}

export function initDeckManager() {
  // AI 기획 화면은 자체 덱 관리자가 있으므로 일반 슬라이드 목록을 겹쳐 띄우지 않는다.
  const params = new URLSearchParams(location.search);
  if (params.has('aiDeck') || params.has('aiPage') || params.has('presetSetup')) {
    document.getElementById('deckRail')?.remove();
    return { restored: false, active: false, download: downloadPptx };
  }

  const baseState = stateSnapshot();
  const stored = loadStored();
  const first = {
    id: makeId(),
    state: stateSnapshot(),
    head: readHead(),
    createdAt: now(),
    updatedAt: now(),
  };
  const deck = stored || { v: 1, activeId: first.id, slides: [first] };
  let suspended = false;
  let exporting = false;
  let saveTimer = 0;
  let storageWarned = false;

  const activeSlide = () => deck.slides.find(x => x.id === deck.activeId) || deck.slides[0];
  // PowerPoint 한 파일은 모든 장이 한 판형을 공유한다. 저장된 덱도 현재 장의 판형으로 통일한다.
  const initialRatio = activeSlide()?.state?.ratio === 'r43' ? 'r43' : 'r169';
  deck.slides.forEach(slide => { slide.state.ratio = initialRatio; });

  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(deck));
      storageWarned = false;
    } catch (e) {
      if (!storageWarned) {
        storageWarned = true;
        showToast('슬라이드 저장 공간이 부족해요 · 큰 사진을 줄여주세요');
      }
      console.warn('[deck] localStorage 저장 실패', e);
    }
  }

  function captureActive() {
    if (suspended || exporting) return;
    const slide = activeSlide();
    if (!slide) return;
    slide.state = stateSnapshot();
    slide.head = readHead();
    slide.updatedAt = now();
    // 비율은 슬라이드별 옵션이 아니라 덱 전체 옵션으로 취급한다.
    deck.slides.forEach(item => { item.state.ratio = slide.state.ratio; });
  }

  function saveAndRender() {
    captureActive();
    persist();
    renderRail();
  }

  function scheduleSave() {
    if (suspended || exporting) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveAndRender, 450);
  }

  function applySlide(slide) {
    if (!slide) return;
    suspended = true;
    const restored = { ...deep(baseState), ...deep(slide.state) };
    for (const key of Object.keys(S)) if (!(key in restored)) delete S[key];
    Object.assign(S, restored, { previewPos: null });
    notify();
    writeHead(slide.head);
    syncControls();
    clearHistory();
    suspended = false;
  }

  function switchTo(id) {
    if (id === deck.activeId) return;
    captureActive();
    const slide = deck.slides.find(x => x.id === id);
    if (!slide) return;
    deck.activeId = id;
    applySlide(slide);
    persist();
    renderRail();
  }

  function blankState() {
    const state = deep(baseState);
    for (const key of THEME_KEYS) if (key in S) state[key] = deep(S[key]);
    state.user = {};
    state.previewPos = null;
    state.split = 'off';
    state.zGrid = null;
    state.activePath = '';
    state.soloPane = null;
    return state;
  }

  function addSlide() {
    captureActive();
    const slide = {
      id: makeId(),
      state: blankState(),
      head: {
        title: '제목을 입력하세요',
        sub: '슬라이드 부연 설명을 입력하세요',
        index: String(deck.slides.length + 1).padStart(2, '0'),
        alt: '회사 개요',
      },
      createdAt: now(),
      updatedAt: now(),
    };
    const idx = Math.max(0, deck.slides.findIndex(x => x.id === deck.activeId));
    deck.slides.splice(idx + 1, 0, slide);
    deck.activeId = slide.id;
    applySlide(slide);
    persist();
    renderRail();
    showToast('새 슬라이드를 추가했어요');
  }

  function duplicateSlide(id = deck.activeId) {
    captureActive();
    const sourceIdx = deck.slides.findIndex(x => x.id === id);
    if (sourceIdx < 0) return;
    const source = deck.slides[sourceIdx];
    const slide = {
      ...deep(source),
      id: makeId(),
      createdAt: now(),
      updatedAt: now(),
    };
    deck.slides.splice(sourceIdx + 1, 0, slide);
    deck.activeId = slide.id;
    applySlide(slide);
    persist();
    renderRail();
    showToast('현재 슬라이드를 복제했어요');
  }

  function removeSlide(id) {
    if (deck.slides.length <= 1) {
      showToast('슬라이드는 최소 1장이 필요해요');
      return;
    }
    const idx = deck.slides.findIndex(x => x.id === id);
    if (idx < 0) return;
    const label = (deck.slides[idx].head?.title || `${idx + 1}번 슬라이드`).trim();
    if (!window.confirm(`"${label}" 슬라이드를 삭제할까요?`)) return;
    const wasActive = deck.activeId === id;
    deck.slides.splice(idx, 1);
    if (wasActive) {
      const next = deck.slides[Math.min(idx, deck.slides.length - 1)];
      deck.activeId = next.id;
      applySlide(next);
    }
    persist();
    renderRail();
  }

  function moveSlide(id, delta) {
    captureActive();
    const from = deck.slides.findIndex(x => x.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= deck.slides.length) return;
    const [slide] = deck.slides.splice(from, 1);
    deck.slides.splice(to, 0, slide);
    persist();
    renderRail();
  }

  function slideLabel(slide, index) {
    const title = String(slide.head?.title || '').replace(/\s+/g, ' ').trim();
    return title && title !== '제목을 입력하세요' ? title : `슬라이드 ${index + 1}`;
  }

  function slideMeta(slide) {
    const cat = CATEGORIES.find(x => x.id === slide.state?.cat);
    const variant = getVariant(slide.state?.cat, slide.state?.variant);
    return [cat?.name, variant?.name].filter(Boolean).join(' · ') || '새 슬라이드';
  }

  function renderRail() {
    const list = document.getElementById('deckList');
    const count = document.getElementById('deckCount');
    if (!list || !count) return;
    count.textContent = `${deck.slides.length}장`;
    list.textContent = '';

    deck.slides.forEach((slide, index) => {
      const card = document.createElement('div');
      card.className = `deckCard${slide.id === deck.activeId ? ' on' : ''}`;
      card.dataset.slideId = slide.id;

      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'deckSelect';
      select.title = `${index + 1}번 슬라이드 열기`;
      select.addEventListener('click', () => switchTo(slide.id));

      const thumb = document.createElement('span');
      thumb.className = 'deckThumb';
      thumb.style.setProperty('--deck-accent', slide.state?.accent || '#4A3FC0');
      thumb.innerHTML = '<i></i><b></b><b></b><b></b>';
      const no = document.createElement('span');
      no.className = 'deckNo';
      no.textContent = String(index + 1);
      thumb.appendChild(no);

      const copy = document.createElement('span');
      copy.className = 'deckCopy';
      const title = document.createElement('strong');
      title.textContent = slideLabel(slide, index);
      const meta = document.createElement('small');
      meta.textContent = slideMeta(slide);
      copy.append(title, meta);
      select.append(thumb, copy);

      const actions = document.createElement('div');
      actions.className = 'deckCardActions';
      const action = (icon, titleText, fn, disabled = false) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = titleText;
        btn.innerHTML = `<i class="ti ti-${icon}"></i>`;
        btn.disabled = disabled;
        btn.addEventListener('click', fn);
        return btn;
      };
      actions.append(
        action('arrow-up', '위로 이동', () => moveSlide(slide.id, -1), index === 0),
        action('arrow-down', '아래로 이동', () => moveSlide(slide.id, 1), index === deck.slides.length - 1),
        action('copy', '복제', () => duplicateSlide(slide.id)),
        action('trash', '삭제', () => removeSlide(slide.id), deck.slides.length === 1),
      );
      card.append(select, actions);
      list.appendChild(card);
    });

    const dl = document.getElementById('btnDownloadPptx');
    if (dl && !exporting) {
      dl.innerHTML = `<i class="ti ti-file-type-ppt"></i>${deck.slides.length > 1 ? `PPT ${deck.slides.length}장` : 'PPT'}`;
      dl.title = deck.slides.length > 1
        ? `슬라이드 ${deck.slides.length}장을 하나의 PPT로 저장`
        : '현재 도식을 PPT로 저장 (편집 가능)';
    }
    const all = document.getElementById('deckExport');
    if (all) {
      all.innerHTML = `<i class="ti ti-file-type-ppt"></i>${deck.slides.length > 1 ? `${deck.slides.length}장 전체 PPT` : '현재 장 PPT'}`;
    }
  }

  async function download() {
    captureActive();
    persist();
    if (deck.slides.length === 1) return downloadPptx();
    exporting = true;
    renderRail();
    try {
      const entries = deck.slides.map(slide => ({ state: deep(slide.state), head: deep(slide.head) }));
      return await downloadDeckPptx(entries);
    } finally {
      exporting = false;
      renderRail();
    }
  }

  document.getElementById('deckAdd')?.addEventListener('click', addSlide);
  document.getElementById('deckDuplicate')?.addEventListener('click', () => duplicateSlide());
  document.getElementById('deckExport')?.addEventListener('click', () => {
    document.getElementById('btnDownloadPptx')?.click();
  });

  const stage = document.getElementById('stage');
  stage?.addEventListener('focusout', scheduleSave);
  subscribe(scheduleSave);
  window.addEventListener('beforeunload', () => {
    clearTimeout(saveTimer);
    captureActive();
    persist();
  });

  if (stored) applySlide(activeSlide());
  persist();
  renderRail();

  return {
    restored: !!stored,
    active: true,
    download,
    addSlide,
    duplicateSlide,
    switchTo,
    getDeck: () => deep(deck),
  };
}
