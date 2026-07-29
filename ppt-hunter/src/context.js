// context.js — 렌더 컨텍스트 분리 (기반공사 §1, 멀티도식 #18의 선행).
// 전역 S가 단일도식 싱글톤이라 구획(pane)마다 다른 도식을 그리려면, 렌더 직전 S의 도식 키를
// 구획 상태로 갈아끼우고 렌더 후 복원한다(JS 싱글스레드라 안전 — 개선예정.md §1 방식).
// state.js를 수정하지 않는 별도 모듈: 협업 중 핫파일 회피 + "스위칭은 렌더 계층 관심사" 분리.
import { S } from './state.js';

// 도식 키 스위칭에서 제외할 키 — 테마(장 전역, #18 확정)와 구역 메타(multi.js가 S에 심는 키들:
// 구역 상태 안에 구역 목록이 다시 들어가는 재귀를 막고, 컨텍스트 복원 시 삭제되지 않게).
const CHART_GLOBAL = new Set(['accent', 'font', 'ratio',
  'split', 'panes', 'activePane', 'soloPane', 'zGrid', 'activePath',
  'zoneGap', 'zonePad', 'zoneRound', 'zoneBorder', 'zoneLine']);

// 현재 S의 도식 키 스냅샷(장 전역 키 제외). 객체/배열 값은 참조 그대로 담는다 —
// withContext 계약: ctx는 자기 소유의 user·stackOrder 객체를 통째로 제공해야 하며(부분 오버라이드로
// 원본 객체를 공유하면 fn 안의 mutate가 원본에 샌다), 복원은 참조를 되돌리는 것으로 충분하다.
export function snapshotState() {
  const snap = {};
  for (const k of Object.keys(S)) {
    if (CHART_GLOBAL.has(k)) continue;
    snap[k] = S[k];
  }
  return snap;
}

// 스냅샷으로 S 복원. ctx가 임시로 추가한 키(paneDim 등)는 스냅샷에 없으므로 삭제한다.
export function restoreState(snap) {
  for (const k of Object.keys(S)) {
    if (CHART_GLOBAL.has(k) || k in snap) continue;
    delete S[k];
  }
  Object.assign(S, snap);
}

// S를 ctx로 갈아끼운 채 fn 실행 후 원상 복원. 렌더 전용 — fn 안에서 set()/notify()를 부르면
// 구독자 재렌더가 스위칭된 S를 보게 되므로 금지(렌더는 순수 읽기 경로만).
export function withContext(ctx, fn) {
  const snap = snapshotState();
  try {
    Object.assign(S, ctx);
    return fn();
  } finally {
    restoreState(snap);
  }
}

// ── 현재 렌더 대상 컨테이너 ──
// areaPxLive() 등 실측 헬퍼가 #body 하드코딩 대신 이 레지스트리를 본다.
// 골격 draw 서명((v)=>html)을 안 바꾸고 구획 렌더에 실측 기준을 전달하는 통로.
let renderTarget = null;

export function setRenderTarget(el) { renderTarget = el; }

// 렌더 중이 아니면(또는 메인 렌더면) 기존 동작 그대로 #body.
export function getRenderTarget() { return renderTarget || document.getElementById('body'); }

// ── 직접조작 스코프 루트 ──
// 멀티 분할 중엔 "활성 구역 셸", 아니면 #stage(종전 동작 그대로).
// resize.js·mediamenu.js·media.js가 요소 쿼리와 인덱스 계산(icon:i·photo:i 슬롯키)의 기준으로
// 쓴다 — 전역(#stage) 쿼리는 멀티에서 다른 구역 요소까지 잡아 교차구역 하이라이트·교체 오배정을
// 만든다(2026-07-10 Phase 3 감사 BUG A·B·C).
export function getManipRoot() {
  if (S.split && S.split !== 'off' && S.zGrid && S.activePath) {
    const el = document.querySelector(`[data-zone="${S.activePath}"]`);
    if (el) return el;
  }
  return document.getElementById('stage');
}
