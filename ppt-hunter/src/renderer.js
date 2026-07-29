// renderer.js — 얇은 디스패처 (대원칙 1). layout 키로 LAYOUTS에서 draw 함수를 찾아 #body에 그린다.
// draw 함수 본체는 src/layouts/{분류}.js 에, 공유 헬퍼는 src/layout-core.js 에 있다.

import { S } from './state.js';
import { getVariant, CATEGORIES } from './variants/index.js';
import { LAYOUTS } from './layouts/index.js';
import { drawPlaceholder, wrapFrame } from './layout-core.js';
import { setRenderTarget } from './context.js';
import { fitCards } from './fit.js';
import { checkIconShrink } from './iconalert.js';
import { applyUserText, snapshotEditBase } from './edit.js';
import { applyHeadLayout, fitHeadText, HEAD_TEMPLATE_IDS } from './head-editor.js';

// 헤드 타이틀 = "대분류명, 형태변주명"(예: "나열, 균등 카드") 자동.
// 사용자가 직접 편집하면 추종 중단(직전 자동값과 일치할 때만 덮어씀 → 입력 보존).
let lastAutoTitle = null;
function syncHeadTemplate() {
  const head = document.querySelector('.head');
  if (!head) return;
  head.dataset.template = HEAD_TEMPLATE_IDS.has(S.headTemplate) ? S.headTemplate : 'a1-rail';
}

function syncTitle() {
  const el = document.querySelector('.head .title');
  if (!el) return;
  const cat = CATEGORIES.find(c => c.id === S.cat);
  const v = getVariant(S.cat, S.variant);
  if (!cat || !v) return;
  const auto = `${cat.name}, ${v.name}`;
  const cur = el.textContent.trim();
  if (lastAutoTitle === null) {
    if (cur === '' || cur === '제목을 입력하세요') { el.textContent = auto; lastAutoTitle = auto; }
    else lastAutoTitle = ''; // 이미 사용자 값 → 추종 중단
  } else if (cur === lastAutoTitle) {
    el.textContent = auto; lastAutoTitle = auto;
  } // cur !== lastAutoTitle → 사용자 편집 → 손대지 않음
}

// container: 렌더 대상(기본 #body — 기존 호출 전부 무인자라 무변경). 멀티도식(#18)이 구획 요소를 넘긴다.
//   구획 렌더 동안 areaPxLive() 등 실측 헬퍼가 이 컨테이너를 기준으로 재도록 렌더타깃을 등록한다(context.js).
export function render(container) {
  const body = container || document.getElementById('body');
  if (body.id === 'body') {
    syncHeadTemplate();
    applyHeadLayout();
  }
  if (body.id === 'body') {
    syncTitle(); // 장 제목 추종은 메인 렌더에만 — 구획엔 제목이 없다
    fitHeadText();
  }
  setRenderTarget(body);
  try {
    const v = getVariant(S.cat, S.variant);
    if (!v || !v.impl) { body.innerHTML = drawPlaceholder(); return; }
    const draw = LAYOUTS[v.layout];
    let html = draw ? draw(v) : drawPlaceholder();
    // 전체 프레임: 그래프·표·지도는 export가 native 경로라 프레임이 PPT에서 누락 → 래핑 제외.
    const frameable = !(S.cat === 'graph' || S.cat === 'table' || S.cat === 'map');
    // 계약: draw가 자체적으로 프레임을 삽입한 경우(list.js wrapConclusion — 결론묶음을 프레임 밖에 두려고
    //   카드영역만 wrapFrame으로 감쌈)는 결과에 data-frame이 이미 있으므로 여기서 이중 래핑하지 않는다.
    if (S.frame && S.frame !== 'off' && frameable && !html.includes('data-frame')) html = wrapFrame(html);
    body.innerHTML = html;
    applyUserText(body); // 슬롯키 부여 + 편집 텍스트 재주입 (fitCards보다 먼저 — 실측은 최종 텍스트 기준)
    fitCards(body); // 렌더 후 실측 보정(넘침 단계 축소 + 폰트 통일)
    clampFrameBg(body); // 프레임 배경 리프트(frameB)가 콘텐츠를 자르지 않게 렌더 후 실측 보정(잔존값·조합 무결)
    placeConclTail(body); // 결론묶음이 프레임·박스와 겹치면 실측으로 아래에 앉힘(어떤 잔존 상태 조합에서도 삑사리 차단)
    snapshotEditBase(body); // 편집 비교 기준 스냅샷 — fit 보정 뒤 최종 텍스트 기준(edit.js)
    checkIconShrink(body); // 스택 아이콘이 칸 높이에 안 들어가면 인라인 전환 제안 팝업
  } finally {
    setRenderTarget(null); // 렌더 밖에서의 실측은 종전대로 #body 기준
  }
}

