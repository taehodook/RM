// main.js — 부팅 진입점. 패널·렌더러를 연결하고 첫 화면을 그린다.
import { S, set, subscribe, undo, redo, loadSaved, restoreSaved, clearSaved } from './state.js';
import { render } from './renderer.js';
import { initMulti, renderAll } from './multi.js';
import { initPanel, syncControls } from './panel.js';
import { initResize } from './resize.js';
import { initHeadEditor, mountHeadTemplatePicker } from './head-editor.js';
import { initEditPersist } from './edit.js';
import { initDataEdit } from './dataedit.js';
import { initMediaSwap } from './media.js';
import { initTableMenu } from './tablemenu.js';
import { initTextMenu } from './textmenu.js';
import { initMediaMenu } from './mediamenu.js';
import { getVariant, CATEGORIES, getVariants } from './variants/index.js';
import { getCategoryDefaultVariant, getEntryPreset } from './smartPreset.js';
import { buildStageSVG, buildPptx, buildDeckPptx, copyStageImage } from './export.js';
import { applyDesignToken } from './design-import.js';
import { initFeedback } from './feedback.js';
import { initVisits } from './visits.js';
import { initAiAdapter } from './ai-adapter.js';
import { initDeckManager } from './deck.js';

const isPresetSetup = new URLSearchParams(location.search).has('presetSetup');

// 부팅 기본 = 나열(lstCard)을 패널에서 클릭한 것과 동일한 진입 프리셋 상태로(2026-07-23 사용자 확정).
//   state.js 리터럴만으론 프리셋 서식(아이콘·번호 등)이 빠져 밋밋하게 뜬다. DEFAULTS 스냅샷은 이미
//   찍힌 뒤라(모듈 로드 시) 여기서의 S 직접 병합은 resetFormat 기준을 오염시키지 않는다.
{
  const first = getCategoryDefaultVariant(S.cat, getVariants(S.cat));
  if (first) Object.assign(S, getEntryPreset(S.cat, first.id, first, S));
}

// 상태 변경 → 무대 리렌더. 분할(멀티도식 #18) 켜지면 renderAll이 구획별 render()를 돌린다(off=단일 경로 그대로).
subscribe(renderAll);

// 패널 배선 (패널도 상태 변경을 구독한다)
mountHeadTemplatePicker();
initPanel();

// 무대 위 직접 조작 리사이즈 핸들 (작업4)
initResize();
initHeadEditor();

// 편집 텍스트 유지 — 무대 편집 캡처(S.user) 배선 (개선계획 1-1)
initEditPersist();

// 그래프·표 수치 인라인 편집 — 값↔막대 연동 (개선계획 2-B1)
initDataEdit();

// 미디어 개별 교체 — 클립보드 이미지 붙여넣기 전역 리스너 (개선계획 2-C)
initMediaSwap();

// 표 셀 블록선택 + 우클릭 메뉴(병합·배경) — D3-1
initTableMenu();

// 텍스트 요소 우클릭 정렬 메뉴 + Ctrl+L/E/R 단축키 (폰트 개편 1단계)
initTextMenu();

// 아이콘·사진 우클릭 빠른 편집 메뉴
initMediaMenu();

// 멀티 도식 구획 모델(S.split/panes/activePane 심기) + 분할 UI — 자동저장 복원보다 먼저(복원 대상 등록)
initMulti();

// AI 기획(트랙 B) slide-spec 주입 — ?aiPage=<id> 진입 시에만. initMulti 이후·첫 renderAll 이전(단일 도식 강제).
// 로컬 전용 no-op 가드 내장. 미진입/불일치 시 아무 것도 안 함(자동저장 복원 배너는 그대로).
initAiAdapter();

// 첫 화면
renderAll();

// 일반 편집 화면의 다중 슬라이드 목록. AI 덱 화면은 ai-adapter의 전용 관리자를 그대로 쓴다.
const deckManager = initDeckManager();

// ── Ctrl+Z / Ctrl+Y(Ctrl+Shift+Z) undo·redo (2-A2). 글자 편집 중엔 브라우저 기본 undo에 양보. ──
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { if (undo()) { syncControls(); e.preventDefault(); } }
  else if (k === 'y' || (k === 'z' && e.shiftKey)) { if (redo()) { syncControls(); e.preventDefault(); } }
});

// ── 자동저장 복원 배너 (2-A1) — 저장분이 있으면 "이어서 작업" 제안. index.html 불변(동적 생성). ──
(() => {
  if (isPresetSetup || deckManager.restored) return;
  const saved = loadSaved();
  if (!saved) return;
  const bar = document.createElement('div');
  bar.id = 'resumeBar';
  bar.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:60;'
    + 'display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--line,#e2e5ea);'
    + 'border-radius:10px;padding:10px 14px;box-shadow:0 6px 24px rgba(15,23,42,.14);font-size:12.5px';
  const when = new Date(saved.t);
  const hh = String(when.getHours()).padStart(2, '0'), mm = String(when.getMinutes()).padStart(2, '0');
  bar.innerHTML = `<span style="color:var(--ink,#1c2430)">이전 작업(${when.getMonth() + 1}/${when.getDate()} ${hh}:${mm})이 저장돼 있습니다.</span>`
    + '<button id="resumeGo" style="border:0;border-radius:7px;background:var(--ui,#ff7e36);color:#fff;font-weight:700;padding:6px 12px;cursor:pointer">이어서 작업</button>'
    + '<button id="resumeNo" style="border:1px solid var(--line,#e2e5ea);border-radius:7px;background:#fff;color:var(--ink-soft,#5b6472);padding:6px 10px;cursor:pointer">새로 시작</button>';
  document.body.appendChild(bar);
  const close = () => bar.remove();
  bar.querySelector('#resumeGo').addEventListener('click', () => { restoreSaved(saved); syncControls(); close(); });
  bar.querySelector('#resumeNo').addEventListener('click', () => { clearSaved(); close(); });
})();

// 개발·자체검증용 훅: Playwright 스냅샷이 상태를 주입(set)하고 렌더 결과를 캡처한다. 앱 동작엔 영향 없음.
window.__SH = {
  S, set, getVariant, getVariants, CATEGORIES, buildStageSVG, buildPptx, buildDeckPptx,
  deck: deckManager,
};

// 다운로드 버튼 → 개선요청 게이트 경유(feedback.js). '없음'=바로 다운로드 / '있음'=상세 폼.
// (SVG 버튼은 2026-07-02 삭제 — downloadStageSVG는 복사 실패 폴백용으로만 남음)
document.getElementById('btnCopyImg')?.addEventListener('click', copyStageImage); // 이미지 클립보드 복사

// 디자인 기본파일 붙여넣기 → 적용 (트랙 C 접점)
const dCode = document.getElementById('designCode');
const dMsg = document.getElementById('designMsg');
function applyDesignFromInput() {
  const r = applyDesignToken(dCode?.value || '');
  if (dMsg) {
    dMsg.textContent = r.ok ? `✓ ${r.label} 적용됨` : r.error;
    dMsg.style.color = r.ok ? 'var(--accent)' : '#E8472A';
  }
}
document.getElementById('btnApplyDesign')?.addEventListener('click', applyDesignFromInput);
dCode?.addEventListener('keydown', e => { if (e.key === 'Enter') applyDesignFromInput(); });

// 개선요청 2단 모달 → 구글시트(Apps Script). PPT 다운로드 게이트도 여기서 소유한다.
initFeedback(deckManager.download);

// 방문자 카운터(오늘/전체) — 헤더 우측
initVisits();
