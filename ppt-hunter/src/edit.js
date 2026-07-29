// edit.js — 편집 텍스트 유지 (개선계획 1-1). 사용자가 고친 글자를 S.user에 저장하고 재렌더 때 재주입한다.
// 슬롯키 설계:
//   .kw   → `kw:i`   / .desc → `desc:i`   (i = 무대 안 등장 순서 = 칸 순서. 형태를 바꿔도 i번째 칸을 따라감)
//   그 외 contenteditable(허브 라벨·연도·수치·출처 등 골격 고유 텍스트) → `t:cat:variant:i`
//     — 형태마다 의미·개수가 달라 전역 추적하면 엉뚱한 곳에 꽂힌다 → 해당 형태 안에서만 유지.
// 저장 규칙: 렌더 직후(fit 보정 뒤) 원본 스냅샷 → focusout에 "실제로 바뀐 경우만" 저장.
//   (focusin 스냅샷은 문서가 포커스 없는 환경에서 focus 이벤트가 안 떠 유실 — 렌더 시점 스냅샷이 견고)
//   안 바꾸면 저장 안 함 = 더미가 kwAmt·descAmt·bulletAmt 슬라이더를 계속 따라간다(더미 동결 방지).
//   전부 지우면 오버라이드 삭제 = 더미로 복귀.
import { S, pushUndo, saveSoon } from './state.js';

// data-multiline 요소(대칭배지 값 등)는 최대 2줄. <br>만 허용해 정규화:
//   <div>·<p>(브라우저가 Enter 때 삽입) → 앞에 <br>, 그 외 태그는 벗기고 텍스트만 남김.
//   → textContent 저장 시 유실되던 줄바꿈을 <br>로 보존하되, 마크업 오염은 막는다.
function cleanMultiline(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const out = [];
  const walk = node => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) out.push(n.textContent);            // 텍스트
      else if (n.nodeName === 'BR') out.push('<br>');
      else if (n.nodeType === 1) {                              // 요소: 블록이면 줄바꿈 삽입 후 내부 텍스트만
        if (/^(DIV|P)$/.test(n.nodeName) && out.length && out[out.length - 1] !== '<br>') out.push('<br>');
        walk(n);
      }
    }
  };
  walk(tpl.content);
  return out.join('').replace(/^(<br>)+|(<br>)+$/g, ''); // 앞뒤 빈 줄 제거
}

// 요소의 현재 텍스트 읽기 — 불릿(UL)은 li 배열, 나머지는 평문. t: 슬롯은 innerHTML(수치+단위 span 등 구조 보존).
//   data-multiline은 <br>만 남긴 정규화 innerHTML(줄바꿈 보존).
function read(el) {
  if (el.tagName === 'UL') return [...el.querySelectorAll('li')].map(li => li.textContent);
  if (el.dataset.multiline) return cleanMultiline(el.innerHTML);
  return el.dataset.slot && el.dataset.slot.startsWith('t:') ? el.innerHTML : el.textContent;
}

// t: 슬롯 innerHTML 재주입용 정리 — script류·on* 핸들러·javascript: URL 제거(붙여넣기 오염 방지).
function cleanHTML(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta').forEach(n => n.remove());
  for (const el of tpl.content.querySelectorAll('*')) {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || ((a.name === 'href' || a.name === 'src') && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    }
  }
  return tpl.innerHTML;
}

// 렌더 직후 호출(renderer.js): 슬롯키 부여 + 저장된 사용자 텍스트 재주입.
// fitCards보다 먼저 실행해야 실측(넘침 축소·폰트 통일)이 최종 텍스트 기준으로 돈다.
export function applyUserText(body) {
  const tag = (els, mk) => els.forEach((el, i) => {
    const key = mk(i);
    el.dataset.slot = key;
    const v = S.user[key];
    if (v == null) return;
    if (el.tagName === 'UL') {
      if (!Array.isArray(v)) return;
      // 말머리 개수는 bulletAmt가 만든 현재 li 수를 정본으로 삼는다.
      // 저장 문구로 UL 전체를 교체하면 한번 편집한 뒤 슬라이더를 늘려도 항목이 추가되지 않으므로,
      // 같은 인덱스의 문구만 덮고 새 인덱스는 렌더러가 만든 기본 문구를 그대로 둔다.
      [...el.querySelectorAll('li')].forEach((li, idx) => {
        if (v[idx] != null) li.textContent = v[idx];
      });
    } else if (el.dataset.multiline) el.innerHTML = cleanMultiline(String(v));
    else if (key.startsWith('t:')) el.innerHTML = cleanHTML(String(v));
    else if (!Array.isArray(v)) el.textContent = v;
  });
  tag([...body.querySelectorAll('.kw')], i => `kw:${i}`);
  tag([...body.querySelectorAll('.desc')], i => `desc:${i}`);
  // 도넛·게이지 값은 statPcts가 그래픽과 숫자를 함께 소유한다. 일반 t: 슬롯에 중복 저장하면
  // 드래그 후 예전 innerHTML이 재주입되어 모양/값이 어긋나므로 전용 값은 제외한다.
  tag([...body.querySelectorAll('[contenteditable]:not(.kw):not(.desc):not([data-num]):not([data-stat-value])')], i => `t:${S.cat}:${S.variant}:${i}`);
}

// 렌더·fit 보정이 끝난 최종 텍스트를 편집 비교 기준으로 스냅샷(renderer.js가 fitCards 뒤 호출).
// fit이 불릿 li를 접은 뒤 찍어야 "사용자가 본 그대로"가 기준이 된다.
export function snapshotEditBase(body) {
  body.querySelectorAll('[data-slot]').forEach(el => { el.__editOrig = JSON.stringify(read(el)); });
}

// 편집 캡처 배선(1회, main.js) — 무대 위 모든 편집을 위임 이벤트로 잡는다.
// S.user는 직접 mutate(재렌더 불필요 — 화면엔 이미 편집이 반영돼 있고, 다음 렌더가 재주입).
export function initEditPersist() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  stage.addEventListener('focusout', e => {
    const el = e.target.closest('[data-slot]');
    if (!el || el.__editOrig == null) return;
    // 방어선: 분할 중 비활성 구역발(發) 편집 캡처는 무시 — 구역 활성화가 click(focusout 이후 발화)이라
    // 정상 흐름에선 발동하지 않지만, 이벤트 순서가 붕괴해도 조용한 교차구역 오염 대신 no-op이 되게 한다.
    const zone = el.closest('[data-zone]')?.dataset?.zone;
    if (S.split && S.split !== 'off' && S.activePath && zone && zone !== S.activePath) return;
    const now = read(el);
    if (JSON.stringify(now) === el.__editOrig) return;
    el.__editOrig = JSON.stringify(now); // 같은 요소 재편집 대비 기준 갱신(이전 편집으로 안 되돌아가게)
    const key = el.dataset.slot;
    pushUndo(['user']); // 텍스트 편집도 undo 대상 — 변경 전 스냅샷
    const empty = Array.isArray(now) ? now.every(t => !t.trim())
      : (el.dataset.multiline || key.startsWith('t:')) ? !el.textContent.trim() : !now.trim();
    if (empty) delete S.user[key];                                       // 비우면 더미 복귀
    else S.user[key] = el.dataset.multiline ? cleanMultiline(String(now))
      : key.startsWith('t:') ? cleanHTML(String(now)) : now;             // 저장 시점에 정리
    saveSoon(); // 직접 mutate라 notify가 없다 → 자동저장만 직접 예약
  });
}
