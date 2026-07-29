// media.js — 미디어 개별 교체 (개선계획 2-C). 사진/아이콘 칸을 하나씩 선택해 교체한다.
// 오버라이드는 기존 S.user 통로로 흘린다 → undo·자동저장·PPT export가 전부 공짜로 따라온다.
//   photo:i = 다운스케일 dataURL(jpeg/png)  /  icon:i = 인라인 SVG 문자열
// content.js(더미·다국어)의 관심사를 오염시키지 않으려 브라우저 DOM 로직(canvas/fetch/팝오버)은 여기 모은다.
import { S, pushUndo, notify, subscribe } from './state.js';

// ── 사진 다운스케일 — 최대변 1000px, jpeg q0.82(알파 있으면 png 유지). localStorage 용량 1차 방어. ──
const MAX_EDGE = 1000, JPEG_Q = 0.82;

// 이미지 소스(File|Blob|dataURL|HTMLImageElement)를 다운스케일 dataURL로. 알파 감지 시 png 유지.
export function downscaleImage(src) {
  return new Promise((resolve, reject) => {
    const finish = (img) => {
      try {
        const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
        const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        const cvs = document.createElement('canvas');
        cvs.width = w; cvs.height = h;
        const ctx = cvs.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        // 알파 채널 존재 여부 — 하나라도 불투명(<255) 픽셀이 있으면 png(투명 유지), 없으면 jpeg(용량).
        let hasAlpha = false;
        try {
          const data = ctx.getImageData(0, 0, w, h).data;
          for (let p = 3; p < data.length; p += 4) { if (data[p] < 255) { hasAlpha = true; break; } }
        } catch { /* taint 시 안전하게 png */ hasAlpha = true; }
        resolve(hasAlpha ? cvs.toDataURL('image/png') : cvs.toDataURL('image/jpeg', JPEG_Q));
      } catch (e) { reject(e); }
    };
    if (src instanceof HTMLImageElement && src.complete) return finish(src);
    const img = new Image();
    img.onload = () => finish(img);
    img.onerror = () => reject(new Error('이미지 로드 실패'));
    if (src instanceof Blob) {
      const fr = new FileReader();
      fr.onload = () => { img.src = fr.result; };
      fr.onerror = () => reject(new Error('파일 읽기 실패'));
      fr.readAsDataURL(src);
    } else if (typeof src === 'string') {
      img.src = src;
    } else {
      reject(new Error('지원하지 않는 이미지 소스'));
    }
  });
}

// ── SVG 아이콘 정화 — 붙여넣기/외부 SVG 오염 제거 + 단색 색맞춤. edit.js cleanHTML과 동일 방침. ──
// ① script류·on*·외부참조(href/src=javascript:, use xlink 등) 제거
// ② fill/stroke가 none이 아니면 currentColor로 치환(컨테이너 color=아이콘색 → 단색 일치)
// ③ 루트 svg의 고정 width/height 제거하고 style로 100% 강제(칸을 꽉 채움)
export function sanitizeIconSvg(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const tpl = document.createElement('template');
  tpl.innerHTML = raw.trim();
  const svg = tpl.content.querySelector('svg');
  if (!svg) return null;
  // 위험 요소 제거
  svg.querySelectorAll('script,style,iframe,object,embed,foreignObject,image,animate,animateTransform,set').forEach(n => n.remove());
  const all = [svg, ...svg.querySelectorAll('*')];
  for (const el of all) {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (/^on/i.test(n)) { el.removeAttribute(a.name); continue; }
      if ((n === 'href' || n === 'xlink:href' || n === 'src') && /^\s*javascript:/i.test(a.value)) { el.removeAttribute(a.name); continue; }
      // fill/stroke 색 → currentColor(none·transparent·url()은 유지). 단색 아이콘 색 일치.
      if (n === 'fill' || n === 'stroke') {
        const v = a.value.trim().toLowerCase();
        if (v && v !== 'none' && v !== 'transparent' && !v.startsWith('url(')) el.setAttribute(a.name, 'currentColor');
      }
      // style 내 fill/stroke 색도 currentColor로
      if (n === 'style') {
        el.setAttribute('style', a.value.replace(/(fill|stroke)\s*:\s*([^;]+)/gi, (m, prop, val) => {
          const t = val.trim().toLowerCase();
          return (t === 'none' || t === 'transparent' || t.startsWith('url(')) ? m : `${prop}:currentColor`;
        }));
      }
    }
  }
  // 루트 svg: 고정 크기 제거 → 칸 꽉 채움. fill 미지정 path는 CSS currentColor 상속.
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.style.display = 'block';
  return svg.outerHTML;
}

