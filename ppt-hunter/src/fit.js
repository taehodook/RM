// fit.js — 렌더 후 실측 보정 패스 (card.js의 일반 칸 대상)
// card는 칸 비례로 1차 폰트를 정하지만, 미디어 크기·항목 수·텍스트 양에 따라 글자가 노드 밖으로 넘칠 수 있다.
// 게이트(verify.mjs)와 동일하게 "글자 bbox가 노드 경계를 벗어났는가"를 기준으로 측정하고,
// 채우기 우선순위대로 단계적으로 줄인다:
//   ① 설명 줄 수 ↓(3→1) → ② 설명 제거 → ③ 키워드 폰트 ↓ → ④ 미디어 양보(글자 절대 보존)
// 끝에 화면 전체 폰트를 통일한다(원칙③). compact 칸(.celltext 없음)은 대상이 아니다.

const FS_FLOOR = 11; // 폰트 하한(px) — 룰북 R3: 11pt(≈11px) 미만 금지. 폰트를 더 줄이지 말고 내용(설명·미디어)을 줄인다.

// 노드 안 글자(.kw/.desc)가 노드 경계 또는 클리핑 컨테이너(.celltext) 경계를 벗어나면 true (게이트와 동일 기준)
// .celltext는 overflow:hidden이라 노드 안에 있어도 celltext를 벗어나면 글자가 잘린다.
function textOutside(node) {
  const nr = node.getBoundingClientRect();
  const els = node.querySelectorAll('.kw, .desc');
  for (const el of els) {
    if (el.style.display === 'none') continue;
    const r = el.getBoundingClientRect();
    const bounds = [nr];
    const ct = el.closest('.celltext');
    if (ct && node.contains(ct)) bounds.push(ct.getBoundingClientRect());
    for (const b of bounds) {
      if (r.bottom > b.bottom + 1 || r.top < b.top - 1 || r.right > b.right + 1 || r.left < b.left - 1) return true;
    }
  }
  return false;
}

// 키워드/설명 폰트를 함께 1px씩 축소 (하한 도달 전까지). 사용자 우선순위: 폰트 먼저.
function shrinkFont(node) {
  const els = [...node.querySelectorAll('.kw, .desc')].filter(e => e.style.display !== 'none');
  let guard = 40;
  while (textOutside(node) && guard-- > 0) {
    let any = false;
    for (const e of els) {
      const floor = FS_FLOOR; // kw·desc 동일 하한 (설명도 11px 미만 금지 — 그 전에 줄수↓/제거로 해소)
      const fs = parseFloat(getComputedStyle(e).fontSize);
      const next = Math.max(floor, fs - 1); // 하한에서 멈춤 — 1px 스텝이 하한을 뚫지 않게 클램프
      if (next < fs - 0.05) { e.style.fontSize = next.toFixed(1) + 'px'; any = true; }
    }
    if (!any) break;
  }
}

// 한 칸을 단계적으로 줄여 넘침 해소. 우선순위: ① 폰트 → ② 미디어(아이콘/사진) 양보 → ③ 설명/불릿 항목↓.
//   글자 보존 우선(사용자 확정: 텍스트가 미디어보다 위/우선) → 미디어를 설명보다 먼저 양보한다.
function degrade(node) {
  if (!textOutside(node)) return;
  // ① 폰트 먼저 축소
  shrinkFont(node);
  if (!textOutside(node)) return;
  // ② 미디어(아이콘/사진) 양보 — 글자(키워드·불릿)를 최대한 보존하려 미디어를 먼저 줄인다.
  const media = node.querySelector('.cellmedia[data-shape]');
  if (media) {
    const square = media.dataset.shape === 'square';
    let guard = 40;
    while (textOutside(node) && guard-- > 0) {
      const h = parseFloat(media.style.height);
      if (isNaN(h) || h <= 14) break;
      const nh = h - 8;
      media.style.height = nh + 'px';
      if (square) media.style.width = nh + 'px';
    }
    if (!textOutside(node)) return;
  }
  // ③ 그래도 넘치면 설명 줄 수/불릿 항목 ↓ → 제거 (말줄임 금지, 내용을 줄인다)
  const d = node.querySelector('.desc');
  if (d && d.style.display !== 'none') {
    if (d.tagName === 'UL') {
      // 불릿: webkitLineClamp 무효 → 끝 항목(li)부터 하나씩 제거
      while (d.children.length > 1 && textOutside(node)) d.lastElementChild.remove();
    } else {
      for (let lc = 3; lc >= 1; lc--) { d.style.webkitLineClamp = String(lc); if (!textOutside(node)) return; }
    }
    if (!textOutside(node)) return;
    d.style.display = 'none';
    shrinkFont(node); // 설명 빠진 만큼 폰트 더 확보 시도
  }
}

