// iconalert.js — 스택 아이콘이 칸 높이에 안 들어갈 때 "납작한 일자(인라인)로 바꿀까요?" 제안 팝업.
// 자동 전환 금지(사용자 확정): 칸이 좁아지면 묻고, 예/아니오 호버로 미리보기 후 사람이 고른다.
//   트리거: cell=icon + iconPos가 명시적 스택(tl tc tr / mc / bl bc br) + fit이 내용을 희생(설명 떨굼·
//   아이콘 바닥축소)했을 때. auto는 스스로 ml/tl 전환하므로 제외.
//   '아니오'면 그 조합(시그니처) 동안 다시 안 뜬다(iconShrinkAck).

import { S, set, notify } from './state.js';

const STACK = new Set(['tl', 'tc', 'tr', 'mc', 'bl', 'bc', 'br']);

function sig() { return `${S.cat}|${S.variant}|${S.iconPos}|${S.count}|${S.cell}|${S.textMode}`; }
// 인라인 전환 위치 — 현재 열이 오른쪽이면 mr, 아니면 ml.
function inlinePos() { return S.iconPos && S.iconPos[1] === 'r' ? 'mr' : 'ml'; }

// fit 후 판정: 스택이 칸에 제대로 안 들어가 fit이 내용을 희생했나.
//   ① both인데 설명이 떨궈짐(display:none) / 설명 노드 없음  ② 아이콘이 바닥(≤16px)까지 축소됨.
function isCramped(body) {
  if (S.cell !== 'icon' || !STACK.has(S.iconPos) || S.previewPos) return false;
  const both = S.textMode === 'both';
  for (const n of body.querySelectorAll('[data-node]')) {
    const icon = n.querySelector('.cellmedia[data-el="icon"]');
    if (!icon) continue;
    if (both) {
      const d = n.querySelector('.desc');
      if (!d || getComputedStyle(d).display === 'none') return true;
    }
    const h = parseFloat(icon.style.height || getComputedStyle(icon).height);
    if (h && h <= 16) return true;
  }
  return false;
}

function ensurePopup() {
  let el = document.getElementById('iconAlert');
  if (el) return el;
  const stage = document.getElementById('stage');
  el = document.createElement('div');
  el.id = 'iconAlert';
  el.className = 'iconalert';
  el.innerHTML = '<span>칸이 좁아요 — <b>납작한 일자(인라인)</b>로 바꿀까요?</span>'
    + '<span class="ia-btns"><button type="button" class="yes">예</button>'
    + '<button type="button" class="no">아니오</button></span>';
  stage.appendChild(el);
  const yes = el.querySelector('.yes'), no = el.querySelector('.no');
  // 호버 = 실시간 미리보기. previewPos만 바꾸고 notify → 렌더(상태는 미확정).
  yes.addEventListener('mouseenter', () => { S.previewPos = inlinePos(); notify(); });
  yes.addEventListener('mouseleave', () => { S.previewPos = null; notify(); });
  yes.addEventListener('click', () => { S.previewPos = null; set({ iconPos: inlinePos() }); }); // 확정: 인라인
  no.addEventListener('click', () => { S.previewPos = null; set({ iconShrinkAck: sig() }); });   // 유지 + 이 조합 기억
  return el;
}

// renderer가 fitCards 후 호출. 미리보기 렌더 중엔 팝업 상태를 건드리지 않는다.
export function checkIconShrink(body) {
  if (S.previewPos) return;
  const el = ensurePopup();
  el.classList.toggle('show', isCramped(body) && S.iconShrinkAck !== sig());
}