// ── Iconify 무료 API(키 불요) — 검색 + SVG 취득. 오프라인 시 폴백(복붙 textarea). ──
const ICONIFY = 'https://api.iconify.design';
async function searchIconify(q) {
  const res = await fetch(`${ICONIFY}/search?query=${encodeURIComponent(q)}&limit=48`);
  if (!res.ok) throw new Error('검색 실패');
  const json = await res.json();
  return Array.isArray(json.icons) ? json.icons : [];
}
async function fetchIconSvg(name) {
  const res = await fetch(`${ICONIFY}/${name}.svg?height=64`);
  if (!res.ok) throw new Error('아이콘 로드 실패');
  return res.text();
}

// ── 오버라이드 반영(공통) — S.user에 저장 후 pushUndo·notify(재렌더+자동저장). ──
function applyOverride(key, value) {
  pushUndo(['user']);
  if (value == null) delete S.user[key]; else S.user[key] = value;
  notify(); // 재렌더 → subscribe(applySel)이 선택 하이라이트도 복원
}

// ── 팝오버(1개 공유) — 사진: 파일선택+복붙안내 / 아이콘: 검색그리드+복붙폴백 ──
let pop = null;
function ensurePopover() {
  if (pop) return pop;
  pop = document.createElement('div');
  pop.id = 'mediaSwapPop';
  pop.style.cssText = 'position:absolute;z-index:80;display:none;background:#fff;border:1px solid var(--line,#e2e5ea);'
    + 'border-radius:10px;box-shadow:0 8px 28px rgba(15,23,42,.18);padding:12px;width:280px;font-size:12.5px;color:var(--ink,#1c2430)';
  document.body.appendChild(pop);
  // 바깥 클릭 시 닫기(팝오버·트리거·선택요소 제외)
  document.addEventListener('mousedown', (e) => {
    if (pop.style.display === 'none') return;
    if (pop.contains(e.target) || e.target.closest?.('#mediaSwapTrigger')) return;
    hidePopover();
  });
  return pop;
}
function hidePopover() { if (pop) pop.style.display = 'none'; }
function placePopover(anchorRect) {
  const p = ensurePopover();
  p.style.display = 'block';
  const px = Math.min(window.innerWidth - 292, Math.max(8, anchorRect.left));
  const py = Math.min(window.innerHeight - 20, anchorRect.bottom + 8);
  p.style.left = px + 'px';
  p.style.top = py + 'px';
  return p;
}

// 사진 팝오버 — 파일 업로드 + 복붙 안내. paste는 전역 리스너(initMediaSwap)가 처리.
function openPhotoPopover(idx, anchorRect) {
  const p = placePopover(anchorRect);
  p.innerHTML = `
    <div style="font-weight:700;margin-bottom:8px">사진 교체 (${idx + 1}번 칸)</div>
    <button id="mspFile" style="width:100%;border:0;border-radius:7px;background:var(--ui,#ff7e36);color:#fff;font-weight:700;padding:8px;cursor:pointer;margin-bottom:8px">파일 선택</button>
    <div style="color:var(--ink-soft,#5b6472);line-height:1.5">또는 다른 사이트에서 <b>이미지를 복사</b>한 뒤 이 칸이 선택된 상태로 <b>Ctrl+V</b>로 붙여넣기</div>
    <div id="mspMsg" style="margin-top:8px;color:var(--ink-soft,#5b6472);min-height:14px"></div>
    <input type="file" id="mspInput" accept="image/*" style="display:none">`;
  const input = p.querySelector('#mspInput'), msg = p.querySelector('#mspMsg');
  p.querySelector('#mspFile').onclick = () => input.click();
  input.onchange = async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    msg.textContent = '처리 중…';
    try {
      const url = await downscaleImage(f);
      applyOverride('photo:' + idx, url);
      hidePopover();
    } catch (e) { msg.textContent = '실패: ' + e.message; }
  };
}