// 표시 중인 요소들의 폰트를 최소값으로 통일 — 원칙③(한 화면 폰트 들쭉날쭉 금지)
function unify(body, sel) {
  const els = [...body.querySelectorAll(sel)].filter(e => e.style.display !== 'none' && e.offsetParent !== null);
  if (els.length < 2) return;
  const sizes = els.map(e => parseFloat(getComputedStyle(e).fontSize)).filter(x => x > 0);
  if (!sizes.length) return;
  const min = Math.min(...sizes);
  els.forEach(e => { e.style.fontSize = min.toFixed(1) + 'px'; });
}

// 같은 직접 부모를 공유하는 카드 그룹 내 .kw 높이 균일화.
// 2줄짜리 키워드가 있으면 1줄짜리도 그 높이로 맞춰 desc 시작 y를 통일.
// overflow 유발 시 해당 카드만 롤백 — 좁은 칸(n6+ 등)에서 안전.
function equalizeKwHeights(body) {
  const parentMap = new Map();
  for (const n of body.querySelectorAll('[data-node]')) {
    if (!n.querySelector('.kw')) continue;
    const p = n.parentElement;
    if (!parentMap.has(p)) parentMap.set(p, []);
    parentMap.get(p).push(n);
  }
  for (const [, group] of parentMap) {
    if (group.length < 2) continue;
    const kws = group.map(n => n.querySelector('.kw')).filter(Boolean);
    if (kws.length < 2) continue;
    kws.forEach(kw => { kw.style.minHeight = ''; });
    const maxH = Math.max(...kws.map(kw => kw.getBoundingClientRect().height));
    const minH = Math.min(...kws.map(kw => kw.getBoundingClientRect().height));
    if (maxH - minH < 2) continue;
    kws.forEach(kw => { kw.style.minHeight = maxH + 'px'; });
    // overflow 유발된 카드만 롤백
    group.forEach((n, i) => { if (textOutside(n)) kws[i].style.minHeight = ''; });
  }
}

export function fitCards(body) {
  const nodes = [...body.querySelectorAll('[data-node]')].filter(n => n.querySelector('.celltext'));
  if (!nodes.length) return;
  for (const n of nodes) degrade(n);
  // 키워드 높이 균일화 — 2줄 키워드가 있을 때만 1줄짜리도 맞춤(빈 공간 없이)
  equalizeKwHeights(body);
  // 폰트 통일(키워드/설명 각각 최소로)
  unify(body, '.celltext .kw');
  unify(body, '.celltext .desc');
  // 헤더블록 ON이면 키워드가 .celltext 가 아니라 카드 상단 띠(.cardhdr)로 나가므로 위 선택자에 안 잡힌다.
  //   → 칸 폭이 다른 골격(예: list/lstPortfolio 1장행+2장행)에서 좁은 칸만 degrade로 줄어들어
  //     한 화면 키워드 폰트가 들쭉날쭉해진다(원칙③ 위반, 헤드 높이 변화로 실측 노출).
  //   캡슐형은 같은 요소에 cardhdr·kw 가 함께 붙어(.cardhdr.kw) 두 형태를 모두 잡는다.
  unify(body, '.cardhdr .kw, .cardhdr.kw');
  // 통일로 더 작아진 칸은 글자 보존 우선이라 추가 확대 안 함. 혹시 남은 넘침 재해소.
  for (const n of nodes) degrade(n);
}
