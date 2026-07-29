// resize.js — 무대 위 직접 조작 리사이즈 (작업4 MVP: 본문 카드 그룹)
// 카드영역에 hover하면 우/하/우하코너 핸들이 뜨고, 드래그로 전역 스케일 상태를 바꾼다.
//   우엣지 = cardWidth, 하엣지 = cardScale, 코너 = 둘 다. (슬라이더와 양방향 동기화)
// 모드리스: 핸들(작은 바)만 드래그 대상 → 카드 본체 클릭은 기존 글자편집 유지(contenteditable 충돌 없음).
// 카드 스케일은 전역 상태라 하나를 끌면 모든 카드가 일괄 변한다(="동일 위계 일괄 선택").
import { S, set, subscribe } from './state.js';
import { openMediaSwap, setMediaPasteTarget } from './media.js';
import { getManipRoot } from './context.js'; // 멀티 분할 시 활성 구역 셸로 요소쿼리·인덱스 스코프(2026-07-10 BUG A·B·C)

const LO = 0.5, HI = 1;          // cardWidth/cardScale 범위 (index.html 슬라이더와 동일)
const clamp = v => Math.max(LO, Math.min(HI, v));

export function initResize() {
  const stage = document.getElementById('stage');
  const body = document.getElementById('body');
  if (!stage || !body) return;

  // 스왑 "번쩍" 효과 keyframes (1회 주입)
  if (!document.getElementById('numflash-kf')) {
    const st = document.createElement('style'); st.id = 'numflash-kf';
    st.textContent = '@keyframes numflash{0%{transform:scale(1);filter:brightness(1)}28%{transform:scale(1.32);filter:brightness(1.7)}100%{transform:scale(1);filter:brightness(1)}}';
    document.head.appendChild(st);
  }
  // 번호↔미디어 스왑 직후: 재렌더된 모든 번호 배지를 한 번 번쩍이게(맛). rAF로 새 DOM 확보 후 적용.
  const flashNums = () => requestAnimationFrame(() =>
    stage.querySelectorAll('[data-el="num"]').forEach(b => { b.style.animation = 'numflash .34s ease'; }));
  const focusPanel = type => window.dispatchEvent(new CustomEvent('sh:stage-select', { detail: { type } }));

  const layer = document.createElement('div');
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6;display:none';
  stage.appendChild(layer);
  const mk = dir => {
    const h = document.createElement('div');
    h.dataset.dir = dir;
    h.style.cssText = 'position:absolute;pointer-events:auto;background:var(--ui);border-radius:4px;'
      + 'box-shadow:0 0 0 2px #fff;opacity:.85;transition:opacity .1s;'
      + 'cursor:' + (dir === 'e' ? 'ew-resize' : dir === 's' ? 'ns-resize' : 'nwse-resize');
    h.onmouseenter = () => h.style.opacity = '1';
    h.onmouseleave = () => h.style.opacity = '.85';
    layer.appendChild(h);
    return h;
  };
  const hE = mk('e'), hS = mk('s'), hC = mk('se');
  const place = (el, l, t, w, h) => { el.style.left = l + 'px'; el.style.top = t + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; };

  // bodyBox() wrapper. 전체 프레임([data-frame])이 끼면 그 안의 bodyBox를 본다.
  //   새 프레임 구조: [data-frame] > [data-frame-bg](배경) + 콘텐츠 래퍼(z-index:1) → 콘텐츠 래퍼의 첫 자식이 bodyBox.
  const cardArea = () => {
    // BUG A: 멀티 분할 중엔 활성 구역 셸([data-zone]) 안 렌더 컨테이너(inner=margin div, #body 대응)를
    //   host로 삼는다. 단일 모드(root=#stage)에서는 종전대로 #body. host.firstElementChild가 도식 루트.
    const root = getManipRoot();
    const host = root === stage ? body : root.firstElementChild;
    if (!host) return null;
    const f = host.firstElementChild;
    if (!(f && f.hasAttribute('data-frame'))) return f;
    const content = f.querySelector(':scope > div:not([data-frame-bg])'); // 배경면 제외, z-index:1 콘텐츠 래퍼
    return content ? content.firstElementChild : null;
  };
  let dragging = null, start = null, pending = null;

  function layout() {
    const area = cardArea();
    if (!area) { layer.style.display = 'none'; return; }
    const sr = stage.getBoundingClientRect(), ar = area.getBoundingClientRect();
    const x = ar.left - sr.left, y = ar.top - sr.top, w = ar.width, h = ar.height;
    const fill = S.vAlign === 'fill';
    place(hE, x + w - 3, y + h / 2 - 18, 6, 36);
    hS.style.display = fill ? 'none' : '';
    if (!fill) place(hS, x + w / 2 - 18, y + h - 3, 36, 6);
    place(hC, x + w - 7, y + h - 7, 14, 14);
    layer.style.display = '';
  }

  // hover 추적 — 드래그 중이 아닐 때만 핸들 위치 갱신
  stage.addEventListener('mousemove', () => { if (!dragging) layout(); });
  stage.addEventListener('mouseleave', () => { if (!dragging) layer.style.display = 'none'; });

  layer.addEventListener('mousedown', e => {
    const h = e.target.closest('[data-dir]'); if (!h) return;
    e.preventDefault();
    dragging = h.dataset.dir;
    { const hk = []; if (dragging.includes('e')) hk.push('cardWidth'); if (dragging.includes('s')) hk.push('cardScale'); hotSliders(hk); }
    start = { x: e.clientX, y: e.clientY, w: S.cardWidth, h: S.cardScale, bw: body.clientWidth, bh: body.clientHeight };
    document.body.style.userSelect = 'none';
  });
  window.addEventListener('mousemove', e => {
    if (!dragging) return;
    let nw = start.w, nh = start.h;
    if (dragging.includes('e')) nw = clamp(start.w + (e.clientX - start.x) * 2 / start.bw); // margin auto 중앙기준 양쪽
    if (dragging.includes('s')) { const lo = S.cell === 'text' ? 0.1 : 0.5; nh = Math.max(lo, Math.min(HI, start.h + (e.clientY - start.y) / start.bh)); } // 글자만 하한 0.1 — 패널 슬라이더와 일치
    const area = cardArea();
    if (area) { // 미리보기(재렌더 없이 wrapper 직접) — 핸들도 따라가도록 layout 재실행
      if (dragging.includes('e')) area.style.width = Math.round(nw * 100) + '%';
      if (dragging.includes('s') && S.vAlign !== 'fill') area.style.height = Math.round(nh * 100) + '%';
      layout();
    }
    pending = { nw, nh };
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    const d = dragging; dragging = null;
    document.body.style.userSelect = '';
    if (pending) {
      const p = {};
      if (d.includes('e')) p.cardWidth = pending.nw;
      if (d.includes('s') && S.vAlign !== 'fill') p.cardScale = pending.nh;
      pending = null;
      if (Object.keys(p).length) { set(p); syncSliders(); } // 확정 → 재렌더 + 좌측 슬라이더 표시 동기화
    }
  });

  // 좌측 패널 슬라이더 핸들·수치 표시를 드래그 결과에 맞춘다(슬라이더는 단방향이라 수동 갱신)
  function syncSliders() {
    const pairs = [['cardWidth', 'cardWidthV'], ['cardScale', 'cardScaleV'], ['iconScale', 'iconScaleV'], ['iconGap', 'iconGapV'], ['photoScale', 'photoScaleV'], ['photoGap', 'photoGapV'], ['mediaRound', 'mediaRoundV'], ['kwGap', 'kwGapV'], ['descLh', 'descLhV']];
    for (const [id, vid] of pairs) {
      const el = document.getElementById(id), vEl = document.getElementById(vid);
      if (el) el.value = S[id];
      if (vEl) vEl.textContent = id === 'descLh' ? (+S[id]).toFixed(2)
        : id === 'mediaRound' ? Math.round(+S[id] * 100)
        : (id === 'kwGap' || id === 'iconGap' || id === 'photoGap') ? Math.round(+S[id])
          : Math.round(+S[id] * 100);
    }
  }

  // 본문에서 드래그 중인 조작에 대응하는 좌측 슬라이더 row를 강조 → 어느 슬라이더로 미세조정할지 보이게.
  function hotSliders(keys) {
    document.querySelectorAll('.ctrl.sld-hot').forEach(c => c.classList.remove('sld-hot'));
    for (const k of keys) {
      const el = document.getElementById(k) || document.getElementById(`opt_${k}`);
      if (el && el.closest('.ctrl')) el.closest('.ctrl').classList.add('sld-hot');
    }
  }

  // ── 계층 선택(사진·아이콘) + 크기 드래그 (작업4 1단계) ──
  // 요소 싱글클릭 → 동일 계층 전체 선택(하이라이트)·대표요소에 코너 핸들. 드래그 = 정비율 크기(전역 scale).
  const SCALE = {
    icon: { key: 'iconScale', lo: 0.5, hi: 1.6 }, photo: { key: 'photoScale', lo: 0.5, hi: 1.6 },
    kw: { key: 'kwScale', lo: 0.6, hi: 2 }, desc: { key: 'descScale', lo: 0.6, hi: 2 },
    num: { key: 'cardNumScale', lo: 0.5, hi: 2 }, // 6방 번호: 클릭=선택→코너핸들 크기. 드래그=스왑(아래 nDrag, 별도)
    disc: { key: 'circleScale', lo: 0.5, hi: 1.3 }, // R6(작업4): 원 disc 클릭 선택→코너 드래그로 원 크기(circleScale)
    label: { key: 'circleLabelScale', lo: 0.6, hi: 2 }, // v15.4 2A: 원형 위 라벨(STEP) 클릭 선택→코너 드래그로 크기
    phase: { key: 'vRoadPhaseW', lo: 0.6, hi: 1.8 },
    roadCard: { key: 'roadCardH', lo: 0.7, hi: 1.5 },
    orgHeader: { key: 'orgHeaderH', lo: 0.65, hi: 1.6 },
    swotLeft: { key: 'swotLeftW', lo: 0.6, hi: 1.8 },
    divider: { key: 'lineW', lo: 0.25, hi: 4.5 },
    accent: { key: 'edgeThick', lo: 2, hi: 16 },
    swotChip: { key: 'swotChipCount', lo: 2, hi: 6 },
    leftshape: { key: 'lstMediaW', lo: 0.55, hi: 4 },
    badge: { key: 'cmpBadgeScale', lo: 0.5, hi: 1.5 }, // v15.4 2A: 비교 배지(%) 크기
    stepnum: { key: 'numScale', lo: 0.25, hi: 1.8 }, // v15.4 2A: 순서 큰 번호 크기
    sbadge: { key: 'cmpBadgeSymScale', lo: 0.6, hi: 1.8 }, // v15.4 2A: 대칭 배지 크기
    stat: { key: 'fscale', lo: 0.5, hi: 1.8 },
  };
  const GAP = {
    icon: { key: 'iconGap', lo: 4, hi: 28, dir: 'x', sign: 1 },
    photo: { key: 'photoGap', lo: 2, hi: 28, dir: 'x', sign: 1 },
    kw: { key: 'kwGap', lo: 0, hi: 20, dir: 'y', sign: 1 },
    desc: { key: 'descLh', lo: 0.85, hi: 2, dir: 'y', sign: 1, rate: 0.01 },
    kwMove: { key: 'kwShiftY', lo: -60, hi: 60, dir: 'y', sign: 1, rate: 0.35, bounded: true },
    descMove: { key: 'descShiftY', lo: -60, hi: 60, dir: 'y', sign: 1, rate: 0.35, bounded: true },
    labelMove: { key: 'circleLabelShiftY', lo: -50, hi: 50, dir: 'y', sign: 1, rate: 0.35, bounded: true },
  };
  const USER_MOVE_TYPES = new Set(['icon', 'photo', 'num', 'stat', 'stepnum', 'badge', 'sbadge', 'phase', 'roadCard', 'leftshape', 'orgHeader', 'accent']);
  const MEDIA_ROUND = { key: 'mediaRound', lo: 0, hi: 2, dir: 'x', sign: 1, rate: 0.01 };
  const selLayer = document.createElement('div');
  selLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:7';
  stage.appendChild(selLayer);
  let selType = null, selIdx = 0, selLevel = null, selSet = null, selScope = null, sDrag = null, sStart = null; // v15.4 2B: selLevel='set'(원+키워드+설명 세트)|'type'(개별)
  let lastSelType = null;
  let iconSub = null; // C: 아이콘 부분선택 — 같은 렌더 크기끼리 묶은 idx 배열(null=전체). 2클릭 진입, 그룹만 코너 드래그로 크기 조절.
  // BUG B: 요소 쿼리를 활성 구역 셸로 스코프 → 선택 하이라이트·핸들 좌표·selIdx(=미디어 교체/붙여넣기 인덱스)가
  //   지역 인덱스가 된다. 단일 모드에서는 root=#stage라 종전과 동일.
  const allEls = t => [...getManipRoot().querySelectorAll(`[data-el="${t}"]`)];
  const inScope = el => !selScope || !!el.closest(`[data-scope="${selScope}"]`);
  const els = t => allEls(t).filter(inScope);
  const refEl = () => { const a = els(selType); return a[selIdx] || a[0] || null; };
  // v15.4 2B: 원형 칸 세트 구성 — 화면에 존재하는 원형 요소 타입(원·위라벨·키워드·설명).
  const CIRCLE_SET = ['disc', 'label', 'kw', 'desc'];
  const circleSetTypes = () => CIRCLE_SET.filter(t => els(t).length);
  // v15.4 A: 네모 카드 세트 — 큰번호(순서 prcNum)·배지(비교/강조수치) + 키워드+설명(타입 전역).
  //   1클릭=그 칸 채널 다 비례조절, 재클릭=개별. stepnum·badge는 존재하는 형태에서만 필터로 합류.
  //   작은 6방 번호(num)/아이콘/사진은 제외(각자 교체·스왑·스왑드래그 UI라 현행 개별 유지).
  const CARD_SET = ['stepnum', 'badge', 'kw', 'desc'];
  const cardSetTypes = () => CARD_SET.filter(t => els(t).length);
  const clearSel = () => { selType = null; selLevel = null; selSet = null; selScope = null; iconSub = null; lastSelType = null; };
  document.addEventListener('sh:zoneswitch', () => { clearSel(); applySel(); }); // 선택 상태는 구역-지역 개념 — 구역이 바뀌면 무효(multi.js가 발화)
  const iconKey = el => 'iconscale:' + (el.dataset.idx ?? allEls('icon').indexOf(el)); // per-icon 배율 상태키
  // C: 크기 통일 — 대상 아이콘의 per 배율(iconscale:i) 제거 → 전역 iconScale 크기로 균일 복원.
  //   idxList 없으면 전체(전체선택), 있으면 그 그룹만(부분선택).
  function resetIconSizes(idxList) {
    const list = els('icon');
    const targets = idxList || list.map((_, i) => i);
    const u = { ...(S.user || {}) };
    let changed = false;
    targets.forEach(i => { const el = list[i]; if (!el) return; const k = iconKey(el); if (u[k] != null) { delete u[k]; changed = true; } });
    if (changed) { set({ user: u }); syncSliders(); }
  }
  // 통일 버튼(흰 배경+테두리 — 주황 "교체" 버튼과 구분). idxList=제거 대상.
  const addUnifyBtn = (leftPx, topPx, idxList) => {
    const b = document.createElement('button');
    b.textContent = '크기통일';
    b.style.cssText = `position:absolute;left:${leftPx}px;top:${topPx}px;pointer-events:auto;border:1.5px solid var(--ui,#ff7e36);border-radius:6px;background:#fff;color:var(--ui,#ff7e36);font-weight:700;font-size:11px;padding:3px 9px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.28);white-space:nowrap`;
    b.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); };
    b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); resetIconSizes(idxList); };
    selLayer.appendChild(b);
  };
  const addGapHandle = (leftPx, topPx, gapType, label, minW = 20, cursor = 'ns-resize') => {
    const g = document.createElement('div');
    g.dataset.h = '1'; g.dataset.axis = 'gap'; g.dataset.gapType = gapType;
    g.style.cssText = `position:absolute;left:${leftPx}px;top:${topPx}px;min-width:${minW}px;height:20px;padding:0 5px;`
      + `pointer-events:auto;border:2px solid var(--ui);border-radius:10px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);cursor:${cursor};`
      + 'display:flex;align-items:center;justify-content:center;color:var(--ui);font-weight:800;font-size:11px;line-height:1';
    g.textContent = label;
    selLayer.appendChild(g);
  };
  const addMediaRoundHandle = r => {
    const left = r.left + Math.min(Math.max(r.width * 0.18, 24), 80) - stage.getBoundingClientRect().left - 7;
    const top = r.top - stage.getBoundingClientRect().top - 7;
    const h = document.createElement('div');
    h.dataset.h = '1'; h.dataset.axis = 'mediaRound';
    h.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:14px;height:14px;`
      + 'background:#ffd23f;border:2px solid #f59e0b;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ew-resize';
    selLayer.appendChild(h);
  };
  const scopedBox = el => {
    if (!el) return null;
    const scope = el.closest('[data-node]');
    if (scope) return scope;
    const text = el.closest('.celltext');
    return text || el.parentElement;
  };
  const boundedGapConf = conf => {
    if (!conf?.bounded) return conf;
    const ref = refEl();
    const host = scopedBox(ref);
    if (!ref || !host || host === ref) return conf;
    const rr = ref.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    if (rr.height <= 0 || hr.height <= 0) return conf;
    const cur = +S[conf.key] || 0;
    const pad = 4;
    const lo = Math.max(conf.lo, cur + (hr.top + pad - rr.top));
    const hi = Math.min(conf.hi, cur + (hr.bottom - pad - rr.bottom));
    return lo <= hi ? { ...conf, lo, hi } : { ...conf, lo: cur, hi: cur };
  };
  const userMoveKey = type => `shiftY:${type}`;
  function applyUserElementShifts() {
    const u = S.user || {};
    for (const type of USER_MOVE_TYPES) {
      const dy = Math.round(+u[userMoveKey(type)] || 0);
      allEls(type).forEach(el => {
        if (!el.dataset.baseTransform) el.dataset.baseTransform = el.style.transform || '';
        const base = el.dataset.baseTransform;
        el.style.transform = `${base ? base + ' ' : ''}translateY(${dy}px)`;
      });
    }
  }
  const boundedUserMoveConf = type => {
    const ref = refEl();
    if (!ref) return { lo: -120, hi: 120, cur: +(S.user || {})[userMoveKey(type)] || 0 };
    const host = scopedBox(ref) || body;
    const rr = ref.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const cur = +(S.user || {})[userMoveKey(type)] || 0;
    const pad = 8;
    const lo = Math.max(-80, cur + (hr.top + pad - rr.top));
    const hi = Math.min(80, cur + (hr.bottom - pad - rr.bottom));
    return lo <= hi ? { lo, hi, cur } : { lo: cur, hi: cur, cur };
  };

  function applySel() {
    selLayer.innerHTML = '';
    // v15.4 2B: L1 세트 — 원형 칸 요소(원·라벨·키워드·설명) 전부 하이라이트 + 세트 전체 우하단 코너 핸들 1개(비례 조절).
    if (selLevel === 'set' && selSet && selSet.length) {
      const sr = stage.getBoundingClientRect();
      let bb = null;
      selSet.forEach(t => els(t).forEach(el => {
        const r = el.getBoundingClientRect();
        const box = document.createElement('div');
        box.style.cssText = `position:absolute;left:${r.left - sr.left - 2}px;top:${r.top - sr.top - 2}px;width:${r.width + 4}px;height:${r.height + 4}px;border:2px solid var(--ui);border-radius:6px;opacity:.5`;
        selLayer.appendChild(box);
        bb = bb ? { l: Math.min(bb.l, r.left), t: Math.min(bb.t, r.top), rt: Math.max(bb.rt, r.right), b: Math.max(bb.b, r.bottom) } : { l: r.left, t: r.top, rt: r.right, b: r.bottom };
      }));
      if (bb) {
        const h = document.createElement('div');
        h.dataset.h = '1'; h.dataset.axis = 'corner';
        h.style.cssText = `position:absolute;left:${bb.rt - sr.left - 7}px;top:${bb.b - sr.top - 7}px;width:13px;height:13px;background:#fff;border:2px solid var(--ui);border-radius:3px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:nwse-resize`;
        selLayer.appendChild(h);
        if (selSet.includes('disc')) {
          const disc = els('disc')[0];
          if (disc) {
            const dr = disc.getBoundingClientRect();
            const rh = document.createElement('div');
            rh.dataset.h = '1'; rh.dataset.axis = 'round';
            rh.style.cssText = `position:absolute;left:${dr.left + Math.min(Math.max(dr.width * 0.18, 24), 80) - sr.left - 7}px;top:${dr.top - sr.top - 7}px;width:14px;height:14px;`
              + 'background:#ffd23f;border:2px solid #f59e0b;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ew-resize';
            selLayer.appendChild(rh);
          }
        }
        if (selSet.includes('kw')) addGapHandle(bb.rt - sr.left + 8, bb.b - sr.top - 34, 'kw', 'G', 20);
        if (selSet.includes('desc')) addGapHandle(bb.rt - sr.left + 8, bb.b - sr.top - 10, 'desc', 'LH', 26);
      }
      return;
    }
    if (!selType) return;
    const list = els(selType);
    if (!list.length) { clearSel(); return; }
    const sr = stage.getBoundingClientRect();
    // C: 아이콘 부분선택(2클릭) — iconSub 그룹만 하이라이트 + 그룹 우하단 코너 핸들 1개(그 그룹만 크기 조절).
    if (selType === 'icon' && iconSub && iconSub.length) {
      let bb = null;
      iconSub.forEach(i => {
        const el = list[i]; if (!el) return;
        const r = el.getBoundingClientRect();
        const box = document.createElement('div');
        box.style.cssText = `position:absolute;left:${r.left - sr.left - 2}px;top:${r.top - sr.top - 2}px;width:${r.width + 4}px;height:${r.height + 4}px;border:2px solid var(--ui);border-radius:6px;opacity:.7`;
        selLayer.appendChild(box);
        bb = bb ? { l: Math.min(bb.l, r.left), t: Math.min(bb.t, r.top), rt: Math.max(bb.rt, r.right), b: Math.max(bb.b, r.bottom) } : { l: r.left, t: r.top, rt: r.right, b: r.bottom };
      });
      if (bb) {
        const h = document.createElement('div');
        h.dataset.h = '1'; h.dataset.axis = 'corner';
        h.style.cssText = `position:absolute;left:${bb.rt - sr.left - 7}px;top:${bb.b - sr.top - 7}px;width:13px;height:13px;background:#fff;border:2px solid var(--ui);border-radius:3px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:nwse-resize`;
        selLayer.appendChild(h);
        addUnifyBtn(bb.l - sr.left - 2, bb.t - sr.top - 26, iconSub); // 그룹 좌상단: 이 그룹만 통일
      }
      return;
    }
    list.forEach(el => {
      const r = el.getBoundingClientRect();
      const box = document.createElement('div');
      box.style.cssText = `position:absolute;left:${r.left - sr.left - 2}px;top:${r.top - sr.top - 2}px;`
        + `width:${r.width + 4}px;height:${r.height + 4}px;border:2px solid var(--ui);border-radius:6px;opacity:.7`;
      selLayer.appendChild(box);
    });
    const ref = refEl(); if (!ref) return;
    const r = ref.getBoundingClientRect();
    // 코너(대각) = 정비율
    const h = document.createElement('div');
    h.dataset.h = '1'; h.dataset.axis = 'corner';
    h.style.cssText = `position:absolute;left:${r.right - sr.left - 7}px;top:${r.bottom - sr.top - 7}px;width:13px;height:13px;`
      + 'background:#fff;border:2px solid var(--ui);border-radius:3px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:nwse-resize';
    selLayer.appendChild(h);
    // B-3: 원형 칸 둥글기(circleRound) 코너 핸들 — disc 개별 선택 시 우상단(원형 마커).
    //   바깥(우상)으로 끌면 원(1), 안(좌하)으로 끌면 네모(0). 우하 circleScale 코너와 위치·역할 분리.
    if (selType === 'disc') {
      const rh = document.createElement('div');
      rh.dataset.h = '1'; rh.dataset.axis = 'round';
      rh.style.cssText = `position:absolute;left:${r.left + Math.min(Math.max(r.width * 0.18, 24), 80) - sr.left - 7}px;top:${r.top - sr.top - 7}px;width:14px;height:14px;`
        + 'background:#ffd23f;border:2px solid #f59e0b;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ew-resize';
      selLayer.appendChild(rh);
    }
    // 엣지 둥근막대(EDGE 채널): photo=우엣지 폭(w)+하엣지 높이(h) / kw·desc=좌우 변 중앙 폭 조절 2개.
    const ec = EDGE[selType];
    if (ec) {
      const edge = 'background:#fff;border:2px solid var(--ui);border-radius:5px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto';
      if (ec.w) { // 우엣지(폭) — 오른쪽으로 끌면 증가(sign +1)
        const eW = document.createElement('div');
        eW.dataset.h = '1'; eW.dataset.axis = 'w'; eW.dataset.sign = '1';
        eW.style.cssText = `position:absolute;left:${r.right - sr.left - 4}px;top:${(r.top + r.bottom) / 2 - sr.top - 11}px;width:8px;height:22px;cursor:ew-resize;${edge}`;
        selLayer.appendChild(eW);
      }
      if (ec.h) { // 하엣지(높이) — photo 전용
        const eH = document.createElement('div');
        eH.dataset.h = '1'; eH.dataset.axis = 'h'; eH.dataset.sign = '1';
        eH.style.cssText = `position:absolute;left:${(r.left + r.right) / 2 - sr.left - 11}px;top:${r.bottom - sr.top - 4}px;width:22px;height:8px;cursor:ns-resize;${edge}`;
        selLayer.appendChild(eH);
      }
      if ((selType === 'kw' || selType === 'desc') && ec.w) { // 좌엣지(폭) — 왼쪽으로 끌면 증가(sign -1, 좌우 대칭 직관)
        const eL = document.createElement('div');
        eL.dataset.h = '1'; eL.dataset.axis = 'w'; eL.dataset.sign = '-1';
        eL.style.cssText = `position:absolute;left:${r.left - sr.left - 4}px;top:${(r.top + r.bottom) / 2 - sr.top - 11}px;width:8px;height:22px;cursor:ew-resize;${edge}`;
        selLayer.appendChild(eL);
      }
    }
    // ── 미디어 교체 트리거(2-C): 아이콘/사진 선택 시 좌상단에 "교체" 버튼 → 팝오버 오픈 ──
    if (selType === 'icon' || selType === 'photo') {
      addMediaRoundHandle(r);
      const g = document.createElement('div');
      g.dataset.h = '1'; g.dataset.axis = 'gap';
      g.style.cssText = `position:absolute;left:${r.right - sr.left + 8}px;top:${(r.top + r.bottom) / 2 - sr.top - 10}px;min-width:32px;height:20px;padding:0 6px;`
        + 'pointer-events:auto;border:2px solid var(--ui);border-radius:10px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);cursor:ew-resize;'
        + 'display:flex;align-items:center;justify-content:center;color:var(--ui);font-weight:800;font-size:10px;line-height:1;letter-spacing:0';
      g.textContent = 'GAP';
      selLayer.appendChild(g);
      const t = document.createElement('button');
      t.id = 'mediaSwapTrigger';
      t.textContent = '교체';
      t.style.cssText = `position:absolute;left:${r.left - sr.left - 2}px;top:${r.top - sr.top - 26}px;`
        + 'pointer-events:auto;border:0;border-radius:6px;background:var(--ui,#ff7e36);color:#fff;'
        + 'font-weight:700;font-size:11px;padding:3px 9px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.28);white-space:nowrap';
      t.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); }; // 선택해제(document mousedown) 방지
      t.onclick = (e) => {
        e.preventDefault(); e.stopPropagation();
        openMediaSwap(selType, selIdx, ref.getBoundingClientRect());
      };
      selLayer.appendChild(t);
      // 아이콘 전체선택: "교체" 오른쪽에 "크기통일" 버튼(전체 per 배율 제거 → 전역 크기로 균일).
      if (selType === 'icon') addUnifyBtn(r.left - sr.left - 2 + 46, r.top - sr.top - 26, null);
    }
    // 붙여넣기 대상 동기화 — 사진 칸 선택 시 Ctrl+V로 클립보드 이미지 반영(media.js 전역 리스너).
    if (selType === 'kw' || selType === 'desc') {
      const g = document.createElement('div');
      g.dataset.h = '1'; g.dataset.axis = 'gap';
      g.style.cssText = `position:absolute;left:${r.right - sr.left + 8}px;top:${r.bottom - sr.top - 10}px;min-width:${selType === 'desc' ? 26 : 20}px;height:20px;padding:0 5px;`
        + 'pointer-events:auto;border:2px solid var(--ui);border-radius:10px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);cursor:ns-resize;'
        + 'display:flex;align-items:center;justify-content:center;color:var(--ui);font-weight:800;font-size:11px;line-height:1';
      g.textContent = selType === 'kw' ? 'G' : 'LH';
      selLayer.appendChild(g);
    }
    if (selType === 'kw') addGapHandle(r.left - sr.left - 36, (r.top + r.bottom) / 2 - sr.top - 10, 'kwMove', 'Y', 20, 'ns-resize');
    if (selType === 'desc') addGapHandle(r.left - sr.left - 36, (r.top + r.bottom) / 2 - sr.top - 10, 'descMove', 'Y', 20, 'ns-resize');
    if (selType === 'label') addGapHandle(r.left - sr.left - 36, (r.top + r.bottom) / 2 - sr.top - 10, 'labelMove', 'Y', 20, 'ns-resize');
    if (USER_MOVE_TYPES.has(selType)) {
      const y = document.createElement('div');
      y.dataset.h = '1'; y.dataset.axis = 'userMoveY'; y.dataset.moveType = selType;
      y.style.cssText = `position:absolute;left:${r.left - sr.left - 36}px;top:${(r.top + r.bottom) / 2 - sr.top - 10}px;min-width:20px;height:20px;padding:0 5px;`
        + 'pointer-events:auto;border:2px solid var(--ui);border-radius:10px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);cursor:ns-resize;'
        + 'display:flex;align-items:center;justify-content:center;color:var(--ui);font-weight:800;font-size:11px;line-height:1';
      y.textContent = 'Y';
      selLayer.appendChild(y);
    }
    setMediaPasteTarget((selType === 'icon' || selType === 'photo') ? { type: selType, idx: selIdx } : null);
  }

  // ── hover 어포던스: 조절 가능한 요소에 마우스 올리면 점선 외곽선 + 커서(선택 안 된 타입만) ──
  // outline은 레이아웃에 영향 없음(border와 달리) → 무대 흔들림 없이 "여기 만질 수 있음" 신호만.
  let hoverEl = null;
  function clearHover() { if (hoverEl) { hoverEl.style.outline = ''; hoverEl.style.cursor = ''; hoverEl = null; } }
  stage.addEventListener('mousemove', e => {
    if (dragging || sDrag || mDrag || rDrag || fDrag) { clearHover(); return; } // 드래그 중엔 힌트 끔
    const mSwotLeft = e.target.closest('[data-el="swotLeft"]');
    const m = mSwotLeft || e.target.closest('[data-el]');
    const cand = (m && SCALE[m.dataset.el] && m.dataset.el !== selType) ? m : null;
    if (cand === hoverEl) return;
    clearHover();
    if (cand) {
      cand.style.outline = '1.5px dashed var(--ui)';
      cand.style.outlineOffset = '2px';
      cand.style.cursor = (cand.dataset.el === 'kw' || cand.dataset.el === 'desc') ? 'pointer' : 'move';
      hoverEl = cand;
    }
  });
  stage.addEventListener('mouseleave', clearHover);

  stage.addEventListener('click', e => {
    if (e.target.closest('[data-h]')) return; // 핸들 클릭은 드래그용
    if (mMoved) { mMoved = false; return; } // v15.4 2B: 드래그(이동) 직후 click 1회 무시(리셋) — 세로 이동이 L2 전환으로 번지지 않게
    clearHover();
    const m = e.target.closest('[data-el]');
    if (m && SCALE[m.dataset.el]) {
      const type = m.dataset.el;
      const prevType = selType, prevLevel = selLevel, prevScope = selScope;
      const clickScope = m.closest('[data-scope]')?.dataset.scope || null;
      selScope = null;
      lastSelType = type;
      focusPanel(type);
      // C: 아이콘 2클릭 — 이미 icon 전체 선택 상태에서 재클릭 → 클릭한 아이콘과 같은 렌더 크기(±2px) 그룹만 부분선택.
      //   그 상태에서 코너 드래그 = 그 그룹 아이콘만 크기 변경. 재클릭(3클릭) = 전체로 복귀.
      if (type === 'icon' && selType === 'icon' && selLevel === 'type') {
        const iconEls = els('icon');
        const ci = Math.max(0, iconEls.indexOf(m));
        if (iconSub === null) {
          // 1순위: 클릭한 아이콘과 같은 렌더 크기(±2px) 그룹. 크기가 다르면 그 크기끼리 묶인다.
          const hs = iconEls.map(el => Math.round(el.getBoundingClientRect().height));
          let group = iconEls.map((_, i) => i).filter(i => Math.abs(hs[i] - hs[ci]) <= 2);
          // 2순위(전부 균일해 1순위가 전체가 됨): 위치(x) 최대 gap으로 좌/우 2분할 → 클릭한 쪽만.
          //   B(균일화)로 크기가 같아도 "왼쪽 N개"를 안정적으로 부분선택하기 위한 폴백.
          if (group.length === iconEls.length && iconEls.length > 1) {
            const xs = iconEls.map(el => Math.round(el.getBoundingClientRect().left));
            const sorted = [...new Set(xs)].sort((a, b) => a - b);
            let splitX = Infinity, maxGap = -1;
            for (let k = 1; k < sorted.length; k++) { const g = sorted[k] - sorted[k - 1]; if (g > maxGap) { maxGap = g; splitX = (sorted[k] + sorted[k - 1]) / 2; } }
            const leftSide = xs[ci] < splitX;
            group = iconEls.map((_, i) => i).filter(i => (xs[i] < splitX) === leftSide);
          }
          iconSub = (group.length && group.length < iconEls.length) ? group : null; // 단일 그룹뿐이면 부분선택 무의미
        } else {
          iconSub = null; // 3클릭 → 전체 복귀
        }
        selIdx = ci;
        applySel();
        return;
      }
      // v15.4 2B/A: 세트 계층 — 원형 칸=원+라벨+키워드+설명, 네모 카드=키워드+설명. 둘 다 타입 전역.
      const inCircle = !!m.closest('.circlecell');
      const st0 = inCircle ? circleSetTypes() : (CARD_SET.includes(type) ? cardSetTypes() : null);
      const setTypes = (st0 && st0.length >= 2) ? st0 : null; // 단일 타입뿐이면 세트 무의미 → 개별 직행
      if (setTypes && selLevel !== 'type') {
        if (selLevel === 'set') { selLevel = 'type'; selType = type; selIdx = Math.max(0, els(type).indexOf(m)); } // 세트 재클릭 → 개별
        else { selLevel = 'set'; selType = null; selSet = setTypes; }                                              // 무선택 → 세트
      } else {
        selLevel = 'type'; selType = type; iconSub = null;
        if (prevLevel === 'type' && prevType === type && clickScope) {
          selScope = prevScope === clickScope ? null : clickScope;
        }
        selIdx = Math.max(0, els(type).indexOf(m));
      }
      applySel();
      return;
    }
    // v15.4 2-4: 다열 비교 카드 클릭 → 그 카드를 강조 지정(emphasize idx). 데이터 요소(kw/desc) 클릭은 위에서 처리됨.
    const emph = e.target.closest('[data-emph-idx]');
    if (emph && S.cat === 'compare' && S.variant === 'cols') {
      set({ emphasize: 'idx', empIdx: +emph.dataset.emphIdx });
    }
  });
  // 해제: 요소/핸들이 아닌 어디든(무대 빈곳·글자·패널·바깥) 누르면 선택 해제. 글자편집은 그대로.
  document.addEventListener('mousedown', e => {
    if (!selType && !selLevel) return;
    if (e.target.closest('[data-el]') || e.target.closest('[data-h]')) return;
    clearSel(); applySel();
  });
  document.addEventListener('keydown', e => {
    const editing = e.target && e.target.closest && e.target.closest('input,textarea,[contenteditable="true"]');
    if (editing) return;
    if (e.key === 'Escape' && (selType || selLevel)) { clearSel(); applySel(); return; }
    if (!(e.key === 'Delete' || e.key === 'Backspace') || !(selLevel === 'type' || selLevel === 'set')) return;
    const targetType = selType || lastSelType;
    if (!targetType) return;
    const patch = {};
    if (targetType === 'icon' || targetType === 'photo') patch.cell = 'text';
    else if (targetType === 'kw') patch.textMode = S.textMode === 'kw' ? 'none' : 'desc';
    else if (targetType === 'desc') patch.textMode = S.textMode === 'desc' ? 'none' : 'kw';
    else return;
    e.preventDefault();
    set(patch);
    clearSel();
    applySel();
    window.dispatchEvent(new CustomEvent('sh:stage-delete'));
  });

  // 키워드·설명은 더블클릭 = 편집(평소 비편집 → 싱글클릭 선택과 분리). blur 시 편집 종료.
  stage.addEventListener('dblclick', e => {
    const m = e.target.closest('[data-el="kw"],[data-el="desc"]');
    if (!m) return;
    clearSel(); applySel();
    m.setAttribute('contenteditable', 'true');
    m.focus();
    const off = () => { m.removeAttribute('contenteditable'); m.removeEventListener('blur', off); };
    m.addEventListener('blur', off);
  });

  // selType별 엣지 채널: photo=비등방 폭·높이 / kw·desc=박스 폭. sign=드래그 부호(좌핸들 반전).
  const EDGE = {
    photo: { w: { key: 'photoW', lo: 0.5, hi: 4, dir: 'x' }, h: { key: 'photoH', lo: 0.5, hi: 1.5, dir: 'y' } },
    kw:    { w: { key: 'kwW',   lo: 0.4, hi: 1, dir: 'x' } },
    desc:  { w: { key: 'descW', lo: 0.4, hi: 1, dir: 'x' } },
    phase: { w: { key: 'vRoadPhaseW', lo: 0.6, hi: 1.8, dir: 'x' } },
    leftshape: { w: { key: 'lstMediaW', lo: 0.55, hi: 4, dir: 'x' } },
  };
  selLayer.addEventListener('mousedown', e => {
    const h = e.target.closest('[data-h]'); if (!h) return;
    e.preventDefault();
    // v15.4 2B: 세트(L1) 코너 드래그 = 세트 채널 전체를 같은 배율로.
    if (selLevel === 'set' && selSet && selSet.length && h.dataset.axis !== 'gap' && h.dataset.axis !== 'round') {
      sStart = { x: e.clientX, y: e.clientY };
      selSet.forEach(t => { sStart[SCALE[t].key] = +S[SCALE[t].key] || 1; });
      sDrag = { setScale: true };
      hotSliders(selSet.map(t => SCALE[t].key));
      document.body.style.userSelect = 'none';
      return;
    }
    // C: 아이콘 부분선택 코너 드래그 = 그 그룹의 per-icon 배율(iconscale:i)만 비례 조절. 전역 iconScale·다른 아이콘 불변.
    if (selType === 'icon' && iconSub && iconSub.length) {
      const list = els('icon');
      sStart = { x: e.clientX, y: e.clientY, pers: [], w: 40 };
      iconSub.forEach(i => {
        const el = list[i]; if (!el) return;
        sStart.pers.push({ key: iconKey(el), v: +(S.user?.[iconKey(el)]) || 1 });
        if (i === iconSub[0]) sStart.w = el.getBoundingClientRect().width;
      });
      sDrag = { iconSub: true };
      hotSliders(['iconScale']);
      document.body.style.userSelect = 'none';
      return;
    }
    const ax = h.dataset.axis;
    if (ax === 'round') { // B-3: 원형 둥글기(circleRound) 스칼라 드래그. 기본값 1(완전 원).
      sDrag = { key: 'circleRound', lo: 0, hi: 1, step: 0.05, per: 120, round: true };
      sStart = { x: e.clientX, y: e.clientY, scale: (S.circleRound == null ? 1 : +S.circleRound) };
      hotSliders(['circleRound']);
      document.body.style.userSelect = 'none';
      return;
    }
    if (ax === 'gap') {
      const gapType = h.dataset.gapType || selType;
      const conf = boundedGapConf(GAP[gapType]);
      if (!conf) return;
      sDrag = { ...conf, pixel: true };
      sStart = { x: e.clientX, y: e.clientY, scale: S[conf.key], w: 40, h: 40 };
      hotSliders([conf.key]);
      document.body.style.userSelect = 'none';
      return;
    }
    if (ax === 'userMoveY') {
      const mt = h.dataset.moveType || selType;
      const c = boundedUserMoveConf(mt);
      sDrag = { userMoveY: true, moveType: mt, lo: c.lo, hi: c.hi };
      sStart = { x: e.clientX, y: e.clientY, scale: c.cur };
      document.body.style.userSelect = 'none';
      return;
    }
    if (ax === 'mediaRound') {
      sDrag = { ...MEDIA_ROUND, pixel: true };
      sStart = { x: e.clientX, y: e.clientY, scale: S.mediaRound == null ? 1 : +S.mediaRound, w: 40, h: 40 };
      hotSliders(['mediaRound']);
      document.body.style.userSelect = 'none';
      return;
    }
    const ref = refEl(); if (!ref) return;
    const eSign = +h.dataset.sign || 1;
    // data-scale-key: 같은 data-el 타입이 형태별 다른 상태키를 쓸 때 요소가 키를 선언(로드맵 phase=roadPhaseH 등).
    const scaleKey = ref.dataset.scaleKey;
    sDrag = (ax === 'w' || ax === 'h') ? { ...EDGE[selType][ax], sign: eSign }
      : scaleKey ? { ...SCALE[selType], key: scaleKey, dir: 'x', sign: 1 }
        : { ...SCALE[selType], dir: 'x', sign: 1 };
    const rr = ref.getBoundingClientRect();
    sStart = { x: e.clientX, y: e.clientY, scale: S[sDrag.key], w: rr.width, h: rr.height };
    hotSliders([sDrag.key]);
    document.body.style.userSelect = 'none';
  });
  window.addEventListener('mousemove', e => {
    if (!sDrag) return;
    // v15.4 2B: 세트 비례 — 대각 이동량 → 배율, 각 채널에 곱(각자 lo~hi 클램프).
    if (sDrag.setScale) {
      const factor = Math.max(0.4, 1 + ((e.clientX - sStart.x) + (e.clientY - sStart.y)) / 2 / 160);
      selSet.forEach(t => { const c = SCALE[t]; set({ [c.key]: Math.max(c.lo, Math.min(c.hi, sStart[c.key] * factor)) }); });
      syncSliders();
      return;
    }
    // B-3: 원형 둥글기 — 상단 노란 점을 좌우로 드래그. 왼쪽=네모(0), 오른쪽=원(1).
    if (sDrag.round) {
      const dx = e.clientX - sStart.x;
      let raw = sStart.scale + (dx / sDrag.per) * (sDrag.hi - sDrag.lo);
      raw = Math.max(sDrag.lo, Math.min(sDrag.hi, raw));
      const nv = Math.round(raw / sDrag.step) * sDrag.step;
      if (nv !== +S.circleRound) { set({ circleRound: Math.round(nv * 100) / 100 }); syncSliders(); }
      return;
    }
    // C: 아이콘 부분선택 — 대각 이동량 → 배율, 그룹 각 아이콘의 per 배율에 곱(0.3~2.5 클램프).
    if (sDrag.iconSub) {
      const diag = ((e.clientX - sStart.x) + (e.clientY - sStart.y)) / 2;
      const factor = Math.max(0.3, 1 + diag / Math.max(30, sStart.w));
      const u = { ...(S.user || {}) };
      sStart.pers.forEach(({ key, v }) => { u[key] = Math.round(Math.max(0.3, Math.min(2.5, v * factor)) * 100) / 100; });
      set({ user: u });
      return;
    }
    if (sDrag.pixel) {
      const deltaPx = sDrag.dir === 'y' ? e.clientY - sStart.y : e.clientX - sStart.x;
      const nv = Math.max(sDrag.lo, Math.min(sDrag.hi, (+sStart.scale || +S[sDrag.key] || 0) + deltaPx * (sDrag.rate || 0.18) * (sDrag.sign || 1)));
      set({ [sDrag.key]: Math.round(nv * 100) / 100 });
      syncSliders();
      return;
    }
    if (sDrag.userMoveY) {
      const raw = (+sStart.scale || 0) + (e.clientY - sStart.y) * 0.35;
      const nv = Math.round(Math.max(sDrag.lo, Math.min(sDrag.hi, raw)));
      const u = { ...(S.user || {}) };
      u[userMoveKey(sDrag.moveType)] = nv;
      set({ user: u });
      applyUserElementShifts();
      return;
    }
    const delta = (sDrag.dir === 'y' ? (e.clientY - sStart.y) / Math.max(20, sStart.h)
                                     : (e.clientX - sStart.x) / Math.max(20, sStart.w)) * (sDrag.sign || 1);
    const ns = Math.max(sDrag.lo, Math.min(sDrag.hi, sStart.scale * (1 + delta)));
    set({ [sDrag.key]: ns }); // 실시간 — subscribe(applySel)이 핸들·하이라이트 재배치
    syncSliders();
  });
  window.addEventListener('mouseup', () => {
    if (!sDrag) return;
    sDrag = null; document.body.style.userSelect = '';
  });

  // ── 위치 이동: 선택된 계층 요소를 본체째 드래그 → 카드 내 위치로 이산 옵션 스냅 (3단계) ──
  //   아이콘 → iconPos(9위치) / 키워드·설명 → textAlign(좌중우). 사진 배치(photoMode)는 후속.
  const POS = { icon: 'iconPos', kw: 'textAlign', desc: 'textAlign', photo: 'photoMode', disc: 'circleShiftY' }; // v15.4 2-3: disc 세로 이동
  let mDrag = null, mStart = null, mMoved = false;
  stage.addEventListener('mousedown', e => {
    if (e.target.closest('[data-h]')) return;            // 크기 핸들은 별도
    const m = e.target.closest('[data-el]');
    // v15.4 2B: L1 세트 + 원형 요소 → 본체 세로 드래그로 원 이동(circleShiftY). (안 움직이면 click이 L2 전환)
    if (m && selLevel === 'set' && m.closest('.circlecell')) {
      mDrag = 'set'; mStart = { x: e.clientX, y: e.clientY, shift: +S.circleShiftY || 0 }; mMoved = false; return;
    }
    if (!m || !selType || m.dataset.el !== selType || !POS[selType]) return;
    mDrag = true; mStart = { x: e.clientX, y: e.clientY, shift: +S.circleShiftY || 0 }; mMoved = false;
  });
  window.addEventListener('mousemove', e => {
    if (!mDrag) return;
    if (!mMoved && Math.hypot(e.clientX - mStart.x, e.clientY - mStart.y) < 5) return; // 클릭과 구분
    mMoved = true;
    // v15.4 2B: L1 세트 세로 드래그 → 원 이동(circleShiftY). refEl 없이 처리(세트는 selType null).
    if (mDrag === 'set') { set({ circleShiftY: mStart.shift + (e.clientY - mStart.y) }); return; }
    const ref = refEl(); if (!ref) return;
    // 세로칸에서 세로 우세 드래그는 순서변경(reorder)이 담당 → 정렬 변경 양보(충돌 방지)
    // B-2: 원형 칸 kw/desc(disc 아님)의 세로 우세 드래그도 circle-reorder(circleKwPos 토글)에 양보.
    if (Math.abs(e.clientY - mStart.y) > Math.abs(e.clientX - mStart.x)
        && (ref.closest('.cellstack') || (selType !== 'disc' && ref.closest('.circlecell')))) return;
    // v15.4 2-3: 원(disc) 세로 드래그 → circleShiftY (circleDiscCy 단일소스로 연결선·구분자 동반 이동).
    if (selType === 'disc') { set({ circleShiftY: mStart.shift + (e.clientY - mStart.y) }); return; }
    const node = ref.closest('[data-node]') || ref.parentElement; if (!node) return;
    const r = node.getBoundingClientRect();
    const rx = (e.clientX - r.left) / r.width, ry = (e.clientY - r.top) / r.height;
    if (selType === 'icon') {
      const col = rx < 0.4 ? 'l' : rx > 0.6 ? 'r' : 'c';
      const row = ry < 0.34 ? 't' : ry > 0.66 ? 'b' : 'm';
      const pos = row + col; // 9점: tl tc tr / ml mc mr / bl bc br
      if (S.iconPos !== pos) set({ iconPos: pos });
    } else if (selType === 'photo') { // 사진 배치: 드래그 방향 우세축 → 좌우(fillx)/상하(filly)
      const mode = Math.abs(e.clientX - mStart.x) > Math.abs(e.clientY - mStart.y) ? 'fillx' : 'filly';
      if (S.photoMode !== mode) set({ photoMode: mode });
    } else { // kw/desc → 가로 정렬
      const al = rx < 0.4 ? 'left' : rx > 0.6 ? 'right' : 'center';
      if (S.textAlign !== al) set({ textAlign: al });
    }
  });
  window.addEventListener('mouseup', () => { mDrag = false; });

  // ── 세로 reorder: 세로칸(.cellstack)의 번호·미디어·키워드를 세로 드래그로 순서 교체. 선택 없이 즉시. ──
  //   세로 우세 확정 시에만 작동(가로 우세면 포기 → mDrag가 정렬 처리). 드래그 요소가 위/아래 이웃 슬롯 중심을 넘으면 인접 스왑 + 번쩍.
  const RKEY = el => (el === 'icon' || el === 'photo') ? 'media' : el; // data-el → stackOrder 키
  const keyOfChild = c => { const e = c.matches('[data-el]') ? c : c.querySelector('[data-el]'); return e ? RKEY(e.dataset.el) : null; };
  function reorderDrag(dk, clientY) {
    const stack = stage.querySelector('.cellstack'); if (!stack) return;
    const slots = []; // .cellstack 직접 자식 중 reorder 대상(desc 포함 — B-4), DOM 순서대로 중심 y
    for (const c of stack.children) { const k = keyOfChild(c); if (k) { const r = c.getBoundingClientRect(); slots.push({ k, cy: (r.top + r.bottom) / 2 }); } }
    const di = slots.findIndex(s => s.k === dk); if (di < 0) return;
    let sw = -1;
    if (di > 0 && clientY < slots[di - 1].cy) sw = di - 1;            // 위 이웃보다 위로
    else if (di < slots.length - 1 && clientY > slots[di + 1].cy) sw = di + 1; // 아래 이웃보다 아래로
    if (sw < 0) return;
    const order = (Array.isArray(S.stackOrder) ? S.stackOrder : ['num', 'media', 'kw', 'desc']).slice();
    for (const s of slots) if (!order.includes(s.k)) order.push(s.k); // 렌더에 있으나 order 밖인 키(desc 등) 말미 편입 → 스왑 안정
    const a = order.indexOf(dk), b = order.indexOf(slots[sw].k);
    if (a < 0 || b < 0 || a === b) return;
    [order[a], order[b]] = [order[b], order[a]];
    set({ stackOrder: order }); flashNums();
  }
  let rDrag = null, rStart = null, rMode = null; // rMode: null(방향 미정) | 'v'(세로=reorder 확정)
  stage.addEventListener('mousedown', e => {
    if (e.target.closest('[data-h]')) return;
    const m = e.target.closest('[data-el]'); if (!m) return;
    const el = m.dataset.el;
    if (!(el === 'num' || el === 'icon' || el === 'photo' || el === 'kw' || el === 'desc') || !m.closest('.cellstack')) return;
    rDrag = RKEY(el); rStart = { x: e.clientX, y: e.clientY }; rMode = null;
    if (el === 'num') { e.preventDefault(); e.stopPropagation(); clearHover(); document.body.style.userSelect = 'none'; } // 번호는 즉시(기존 손맛)
  });
  window.addEventListener('mousemove', e => {
    if (!rDrag) return;
    if (rMode == null) {
      if (Math.hypot(e.clientX - rStart.x, e.clientY - rStart.y) < 5) return;
      if (Math.abs(e.clientY - rStart.y) <= Math.abs(e.clientX - rStart.x)) { rDrag = null; return; } // 가로 우세 → 포기(정렬은 mDrag가)
      rMode = 'v'; clearHover(); document.body.style.userSelect = 'none';
    }
    reorderDrag(rDrag, e.clientY);
  });
  window.addEventListener('mouseup', () => { if (rDrag) { rDrag = null; rMode = null; document.body.style.userSelect = ''; } });

  // ── B-2(확장): 원형 칸 상하 reorder — 원(disc)·키워드(kw)·설명(desc)을 각각 세로 드래그로
  //   circleStack 순서 배열(기본 ['disc','kw','desc'])에서 이웃과 스왑. .cellstack이 아닌 .circlecell 전용.
  //   세로칸 reorderDrag와 동일 모델(세로 우세 + 5px 문턱). disc가 선택돼 circleShiftY(미세 이동)를 잡는 중
  //   또는 세트 선택 중이면 양보(회귀 방지). 원 안 키워드(cell=text)는 원 밖 슬롯이 아니므로 배열에서 제외.
  let cDrag = null, cStart = null, cMode = null;
  const cMidY = el => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
  // 현재 원형 셀의 reorder 슬롯(원 disc + 원 밖 kw·desc)을 DOM 중심 y 순으로 수집. 원 안 kw는 제외.
  function circleSlots(cell) {
    const disc = cell.querySelector('[data-el="disc"]');
    const slots = [];
    if (disc) slots.push({ k: 'disc', cy: cMidY(disc) });
    for (const el of cell.querySelectorAll('[data-el="kw"],[data-el="desc"]')) {
      if (disc && disc.contains(el)) continue;   // 원 안 키워드 → 원 밖 순서와 무관(제외)
      slots.push({ k: el.dataset.el, cy: cMidY(el) });
    }
    slots.sort((a, b) => a.cy - b.cy);
    return slots;
  }
  function circleReorder(drag, clientY) {
    // set() 재렌더로 captured cell이 detach되면 좌표가 0이 된다 → 매번 라이브 셀 재조회(직전 라운드 교훈).
    const cell = (drag.cell && drag.cell.isConnected) ? drag.cell : stage.querySelector('.circlecell');
    if (!cell) return;
    const slots = circleSlots(cell);
    const di = slots.findIndex(s => s.k === drag.el); if (di < 0) return;
    let sw = -1;
    if (di > 0 && clientY < slots[di - 1].cy) sw = di - 1;                       // 위 이웃보다 위로
    else if (di < slots.length - 1 && clientY > slots[di + 1].cy) sw = di + 1;   // 아래 이웃보다 아래로
    if (sw < 0) return;
    const order = (Array.isArray(S.circleStack) ? S.circleStack : ['disc', 'kw', 'desc']).slice();
    for (const s of slots) if (!order.includes(s.k)) order.push(s.k); // 렌더에 있으나 배열 밖인 키 말미 편입(스왑 안정)
    const a = order.indexOf(drag.el), b = order.indexOf(slots[sw].k);
    if (a < 0 || b < 0 || a === b) return;
    [order[a], order[b]] = [order[b], order[a]];
    set({ circleStack: order }); flashNums(); mMoved = true; // mMoved: 직후 click(선택) 1회 무시
  }
  stage.addEventListener('mousedown', e => {
    if (e.target.closest('[data-h]')) return;
    const m = e.target.closest('[data-el]'); if (!m) return;
    const el = m.dataset.el;
    if (!(el === 'disc' || el === 'kw' || el === 'desc')) return;
    const cell = m.closest('.circlecell'); if (!cell) return;
    if (selLevel === 'set') return;                        // 세트 circleShiftY 소유 중 → 양보
    if (el === 'disc' && selType === 'disc') return;       // disc 선택 중 → circleShiftY 미세이동에 양보
    const disc = cell.querySelector('[data-el="disc"]');
    if ((el === 'kw' || el === 'desc') && disc && disc.contains(m)) return; // 원 안 키워드는 reorder 대상 아님
    if (circleSlots(cell).length < 2) return;              // 스왑할 이웃 슬롯 없음 → 시작 안 함
    cDrag = { el, cell }; cStart = { x: e.clientX, y: e.clientY }; cMode = null;
  });
  window.addEventListener('mousemove', e => {
    if (!cDrag) return;
    if (cMode == null) {
      if (Math.hypot(e.clientX - cStart.x, e.clientY - cStart.y) < 5) return;
      if (Math.abs(e.clientY - cStart.y) <= Math.abs(e.clientX - cStart.x)) { cDrag = null; return; } // 가로 우세 → 포기(정렬은 mDrag)
      cMode = 'v'; clearHover(); document.body.style.userSelect = 'none';
    }
    circleReorder(cDrag, e.clientY);
  });
  window.addEventListener('mouseup', () => { if (cDrag) { cDrag = null; cMode = null; document.body.style.userSelect = ''; } });

  window.addEventListener('mouseup', () => hotSliders([])); // 드래그 끝나면 슬라이더 강조 해제
  subscribe(() => { applyUserElementShifts(); applySel(); }); // 재렌더(set·패널) 후 선택 하이라이트·핸들 복원

  // ── R4: 캔버스 핸들 시스템 v1 — 골격 장식 요소의 data-handle="상태키:종류" 선언을 읽어 드래그 핸들 제공 ──
  //   규약: 요소 클릭 → 선택 하이라이트 + 종류별 핸들 표시. 핸들 드래그 = 상태키 갱신(set 경유·undo 코얼레싱).
  //   종류('kind') 매핑 테이블 → 다음 라운드 요소 추가는 layout에 data-handle 선언만 하면 됨(코드 무변경).
  //     corner = 값 스칼라 드래그(코너 핸들, 안/밖 = 감소/증가)  |  move = 위치 오프셋 드래그(상하)
  //   핸들 UI 룩은 기존 선택 핸들(applySel)과 동일. 핸들 레이어는 data-ui-layer로 export에서 제외.
  const HANDLE_SPEC = {
    line: {
      corner: { key: 'lineW', lo: 0.25, hi: 4.5, step: 0.25, per: 110, axis: 'x', sign: 1 },
      group: true,
    },
    lstSepLen: {
      corner: { key: 'lstSepLen', lo: 30, hi: 100, step: 1, per: 160, axis: 'x', sign: 1 },
    },
    // conclRound: 결론바 둥글기 0~2 (step 0.05). 코너 안쪽으로 = 작게, 바깥으로 = 크게. 대각 이동량 → 값.
    conclRound: { corner: { key: 'conclRound', lo: 0, hi: 2, step: 0.05, per: 110, axis: 'x', sign: 1 } },
    // stairBadge: 배지 이동(상하) = gap 0~28 / 코너 드래그 = size 0.6~1.8.
    //   move: 위로 끌면 gap 증가(배지가 위로 뜸) → dy(px) 그대로 gap에 반영(부호 반전).
    stairBadge: {
      move: { key: 'stairBadgeGap', lo: 0, hi: 28, step: 1, axis: 'y', sign: -1 },
      corner: { key: 'stairBadgeSize', lo: 0.6, hi: 1.8, step: 0.05, per: 120, sign: 1 },
    },
    prcTopRow: {
      move: { key: 'prcTopRowShiftY', lo: -120, hi: 120, step: 1, axis: 'y', sign: 1 },
    },
    // frame: 전체 프레임(본문 전체 덮개). 코너 드래그=둥글기(frameRound) / 상단 move=상단여백(framePadT) / 하단 moveB=배경면 하단 리프트(frameB).
    //   상단 핸들: 위로 끌면 여백 증가(sign -1) / 하단 핸들: 위로 끌면 배경 바닥이 올라감=리프트 증가(sign -1) — 배경면만 들어올림, 레이아웃 무영향.
    //   frameEven ON이면 상단 move만 framePadEven로 리맵(균등). moveB(배경 리프트)는 균등 개념 밖 → 항상 frameB.
    //   direct:true — 프레임 div는 본문 전체를 덮으므로 클릭 대상이 프레임 div 자신일 때만 선택(자식 카드 클릭 시 선택 금지).
    frame: {
      corner: { key: 'frameRound', lo: 0, hi: 2, step: 0.05, per: 110, axis: 'x', sign: 1 },
      move: { key: 'framePadT', lo: 0, hi: 60, step: 1, axis: 'y', sign: -1 },
      moveB: { key: 'frameB', lo: 0, hi: 300, step: 1, axis: 'y', sign: -1 },
      direct: true,
    },
    card: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      group: true,
    },
    circleCombo: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      move: { key: 'circleCardLowerH', lo: 0.12, hi: 0.45, step: 0.01, axis: 'y', per: 180, sign: 1 },
    },
    treeCard: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      move: { key: 'treeNodeH', lo: 0.7, hi: 1.5, step: 0.05, axis: 'y', per: 180, sign: 1 },
      moveX: { key: 'treeNodeW', lo: 0.65, hi: 1.35, step: 0.05, axis: 'x', per: 180, sign: 1 },
      paired: true,
    },
    orgCard: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      move: { key: 'orgCardH', lo: 0.7, hi: 1.5, step: 0.05, axis: 'y', per: 180, sign: 1 },
      moveX: { key: 'orgCardW', lo: 0.65, hi: 1.25, step: 0.05, axis: 'x', per: 180, sign: 1 },
      paired: true,
    },
    orgSubCard: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      move: { key: 'orgSubH', lo: 0.65, hi: 1.6, step: 0.05, axis: 'y', per: 180, sign: 1 },
      moveX: { key: 'orgSubW', lo: 0.65, hi: 1.25, step: 0.05, axis: 'x', per: 180, sign: 1 },
      paired: true,
    },
    orgHeader: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      move: { key: 'orgHeaderH', lo: 0.65, hi: 1.6, step: 0.05, axis: 'y', per: 180, sign: 1 },
      moveX: { key: 'orgHeaderW', lo: 0.65, hi: 1.25, step: 0.05, axis: 'x', per: 180, sign: 1 },
      paired: true,
    },
    roadCard: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      move: { key: 'roadCardH', lo: 0.7, hi: 1.5, step: 0.05, axis: 'y', per: 180, sign: 1 },
    },
    stepNumBox: {
      moveX: { key: 'stepNumW', lo: 0.5, hi: 1.8, step: 0.05, axis: 'x', per: 180, sign: 1 },
      move: { key: 'stepNumGap', lo: 2, hi: 52, step: 1, axis: 'y', sign: 1 },
      corner: { key: 'stepNumTextScale', lo: 0.5, hi: 2, step: 0.05, per: 120, sign: 1 },
    },
    accentBar: {
      moveX: { key: 'edgeThick', lo: 2, hi: 16, step: 1, axis: 'x', per: 140, sign: 1 },
    },
    swotLeft: {
      moveX: { key: 'swotLeftW', lo: 0.6, hi: 1.8, step: 0.05, axis: 'x', per: 180, sign: 1 },
    },
    circleBadge: {
      move: { key: 'circleBadgeOff', lo: -14, hi: 14, step: 0.5, axis: 'y', sign: 1 },
      corner: { key: 'circleBadgeSize', lo: 0.6, hi: 1.8, step: 0.05, per: 120, sign: 1 },
    },
    prcNum: {
      corner: { key: 'numScale', lo: 0.25, hi: 1.8, step: 0.05, per: 120, sign: 1 },
    },
    prcDot: {
      corner: { key: 'barDotScale', lo: 0.5, hi: 1.3, step: 0.05, per: 120, sign: 1 },
    },
    swotChip: {
      corner: { key: 'cardRound', lo: 0, hi: 2, step: 0.1, per: 110, axis: 'x', sign: 1 },
      moveX: { key: 'swotChipCount', lo: 2, hi: 6, step: 1, axis: 'x', per: 180, sign: 1 },
    },
    // 강조수치: 카드 안 수치·보조설명·변화배지를 각각 전역 일괄 조절.
    statNum: { corner: { key: 'statNumScale', lo: 0.55, hi: 1.8, step: 0.05, per: 120, sign: 1 }, group: true },
    statDesc: { corner: { key: 'statDescScale', lo: 0.65, hi: 1.55, step: 0.05, per: 120, sign: 1 }, group: true },
    statDelta: { corner: { key: 'statDeltaScale', lo: 0.6, hi: 1.6, step: 0.05, per: 120, sign: 1 }, group: true },
    statCardBox: { corner: { key: 'statCardScale', lo: 0.72, hi: 1, step: 0.02, per: 120, sign: 1 }, group: true, direct: true },
    resultBadge: { corner: { key: 'resultBadgeScale', lo: 0.55, hi: 1.45, step: 0.05, per: 120, sign: 1 }, group: true },
    resultBadgeNum: { corner: { key: 'resultBadgeNumScale', lo: 0.55, hi: 1.7, step: 0.05, per: 120, sign: 1 }, group: true },
    resultBadgeLine: { corner: { key: 'resultBadgeLineLen', lo: 0, hi: 42, step: 1, per: 120, sign: 1 }, group: true },
    resultBadgeBody: { corner: { key: 'resultBadgeBodyScale', lo: 0.65, hi: 1.35, step: 0.05, per: 120, sign: 1 }, group: true, direct: true },
    quoteOuter: { corner: { key: 'quoteCardScale', lo: 0.52, hi: 0.9, step: 0.02, per: 120, sign: 1 }, group: true, direct: true },
    quoteBody: { corner: { key: 'quoteBodyScale', lo: 0.6, hi: 1.4, step: 0.05, per: 120, sign: 1 }, group: true, direct: true },
    quoteStat: { corner: { key: 'quoteStatScale', lo: 0.6, hi: 1.6, step: 0.05, per: 120, sign: 1 }, group: true },
    quoteGlyph: { corner: { key: 'quoteGlyphScale', lo: 0.6, hi: 1.5, step: 0.05, per: 120, sign: 1 }, group: true },
    quoteSource: { corner: { key: 'quoteSourceScale', lo: 0.7, hi: 1.5, step: 0.05, per: 120, sign: 1 }, group: true },
    // 점점크게: 좌·우 원은 독립 위치/크기, 원 안 글씨는 한 위계로 일괄 조절.
    growthLeft: {
      moveX: { key: 'growthLeftX', lo: -140, hi: 140, step: 1, axis: 'x', per: 280, sign: 1 },
      corner: { key: 'growthLeftScale', lo: 0.55, hi: 1.45, step: 0.05, per: 120, sign: 1 },
      round: { key: 'growthRound', lo: 0, hi: 1, step: 0.05, per: 120, axis: 'x', sign: 1 },
    },
    growthRight: {
      moveX: { key: 'growthRightX', lo: -140, hi: 140, step: 1, axis: 'x', per: 280, sign: 1 },
      corner: { key: 'growthRightScale', lo: 0.7, hi: 1.35, step: 0.05, per: 120, sign: 1 },
      round: { key: 'growthRound', lo: 0, hi: 1, step: 0.05, per: 120, axis: 'x', sign: 1 },
    },
    growthText: { corner: { key: 'growthTextScale', lo: 0.55, hi: 1.65, step: 0.05, per: 120, sign: 1 }, group: true },
    growthKeyword: { corner: { key: 'growthKeywordScale', lo: 0.55, hi: 1.65, step: 0.05, per: 120, sign: 1 }, group: true },
    growthBridge: { corner: { key: 'growthBridgeScale', lo: 0.5, hi: 1.6, step: 0.05, per: 120, sign: 1 }, group: true },
    // cellBox: 항목별 카드 박스. 코너 드래그=둥글기(cellBoxRound 0~2) / 상하 move=박스 높이(cellBoxH 0.6~1).
    //   move에 per → px 직결이 아니라 배율화(아래 per 분기). direct 없음 — 박스 패딩(여백) 클릭만 이 핸들로 잡힌다
    //   (원 disc·아래 텍스트는 data-el이라 계층선택 우선 가드가 먼저 처리 → 원=원 조절, 박스 여백=박스 조절).
    //   group:true(C) — 값이 전역 채널이라 드래그는 이미 일괄이지만, 하이라이트·핸들을 박스 전체(hEls) 그룹 문법으로.
    //   move 방향(D) — center: 상단 핸들, 위로 끌면 증가(sign -1) / top: 하단 핸들, 아래로 끌면 증가(sign +1). anchor로 hApply·mousedown에서 분기.
    cellBox: {
      corner: { key: 'cellBoxRound', lo: 0, hi: 2, step: 0.05, per: 110, axis: 'x', sign: 1 },
      move: { key: 'cellBoxH', lo: 0.3, hi: 1, step: 0.01, axis: 'y', per: 160, sign: -1 },
      // moveY: 박스 통짜 세로 이동(cellBoxShiftY) — 좌측 엣지 중앙 세로 이동 핸들. 아래로 끌면 박스 아래로(sign +1, px 직결).
      moveY: { key: 'cellBoxShiftY', lo: -200, hi: 200, step: 1, axis: 'y', sign: 1 },
      group: true,
    },
    // conclusion: 결론묶음(결론바) 다축 조작. 코너=둥글기 / 하단 엣지(move,moveBottom)=높이(아래로 끌면 커짐) /
    //   우측 엣지(moveX)=좌우 너비 / 본체 세로 드래그=결론묶음 위치(conclShiftY, 남는 공간 안 위로). 모두 콘텐츠·프레임 무영향.
    conclusion: {
      corner: { key: 'conclRound', lo: 0, hi: 2, step: 0.05, per: 110, axis: 'x', sign: 1 },
      move: { key: 'conclH', lo: 28, hi: 120, step: 1, axis: 'y', sign: 1 },        // 하단 엣지 px 직결, 아래로=높이↑
      moveX: { key: 'conclW', lo: 40, hi: 100, step: 1, axis: 'x', per: 240, sign: 1 }, // 우측 엣지, 오른쪽으로=너비↑
      moveBottom: true,   // move 핸들을 하단 엣지에 배치(높이는 아래로 확장 — cellBox 위고정과 동형)
    },
  };
  const hStep = (v, step) => Math.round(v / step) * step;

  const hLayer = document.createElement('div');
  hLayer.dataset.uiLayer = '1';
  hLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:7';
  stage.appendChild(hLayer);
  // 선택은 요소 참조가 아니라 시그니처(data-handle 값 + 같은 값 내 인덱스)로 유지 →
  // set() 재렌더로 요소가 교체돼도 동일 배지/바를 다시 찾아 핸들이 끊기지 않는다.
  let hSig = null, hSelIdx = 0;   // hSig: "stairBadge:move" 등 data-handle 원문 / hSelIdx: 같은 시그니처 중 몇 번째
  let hDrag = null;               // { conf, start:{v,x,y} }

  const hParse = el => (el?.dataset.handle || '').split(':'); // "conclRound:corner" → [state, declaredKind]
  const hSpecOf = el => { const [name] = hParse(el); return HANDLE_SPEC[name] || null; };
  const hEls = sig => [...stage.querySelectorAll(`[data-handle="${sig}"]`)];
  const hSelEl = () => { if (!hSig) return null; const a = hEls(hSig); return a[hSelIdx] || a[0] || null; };

  function hApply() {
    hLayer.innerHTML = '';
    // 이전 선택의 이동 커서 정리(결론묶음·프레임 본체 드래그 어포던스)
    stage.querySelectorAll('[data-concl-tail][style*="cursor"],[data-frame][style*="cursor"]').forEach(el => { el.style.cursor = ''; });
    const hSel = hSelEl();
    if (!hSel) { if (hSig) hSig = null; return; }
    const spec = hSpecOf(hSel); if (!spec) { hSig = null; return; }
    // v16.0: 결론묶음/프레임이 선택되면 본체에 이동(십자) 커서를 얹어 "잡아서 드래그" 가능함을 알린다.
    if (hSig && (hSig.startsWith('conclusion:') || hSig.startsWith('frame:'))) hSel.style.cursor = 'move';
    const sr = stage.getBoundingClientRect();
    // C: group이면 박스 전부 하이라이트 + 그룹 경계 산출(코너=우측 박스 우하단, move=첫 박스 기준 anchor 위치).
    //   group 아님 → 선택 요소 1개만(기존 단일 동작).
    //   conclusion(v16.0): 선택은 tail 래퍼([data-concl-tail], 브라켓+바)지만 핸들은 결론바([data-conclbar])에 붙인다.
    const conclBar = hSel.querySelector && hSel.querySelector('[data-conclbar]');
    const groupEls = spec.group ? hEls(hSig) : [conclBar || hSel];
    let bb = null;   // 그룹 경계 bounding box(뷰포트 좌표)
    groupEls.forEach(el => {
      const r = el.getBoundingClientRect();
      const box = document.createElement('div');
      box.style.cssText = `position:absolute;left:${r.left - sr.left - 2}px;top:${r.top - sr.top - 2}px;`
        + `width:${r.width + 4}px;height:${r.height + 4}px;border:2px solid var(--ui);border-radius:6px;opacity:.7`;
      hLayer.appendChild(box);
      bb = bb ? { l: Math.min(bb.l, r.left), t: Math.min(bb.t, r.top), rt: Math.max(bb.rt, r.right), b: Math.max(bb.b, r.bottom) }
              : { l: r.left, t: r.top, rt: r.right, b: r.bottom };
    });
    if (!bb) return;
    const cx = (bb.l + bb.rt) / 2;
    const mkMove = (hk, topPx, sign = null) => {
      const mh = document.createElement('div');
      mh.dataset.hk = hk;
      if (sign != null) mh.dataset.hsign = sign;
      mh.style.cssText = `position:absolute;left:${cx - sr.left - 11}px;top:${topPx}px;`
        + 'width:22px;height:8px;background:#fff;border:2px solid var(--ui);border-radius:5px;'
        + 'box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ns-resize';
      hLayer.appendChild(mh);
    };
    // move 핸들(상하 이동) — 위치 분기. cellBox top=하단 / conclusion(moveBottom)=하단 / 그 외=상단 중앙.
    if (spec.move) {
      const bottomAnchor = (spec.group && S.cellBoxAnchor === 'top') || spec.moveBottom;
      if (spec.paired) {
        mkMove('move', bb.t - sr.top - 12, -1);
        mkMove('move', bb.b - sr.top + 4, 1);
      } else mkMove('move', bottomAnchor ? bb.b - sr.top + 4 : bb.t - sr.top - 12);
    }
    // moveX 핸들(좌우 너비) — 우측 엣지 중앙 세로 막대(오른쪽으로 끌면 너비 증가). conclW 등.
    if (spec.moveX) {
      const addX = (left, sign = null) => {
        const xh = document.createElement('div');
        xh.dataset.hk = 'moveX'; if (sign != null) xh.dataset.hsign = sign;
        xh.style.cssText = `position:absolute;left:${left}px;top:${(bb.t + bb.b) / 2 - sr.top - 11}px;`
          + 'width:8px;height:22px;background:#fff;border:2px solid var(--ui);border-radius:5px;'
          + 'box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ew-resize';
        hLayer.appendChild(xh);
      };
      if (spec.paired) addX(bb.l - sr.left - 4, -1);
      addX(bb.rt - sr.left - 4, 1);
    }
    // moveY 핸들(좌측 엣지 중앙) — 박스 통짜 세로 이동(cellBoxShiftY). 세로로 끌어 셀 안 위/아래 배치.
    if (spec.moveY) {
      const yh = document.createElement('div');
      yh.dataset.hk = 'moveY';
      yh.style.cssText = `position:absolute;left:${bb.l - sr.left - 4}px;top:${(bb.t + bb.b) / 2 - sr.top - 11}px;`
        + 'width:8px;height:22px;background:#fff;border:2px solid var(--ui);border-radius:5px;'
        + 'box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ns-resize';
      hLayer.appendChild(yh);
    }
    // moveB 핸들(하단 엣지) — 배경면(frameB 리프트) 조절. [data-frame-bg]의 실제 바닥(리프트 반영)에 그린다.
    //   배경이 위로 리프트되면 핸들도 따라 올라가야 직관적 → 프레임 자신이 아닌 배경면 rect 기준.
    if (spec.moveB) {
      const bgEl = hSel.querySelector(':scope > [data-frame-bg]');
      const by = bgEl ? bgEl.getBoundingClientRect().bottom - sr.top + 4 : bb.b - sr.top + 4;
      mkMove('moveB', by);
    }
    // corner 핸들(스칼라) — 그룹 우하 코너 정사각(우측 박스 우하단)
    if (spec.corner) {
      const ch = document.createElement('div');
      ch.dataset.hk = 'corner';
      const isRoundHandle = /Round$/.test(spec.corner.key);
      const left = isRoundHandle ? (bb.l + Math.min(Math.max((bb.rt - bb.l) * 0.18, 32), 92)) - sr.left - 7 : bb.rt - sr.left - 7;
      const top = isRoundHandle ? bb.t - sr.top - 7 : bb.b - sr.top - 7;
      const style = isRoundHandle
        ? 'width:14px;height:14px;background:#ffd23f;border:2px solid #f59e0b;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ew-resize'
        : 'width:13px;height:13px;background:#fff;border:2px solid var(--ui);border-radius:3px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:nwse-resize';
      ch.style.cssText = `position:absolute;left:${left}px;top:${top}px;${style}`;
      hLayer.appendChild(ch);
    }
    if (spec.round) {
      const rh = document.createElement('div');
      rh.dataset.hk = 'round';
      rh.style.cssText = `position:absolute;left:${bb.l + Math.min(Math.max((bb.rt - bb.l) * 0.18, 32), 92) - sr.left - 7}px;top:${bb.t - sr.top - 7}px;`
        + 'width:14px;height:14px;background:#ffd23f;border:2px solid #f59e0b;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto;cursor:ew-resize';
      hLayer.appendChild(rh);
    }
  }

  // 선택: data-handle 요소 클릭 → 핸들 표시(계층 선택과 배타). contenteditable 편집은 그대로(preventDefault 안 함).
  stage.addEventListener('click', e => {
    if (e.target.closest('[data-hk]')) return;   // 핸들 클릭은 드래그용
    const m = e.target.closest('[data-handle]');
    const handleName = m ? hParse(m)[0] : '';
    const directManip = new Set(['stepNumBox', 'accentBar', 'treeCard', 'orgCard', 'orgSubCard', 'orgHeader', 'roadCard', 'swotLeft', 'swotChip', 'circleBadge', 'prcNum', 'prcDot', 'statNum', 'statDesc', 'statDelta', 'statCardBox', 'resultBadge', 'resultBadgeNum', 'resultBadgeLine', 'resultBadgeBody', 'quoteOuter', 'quoteBody', 'quoteStat', 'quoteGlyph', 'quoteSource', 'growthLeft', 'growthRight', 'growthText', 'growthKeyword', 'growthBridge']);
    const elHit = e.target.closest('[data-el]');
    const nestedContent = elHit && ['kw', 'desc', 'icon', 'photo', 'stat'].includes(elHit.dataset.el);
    const statDirect = new Set(['statNum', 'statDesc', 'statDelta', 'resultBadgeNum', 'quoteStat', 'growthText', 'growthKeyword']).has(handleName);
    const preferDirect = (directManip.has(handleName) && (!nestedContent || statDirect)) || (handleName === 'line' && !!e.target.closest('[data-el="line"]'));
    // 계층선택 우선: 카드/텍스트(data-el) 클릭은 계층선택이 처리 → 캔버스핸들(프레임 등) 선택으로 번지지 않게 배제.
    //   conclRound(결론바)는 data-el이 없어 영향 없음. 프레임 direct 가드의 핵심(카드 클릭 시 프레임 선택 금지).
    if (e.target.closest('[data-el]') && !preferDirect) { if (hSig) { hSig = null; hApply(); } return; }
    // direct 스펙(프레임): 본문 전체를 덮는 요소라 클릭 대상이 그 요소 자신일 때만 선택(자식 경유 금지).
    const spec = m && hSpecOf(m);
    if (m && spec && (!spec.direct || e.target === m)) {
      const handleFocusType = { stepNumBox: 'stepnum', accentBar: 'accent', circleBadge: 'badge' }[handleName] || handleName;
      if (elHit?.dataset.el !== handleFocusType
        && ['cellBox', 'frame', 'card', 'line', 'lstSepLen', 'circleCombo', 'treeCard', 'orgCard', 'orgSubCard', 'orgHeader', 'roadCard', 'stepnum', 'accent', 'swotLeft', 'swotChip', 'badge', 'prcNum', 'prcDot'].includes(handleFocusType)) focusPanel(handleFocusType);
      clearSel(); applySel();                // 계층 선택과 배타
      hSig = m.dataset.handle; hSelIdx = Math.max(0, hEls(hSig).indexOf(m)); hApply();
    } else if (hSig && !e.target.closest('[data-handle]')) {
      hSig = null; hApply();
    }
  });
  // 빈 곳/바깥 mousedown → 핸들 선택 해제(계층 선택과 동일 규칙)
  document.addEventListener('mousedown', e => {
    if (!hSig) return;
    if (e.target.closest('[data-handle]') || e.target.closest('[data-hk]')) return;
    hSig = null; hApply();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && hSig) { hSig = null; hApply(); } });

  hLayer.addEventListener('mousedown', e => {
    const h = e.target.closest('[data-hk]'); const hSel = hSelEl(); if (!h || !hSel) return;
    const spec = hSpecOf(hSel); let conf = spec?.[h.dataset.hk]; if (!conf) return;
    e.preventDefault();
    if (h.dataset.hsign) conf = { ...conf, sign: +h.dataset.hsign };
    // D: cellBox 위고정(top) 모드의 move 핸들은 하단 → 아래로 끌면 높이 증가(sign 반전). 기본(center)은 스펙 그대로.
    if (h.dataset.hk === 'move' && spec.group && S.cellBoxAnchor === 'top') conf = { ...conf, sign: -conf.sign };
    // frame 균등 모드: 상단(move)만 framePadEven로 리맵. moveB(배경 리프트=frameB)는 균등 개념 밖 → 스펙 그대로.
    if (spec.direct && S.frameEven && h.dataset.hk === 'move') conf = { ...conf, key: 'framePadEven' };
    hotSliders([conf.key]);
    hDrag = { conf, start: { v: (S[conf.key] == null ? conf.lo : +S[conf.key]), x: e.clientX, y: e.clientY } };
    // frameB 라이브 클램프 상한 1회 계산: 배경면 바닥이 콘텐츠 노드 바닥+6px보다 위로 못 올라가게.
    //   frameB 증가 = 배경 바닥 상승 → 최대 frameB = (frameB=0일 때 배경 바닥y) − (노드 바닥y + 6).
    //   매 move 재계산 방지 위해 시작 시 실측해 저장(재렌더 없어 좌표 안정).
    if (conf.key === 'frameB') {
      const bgEl = hSel.querySelector(':scope > [data-frame-bg]');
      let nodeB = -Infinity;
      stage.querySelectorAll('[data-frame] [data-node]').forEach(n => { const b = n.getBoundingClientRect().bottom; if (b > nodeB) nodeB = b; });
      if (bgEl && nodeB > -Infinity) {
        const bgBottom0 = bgEl.getBoundingClientRect().bottom;   // 현재 배경 바닥(frameB=start.v 반영)
        hDrag.start.frameBMax = Math.max(0, (bgBottom0 + hDrag.start.v) - (nodeB + 6)); // frameB=0 기준 바닥 − 노드하한
      }
    }
    document.body.style.userSelect = 'none';
  });
  window.addEventListener('mousemove', e => {
    if (!hDrag) return;
    const c = hDrag.conf, s = hDrag.start;
    let raw;
    if (c.axis === 'x') {                        // moveX(좌우 엣지) — dx/per × 범위 → 값(오른쪽=증가)
      raw = s.v + ((e.clientX - s.x) / c.per) * (c.hi - c.lo) * c.sign;
    } else if (c.axis === 'y') {                 // move(상하)
      if (c.per) {                               // per 있으면 배율화: dy/per × 범위 → 값(하위호환: per 없는 기존 move는 px 직결)
        raw = s.v + ((e.clientY - s.y) / c.per) * (c.hi - c.lo) * c.sign;
      } else {                                   // px 직결(배지 gap 등)
        raw = s.v + (e.clientY - s.y) * c.sign;
      }
    } else {                                     // corner: 대각 이동량 / per → step 단위 값 변화
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      const diag = (dx + dy) / 2;               // 우하=+(증가), 좌상=-(감소)
      raw = s.v + (diag / c.per) * (c.hi - c.lo) * c.sign;
    }
    if (c.key === 'frameB' && s.frameBMax != null) raw = Math.min(raw, s.frameBMax); // 배경 바닥이 노드 바닥+6px 위로 못 감
    const nv = hStep(Math.max(c.lo, Math.min(c.hi, raw)), c.step);
    if (nv !== +S[c.key]) { set({ [c.key]: nv }); syncSliders(); } // undo 코얼레싱: 같은 키 연속 set → 600ms 1건
  });
  window.addEventListener('mouseup', () => {
    if (!hDrag) return;
    hDrag = null; document.body.style.userSelect = '';
  });

  // ── 강조수치 도넛·게이지 직접 값 조절 ──
  // SVG 전체가 드래그 면이다. 진행 끝점의 각도를 1~100%로 환산해 숫자와 그래픽을 같은 상태로 갱신한다.
  let statDrag = null;
  const setStatPct = (idx, pct) => {
    const next = { ...(S.statPcts || {}) };
    next[idx] = Math.max(1, Math.min(100, Math.round(pct)));
    set({ statPcts: next });
  };
  const statPctFromPoint = (d, x, y) => {
    const rx = (x - d.rect.left) / d.rect.width * 100;
    const ry = (y - d.rect.top) / d.rect.height * (d.kind === 'gauge' ? 56 : 100);
    if (d.kind === 'gauge') {
      const ang = Math.atan2(50 - ry, rx - 50); // 왼쪽=π, 위=π/2, 오른쪽=0
      return (Math.PI - Math.max(0, Math.min(Math.PI, ang))) / Math.PI * 100;
    }
    let deg = Math.atan2(ry - 50, rx - 50) * 180 / Math.PI;
    let pct = ((deg + 90 + 360) % 360) / 360 * 100; // 12시=0, 시계방향
    if (pct < 1 && statDrag && statDrag.startPct > 50) pct = 100; // 12시 근처 100% 끝점의 연속성
    return pct;
  };
  stage.addEventListener('mousedown', e => {
    const el = e.target.closest('[data-stat-drag]');
    if (!el) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const idx = +el.dataset.statIdx;
    if (!Number.isFinite(idx)) return;
    statDrag = { kind: el.dataset.statDrag, idx, rect: el.getBoundingClientRect(), startPct: +(S.statPcts?.[idx] ?? 50) };
    document.body.style.userSelect = 'none';
    setStatPct(idx, statPctFromPoint(statDrag, e.clientX, e.clientY));
  }, true);
  window.addEventListener('mousemove', e => {
    if (!statDrag) return;
    setStatPct(statDrag.idx, statPctFromPoint(statDrag, e.clientX, e.clientY));
  });
  window.addEventListener('mouseup', () => {
    if (!statDrag) return;
    statDrag = null;
    document.body.style.userSelect = '';
  });

  // ── 본체 드래그 = 통짜 세로 이동 ── (circleShiftY mDrag 선례 복제)
  //   프레임 선택(hSig='frame:*') → 프레임 div 자신 드래그 = frameShiftY(프레임+콘텐츠 동반, -120~120).
  //   결론 선택(hSig='conclusion:*') → 결론바 자신 드래그 = conclShiftY(결론묶음만 위로, -200~0). 콘텐츠·프레임 무영향.
  //   contenteditable 결론바는 5px 문턱으로 클릭(편집)과 드래그를 구분(preventDefault 안 함 → 편집 유지).
  // timeline/periodBand: row bar start/end direct drag.
  let pDrag = null;
  const pClamp = (v, lo = 0.02, hi = 0.98) => Math.max(lo, Math.min(hi, v));
  const pSet = (row, start, end) => {
    const u = { ...(S.user || {}) };
    u[`pband:${row}:start`] = +start.toFixed(3);
    u[`pband:${row}:end`] = +end.toFixed(3);
    set({ user: u });
  };
  stage.addEventListener('mousedown', e => {
    const h = e.target.closest('[data-pband-handle],[data-pband-bar]');
    if (!h) return;
    const row = +(h.dataset.pbandRow ?? h.dataset.pbandBar);
    const track = stage.querySelector(`[data-pband-track="${row}"]`);
    const bar = stage.querySelector(`[data-pband-bar="${row}"]`);
    if (!track || !bar || !Number.isFinite(row)) return;
    const tr = track.getBoundingClientRect();
    if (tr.width <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    pDrag = {
      row,
      kind: h.dataset.pbandHandle || 'move',
      x: e.clientX,
      trackLeft: tr.left,
      trackW: tr.width,
      start: +bar.dataset.start,
      end: +bar.dataset.end,
    };
    document.body.style.userSelect = 'none';
  });
  window.addEventListener('mousemove', e => {
    if (!pDrag) return;
    const minLen = 0.06;
    let start = pDrag.start;
    let end = pDrag.end;
    const pct = pClamp((e.clientX - pDrag.trackLeft) / pDrag.trackW);
    if (pDrag.kind === 'start') {
      start = Math.min(pct, end - minLen);
    } else if (pDrag.kind === 'end') {
      end = Math.max(pct, start + minLen);
    } else {
      const delta = (e.clientX - pDrag.x) / pDrag.trackW;
      const len = end - start;
      start = pClamp(start + delta, 0.02, 0.98 - len);
      end = start + len;
    }
    pSet(pDrag.row, start, end);
  });
  window.addEventListener('mouseup', () => {
    if (!pDrag) return;
    pDrag = null;
    document.body.style.userSelect = '';
  });

  // ── 타임라인 우클릭 인라인 팝업(로드맵 Phase 2열 분할 / periodBand 하단 노트 통합) ──
  //   멀티 컴포저(multi.js)와 같은 문법: 흰 배경·둥근 모서리·버튼 세로 나열. data-ui-layer로 export 제외.
  let uiPopup = null;
  const closeUiPopup = () => { if (uiPopup) { uiPopup.remove(); uiPopup = null; } };
  const openUiPopup = (x, y, items) => {          // items: {label,onClick} 또는 {info}
    closeUiPopup();
    const d = document.createElement('div');
    d.dataset.uiLayer = '1';
    d.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:91;background:#fff;border:1px solid #e2e5ea;`
      + 'border-radius:10px;box-shadow:0 10px 32px rgba(15,23,42,.2);padding:8px;display:flex;flex-direction:column;gap:6px;font-size:12px;min-width:150px';
    items.forEach(it => {
      if (it.info) {
        const s = document.createElement('div');
        s.textContent = it.info;
        s.style.cssText = 'color:#5b6472;font-weight:600;padding:4px 6px;line-height:1.35';
        d.appendChild(s); return;
      }
      const b = document.createElement('button');
      b.textContent = it.label;
      b.style.cssText = 'width:100%;border:0;border-radius:7px;background:var(--ui);color:#fff;font-weight:700;padding:8px 10px;cursor:pointer;font-size:12px';
      b.addEventListener('click', () => { it.onClick(); closeUiPopup(); });
      d.appendChild(b);
    });
    document.body.appendChild(d);
    const r = d.getBoundingClientRect();
    d.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
    d.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
    uiPopup = d;
  };
  document.addEventListener('mousedown', e => { if (uiPopup && !uiPopup.contains(e.target)) closeUiPopup(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeUiPopup(); });

  // Multi-level org/issue tree connection editing.
  let treeLinkSource = null;
  stage.addEventListener('contextmenu', e => {
    const line = e.target.closest('[data-tree-line]');
    if (!line) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const key = line.dataset.treeLine;
    const hidden = S.treeHiddenLinks && typeof S.treeHiddenLinks === 'object' ? S.treeHiddenLinks : {};
    const isGroup = key.endsWith('>*');
    const items = [];
    if (!isGroup) {
      items.push({ label: hidden[key] ? '이 연결선 다시 보이기' : '이 연결선 숨기기', onClick: () => {
        const next = { ...hidden };
        if (next[key]) delete next[key]; else next[key] = true;
        set({ treeHiddenLinks: next });
      } });
    }
    items.push(
      { label: '전체 연결선 표시', onClick: () => set({ treeLineMode: 'all', treeHiddenLinks: {} }) },
      { label: '전체 연결선 없애기', onClick: () => set({ treeLineMode: 'none' }) },
      { info: isGroup ? '브라켓 선입니다. 자식 쪽 세로선을 우클릭하면 개별 숨김이 됩니다.' : '개별 연결선을 숨기거나 전체 선 표시를 바꿀 수 있어요.' },
    );
    openUiPopup(e.clientX, e.clientY, items);
  }, true);

  stage.addEventListener('contextmenu', e => {
    const node = e.target.closest('[data-tree-node]');
    if (!node) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const id = node.dataset.treeNode;
    const depth = +node.dataset.treeDepth;
    const links = S.treeLinks && typeof S.treeLinks === 'object' ? S.treeLinks : {};
    const items = [];
    if (treeLinkSource && depth === treeLinkSource.depth + 1) {
      items.push({ label: '이 노드를 하위로 연결', onClick: () => {
        set({ treeLinks: { ...links, [id]: treeLinkSource.id } });
        treeLinkSource = null;
      } });
    } else {
      items.push({ label: '이 노드에서 연결 시작', onClick: () => { treeLinkSource = { id, depth }; } });
    }
    if (links[id]) items.push({ label: '이 노드 자동 연결로 복원', onClick: () => {
      const next = { ...links }; delete next[id]; set({ treeLinks: next }); treeLinkSource = null;
    } });
    items.push({ info: treeLinkSource
      ? `${treeLinkSource.depth + 2}단 노드를 우클릭해 연결하세요.`
      : '부모 노드 우클릭 → 연결 시작 → 다음 단 노드 우클릭' });
    openUiPopup(e.clientX, e.clientY, items);
  }, true);

  // SWOT left slot: direct keyword/icon switch and right-content composition.
  stage.addEventListener('contextmenu', e => {
    const left = e.target.closest('[data-el="swotLeft"]');
    if (!left) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const iconMode = left.dataset.leftKind === 'icon';
    const items = [
      { label: iconMode ? '왼쪽을 키워드로 변경' : '왼쪽을 아이콘으로 변경', onClick: () => set({ swotLeftMode: iconMode ? 'kw' : 'icon' }) },
    ];
    if (iconMode) items.push(
      { label: '오른쪽: 보조설명', onClick: () => set({ swotRightMode: 'desc' }) },
      { label: '오른쪽: 키워드', onClick: () => set({ swotRightMode: 'kw' }) },
      { label: '오른쪽: 키워드+보조설명', onClick: () => set({ swotRightMode: 'both' }) },
    );
    items.push({ info: '좌우 둥근바로 왼쪽 영역 너비도 직접 조절할 수 있어요.' });
    openUiPopup(e.clientX, e.clientY, items);
  }, true);

  // 로드맵 Phase 우클릭 → 하위카드 2열 분할 토글(roadSplit:i). capture로 텍스트 메뉴보다 먼저 가로챈다.
  stage.addEventListener('contextmenu', e => {
    const ph = e.target.closest('[data-road-phase]');
    if (!ph) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const i = +ph.dataset.roadPhase;
    const on = +(S.user || {})[`roadSplit:${i}`] === 2;
    openUiPopup(e.clientX, e.clientY, [on
      ? { label: '1열로 되돌리기', onClick: () => { const u = { ...(S.user || {}) }; delete u[`roadSplit:${i}`]; set({ user: u }); } }
      : { label: '하위 2열 분할', onClick: () => { const u = { ...(S.user || {}) }; u[`roadSplit:${i}`] = 2; set({ user: u }); } }]);
  }, true);

  // periodBand 하단 노트: Ctrl+클릭 다중선택 → 우클릭 [선택 N칸 통합]. 선택 세트는 인덱스로 유지, 재렌더 시 라이브 요소에 재적용.
  const noteSel = new Set();
  const noteSpanOf = i => { const v = Math.round(+(S.user || {})[`tlNoteSpan:${i}`] || 1); return v >= 1 ? v : 1; };
  const applyNoteSel = () => stage.querySelectorAll('[data-tlnote]').forEach(el => {
    const on = noteSel.has(+el.dataset.tlnote);
    el.style.outline = on ? '2px solid var(--ui)' : '';
    el.style.outlineOffset = on ? '2px' : '';
  });
  stage.addEventListener('mousedown', e => {
    if (!e.ctrlKey) return;
    const note = e.target.closest('[data-tlnote]');
    if (!note) return;
    e.preventDefault();                            // 캐럿 진입 방지
    const i = +note.dataset.tlnote;
    if (noteSel.has(i)) noteSel.delete(i); else noteSel.add(i);
    applyNoteSel();
  });
  stage.addEventListener('contextmenu', e => {
    if (noteSel.size === 0) return;                // 선택 없으면 글자 스타일 메뉴에 양보
    const note = e.target.closest('[data-tlnote]');
    if (!note || !noteSel.has(+note.dataset.tlnote)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const starts = [...noteSel].sort((p, q) => p - q);
    if (starts.length === 1) {                     // 단일 선택: span>1이면 통합 해제
      const s = starts[0];
      if (noteSpanOf(s) > 1) {
        openUiPopup(e.clientX, e.clientY, [{ label: '통합 해제', onClick: () => {
          const u = { ...(S.user || {}) }; delete u[`tlNoteSpan:${s}`]; noteSel.clear(); set({ user: u });
        } }]);
      } else {
        openUiPopup(e.clientX, e.clientY, [{ info: '두 칸 이상 선택해 통합하세요.' }]);
      }
      return;
    }
    let contiguous = true;                         // 시작 인덱스가 span 간격으로 빈틈 없이 이어지는지
    for (let k = 0; k < starts.length - 1; k++) {
      if (starts[k] + noteSpanOf(starts[k]) !== starts[k + 1]) { contiguous = false; break; }
    }
    if (!contiguous) {
      openUiPopup(e.clientX, e.clientY, [{ info: '붙어 있는 칸만 통합할 수 있습니다.' }]);
      return;
    }
    const min = starts[0];
    const max = starts[starts.length - 1] + noteSpanOf(starts[starts.length - 1]) - 1;
    openUiPopup(e.clientX, e.clientY, [{ label: `선택 ${starts.length}칸 통합`, onClick: () => {
      const u = { ...(S.user || {}) };
      for (let idx = min; idx <= max; idx++) delete u[`tlNoteSpan:${idx}`];
      u[`tlNoteSpan:${min}`] = max - min + 1;
      noteSel.clear();
      set({ user: u });
    } }]);
  }, true);
  subscribe(() => { applyNoteSel(); closeUiPopup(); });  // 재렌더 후 선택 하이라이트 재적용 + 팝업 닫기

  let fDrag = null, fStart = null;
  stage.addEventListener('mousedown', e => {
    if (!hSig) return;
    if (e.target.closest('[data-hk]') || e.target.closest('[data-h]')) return; // 핸들은 별도
    const isFrame = hSig.startsWith('frame:'), isConcl = hSig.startsWith('conclusion:');
    if (!isFrame && !isConcl) return;
    const sel = isFrame ? stage.querySelector('[data-frame]') : hSelEl();
    if (!sel) return;
    // 프레임: 대상 div 자신만(자식 카드 제외). 결론묶음(v16.0): 브라켓(꺾은선)·래퍼 어디를 잡아도 이동 —
    //   단 contenteditable 결론카드 위는 target===sel일 때만(클릭=편집 보존, 5px 문턱이 드래그와 구분).
    if (isFrame) { if (e.target !== sel) return; }
    else if (e.target !== sel) {
      if (!sel.contains(e.target) || e.target.closest('[contenteditable]')) return;
    }
    const key = isFrame ? 'frameShiftY' : 'conclShiftY';
    const LO = isFrame ? -120 : -200, HI = isFrame ? 120 : 120;   // v16.0: 결론묶음 아래로도 이동(무대 경계 클램프가 실제 한계)
    const fb = sel.getBoundingClientRect(), bb = body.getBoundingClientRect();
    const cur = Math.max(LO, Math.min(HI, +S[key] || 0));
    // 절반 규칙: (현재 shift 뺀) 원위치 기준, 위·아래로 최대 높이/2까지만 body 경계 넘게 허용.
    const top0 = fb.top - cur, bot0 = fb.bottom - cur, half = fb.height / 2;
    const loBound = (bb.top - half) - top0, hiBound = (bb.bottom + half) - bot0;
    fStart = { y: e.clientY, key, shift: cur, lo: Math.max(LO, loBound), hi: Math.min(HI, hiBound), moved: false };
    sel.style.cursor = 'ns-resize';
  });
  window.addEventListener('mousemove', e => {
    if (!fStart) return;
    if (!fStart.moved && Math.abs(e.clientY - fStart.y) < 5) return; // 클릭(편집)과 구분(세로 우세)
    fStart.moved = true; fDrag = true;
    document.body.style.userSelect = 'none';
    const nv = Math.round(Math.max(fStart.lo, Math.min(fStart.hi, fStart.shift + (e.clientY - fStart.y))));
    if (nv !== +S[fStart.key]) { set({ [fStart.key]: nv }); }
  });
  window.addEventListener('mouseup', () => {
    if (!fStart) return;
    stage.querySelectorAll('[data-frame],[data-handle^="conclusion"]').forEach(el => el.style.cursor = '');
    fStart = null; fDrag = null; document.body.style.userSelect = '';
  });

  subscribe(hApply);   // 재렌더 후 핸들 재배치(선택 유지 — 요소는 data-handle로 재조회 불가하므로 좌표만 갱신)

  // 현재 계층선택 상태를 읽기전용으로 노출 — textmenu.js(우클릭)·정렬 단축키(Ctrl+L/E/R)가
  //   "무엇에 정렬/굵기를 적용할지" 판정에 쓴다. 선택 로직은 이 파일 소관, 소비는 밖에서.
  window.__shSel = () => ({ type: selType, level: selLevel, set: selSet, scope: selScope, idx: selIdx });
}