// 아이콘 팝오버 — Iconify 검색 그리드 + 오프라인 복붙 폴백.
function openIconPopover(idx, anchorRect) {
  const p = placePopover(anchorRect);
  p.innerHTML = `
    <div style="font-weight:700;margin-bottom:8px">아이콘 교체 (${idx + 1}번 칸)</div>
    <div style="display:flex;gap:6px;margin-bottom:8px">
      <input type="text" id="msiQ" placeholder="검색 (예: rocket, chart)" style="flex:1;border:1px solid var(--line,#e2e5ea);border-radius:6px;padding:6px 8px;font-size:12.5px">
      <button id="msiGo" style="border:0;border-radius:6px;background:var(--ui,#ff7e36);color:#fff;font-weight:700;padding:6px 10px;cursor:pointer">검색</button>
    </div>
    <div id="msiGrid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;max-height:180px;overflow:auto"></div>
    <div id="msiMsg" style="margin-top:8px;color:var(--ink-soft,#5b6472);min-height:14px"></div>`;
  const q = p.querySelector('#msiQ'), grid = p.querySelector('#msiGrid'), msg = p.querySelector('#msiMsg');
  const fallbackPaste = () => {
    grid.innerHTML = '';
    msg.innerHTML = '연결 실패 — 아래에 <b>&lt;svg&gt;</b> 마크업을 붙여넣으세요';
    const ta = document.createElement('textarea');
    ta.placeholder = '<svg ...>...</svg>';
    ta.style.cssText = 'width:100%;height:70px;margin-top:6px;border:1px solid var(--line,#e2e5ea);border-radius:6px;padding:6px;font-size:11px;font-family:monospace';
    const btn = document.createElement('button');
    btn.textContent = '적용';
    btn.style.cssText = 'margin-top:6px;border:0;border-radius:6px;background:var(--ui,#ff7e36);color:#fff;font-weight:700;padding:6px 12px;cursor:pointer';
    btn.onclick = () => {
      const clean = sanitizeIconSvg(ta.value);
      if (!clean) { msg.textContent = '유효한 SVG가 아닙니다'; return; }
      applyOverride('icon:' + idx, clean);
      hidePopover();
    };
    p.appendChild(ta); p.appendChild(btn);
  };
  const run = async () => {
    const term = q.value.trim();
    if (!term) return;
    grid.innerHTML = ''; msg.textContent = '검색 중…';
    try {
      const names = await searchIconify(term);
      msg.textContent = names.length ? '' : '결과 없음';
      for (const name of names) {
        const cell = document.createElement('button');
        cell.style.cssText = 'aspect-ratio:1;border:1px solid var(--line,#e2e5ea);border-radius:6px;background:#fff;padding:4px;cursor:pointer;display:flex;align-items:center;justify-content:center';
        // 미리보기 = Iconify SVG 이미지(data 로드 아님, 프리뷰만 <img>로 가볍게)
        const im = document.createElement('img');
        im.src = `${ICONIFY}/${name}.svg?height=28`;
        im.style.cssText = 'width:100%;height:100%;object-fit:contain';
        cell.appendChild(im);
        cell.onclick = async () => {
          msg.textContent = '적용 중…';
          try {
            const svg = await fetchIconSvg(name);
            const clean = sanitizeIconSvg(svg);
            if (!clean) { msg.textContent = '아이콘 처리 실패'; return; }
            applyOverride('icon:' + idx, clean);
            hidePopover();
          } catch (e) { msg.textContent = '실패: ' + e.message; }
        };
        grid.appendChild(cell);
      }
    } catch { fallbackPaste(); }
  };
  p.querySelector('#msiGo').onclick = run;
  q.onkeydown = (e) => { if (e.key === 'Enter') run(); };
  q.focus();
}

