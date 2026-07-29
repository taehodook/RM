// design-import.js — 디자인 기본파일(컴팩트 JSON) 붙여넣기 → A 상태로 스냅 적용.
// 트랙 C 접점: 외부 도구(프리셋 사이트 등)가 만든 "중립 디자인 토큰"을
// A의 닫힌 어휘(S)로 변환한다. 스냅 규칙은 받는 쪽(A)이 보유 — 원칙: A=닫힌 어휘.
// 스키마 v1: { v, label, color:{primary,bg,ink}, font:{name,cat}, radius, card:{fill,shadow}, mood:[] }
import { S, set } from './state.js';

// font.cat → A의 4종 폰트
const FONT_BY_CAT = {
  clean:   '"Pretendard",sans-serif',
  playful: '"Gmarket Sans",sans-serif',
  rounded: '"Paperlogy",sans-serif',
  serif:   '"Noto Sans KR",sans-serif',
  neutral: '"Noto Sans KR",sans-serif',
};
// card.fill(중립) → A의 cardBg
const FILL_MAP = { plain: 'white', tinted: 'tint', bold: 'deep' };

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// 'SHD:{...}' 또는 순수 JSON 모두 허용. 실패 시 사용자 눈높이 메시지로 throw(코드는 error.code에).
export function parseDesignToken(raw) {
  if (!raw) { const e = new Error('빈 코드'); e.code = 'EMPTY'; throw e; }
  let s = String(raw).trim();
  if (!s.startsWith('SHD:')) { const e = new Error('SHD: 접두사 없음'); e.code = 'NO_PREFIX'; throw e; }
  s = s.slice(4).trim();
  let d;
  try { d = JSON.parse(s); }
  catch (err) {
    console.warn('[design-import] JSON 파싱 실패:', err.message);
    const e = new Error('파싱 실패'); e.code = 'PARSE_FAIL'; throw e;
  }
  if (!d || !d.color || !d.color.primary) { const e = new Error('color.primary 없음'); e.code = 'NO_VALUE'; throw e; }
  return d;
}

// 중립 토큰 → A 상태(S) 패치
export function snapToState(d) {
  const patch = {};
  const hex = String(d.color.primary).trim();
  if (/^#?[0-9a-fA-F]{6}$/.test(hex)) patch.accent = hex.startsWith('#') ? hex : '#' + hex;
  const cat = d.font && d.font.cat;
  if (cat && FONT_BY_CAT[cat]) patch.font = FONT_BY_CAT[cat];
  if (typeof d.radius === 'number') patch.cardRound = clamp(d.radius / 12, 0, 2);
  const fill = d.card && d.card.fill;
  if (fill && FILL_MAP[fill]) patch.cardBg = FILL_MAP[fill];
  return patch;
}

// 패널 정적 위젯 표시를 새 상태로 동기화 (set()이 리렌더하지 않는 리본 컨트롤들)
function syncWidgets() {
  const cp = document.getElementById('cp'); if (cp) cp.value = S.accent;
  const ft = document.getElementById('font'); if (ft) ft.value = S.font;
  const cr = document.getElementById('cardRound');
  if (cr) {
    cr.value = S.cardRound;
    const v = document.getElementById('cardRoundV');
    if (v) v.textContent = Math.round(S.cardRound * 100);
  }
  document.querySelectorAll('.cbg').forEach(b => b.classList.toggle('on',
    b.dataset.fill === 'bare' ? !!S.cardBare : (!S.cardBare && b.dataset.fill === S.cardBg)));
  document.querySelectorAll('#swatches .sw').forEach(b => b.classList.toggle('on', b.dataset.c === S.accent));
}

// 메인 진입: 코드 문자열 적용. { ok, label?, error?, patch? } 반환.
const ERROR_MSG = {
  EMPTY: 'SHD: 로 시작하는 디자인 코드를 붙여넣어 주세요',
  NO_PREFIX: 'SHD: 로 시작하는 디자인 코드를 붙여넣어 주세요',
  PARSE_FAIL: '디자인 코드가 손상됐어요 — 복사할 때 일부가 잘렸는지 확인해 주세요',
  NO_VALUE: '적용할 수 있는 디자인 값이 없어요',
};

export function applyDesignToken(raw) {
  let d;
  try { d = parseDesignToken(raw); }
  catch (e) {
    return { ok: false, error: ERROR_MSG[e.code] || '디자인 코드를 적용할 수 없어요' };
  }
  const patch = snapToState(d);
  if (!Object.keys(patch).length) return { ok: false, error: ERROR_MSG.NO_VALUE };
  set(patch);        // → 구독자가 render + applyTheme 처리
  syncWidgets();
  return { ok: true, label: d.label || '디자인', patch };
}