// 결론묶음(브라켓+결론바, [data-concl-tail])이 프레임 배경·콘텐츠 노드와 겹치면 렌더 후 실측으로 아래로 내려 앉힌다.
//   원인 불문(어떤 잔존값·조합이든) "결론이 위 콘텐츠를 침범"하는 삑사리를 구조적으로 차단(clampFrameBg와 동일 패턴).
//   사용자 conclShiftY(수동 이동)는 유지하고, 겹칠 때만 그 위에 보정 delta를 더한다. 무대 바닥은 넘지 않게 캡.
function placeConclTail(body) {
  const tail = body.querySelector('[data-concl-tail]');
  if (!tail) return;
  const frame = body.querySelector('[data-frame]');
  // 기준선 = (프레임 배경 바닥)과 (프레임/그리드 내 최하단 노드 바닥) 중 큰 값.
  let baseline = -Infinity;
  const bg = frame && frame.querySelector('[data-frame-bg]');
  if (bg) baseline = Math.max(baseline, bg.getBoundingClientRect().bottom);
  const scope = frame || body;
  scope.querySelectorAll('[data-node]').forEach(n => {
    if (tail.contains(n)) return;                       // 결론바 자신 제외
    const b = n.getBoundingClientRect().bottom;
    if (b > baseline) baseline = b;
  });
  if (baseline === -Infinity) return;
  const tr = tail.getBoundingClientRect();
  const need = (baseline + 4) - tr.top;                 // 결론묶음 top이 기준선+4보다 위면 겹침
  if (need <= 0.5) return;
  const stageB = body.getBoundingClientRect().bottom;
  const room = Math.max(0, stageB - tr.bottom);          // 무대 바닥까지 남은 여유
  const delta = Math.min(need, room);                    // 무대는 넘지 않게(잔여 겹침은 게이트·사용자 몫)
  if (delta <= 0.5) return;
  const cur = Math.max(-200, Math.min(120, +S.conclShiftY || 0));
  tail.style.transform = `translateY(${Math.round(cur + delta)}px)`;
}

// 프레임 배경(frameB 리프트)은 콘텐츠(노드) 바닥 위로 올라가면 안 된다 — 올라가면 박스가 배경 밖으로 삐진다(삑사리).
//   frameB는 드래그 중에만 클램프됐다(잔존값·결론 토글 등 재렌더에선 미적용). 여기서 렌더 후 실측으로 항상 보장:
//   배경 바닥이 프레임 내 최하단 노드보다 위면, 배경의 bottom을 그 노드 바닥까지 끌어내린다(레이아웃 무영향, 배경만).
function clampFrameBg(body) {
  const bg = body.querySelector('[data-frame] > [data-frame-bg]');
  if (!bg) return;
  const frame = bg.parentElement;
  const nodes = frame.querySelectorAll('[data-node]');
  if (!nodes.length) return;
  let nb = -Infinity;
  nodes.forEach(n => { const b = n.getBoundingClientRect().bottom; if (b > nb) nb = b; });
  const fr = frame.getBoundingClientRect();
  const bgr = bg.getBoundingClientRect();
  const pierce = nb - bgr.bottom;   // 노드 바닥이 배경 바닥보다 아래(+)면 삐짐
  if (pierce > 0.5) {
    const curBottom = parseFloat(getComputedStyle(bg).bottom) || 0;   // 현재 리프트(px)
    const newBottom = Math.max(0, curBottom - (pierce + 2));          // 배경을 노드 바닥+2px까지 내림
    bg.style.bottom = newBottom + 'px';
  }
}