// resize.js가 호출 — 선택된 미디어(icon/photo) 근처에서 교체 팝오버를 연다.
export function openMediaSwap(type, idx, anchorRect) {
  if (type === 'photo') openPhotoPopover(idx, anchorRect);
  else if (type === 'icon') openIconPopover(idx, anchorRect);
}

// 현재 선택된 미디어 슬롯을 resize.js가 알려준다(paste 대상). null이면 붙여넣기 무시.
let pasteTarget = null; // { type:'photo'|'icon', idx }
export function setMediaPasteTarget(t) { pasteTarget = t; }

// ══════════════════════════════════════════════════════════════════════
// D1 — 사진 자르기-채우기 편집기 (PPT 그림서식-자르기-채우기 상당).
//   실사진 셀([data-el="photo"] 안 img[data-userphoto]) 더블클릭 → 그 셀 위에 편집 오버레이.
//   드래그=팬 / 휠=줌(1~3) / Esc·바깥클릭=종료. 결과=S.user[`photocrop:${i}`]="x,y,s"(set 경유·undo 1스텝).
//   ★오버레이는 document.body에 append → #stage 밖 = export walk(stage)·buildStageSVG(clone stage) 둘 다 자동 제외.
//     (별도 data-* 표식 불요 — 물리적으로 무대 트리 밖이라 산출물에 절대 안 들어감.)
// ══════════════════════════════════════════════════════════════════════
let cropEditor = null; // { host, i, x, y, sx, sy, frame, cell, cleanup }

// photocrop 파싱 — "x,y,s"(구3필드,하위호환) | "x,y,sx,sy"(4) | "x,y,sx,sy,fx,fy,fw,fh"(8).
//   frame=null이면 프레임=셀 전체. sx,sy=축별 줌(비등방).
function parseCrop(i) {
  const raw = S.user['photocrop:' + i];
  const d = { x: 0, y: 0, sx: 1, sy: 1, frame: null };
  if (!raw || typeof raw !== 'string') return d;
  const p = raw.split(',').map(Number);
  if ((p.length !== 3 && p.length !== 4 && p.length !== 8) || p.some(n => !isFinite(n))) return d;
  const cp = (v) => Math.max(-1, Math.min(1, v)), cs = (v) => Math.max(1, Math.min(3, v));
  const x = cp(p[0]), y = cp(p[1]);
  let sx, sy;
  if (p.length === 3) { sx = cs(p[2]); sy = sx; } else { sx = cs(p[2]); sy = cs(p[3]); }
  let frame = null;
  if (p.length === 8) {
    const fw = Math.max(0.1, Math.min(1, p[6])), fh = Math.max(0.1, Math.min(1, p[7]));
    const fx = Math.max(0, Math.min(1 - fw, p[4])), fy = Math.max(0, Math.min(1 - fh, p[5]));
    if (!(fx <= 0.001 && fy <= 0.001 && fw >= 0.999 && fh >= 0.999)) frame = { fx, fy, fw, fh };
  }
  return { x, y, sx, sy, frame };
}

// 커밋 직렬화 — 가장 짧은 하위호환 표현을 고른다:
//   프레임 있음 → 8필드 / 없고 sx≠sy → 4필드 / 없고 sx=sy → 3필드(구형과 동일). 전부 기본이면 null(키 제거).
function serializeCrop(ed) {
  const { x, y, sx, sy, frame } = ed;
  const f3 = (n) => (+n).toFixed(3), f4 = (n) => (+n).toFixed(4);
  const isDefaultXYS = x === 0 && y === 0 && sx === 1 && sy === 1;
  if (frame) {
    return `${f3(x)},${f3(y)},${f3(sx)},${f3(sy)},${f4(frame.fx)},${f4(frame.fy)},${f4(frame.fw)},${f4(frame.fh)}`;
  }
  if (isDefaultXYS) return null;
  if (Math.abs(sx - sy) < 1e-4) return `${f3(x)},${f3(y)},${f3(sx)}`; // 등방 → 구형 3필드(회귀 안전)
  return `${f3(x)},${f3(y)},${f3(sx)},${f3(sy)}`;
}

