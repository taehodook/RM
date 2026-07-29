// dataedit.js — 그래프·표 수치 인라인 편집(개선계획 2-B1). data-num 속성이 붙은 요소의
// focusout에서 숫자/셀 텍스트를 파싱해 S.user에 저장하고 재렌더로 값↔막대 연동을 완성한다.
// 키 설계: num:val:i(bar/hbar) / num:ratio:i(pie) / num:trend:i(line) / num:cell:i:j(표, 문자열 그대로).
// edit.js(kw/desc/t: 슬롯)와 별개 배선 — data-num 요소는 edit.js의 t: 태깅에서 제외되도록
// edit.js 셀렉터에 :not([data-num])을 추가해뒀다(상호 간섭 없음).
import { S, notify, pushUndo } from './state.js';
import { syncLinkedExcelData } from './exceldata.js';

export function initDataEdit() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  if (stage.__dataEditBound) return; // 이중 배선 가드
  stage.__dataEditBound = true;
  stage.addEventListener('focusout', e => {
    const el = e.target.closest('[data-num]');
    if (!el) return;
    // 방어선: 분할 중 비활성 구역발(發) 수치 캡처는 무시 — 구역 활성화가 click(focusout 이후 발화)이라
    // 정상 흐름에선 발동하지 않지만, 이벤트 순서가 붕괴해도 조용한 교차구역 오염 대신 no-op이 되게 한다.
    const zone = el.closest('[data-zone]')?.dataset?.zone;
    if (S.split && S.split !== 'off' && S.activePath && zone && zone !== S.activePath) return;
    const key = el.dataset.num;
    const raw = el.textContent;
    // 다음 값 결정 — undefined = 오버라이드 없음(더미 복귀)
    let next;
    if (key.startsWith('num:cell:') || key.startsWith('num:attr:')) {
      // 표 셀·머리글은 파싱 없이 문자열 그대로. 비우면 더미로 복귀.
      next = raw && raw.trim() ? raw.trim() : undefined;
    } else {
      // 막대값·비율·추이값 — 콤마/공백/%/단위문자 벗겨내고 숫자만 남겨 parseFloat.
      const cleaned = (raw || '').replace(/[,%\s]/g, '').replace(/[^\d.\-]/g, '');
      const num = parseFloat(cleaned);
      next = (raw == null || !raw.trim() || Number.isNaN(num)) ? undefined : num; // 빈 값·파싱실패 → 더미 복귀
    }
    const prev = S.user[key];
    if (next !== prev) { // 실제 변경만 undo 스택에 — 무변경 blur로 스택 오염 방지
      pushUndo(['user']);
      if (next === undefined) delete S.user[key]; else S.user[key] = next;
      syncLinkedExcelData(key, next);
    }
    notify(); // 재렌더 → 값↔막대(각도) 연동 + 파싱 잔재 표시 정규화
  });
}