function closeCropEditor(commit = true) {
  if (!cropEditor) return;
  const ed = cropEditor;
  cropEditor = null;
  ed.cleanup();
  ed.host.remove();
  if (commit) applyOverride('photocrop:' + ed.i, serializeCrop(ed)); // set 경유·undo 1스텝
}

// ── 8방위 핸들 정의(캔바식). k=축조합, cx/cy=host 내 위치(0~1), cur=커서. ──
const HANDLE_DEFS = [
  { k: 'nw', cx: 0, cy: 0, cur: 'nwse-resize' }, { k: 'n', cx: .5, cy: 0, cur: 'ns-resize' }, { k: 'ne', cx: 1, cy: 0, cur: 'nesw-resize' },
  { k: 'w', cx: 0, cy: .5, cur: 'ew-resize' }, { k: 'e', cx: 1, cy: .5, cur: 'ew-resize' },
  { k: 'sw', cx: 0, cy: 1, cur: 'nesw-resize' }, { k: 's', cx: .5, cy: 1, cur: 'ns-resize' }, { k: 'se', cx: 1, cy: 1, cur: 'nwse-resize' },
];
const hasW = (k) => k.includes('w'), hasE = (k) => k.includes('e'), hasN = (k) => k.includes('n'), hasS = (k) => k.includes('s');
const isCorner = (k) => k.length === 2;

// src(원본 <img data-userphoto>)의 셀 위에 자르기 오버레이를 띄운다.
//   G1(캔바/미리캔버스식): 프레임 핸들 8개(검정 바 — 보이는 창 rect 조절) + 원본 핸들 8개(원형 — 원본 스케일·위치).
//   프레임 밖 원본은 반투명, 프레임 안만 선명. 상태 = {x,y,sx,sy,frame}.
function openCropEditor(cellEl, i) {
  if (cropEditor) closeCropEditor(true);
  const img = cellEl.querySelector('img[data-userphoto]');
  if (!img || !img.src) return;
  const cr = cellEl.getBoundingClientRect();
  const st = parseCrop(i);
  const W = cr.width, H = cr.height;
  const contain = /contain/.test(getComputedStyle(img).objectFit);
  const of = contain ? 'contain' : 'cover';

  // 오버레이 host — 셀과 정확히 겹치게 fixed 배치(스크롤 없는 무대라 fixed로 충분).
  const host = document.createElement('div');
  host.id = 'photoCropEditor';
  host.style.cssText = `position:fixed;left:${cr.left}px;top:${cr.top}px;width:${W}px;height:${H}px;`
    + 'z-index:90;cursor:move;border-radius:6px;box-shadow:0 8px 28px rgba(15,23,42,.28);overflow:visible';

  // ① 반투명 원본 레이어(host 전체 채움, 프레임 밖까지 흐리게 보임). object-fit + transform은 card.js와 동일 문자열.
  const ghost = document.createElement('div');
  ghost.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;opacity:.32;border-radius:6px';
  const gImg = new Image(); gImg.src = img.src; gImg.draggable = false;
  gImg.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:${of}`;
  ghost.appendChild(gImg);
  // ② 선명 클립 프레임(보이는 창 = frame rect). 그 안 원본은 host 기준 동일 배치라야 = host크기 img를 -offset 위치로.
  const clip = document.createElement('div');
  clip.style.cssText = 'position:absolute;overflow:hidden;box-shadow:0 0 0 2px var(--ui,#ff7e36);border-radius:4px';
  const sImgWrap = document.createElement('div'); // host 크기로 두고 -프레임offset 이동 → 프레임 안이 host와 동일 좌표
  sImgWrap.style.cssText = 'position:absolute;top:0;left:0;';
  const sImg = new Image(); sImg.src = img.src; sImg.draggable = false;
  sImgWrap.appendChild(sImg);
  clip.appendChild(sImgWrap);
  host.appendChild(ghost); host.appendChild(clip);

  // ③ 원본 핸들(원형) + ④ 프레임 핸들(검정 사각) 생성.
  const originH = {}, frameH = {};
  const mkHandle = (kind, def) => {
    const el = document.createElement('div');
    const isO = kind === 'origin';
    el.dataset.hk = def.k; el.dataset.kind = kind;
    el.style.cssText = `position:absolute;z-index:${isO ? 3 : 4};cursor:${def.cur};`
      + (isO
        ? 'width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;border:2px solid #2b6cff;box-shadow:0 1px 3px rgba(0,0,0,.4)'
        : 'width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:2px;background:#111;border:1.5px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)');
    host.appendChild(el);
    return el;
  };
  for (const d of HANDLE_DEFS) { originH[d.k] = mkHandle('origin', d); frameH[d.k] = mkHandle('frame', d); }

  // 줌 배지(우하단).
  const badge = document.createElement('div');
  badge.style.cssText = 'position:absolute;right:6px;bottom:6px;background:rgba(15,23,42,.82);color:#fff;font-size:11px;'
    + 'font-weight:700;padding:3px 8px;border-radius:6px;pointer-events:none;z-index:5';
  host.appendChild(badge);
  // 안내(상단).
  const hint = document.createElement('div');
  hint.textContent = '흰 원=원본 크기·위치 · 검정 바=프레임(보이는 창) · 안쪽 드래그=이동 · Esc=완료';
  hint.style.cssText = 'position:absolute;left:0;top:-26px;white-space:nowrap;background:var(--ui,#ff7e36);color:#fff;'
    + 'font-size:11px;font-weight:700;padding:3px 9px;border-radius:6px;pointer-events:none;z-index:5';
  host.appendChild(hint);

  document.body.appendChild(host);
  cropEditor = { host, i, x: st.x, y: st.y, sx: st.sx, sy: st.sy, frame: st.frame, cell: cr };

  // frame(정규화 없으면 셀 전체) → px rect.
  const framePx = () => {
    const f = cropEditor.frame;
    return f ? { x: f.fx * W, y: f.fy * H, w: f.fw * W, h: f.fh * H } : { x: 0, y: 0, w: W, h: H };
  };
  const cssTf = (c) => {
    const limX = (c.sx - 1) / 2 * 100, limY = (c.sy - 1) / 2 * 100;
    return `scale(${c.sx},${c.sy}) translate(${(c.x * limX).toFixed(3)}%,${(c.y * limY).toFixed(3)}%)`;
  };

  const paint = () => {
    const c = cropEditor; if (!c) return;
    const tf = cssTf(c);
    gImg.style.transform = tf; gImg.style.transformOrigin = 'center center';
    // 선명 img: host 크기(W×H)로 두고 wrap을 프레임 -offset로 → 프레임 안이 ghost와 동일 좌표에 정렬.
    const fp = framePx();
    clip.style.left = fp.x + 'px'; clip.style.top = fp.y + 'px'; clip.style.width = fp.w + 'px'; clip.style.height = fp.h + 'px';
    sImgWrap.style.transform = `translate(${(-fp.x).toFixed(2)}px,${(-fp.y).toFixed(2)}px)`;
    sImg.style.cssText = `position:absolute;top:0;left:0;width:${W}px;height:${H}px;object-fit:${of};transform:${tf};transform-origin:center center`;
    // 프레임 핸들 = 프레임 rect 8방위.
    for (const d of HANDLE_DEFS) {
      const fx = fp.x + d.cx * fp.w, fy = fp.y + d.cy * fp.h;
      frameH[d.k].style.left = fx + 'px'; frameH[d.k].style.top = fy + 'px';
    }
    // 원본 핸들 = 실제 그려진 원본 rect의 8방위(gImg 실측). host 로컬 좌표로 환산.
    const gr = gImg.getBoundingClientRect();
    const ox = gr.left - cr.left, oy = gr.top - cr.top;
    for (const d of HANDLE_DEFS) {
      originH[d.k].style.left = (ox + d.cx * gr.width) + 'px';
      originH[d.k].style.top = (oy + d.cy * gr.height) + 'px';
    }
    badge.textContent = `${Math.round(c.sx * 100)}×${Math.round(c.sy * 100)}%`;
  };
  // gImg 로드 후 실측 정확 → onload에서 재페인트.
  if (gImg.complete) paint(); else gImg.onload = paint;
  paint();

  // ── 드래그: 대상 판별(프레임핸들 / 원본핸들 / 안쪽=팬) ──
  let mode = null; // 'pan' | {kind:'frame'|'origin', k}
  let s0 = null;   // 시작 스냅샷
  const snap = () => ({ x: cropEditor.x, y: cropEditor.y, sx: cropEditor.sx, sy: cropEditor.sy,
    frame: cropEditor.frame ? { ...cropEditor.frame } : null, gr: gImg.getBoundingClientRect() });
  let dsx = 0, dsy = 0;
  const onDown = (e) => {
    if (e.button !== 0) return;
    const hEl = e.target.closest('[data-hk]');
    if (hEl) mode = { kind: hEl.dataset.kind, k: hEl.dataset.hk };
    else mode = 'pan';
    dsx = e.clientX; dsy = e.clientY; s0 = snap();
    e.preventDefault(); e.stopPropagation();
  };
  const onMove = (e) => {
    if (!mode || !cropEditor) return;
    const c = cropEditor, ddx = e.clientX - dsx, ddy = e.clientY - dsy;
    if (mode === 'pan') {
      // 안쪽 드래그 = 팬. card.js와 동일 정규화(이동폭 = 넘친 절반 × sx,sy).
      const travX = Math.max(1, W * (c.sx - 1) / 2), travY = Math.max(1, H * (c.sy - 1) / 2);
      c.x = Math.max(-1, Math.min(1, s0.x + ddx / (travX * c.sx)));
      c.y = Math.max(-1, Math.min(1, s0.y + ddy / (travY * c.sy)));
    } else if (mode.kind === 'frame') {
      // 프레임 rect 리사이즈(px→정규화). 최소 12% 크기·셀 경계 클램프.
      const f0 = s0.frame || { fx: 0, fy: 0, fw: 1, fh: 1 };
      let L = f0.fx * W, T = f0.fy * H, Rr = (f0.fx + f0.fw) * W, B = (f0.fy + f0.fh) * H;
      const k = mode.k, minPx = 0.12;
      if (hasW(k)) L = Math.max(0, Math.min(Rr - minPx * W, L + ddx));
      if (hasE(k)) Rr = Math.min(W, Math.max(L + minPx * W, Rr + ddx));
      if (hasN(k)) T = Math.max(0, Math.min(B - minPx * H, T + ddy));
      if (hasS(k)) B = Math.min(H, Math.max(T + minPx * H, B + ddy));
      c.frame = { fx: L / W, fy: T / H, fw: (Rr - L) / W, fh: (B - T) / H };
    } else {
      // 원본 핸들 = 스케일. 꼭지점=등방(sx=sy), 변=해당 축. 드래그 방향으로 원본 rect 확대/축소.
      const gr = s0.gr, sgn = { x: hasE(mode.k) ? 1 : hasW(mode.k) ? -1 : 0, y: hasS(mode.k) ? 1 : hasN(mode.k) ? -1 : 0 };
      const facX = gr.width > 4 ? 1 + (sgn.x * ddx) / gr.width : 1;
      const facY = gr.height > 4 ? 1 + (sgn.y * ddy) / gr.height : 1;
      if (isCorner(mode.k)) {
        const f = Math.max(facX, facY); // 등방: 더 큰 변화 채택
        c.sx = Math.max(1, Math.min(3, s0.sx * f)); c.sy = Math.max(1, Math.min(3, s0.sy * f));
      } else if (hasW(mode.k) || hasE(mode.k)) {
        c.sx = Math.max(1, Math.min(3, s0.sx * facX));
      } else {
        c.sy = Math.max(1, Math.min(3, s0.sy * facY));
      }
      // 스케일 축소로 팬이 범위 넘으면 재클램프.
      c.x = Math.max(-1, Math.min(1, c.x)); c.y = Math.max(-1, Math.min(1, c.y));
    }
    paint();
  };
  const onUp = () => { mode = null; s0 = null; };
  const onWheel = (e) => {
    if (!cropEditor) return;
    e.preventDefault();
    const c = cropEditor, d = e.deltaY < 0 ? 0.08 : -0.08;
    // 휠 = 등방 줌(양축 동시). 편의 유지.
    c.sx = Math.max(1, Math.min(3, c.sx + d)); c.sy = Math.max(1, Math.min(3, c.sy + d));
    if (c.sx === 1 && c.sy === 1) { c.x = 0; c.y = 0; }
    else { c.x = Math.max(-1, Math.min(1, c.x)); c.y = Math.max(-1, Math.min(1, c.y)); }
    paint();
  };
  host.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  host.addEventListener('wheel', onWheel, { passive: false });
  // 바깥 클릭(오버레이 밖) = 종료·커밋.
  const onDocDown = (e) => { if (cropEditor && !host.contains(e.target)) closeCropEditor(true); };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); closeCropEditor(true); } };
  // mousedown은 host.onDown가 stopPropagation 안 하므로, 문서 리스너는 캡처가 아닌 버블에서 host 포함여부로 판정.
  setTimeout(() => document.addEventListener('mousedown', onDocDown), 0); // 여는 더블클릭의 잔여 이벤트 회피
  document.addEventListener('keydown', onKey);

  cropEditor.cleanup = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    document.removeEventListener('mousedown', onDocDown);
    document.removeEventListener('keydown', onKey);
  };
}

// 재렌더/스크롤 시 열린 에디터는 좌표가 어긋나므로 닫는다(커밋). notify 구독 대신 간단히 상태변경 감지.
function initPhotoCrop() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  // 실사진 셀 더블클릭 → 편집 오버레이. placeholder(img 없음)는 무시.
  stage.addEventListener('dblclick', (e) => {
    const cell = e.target.closest('[data-el="photo"]');
    if (!cell) return;
    const img = cell.querySelector('img[data-userphoto]');
    if (!img) return; // 실사진만(회색 placeholder 제외)
    const iAttr = cell.getAttribute('data-photo-i');
    const i = iAttr != null ? +iAttr : NaN;
    if (!isFinite(i)) return;
    e.preventDefault(); e.stopPropagation();
    openCropEditor(cell, i);
  });
  // 재렌더(set) 시 열린 에디터 닫기 — subscribe로 감지(좌표 정합 깨짐 방지).
  subscribe(() => { if (cropEditor) closeCropEditor(true); });
}

// 전역 배선(1회, main.js) — 아이콘/사진 선택 상태에서 클립보드 이미지 paste 감지.
export function initMediaSwap() {
  initPhotoCrop(); // D1 사진 자르기 편집기 배선(같은 초기화 진입점 재사용 — main.js 불변)
  document.addEventListener('paste', async (e) => {
    if (!pasteTarget || pasteTarget.type !== 'photo') return; // 사진 칸 선택 시에만
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        e.preventDefault();
        const blob = it.getAsFile();
        if (!blob) continue;
        try {
          const url = await downscaleImage(blob);
          applyOverride('photo:' + pasteTarget.idx, url);
          hidePopover();
        } catch { /* 무시 */ }
        return;
      }
    }
  });
}
