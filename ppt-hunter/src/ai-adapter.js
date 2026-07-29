// ai-adapter.js — 트랙 B(AI 기획 앱)가 localStorage에 남긴 slide-spec을 읽어 도식 상태 S에 주입한다(M2).
//   브리지 계약 v1: localStorage['sh:ai:slidespec'] = { v:1, spec:<slide-spec>, consumed:boolean }.
//   브리지 계약 v2: { v:2, spec, design, consumed } — design(디자인 토큰) + spec.split/zones(분할) 지원.
//     v1(design 없음·split 없음)도 계속 처리(하위호환·회귀 0).
//   진입 = 쿼리 ?aiPage=<pageId> 가 있고, spec.pageId 일치, consumed=false 일 때만 1회 주입 → consumed=true.
//   불일치·부재·이미 소비 → console.warn 후 평소대로 부팅(앱 동작 방해 금지).
//   보안: 로컬(localhost 등)에서만 동작 — 배포판에선 어댑터 전체 no-op(panel.js IS_LOCAL_HOST와 동일 기준, 독립 상수).
// 원칙①: 어댑터는 S와 S.user만 만진다. 칸 내부 구조·card()는 건드리지 않는다.
import { S, resetFormat, notify, subscribe } from './state.js';
import { CATEGORIES, getVariants, getVariant } from './variants/index.js';
import { snapToState } from './design-import.js';   // A↔C 디자인 계약: 중립 토큰 → A 닫힌 어휘 patch(재사용)
import { snapshotState } from './context.js';        // 구역 상태 스냅샷(multi.js paneStateOf와 동일 소스)
// 형태 진입 프리셋 엔진(smartPreset) — 패널 형태 클릭과 동일한 기저 서식을 어댑터도 깐다(디자인 교정 #11).
//   getCategoryDefaultVariant = 대분류 진입 변주(ENTRY_VARIANT), getEntryPreset = 진입 서식(vMeta.preset→CODE→저장본),
//   clampPresetToVariant = count 를 변주 min/max/fixedCount 로 재보정, getSavedEntryPreset = localStorage 개인 오버라이드 유무.
import { getCategoryDefaultVariant, getEntryPreset, clampPresetToVariant, getSavedEntryPreset } from './smartPreset.js';

const BRIDGE_KEY = 'sh:ai:slidespec';
const DECK_KEY = 'sh:ai:deck';           // R2 덱 모드: 보드(트랙 B)가 전 장을 담는 DeckProject v1
// panel.js:135 IS_LOCAL_HOST와 동일 기준(import 금지·로컬 상수). 공개 배포에선 어댑터가 아무 것도 하지 않는다.
const IS_LOCAL_HOST = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);

// data.kind → graph 변주 id(identity가 아닌 명시 매핑). num 슬롯 접두는 아래 numKind에서 별도 결정.
const GRAPH_KIND_VARIANT = { bar: 'bar', hbar: 'hbar', line: 'line', pie: 'pie' };
// graph 수치 슬롯 접두(dataedit.js): bar/hbar→val, line→trend, pie→ratio.
const GRAPH_NUM_KEY = { bar: 'val', hbar: 'val', line: 'trend', pie: 'ratio' };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 결과/결론 강조 토글 키 — 변주 panelOpts에 이 중 하나가 있으면 '결과 강조' 지원(process.prcArrow=emphasizeLast, list.lstCard/lstRow=conclusion).
const EMPHASIS_OPT_KEYS = ['emphasizeLast', 'conclusion'];
// 선택 변주가 결과 강조 옵션을 가지면 그 키를 반환(없으면 null). 켤 때 patch[key]=true 로 반영.
function emphasisOptKey(cat, variantId) {
  const v = getVariant(cat, variantId);
  const opts = v && v.panelOpts;
  if (!opts) return null;
  for (const k of EMPHASIS_OPT_KEYS) if (k in opts) return k;
  return null;
}
// 설명 공간이 넓은 '카드형' 변주 판정(id·layout·이름 메타 기반) — descLines/both 가점 대상.
function isCardForm(v) {
  return /card/i.test(v.id || '') || /card/i.test(v.layout || '') || String(v.name || '').includes('카드');
}

// 변주 선택. n=items.length. graph=data.kind, table=tblClean, 그 외=대분류 진입 변주(ENTRY_VARIANT) 기본.
//   진입 변주가 [min,max] 밖이거나, emphasis 요구인데 진입 변주가 결과강조를 지원 못 하면 적격/가점 점수화로 폴백.
//   opts.pres(presentation)·opts.textMode 로 emphasis/descLines/both 가점을 준다.
//   반환 { variant, count } (count=선택 변주 [min,max]로 클램프된 최종 항목수) 또는 null(그 태그로는 렌더 불가).
function pickVariant(cat, n, data, reason, opts = {}) {
  const vs = getVariants(cat).filter(v => v.impl !== false);
  if (!vs.length) { reason.push(`${cat}:no-variant`); return null; }

  if (cat === 'graph') {
    const id = data && GRAPH_KIND_VARIANT[data.kind];
    if (!id) { reason.push('graph:no-data'); return null; } // data 없으면 graph 건너뛰고 다음 폴백 태그로
    const v = getVariant(cat, id) || getVariant(cat, vs[0].id);
    reason.push(`graph:${v.id}`);
    return { variant: v.id, count: clamp(n, v.min, v.max) };
  }
  if (cat === 'table') {
    const v = getVariant(cat, 'tblClean') || getVariant(cat, vs[0].id);
    reason.push(`table:${v.id}`);
    return { variant: v.id, count: clamp(n, v.min, v.max) };
  }

  const pres = opts.pres;
  const wantEmph = !!pres && pres.emphasis === 'conclusion';

  // 진입 변주 기본(패널 형태 클릭과 동일). n이 [min,max] 안이고 emphasis 충돌이 없으면 그대로 채택.
  const entry = getCategoryDefaultVariant(cat, vs);
  if (entry) {
    const em = getVariant(cat, entry.id);
    const fits = n >= em.min && n <= em.max;
    const emphOk = !wantEmph || !!emphasisOptKey(cat, entry.id);   // emphasis 요구 시 진입 변주가 지원해야 유지
    if (fits && emphOk) {
      reason.push(`${cat}:entry:${entry.id}`);
      return { variant: entry.id, count: n };
    }
    reason.push(fits ? `${cat}:entry-no-emph:${entry.id}` : `${cat}:entry-unfit:${entry.id}(n=${n},[${em.min},${em.max}])`);
  }

  // 폴백: 적격(min≤n≤max) 변주를 가점 점수로 고른다. 동점=카탈로그 순서 첫.
  const eligible = vs.filter(v => { const m = getVariant(cat, v.id); return n >= m.min && n <= m.max; });
  if (eligible.length) {
    // 가점 트리거는 presentation 신호에서만 온다 → pres 없으면 전부 0점 = 첫 적격(현행) 유지(회귀 0).
    const wantWideDesc = !!pres && ((+pres.descLines >= 2) || (opts.textMode || 'both') === 'both');
    if (!wantEmph && !wantWideDesc) {
      reason.push(`${cat}:fit:${eligible[0].id}`);
      return { variant: eligible[0].id, count: n };
    }
    let best = eligible[0], bestScore = -Infinity; const scored = [];
    for (const v of eligible) {
      let sc = 0; const why = [];
      if (wantEmph && emphasisOptKey(cat, v.id)) { sc += 2; why.push('emphasis+2'); }
      if (wantWideDesc && isCardForm(v)) { sc += 1; why.push('wideDesc+1'); }
      scored.push(`${v.id}=${sc}${why.length ? '(' + why.join('/') + ')' : ''}`);
      if (sc > bestScore) { bestScore = sc; best = v; }
    }
    reason.push(`${cat}:score:${best.id}(+${bestScore})[${scored.join(',')}]`);
    return { variant: best.id, count: n };
  }

  // 없으면 범위가 n에 가장 가까운 변주 + count 클램프.
  let best = null, bestDist = Infinity;
  for (const v of vs) {
    const m = getVariant(cat, v.id);
    const dist = n < m.min ? m.min - n : n > m.max ? n - m.max : 0;
    if (dist < bestDist) { bestDist = dist; best = m; }
  }
  const cnt = clamp(n, best.min, best.max);
  reason.push(`${cat}:nearest:${best.id}(clamp${cnt})`);
  return { variant: best.id, count: cnt };
}

// 브리지 페이로드 읽기·검증. 불일치/부재/소비완료는 console.warn 후 null(정상 부팅).
function readBridge(pageId) {
  let raw;
  try { raw = localStorage.getItem(BRIDGE_KEY); } catch { return null; }
  if (!raw) { console.warn('[ai-adapter] 브리지 페이로드 없음 — 평소 부팅'); return null; }
  let box;
  try { box = JSON.parse(raw); } catch { console.warn('[ai-adapter] 브리지 JSON 파싱 실패 — 평소 부팅'); return null; }
  if (!box || (box.v !== 1 && box.v !== 2) || !box.spec) { console.warn('[ai-adapter] 브리지 형식 불일치(v/spec) — 평소 부팅'); return null; }
  if (box.consumed) { console.warn('[ai-adapter] 이미 소비된 spec — 재주입 안 함'); return null; }
  if (box.spec.pageId !== pageId) {
    console.warn(`[ai-adapter] pageId 불일치(query=${pageId}, spec=${box.spec.pageId}) — 주입 안 함`);
    return null;
  }
  return box;
}

// 주입 성공 후 consumed=true 로 갱신(재로드 시 재주입 방지).
function markConsumed() {
  try {
    const raw = localStorage.getItem(BRIDGE_KEY);
    if (!raw) return;
    const box = JSON.parse(raw);
    box.consumed = true;
    localStorage.setItem(BRIDGE_KEY, JSON.stringify(box));
  } catch { /* 저장 실패는 조용히 무시 — 주입 자체는 이미 성공 */ }
}

// 헤드메시지 배너 — 주입 성공 시에만 화면 상단 고정(인라인 스타일). 슬라이드/SVG에는 절대 넣지 않는다(export 오염 금지).
//   textContent만 사용 — spec 문자열을 HTML로 해석하지 않는다.
function showHeadBanner(spec) {
  if (document.getElementById('aiHeadBanner')) return;
  const bar = document.createElement('div');
  bar.id = 'aiHeadBanner';
  bar.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:70;'
    + 'max-width:min(680px,92vw);display:flex;align-items:flex-start;gap:10px;background:#111827;color:#fff;'
    + 'border-radius:10px;padding:10px 12px 10px 14px;box-shadow:0 8px 28px rgba(15,23,42,.28);'
    + 'font-size:13px;line-height:1.45';
  const txt = document.createElement('div');
  const head = document.createElement('div');
  head.style.cssText = 'font-weight:700';
  head.textContent = spec.headMessage || '';
  txt.appendChild(head);
  if (spec.bottomLine) {
    const bl = document.createElement('div');
    bl.style.cssText = 'margin-top:3px;opacity:.82;font-size:12px';
    bl.textContent = spec.bottomLine;
    txt.appendChild(bl);
  }
  const x = document.createElement('button');
  x.type = 'button';
  x.textContent = '×';
  x.setAttribute('aria-label', '닫기');
  x.style.cssText = 'border:0;background:transparent;color:#fff;font-size:18px;line-height:1;'
    + 'cursor:pointer;opacity:.75;padding:0 2px';
  x.addEventListener('click', () => bar.remove());
  bar.appendChild(txt);
  bar.appendChild(x);
  document.body.appendChild(bar);
}

// presentation(무대 연출) → S 서식 patch 번역. 닫힌 매핑표(임의 확장·색/폰트/크기 금지).
//   patch는 resetFormat이 기본값으로 되돌린 뒤 얹어지므로, 여기서 넣은 키만 기본값 위에 최종 반영된다.
//   'none'/부재 필드는 손대지 않는다(형태 기본값 존중).
function applyPresentation(pres, patch, cat, variant, reason) {
  if (pres.divider === 'line') { patch.divider = 'solid'; reason.push('pres:divider=solid'); } // 전역 원칙: 실선·검정
  if (pres.header === 'label') { patch.cardHeader = 'half'; reason.push('pres:header=half'); } // 둥근 라벨 고정
  if (pres.number === 'on') {
    const vp = getVariant(cat, variant);
    const presetNum = vp && vp.preset && vp.preset.cardNum;                                    // 형태 기본으로 번호가 켜져 있으면
    if (presetNum && presetNum !== 'none') { patch.cardNum = presetNum; reason.push(`pres:number=keep:${presetNum}`); }
    else { patch.cardNum = 'num'; reason.push('pres:number=num'); }                            // 꺼져 있으면 가장 절제된 '01.'
  }
  if (pres.kwLines != null) { patch.kwAmt = clamp(+pres.kwLines, 1, 3); reason.push(`pres:kwAmt=${patch.kwAmt}`); }
  if (pres.descLines != null) { patch.descAmt = clamp(+pres.descLines, 1, 3); reason.push(`pres:descAmt=${patch.descAmt}`); }
  if (pres.bullets === 'on') {                                                                 // 보조설명 말머리(불릿) 모드 ON
    patch.bodyMode = 'bullet';                                                                 // S 키=bodyMode, 값='bullet'(state.js:56)
    if (patch.bulletAmt == null) patch.bulletAmt = clamp(+patch.descAmt || 2, 2, 6);           // 말머리 수 미지정 시 설명량에서 파생(state.js:439)
    reason.push('pres:bullets=on');
  }                                                                                            // 'none'/부재 = 프리셋 bodyMode 유지(손대지 않음)
  if (pres.emphasis === 'conclusion') {
    const ek = emphasisOptKey(cat, variant);
    if (ek) { patch[ek] = true; reason.push(`pres:emphasis=on:${ek}`); }
    else reason.push('pres:emphasis-unsupported');                                             // 조용히 삼키지 않음
  }
}

// 헤드메시지 무대 주입 — 무대 헤더의 제목(.head .title)·부연(.head .sub)에 textContent로 반영.
//   이 두 요소는 #stage 안이라 SVG(전체 클론)·PPT(walk(stage) 텍스트 emit) 산출물에 실린다(배너와 달리 export 포함).
//   contenteditable 그대로 두어 사용자 재편집 가능. resetFormat 렌더(syncTitle) 이후 호출 → 자동 제목이 덮지 않는다.
function injectHeadText(spec) {
  const t = document.querySelector('.head .title');
  if (t && spec.headMessage != null && String(spec.headMessage) !== '') t.textContent = String(spec.headMessage);
  const s = document.querySelector('.head .sub');
  if (s && spec.bottomLine != null && String(spec.bottomLine) !== '') s.textContent = String(spec.bottomLine);
}

// 후보 전환 시 제목·부연 유지 — 전환 직전 무대 헤더의 textContent를 그대로 되돌린다(spec 재적용 안 함).
//   injectHeadText와 달리 빈 문자열도 반영: 사용자가 제목/부연을 지운 상태도 진실원본이라 롤백하지 않는다.
function injectHeadOverride(head) {
  const t = document.querySelector('.head .title');
  if (t && head.title != null) t.textContent = head.title;
  const s = document.querySelector('.head .sub');
  if (s && head.sub != null) s.textContent = head.sub;
}

// 로컬 전용 "AI 기획" 진입 버튼 — 기획 보드(/ai/app/)로 이동. 배포판엔 IS_LOCAL_HOST 가드로 안 뜬다.
function showBoardLink() {
  if (document.getElementById('aiBoardLink')) return;
  const a = document.createElement('a');
  a.id = 'aiBoardLink';
  a.href = '/ai/app/index.html';
  a.textContent = '✨ AI 기획';
  a.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:69;background:#111827;color:#fff;'
    + 'padding:9px 14px;border-radius:999px;font-size:13px;font-weight:600;text-decoration:none;'
    + 'box-shadow:0 6px 20px rgba(15,23,42,.25)';
  document.body.appendChild(a);
}

// design(디자인 토큰) → 서식 patch 병합(D). snapToState(A↔C 닫힌 어휘)를 그대로 재사용한다.
//   accent(+accentManual)·font는 항상 적용(KEEP·장 전역 톤). cardBg/cardRound는 진입 프리셋에
//   해당 키가 없을 때만 적용한다 — 형태 튜닝(#11)이 덱 톤보다 우선이라 프리셋 값을 덮지 않는다.
function applyDesign(design, patch) {
  const dp = snapToState({
    color: { primary: design.primary },
    font: design.fontCat ? { cat: design.fontCat } : undefined,
    radius: typeof design.radius === 'number' ? design.radius : undefined,
    card: design.cardFill ? { fill: design.cardFill } : undefined,
  });
  const merged = { accentManual: true };
  if ('accent' in dp) merged.accent = dp.accent;                        // 항상
  if ('font' in dp) merged.font = dp.font;                              // 항상
  for (const k of ['cardBg', 'cardRound']) {                           // 프리셋에 없을 때만(형태 튜닝 우선)
    if (k in dp && !(k in patch)) merged[k] = dp[k];
  }
  Object.assign(patch, merged);
}

// 한 구역(또는 단일 스펙)의 형태 결정 + 슬롯 주입값을 계산한다. 부작용 없음(S 미변경) — 순수 계산.
//   zone = { formTags, cell?, textMode?, items, data? }. 단일(v1/none)은 spec 자체를 zone으로 넘긴다.
//   force = { cat, variant }(선택) — 변형 후보 클릭 시 형태를 강제한다(태그 순회·폴백 우회). 그 외 경로는 동일 재사용.
//   opts.preserveUser(선택) — 전환 직전 S.user 스냅샷(새 객체). 있으면 슬롯을 spec에서 재생성하지 않고 그대로 재주입한다
//     (편집 진실원본: 무대에서 고친 키워드·설명·수치가 후보 전환에 롤백되지 않게 함). 없으면(초기 1회) 종전대로 spec 기반 생성.
//   반환 { cat, variant, count, patch, user, fallbackUsed } 또는 null(items 없음/force 불가).
function resolveZone(zone, pres, reason, force, opts = {}) {
  const items = Array.isArray(zone.items) ? zone.items : [];
  if (!items.length) return null;
  const n = items.length;
  const data = zone.data && typeof zone.data === 'object' ? zone.data : null;
  const formTags = Array.isArray(zone.formTags) && zone.formTags.length ? zone.formTags : ['list'];
  const zoneTextMode = zone.textMode || 'both';
  const pickOpts = { pres, textMode: zoneTextMode };

  let chosen = null, fallbackUsed = false;
  if (force && force.cat && force.variant) {                    // 후보 강제: 태그 순회·폴백을 건너뛰고 그 형태로 확정.
    const fm = getVariant(force.cat, force.variant);
    if (!fm || fm.impl === false) { reason.push(`force-invalid:${force.cat}/${force.variant}`); return null; }
    chosen = { cat: force.cat, variant: force.variant, count: clamp(n, fm.min, fm.max) };
    reason.push(`force:${force.cat}/${force.variant}`);
  } else {
    // 태그 우선순위대로 순회하며 (cat, variant, count) 확정. 사용 불가 태그(비활성·graph 무data)는 다음으로.
    const enabledIds = new Set(CATEGORIES.filter(c => c.enabled).map(c => c.id));
    for (let i = 0; i < formTags.length; i++) {
      const t = formTags[i];
      if (!enabledIds.has(t)) { reason.push(`tag-unusable:${t}`); continue; } // 위조/비활성 태그
      const pv = pickVariant(t, n, data, reason, pickOpts);
      if (!pv) continue;                                        // 이 태그로는 렌더 불가 → 다음 태그
      chosen = { cat: t, ...pv };
      if (i > 0) fallbackUsed = true;
      break;
    }
    if (!chosen) {                                              // 전부 불가 → list 폴백
      reason.push('cat-fallback:list');
      fallbackUsed = true;
      const pv = pickVariant('list', n, data, reason, pickOpts) || { variant: 'lstCard', count: clamp(n, 2, 8) };
      chosen = { cat: 'list', ...pv };
    }
  }
  const { cat, variant, count } = chosen;

  // ── 기저 서식 = 형태 진입 프리셋(패널 형태 클릭과 동일 경로). 그 위에 AI 내용을 얹는다(디자인 교정 #11). ──
  //   getEntryPreset = { variant, count, ...vMeta.preset, ...CODE_ENTRY_PRESETS, ...저장본 } + header 정규화 + count 클램프.
  //   currentState는 {} — 어댑터는 직전 상태를 끌고 오지 않는다(table count 특례도 아래에서 AI count로 덮음).
  const vMeta = getVariant(cat, variant);
  const entryPatch = getEntryPreset(cat, variant, vMeta, {});
  const patch = { ...entryPatch, cat, variant };

  // (b) AI 필수값 — count = items.length(변주 min/max/fixedCount 클램프). 프리셋 count는 항상 진다(내용 우선).
  patch.count = count;
  const clamped = clampPresetToVariant(patch, vMeta);           // fixedCount/min-max 재보정
  patch.count = clamped.count;

  // textMode — spec이 명시했을 때만 override. 없으면 프리셋의 튜닝된 textMode 유지.
  const hasTextMode = zone.textMode != null;
  const effTextMode = hasTextMode ? zone.textMode : (patch.textMode || 'both');
  patch.textMode = effTextMode;

  // (c) cell — spec이 icon/photo를 명시했을 때만 override. 'text'거나 없으면 프리셋의 튜닝된 cell 유지(시각단서 취향).
  if (zone.cell === 'icon' || zone.cell === 'photo') { patch.cell = zone.cell; reason.push(`cell:override:${zone.cell}`); }
  else reason.push(`cell:keep:${patch.cell || 'text'}`);

  // 프리셋 출처 로그 — 저장본(개인 오버라이드) > CODE/vMeta 프리셋(entry) > 없음(none).
  const saved = getSavedEntryPreset(cat, variant);
  const bareKeys = new Set(['variant', 'count', 'cat', 'bulletAmt', ...Object.keys((vMeta && vMeta.preset) || {})]);
  const hasFormat = Object.keys(entryPatch).some(k => !bareKeys.has(k));
  reason.push(saved ? `preset:user-override(${cat}/${variant})`
    : hasFormat ? `preset:entry(${cat}/${variant})` : `preset:none(${cat}/${variant})`);

  // (d) presentation(무대 연출) → 프리셋 위에 최종 덮어쓰기(닫힌 매핑).
  if (pres) applyPresentation(pres, patch, cat, variant, reason);

  // 내용 우선 보정: 프리셋 bodyMode가 bullet/chips면 본문이 더미(bulletItems)로 채워져 AI 설명이 유실된다.
  //   AI가 실제 설명을 제공했고(effTextMode에 desc 포함 + desc 값 존재) presentation.bullets='on'로 명시 요청하지
  //   않았다면 bodyMode='text'로 되돌려 AI 설명을 그대로 노출한다(불릿은 새 bullets 축으로 opt-in).
  const wantsDesc = (effTextMode === 'both' || effTextMode === 'desc')
    && items.some(it => it && it.desc != null && String(it.desc) !== '');
  const bulletsRequested = pres && pres.bullets === 'on';
  if (wantsDesc && !bulletsRequested && (patch.bodyMode === 'bullet' || patch.bodyMode === 'chips')) {
    reason.push(`bodyMode:text(ai-desc-over-${patch.bodyMode})`);
    patch.bodyMode = 'text';
  }

  // 텍스트·수치 슬롯 주입값 — 슬롯 키 형식은 edit.js(kw:i / desc:i, 0-based)·dataedit.js(num:*) 확정본.
  //   preserveUser(후보 전환)면 spec에서 재생성하지 않고 스냅샷을 그대로 재주입한다(편집 진실원본). 초기 1회만 spec 기반 생성.
  let user;
  if (opts.preserveUser && typeof opts.preserveUser === 'object') {
    user = opts.preserveUser;                                   // 스냅샷 그대로(호출부가 새 객체로 복사해 전달 — 참조 함정 방지)
    reason.push('user:preserve');
  } else {
    const injectN = Math.min(patch.count, n);                   // 클램프로 count>n이면 있는 항목까지만
    const both = effTextMode === 'both';
    user = {};
    for (let i = 0; i < injectN; i++) {
      const it = items[i] || {};
      if (it.keyword != null && String(it.keyword) !== '') user[`kw:${i}`] = String(it.keyword);
      if (both && it.desc != null && String(it.desc) !== '') user[`desc:${i}`] = String(it.desc);
    }
    if (cat === 'graph' && data && Array.isArray(data.values)) {
      const nk = GRAPH_NUM_KEY[data.kind];
      if (nk) for (let i = 0; i < injectN; i++) {
        if (typeof data.values[i] === 'number') user[`num:${nk}:${i}`] = data.values[i];
      }
    } else if (cat === 'table' && data && Array.isArray(data.cells)) {
      data.cells.forEach((row, i) => {
        if (!Array.isArray(row)) return;
        row.forEach((cellv, j) => { user[`num:cell:${i}:${j}`] = String(cellv); });
      });
    }
  }

  return { cat, variant, count: patch.count, patch, user, fallbackUsed };
}

// 활성 구역에 한 구역분(rz) 주입 + 스냅샷 커밋. 분할 유지가 핵심 — split/zGrid 끄는 키는 절대 넣지 않는다.
//   함정: multi.syncDown은 leaf.content가 이미 있거나 '삽입 중'일 때만 저장한다. resetFormat만으로 만든 새 구역은
//   저장되지 않아 다른 구역으로 스왑하면 소실된다. 공개 API엔 새 구역 content를 심는 setter가 없으므로,
//   multi.syncDown과 동일 모델(snapshotState())로 여기서 직접 커밋한다. user는 구역마다 새 객체라 참조가 안 섞인다.
function applyZone(path, rz, design) {
  S.user = rz.user;                                            // 구역별 새 user 객체(스냅샷은 참조 캡처)
  const patch = { ...rz.patch };                               // 분할 유지: split/zGrid 끄는 키 없음
  if (design) applyDesign(design, patch);
  resetFormat(patch);                                          // set→renderAll: 활성 구역에 반영(split 키는 DEFAULTS 밖=보존)
  const cells = S.zGrid && S.zGrid.cells;
  const leaf = cells && cells[Number(path)];
  if (leaf) leaf.content = snapshotState();                    // 구역 스냅샷 커밋 — 스왑해도 보존
}

// 단일 도식 주입(활성 구역 = 단일 상태로 강제). resolveZone 결과(rz)를 S/S.user/서식에 반영한다.
//   markConsumed·배너·후보바는 부르지 않는다(호출부가 최초 1회만 처리) — 후보 클릭 재주입도 이 함수를 재사용한다.
//   함정: S.user는 매번 rz.user(새 객체)로 재할당 — resetFormat이 KEEP으로 유지하므로 patch 전에 세팅.
//   opts.headOverride(선택) = { title, sub } — 후보 전환 시 전환 직전 제목·부연을 재주입(spec 대신). 없으면 초기 1회 spec 값.
function applySingle(rz, spec, design, reason, opts = {}) {
  S.user = rz.user;                                            // 새 객체(스냅샷 참조 섞임 방지)
  const patch = {
    ...rz.patch,
    // 멀티도식 간섭 차단(multi.js initMulti 심는 키) — 단일 도식 상태로 강제.
    split: 'off', zGrid: null, activePath: '', soloPane: null,
  };
  if (design) { applyDesign(design, patch); reason.push('design:applied'); } else reason.push('design:none');
  resetFormat(patch);                                          // set→notify→renderAll (주입 텍스트 반영)
  if (opts.headOverride) injectHeadOverride(opts.headOverride); // 후보 전환: 편집된 제목·부연 유지(렌더 후 = syncTitle이 덮지 않음)
  else injectHeadText(spec);                                    // 초기 1회: spec 제목·부연을 무대 헤더에 주입
}

// 변형 후보 목록 생성(단일 경로·spec.split 없을 때만). LLM 재호출 없이 로컬 변주·태그 조합만 바꾼다.
//   c0 = 자동 선택(initAiAdapter가 이미 계산한 rz0). + 같은 대분류의 다른 적격 변주 상위 2개(graph/table 제외).
//   + formTags[1](폴백 태그)의 자동 선택 1개(있고 렌더 가능할 때). 총 1~4개. 반환 [{ cat, variant, count, label }].
function buildCandidates(spec, pres, rz0) {
  const items = Array.isArray(spec.items) ? spec.items : [];
  const n = items.length;
  const data = spec.data && typeof spec.data === 'object' ? spec.data : null;
  const textMode = spec.textMode || 'both';
  const catName = id => { const c = CATEGORIES.find(x => x.id === id); return (c && c.name) || id; };
  const varName = (cat, id) => { const v = getVariant(cat, id); return (v && v.name) || id; };
  const label = (cat, id) => `${catName(cat)} · ${varName(cat, id)}`;

  const cands = [{ cat: rz0.cat, variant: rz0.variant, count: rz0.count, label: label(rz0.cat, rz0.variant) }];
  const seen = new Set([`${rz0.cat}/${rz0.variant}`]);

  // 같은 대분류의 다른 적격 변주 상위 2개(graph/table은 변주가 data.kind 고정 → 대안 없음).
  if (rz0.cat !== 'graph' && rz0.cat !== 'table') {
    const alts = getVariants(rz0.cat)
      .filter(v => v.impl !== false && v.id !== rz0.variant)
      .filter(v => { const m = getVariant(rz0.cat, v.id); return n >= m.min && n <= m.max; })
      .slice(0, 2);
    for (const v of alts) {
      const key = `${rz0.cat}/${v.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const m = getVariant(rz0.cat, v.id);
      cands.push({ cat: rz0.cat, variant: v.id, count: clamp(n, m.min, m.max), label: label(rz0.cat, v.id) });
    }
  }

  // 폴백 태그(formTags[1]) 후보 — 그 대분류의 자동 선택 1개(기존 pickVariant 규칙 재사용: graph 무data 등 스킵).
  const formTags = Array.isArray(spec.formTags) ? spec.formTags : [];
  const fb = formTags[1];
  const enabledIds = new Set(CATEGORIES.filter(c => c.enabled).map(c => c.id));
  if (fb && enabledIds.has(fb)) {
    const pv = pickVariant(fb, n, data, [], { pres, textMode });   // reason 오염 방지: 버림 배열
    if (pv) {
      const key = `${fb}/${pv.variant}`;
      if (!seen.has(key)) { seen.add(key); cands.push({ cat: fb, variant: pv.variant, count: pv.count, label: label(fb, pv.variant) }); }
    }
  }
  return cands;
}

// 변형 후보 선택 바 — 주입 성공 시 화면 하단 중앙 고정(인라인 스타일·localhost 전용). 후보 클릭 = 즉시 재주입.
//   textContent만 사용(HTML 해석 금지). 현재 적용 후보 강조. × 닫기. 배너·boardLink와 별개 오버레이.
function showCandidateBar(spec, design, pres, cands, activeIdx) {
  if (document.getElementById('aiCandidateBar')) return;
  const bar = document.createElement('div');
  bar.id = 'aiCandidateBar';
  bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:70;'
    + 'display:flex;align-items:center;gap:8px;max-width:min(880px,94vw);flex-wrap:wrap;justify-content:center;'
    + 'background:#111827;color:#fff;border-radius:12px;padding:8px 10px;box-shadow:0 8px 28px rgba(15,23,42,.28);'
    + 'font-size:13px;line-height:1.3';
  const tag = document.createElement('span');
  tag.textContent = '변형 시안';
  tag.style.cssText = 'font-weight:700;opacity:.72;font-size:12px;padding:0 4px';
  bar.appendChild(tag);

  const btns = [];
  let cur = activeIdx;
  const paint = () => {
    btns.forEach((b, i) => {
      b.style.background = i === cur ? '#ffffff' : 'rgba(255,255,255,.12)';
      b.style.color = i === cur ? '#111827' : '#fff';
      b.style.fontWeight = i === cur ? '700' : '500';
    });
  };
  cands.forEach((cand, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = cand.label;
    b.style.cssText = 'border:0;border-radius:8px;padding:6px 11px;cursor:pointer;font-size:12.5px;white-space:nowrap';
    b.addEventListener('click', () => {
      if (i === cur) return;
      applyCandidate(spec, design, pres, cand);
      cur = i;
      paint();
    });
    btns.push(b);
    bar.appendChild(b);
  });

  const x = document.createElement('button');
  x.type = 'button';
  x.textContent = '×';
  x.setAttribute('aria-label', '닫기');
  x.style.cssText = 'border:0;background:transparent;color:#fff;font-size:18px;line-height:1;cursor:pointer;opacity:.7;padding:0 4px';
  x.addEventListener('click', () => bar.remove());
  bar.appendChild(x);

  paint();
  document.body.appendChild(bar);
}

// 후보 클릭 = 즉시 적용. 그 후보 형태로 resolveZone 강제 → applySingle 재주입. 편집 진실원본을 캡처해 재주입한다:
//   ① 전환 직전 S.user 스냅샷(무대에서 고친 키워드·설명·수치)을 spec 대신 재주입, ② 전환 직전 무대 제목·부연을 유지.
//   spec은 형태 결정(count/변주 클램프)에만 쓰고 내용은 덮지 않는다. markConsumed 재호출 없음.
function applyCandidate(spec, design, pres, cand) {
  const reason = [];
  const preserveUser = { ...(S.user || {}) };                  // 새 객체로 복사(참조 함정 방지: 이 객체가 그대로 S.user가 됨)
  const t = document.querySelector('.head .title');
  const s = document.querySelector('.head .sub');
  const headOverride = { title: t ? t.textContent : null, sub: s ? s.textContent : null };
  const rz = resolveZone(spec, pres, reason, { cat: cand.cat, variant: cand.variant }, { preserveUser });
  if (!rz) { console.warn('[ai-adapter] 후보 재주입 실패', cand); return; }
  applySingle(rz, spec, design, reason, { headOverride });
  console.info('[ai-adapter] candidate applied', { cat: rz.cat, variant: rz.variant, count: rz.count });
  console.info('[ai-adapter] reason:', reason.join(' | '));
}

// 분할 주입(C). spec.split=lr(좌우=half)|tb(상하=rows). zones[0]→구역0, zones[1]→구역1. presentation은 두 구역 공통.
//   성공 시 markConsumed/배너/헤드까지 처리하고 true, 스펙 불량이면 false(주입 안 함).
function injectSplit(spec, design, pres, reason, opts = {}) {
  const M = window.__SHM;
  if (!M || typeof M.setSplit !== 'function') { console.warn('[ai-adapter] __SHM 없음 — 분할 주입 불가'); return false; }
  const zones = Array.isArray(spec.zones) ? spec.zones : [];
  if (zones.length < 2) { console.warn('[ai-adapter] split인데 zones<2 — 주입 안 함'); return false; }
  const rz0 = resolveZone(zones[0], pres, reason);
  const rz1 = resolveZone(zones[1], pres, reason);
  if (!rz0 || !rz1) { console.warn('[ai-adapter] 분할 구역 items 없음 — 주입 안 함'); return false; }
  reason.push(design ? 'design:applied' : 'design:none');

  const mode = spec.split === 'lr' ? 'half' : 'rows';
  M.setSplit(mode);                        // activePath='0', 빈 구역 2개(기존 단일은 soloPane로 스태시)
  applyZone('0', rz0, design);             // 활성 '0'에 zone0 주입 + 스냅샷 커밋
  M.activate('1');                         // syncDown이 '0' 저장(content 존재) 후 '1'로 스왑(빈 구역 → 현 S 유지)
  applyZone('1', rz1, design);             // 활성 '1'에 zone1 주입 + 스냅샷 커밋
  M.activate('0');                         // '1' 저장 후 '0' 복원(S=zone0, user0)

  injectHeadText(spec);                                        // 제목·부연은 분할과 무관하게 슬라이드 1회
  if (!opts.deck) { markConsumed(); showHeadBanner(spec); }    // 덱 모드는 소비·배너 없음(스트립이 헤드 노출)
  console.info('[ai-adapter]', { split: mode,
    zones: [{ cat: rz0.cat, variant: rz0.variant, count: rz0.count },
      { cat: rz1.cat, variant: rz1.variant, count: rz1.count }], reason });
  console.info('[ai-adapter] reason:', reason.join(' | '));
  return true;
}

// ════════════════════════════════════════════════════════════════════════════════════════
//  R2 덱 모드 — 보드가 sh:ai:deck(DeckProject v1)에 담은 전 장을 넘겨보며 편집한다(?aiDeck=1).
//  편집 진실원본: 장 전환·재진입 시 renderState(어댑터 소유 필드)가 있으면 spec을 다시 주입하지 않고
//    renderState(전체 S 스냅샷 + head)를 복원한다. spec 주입은 renderState가 없는 첫 열람 때 1회뿐.
//  어댑터 소유 필드만 만진다: pages[id].renderState, deck.lastPageId. 보드 소유(status/spec/order/excluded) 불변.
// ════════════════════════════════════════════════════════════════════════════════════════

let deckCtx = null;                        // { deck, currentPageId, overflowIds:Set } — 덱 모드 활성 시에만 세팅
let deckAutosaveTimer = null;              // 현재 장 renderState 자동 갱신 디바운스(subscribe)

// 덱 읽기·검증. 부재/형식불량은 console.warn 후 null(평소 부팅).
function readDeck() {
  let raw;
  try { raw = localStorage.getItem(DECK_KEY); } catch { return null; }
  if (!raw) { console.warn('[ai-adapter] 덱 페이로드 없음 — 평소 부팅'); return null; }
  let deck;
  try { deck = JSON.parse(raw); } catch { console.warn('[ai-adapter] 덱 JSON 파싱 실패 — 평소 부팅'); return null; }
  if (!deck || deck.v !== 1 || !deck.pages || typeof deck.pages !== 'object' || !Array.isArray(deck.order)) {
    console.warn('[ai-adapter] 덱 형식 불일치(v/pages/order) — 평소 부팅'); return null;
  }
  if (!Array.isArray(deck.excluded)) deck.excluded = [];
  return deck;
}

// 덱 모드 페이지 목록 = order 순서에서 excluded 제외 + status==='ready'인 장.
function readyPageIds(deck) {
  const ex = new Set(deck.excluded || []);
  return deck.order.filter(id => !ex.has(id) && deck.pages[id] && deck.pages[id].status === 'ready');
}

// 덱 localStorage 즉시/디바운스 쓰기(어댑터 소유 필드만 갱신된 상태를 통째로 저장).
function persistDeckNow() {
  if (!deckCtx) return;
  try { localStorage.setItem(DECK_KEY, JSON.stringify(deckCtx.deck)); } catch { /* 저장 실패 조용히 무시 */ }
}

// 현재 무대 상태(전체 S + 무대 제목/부연)를 pageId의 renderState로 캡처. 자동저장(state.js)의 제외 규칙(previewPos 제거)을
//   그대로 따르고 깊은 복제로 저장분과 라이브 S의 참조 공유를 끊는다(S.user 참조 함정 방지). 어댑터 소유 필드만 만진다.
function saveRenderState(pageId) {
  if (!deckCtx) return;
  const page = deckCtx.deck.pages[pageId];
  if (!page) return;
  const t = document.querySelector('.head .title');
  const s = document.querySelector('.head .sub');
  let snap;
  try { snap = JSON.parse(JSON.stringify({ ...S, previewPos: null })); }
  catch { return; }                        // 비직렬화 값이 섞이면 저장만 포기(라이브 상태는 무손상)
  page.renderState = {
    s: snap,
    head: { title: t ? t.textContent : '', sub: s ? s.textContent : '' },
    overflow: deckCtx.overflowIds.has(pageId),   // 넘침 미해소 표시(재저장에도 보존)
    updatedAt: Date.now(),
  };
}

// 전체 S 스냅샷 적용 — buildDeckPptx(export.js)의 applySnap 미러: S에 없는 키 삭제 + Object.assign + 동기 notify.
//   set()이 아니라 직접 mutation+notify라 undo 스택을 오염시키지 않는다. 입력은 깊은 복제해 저장분을 라이브가 안 건드리게.
function applyDeckSnapshot(s) {
  let o;
  try { o = JSON.parse(JSON.stringify(s && typeof s === 'object' ? s : {})); } catch { o = {}; }
  for (const k of Object.keys(S)) if (!(k in o)) delete S[k];
  Object.assign(S, o);
  notify();                                // subscribe(renderAll) 동기 재렌더
}

// 경량 넘침 검사(간이판, tools/verify.mjs (3) 미러) — .kw/.desc bbox가 자기 [data-node]·.celltext 또는 #stage
//   경계를 임계(2px) 넘게 벗어나면 true. 폰트 자동축소로 흡수되면 false(정상). DOM 레이아웃 강제(동기).
function checkOverflow() {
  const body = document.getElementById('body');
  if (!body) return false;
  const stage = document.getElementById('stage');
  const sr = stage ? stage.getBoundingClientRect() : null;
  const TH = 2;
  const over = (r, nr) => Math.max(0, nr.left - r.left) + Math.max(0, r.right - nr.right)
    + Math.max(0, nr.top - r.top) + Math.max(0, r.bottom - nr.bottom);
  for (const t of body.querySelectorAll('.kw, .desc')) {
    if (getComputedStyle(t).display === 'none') continue;
    const r = t.getBoundingClientRect();
    if (r.width < 1 && r.height < 1) continue;
    const node = t.closest('[data-node]');
    const bounds = [];
    if (node) bounds.push(node.getBoundingClientRect());
    const ct = t.closest('.celltext'); if (ct) bounds.push(ct.getBoundingClientRect());
    for (const nr of bounds) if (over(r, nr) > TH) return true;
    if (sr && over(r, sr) > TH) return true;
  }
  return false;
}

// 헤드(무대 제목/부연) 넘침 검사 — 검출 전용. 긴 헤드메시지가 ① 제목·부연 서로 bbox 겹침(측면 배치
//   템플릿에서 제목 2줄이 부연을 덮는 경우) ② 제목/부연이 #stage 밖 초과 ③ 제목/부연이 본문(#body)으로
//   과하게 파고듦 중 하나라도면 true. 본체 CSS가 제목 2줄까지 부연 밀어내기로 1차 방어하므로 정상 범위(≤2줄)
//   에선 조용하고(2줄 침범 ≈한 줄 이내는 허용), 3줄 이상 등 CSS로 못 막는 과넘침에서만 발동한다.
//   스타일을 조작하지 않는다(렌더러 직접 조작 금지) — 검출만 하고 호출부가 reason/스트립 ⚠로 표시, 수정은 사용자 몫.
function checkHeadOverflow() {
  const title = document.querySelector('.head .title');
  const sub = document.querySelector('.head .sub');
  const stage = document.getElementById('stage');
  const body = document.getElementById('body');
  if (!title || !stage) return false;
  const TH = 2;
  const BODY_SPILL = 24;   // 본문 침범 허용치(≈텍스트 한 줄) — CSS의 제목 2줄 처리로 생기는 소량 침범은 통과, 그 이상만 검출.
  const vis = el => el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
  const heads = [title, sub].filter(el => vis(el)).map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(x => !(x.r.width < 1 && x.r.height < 1));
  const sr = stage.getBoundingClientRect();
  const beyond = r => Math.max(0, sr.left - r.left) + Math.max(0, r.right - sr.right)
    + Math.max(0, sr.top - r.top) + Math.max(0, r.bottom - sr.bottom);
  for (const { r } of heads) if (beyond(r) > TH) return true;      // ② #stage 밖 초과
  if (heads.length === 2) {                                        // ① 제목·부연 서로 겹침
    const [a, b] = heads.map(x => x.r);
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > TH && oy > TH) return true;
  }
  if (body) {                                                      // ③ 본문 과침범(헤드 최하단이 본문 상단보다 한 줄 이상 아래)
    const bt = body.getBoundingClientRect().top;
    for (const { r } of heads) if (r.bottom - bt > BODY_SPILL) return true;
  }
  return false;
}

// 넘침 완화 사다리(첫 주입 직후만) — ①descAmt 1 감소 재렌더 ②여전히 넘치면 2순위 변주로 1회 교체
//   ③그래도면 'overflow-unresolved' + 스트립 ⚠. renderState는 완화 후 상태로 저장(호출부).
function mitigateOverflow(pageId, spec, pres, design, rz, reason) {
  if (!checkOverflow()) return;
  reason.push('overflow-detected');
  // ① 밀도 완화: descAmt 1 감소(undo 오염 없이 직접 mutation+notify).
  const cur = +S.descAmt || 2;
  const next = clamp(cur - 1, 1, 3);
  if (next < cur) { S.descAmt = next; notify(); reason.push(`overflow-relax:descAmt=${next}`); }
  if (!checkOverflow()) { reason.push('overflow-resolved-by-density'); return; }
  // ② 2순위 변주 교체(내용 재생성 없음 — 첫 주입이라 편집 없음).
  const cands = buildCandidates(spec, pres, rz);
  const alt = cands[1];
  if (alt) {
    const r2 = [];
    const rz2 = resolveZone(spec, pres, r2, { cat: alt.cat, variant: alt.variant });
    if (rz2) { applySingle(rz2, spec, design, r2); reason.push(`overflow-swap:${alt.cat}/${alt.variant}`); }
  }
  if (checkOverflow()) { reason.push('overflow-unresolved'); deckCtx.overflowIds.add(pageId); }
  else reason.push('overflow-resolved-by-variant');
}

// 직전 ready 장(현 장의 order상 바로 앞)의 (cat,variant) — renderState에서만 읽는다(아직 안 연 장은 무시).
function prevReadyState(pageId) {
  const ids = readyPageIds(deckCtx.deck);
  const idx = ids.indexOf(pageId);
  if (idx <= 0) return null;
  const rs = deckCtx.deck.pages[ids[idx - 1]] && deckCtx.deck.pages[ids[idx - 1]].renderState;
  return rs && rs.s ? { cat: rs.s.cat, variant: rs.s.variant } : null;
}

// 덱 변주 연속 회피 — 직전 장과 같은 cat이고 pickVariant 결과가 직전과 같은 variant면 다음 후보 변주로 교체.
//   같은 cat 자체는 허용(기획 게이트가 이미 2연속 제한). 교체 대상은 buildCandidates(같은 cat 적격 변주 우선).
function dedupeVariant(pageId, spec, pres, rz, reason) {
  const prev = prevReadyState(pageId);
  if (!prev || prev.cat !== rz.cat || prev.variant !== rz.variant) return rz;
  const cands = buildCandidates(spec, pres, rz);
  const alt = cands.find(c => c.cat === rz.cat && c.variant !== rz.variant)
    || cands.find(c => `${c.cat}/${c.variant}` !== `${rz.cat}/${rz.variant}`);
  if (!alt) { reason.push('dedupe-variant:no-alt'); return rz; }
  const r2 = [];
  const rz2 = resolveZone(spec, pres, r2, { cat: alt.cat, variant: alt.variant });
  if (!rz2) { reason.push('dedupe-variant:resolve-fail'); return rz; }
  reason.push(`dedupe-variant:${rz.variant}->${rz2.variant}`);
  return rz2;
}

// 장 첫 주입(renderState 없음) — spec 기반. 분할이면 injectSplit(deck 모드), 단일이면 변주 선택+연속 회피+넘침 완화.
function firstInjectDeckPage(pageId, reason) {
  const deck = deckCtx.deck;
  const spec = deck.pages[pageId].spec;
  if (!spec || typeof spec !== 'object') { console.warn(`[ai-adapter] ${pageId} spec 없음 — 주입 안 함`); return; }
  const design = deck.design && typeof deck.design === 'object' ? deck.design : null;
  const pres = spec.presentation && typeof spec.presentation === 'object' ? spec.presentation : null;

  if (spec.split === 'lr' || spec.split === 'tb') {
    if (!injectSplit(spec, design, pres, reason, { deck: true })) console.warn(`[ai-adapter] ${pageId} 분할 주입 실패`);
    return;
  }
  let rz = resolveZone(spec, pres, reason);
  if (!rz) { console.warn(`[ai-adapter] ${pageId} spec.items 없음 — 주입 안 함`); return; }
  rz = dedupeVariant(pageId, spec, pres, rz, reason);
  applySingle(rz, spec, design, reason);
  mitigateOverflow(pageId, spec, pres, design, rz, reason);
  // 헤드 넘침(제목 3줄+ 등)은 CSS로 못 막는 과넘침만 검출 — 완화 없이 ⚠ 표시(사용자 몫).
  if (checkHeadOverflow()) { reason.push('head-overflow'); deckCtx.overflowIds.add(pageId); }
}

// 장 열기 — 진실원본: renderState 있으면 복원(spec 재주입 안 함), 없으면 첫 주입 후 renderState 첫 저장.
//   전환 직전 현재 장 renderState를 명시적으로 flush(디바운스 대기분 유실 방지).
function openDeckPage(pageId, opts = {}) {
  const deck = deckCtx.deck;
  const page = deck.pages[pageId];
  if (!page) { console.warn(`[ai-adapter] 없는 장 ${pageId}`); return; }
  if (deckCtx.currentPageId && deckCtx.currentPageId !== pageId) saveRenderState(deckCtx.currentPageId);

  deckCtx.currentPageId = pageId;
  deck.lastPageId = pageId;                 // 어댑터 소유 필드(마지막 열람 장)
  const reason = [];

  if (page.renderState && page.renderState.s) {
    applyDeckSnapshot(page.renderState.s);
    injectHeadOverride(page.renderState.head || {});
    if (page.renderState.overflow) deckCtx.overflowIds.add(pageId);
    reason.push('deck:restore');
  } else {
    firstInjectDeckPage(pageId, reason);
    saveRenderState(pageId);                // 주입 직후 renderState 첫 저장
  }

  persistDeckNow();                         // 장 전환은 저빈도 사용자 조작 → 즉시 저장(디바운스는 고빈도 S-변경 subscribe 몫)
  renderDeckStrip();
  console.info('[ai-adapter] deck open', { pageId, restored: !!(page.renderState && page.renderState.s), cat: S.cat, variant: S.variant });
  console.info('[ai-adapter] reason:', reason.join(' | '));
}

// 12자 헤드 스니펫(줄바꿈·공백 축약).
function headSnippet(deck, id) {
  const p = deck.pages[id];
  const head = (p.renderState && p.renderState.head && p.renderState.head.title)
    || (p.spec && p.spec.headMessage) || '';
  const s = String(head).replace(/\s+/g, ' ').trim();
  return s.length > 12 ? s.slice(0, 12) + '…' : s;
}

// blob → 파일 저장(어댑터 전용 앵커 — export.js saveBlob은 파일명 하드코딩이라 재사용 불가·export.js 수정 금지 규칙).
function saveDeckBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// 다운로드 파일명 베이스 — 주제 앞 12자(파일명 금지문자 제거·공백 축약) + '_도식덱'. 주제 없으면 '도식_도식덱'.
function deckFileBase(deck) {
  const topic = (deck.brief && deck.brief.topic) || '';
  const s = String(topic).replace(/[\\/:*?"<>|\n\r\t]/g, '').replace(/\s+/g, ' ').trim();
  return (s.slice(0, 12) || '도식') + '_도식덱';
}

// [PPT 전체] — 덱 전 ready 장을 한 PPTX로 내보낸다. renderState 없는 장은 openDeckPage로 실제 열어 만든 뒤 쓴다
//   (첫 주입 경로가 넘침 완화까지 수행 → 품질 보증 겸함). 종료 후 원래 보던 장 복원. 실패 장은 스트립 안내로.
async function downloadDeckPptx() {
  if (!deckCtx || deckCtx.exportBusy) return;
  if (!(window.__SH && typeof window.__SH.buildDeckPptx === 'function' && window.PptxGenJS)) {
    console.warn('[ai-adapter] buildDeckPptx/PptxGenJS 미로드 — 덱 export 불가');
    deckCtx.exportNote = 'PPT 엔진 로드 실패'; renderDeckStrip(); return;
  }
  const deck = deckCtx.deck;
  const ids = readyPageIds(deck);
  if (!ids.length) return;

  const origPageId = deckCtx.currentPageId;
  deckCtx.exportBusy = true;
  deckCtx.exportNote = null;
  clearTimeout(deckAutosaveTimer);            // 진행 중 pending autosave 무력화(exportBusy 가드와 이중 안전)
  saveRenderState(origPageId);                // 현재 장 편집분 flush(디바운스 대기분 유실 방지)
  persistDeckNow();

  try {
    // ① 전 ready 장이 renderState를 갖도록 보장 — 없으면 실제로 열어 첫 주입(넘침 완화 포함) 수행.
    for (let i = 0; i < ids.length; i++) {
      deckCtx.exportLabel = `장 준비 ${i + 1}/${ids.length}`;
      const id = ids[i];
      const page = deck.pages[id];
      if (!(page.renderState && page.renderState.s)) {
        openDeckPage(id);                     // 내부에서 첫 주입 + renderState 첫 저장 + 스트립 재렌더(라벨 반영)
        await new Promise(r => setTimeout(r, 0));   // 렌더 반영 양보
      } else {
        renderDeckStrip();                    // 진행 라벨만 갱신
      }
    }
    // ② 원래 보던 장 복원(renderState 있으므로 스냅샷 복원 — 재주입 아님).
    if (origPageId && deckCtx.currentPageId !== origPageId) openDeckPage(origPageId);

    // ③ 전 장 스냅샷으로 단일 PPTX emit. buildDeckPptx가 emit 후 S를 현재(원래 장)로 복원한다.
    deckCtx.exportLabel = 'PPT 생성 중…';
    renderDeckStrip();
    await new Promise(r => setTimeout(r, 0));
    const states = ids.map(id => {
      const rs = deck.pages[id].renderState;
      return { state: rs.s, head: rs.head };
    });
    const result = await window.__SH.buildDeckPptx(states);
    saveDeckBlob(result.blob, `${deckFileBase(deck)}.pptx`);
    const k = Array.isArray(result.failed) ? result.failed.length : 0;
    deckCtx.exportNote = k > 0 ? `실패 ${k}장 제외됨` : null;
    console.info('[ai-adapter] deck pptx', { emitted: result.emitted, failed: k, slides: ids.length });
  } catch (e) {
    console.error('[ai-adapter] 덱 PPT export 실패', e);
    deckCtx.exportNote = 'PPT 생성 실패';
  } finally {
    deckCtx.exportBusy = false;
    deckCtx.exportLabel = null;
    renderDeckStrip();
  }
}

// 페이지 스트립(로컬 전용) — 하단 고정 바: [◀][장 점프 select][▶][PPT 전체] + 생성중/실패 카운트 + 안내 + [보드로]. textContent만.
//   변형 후보 바와 공존: 겹치면 후보 바를 스트립 위로 밀어 올린다.
function renderDeckStrip() {
  const deck = deckCtx.deck;
  const ids = readyPageIds(deck);
  let bar = document.getElementById('aiDeckStrip');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'aiDeckStrip';
    bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:71;'
      + 'display:flex;align-items:center;gap:8px;max-width:min(920px,96vw);flex-wrap:wrap;justify-content:center;'
      + 'background:#111827;color:#fff;border-radius:12px;padding:8px 12px;box-shadow:0 8px 28px rgba(15,23,42,.28);'
      + 'font-size:13px;line-height:1.3';
    document.body.appendChild(bar);
  }
  bar.textContent = '';
  const curIdx = ids.indexOf(deckCtx.currentPageId);
  const total = ids.length;

  const btnCss = 'border:0;border-radius:8px;padding:6px 11px;cursor:pointer;font-size:13px;background:rgba(255,255,255,.14);color:#fff;font-weight:600';
  const mkNav = (label, targetIdx, enabled) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.style.cssText = btnCss;
    if (!enabled) { b.disabled = true; b.style.opacity = '.4'; b.style.cursor = 'default'; }
    else b.addEventListener('click', () => openDeckPage(ids[targetIdx]));
    return b;
  };
  bar.appendChild(mkNav('◀ 이전', curIdx - 1, curIdx > 0));

  const sel = document.createElement('select');
  sel.style.cssText = 'border:0;border-radius:8px;padding:6px 8px;font-size:12.5px;max-width:340px;'
    + 'background:#fff;color:#111827;font-weight:600;cursor:pointer';
  ids.forEach((id, i) => {
    const o = document.createElement('option');
    o.value = id;
    const warn = (deck.pages[id].renderState && deck.pages[id].renderState.overflow) || deckCtx.overflowIds.has(id) ? ' ⚠' : '';
    o.textContent = `${id} ${i + 1}/${total} ${headSnippet(deck, id)}${warn}`;
    if (id === deckCtx.currentPageId) o.selected = true;
    sel.appendChild(o);
  });
  sel.addEventListener('change', () => openDeckPage(sel.value));
  bar.appendChild(sel);

  bar.appendChild(mkNav('다음 ▶', curIdx + 1, curIdx >= 0 && curIdx < total - 1));

  // [PPT 전체] — ready 1장부터 활성(덱 모드 자체가 로컬 가드). export 중이면 진행 라벨·비활성.
  if (total >= 1) {
    const pbtn = document.createElement('button');
    pbtn.type = 'button';
    pbtn.style.cssText = 'border:0;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:13px;'
      + 'background:#22c55e;color:#052e16;font-weight:700;white-space:nowrap';
    if (deckCtx.exportLabel) {
      pbtn.textContent = deckCtx.exportLabel;
      pbtn.disabled = true; pbtn.style.opacity = '.7'; pbtn.style.cursor = 'default';
    } else {
      pbtn.textContent = 'PPT 전체';
      pbtn.addEventListener('click', () => downloadDeckPptx());
    }
    bar.appendChild(pbtn);
  }

  // 생성 중·실패 카운트(ready 아닌 장, excluded 제외). status==='error'=실패, 나머지=생성 중.
  const ex = new Set(deck.excluded || []);
  let gen = 0, fail = 0;
  for (const id of deck.order) {
    if (ex.has(id)) continue;
    const st = deck.pages[id] && deck.pages[id].status;
    if (st === 'ready') continue;
    if (st === 'error' || st === 'failed') fail++; else gen++;
  }
  if (gen || fail) {
    const c = document.createElement('span');
    c.style.cssText = 'font-size:12px;opacity:.78;padding:0 4px';
    c.textContent = `생성 중 ${gen} · 실패 ${fail}`;
    bar.appendChild(c);
  }

  // 덱 export 결과 안내(실패 장 제외/엔진 오류 등) — alert 대신 스트립 인라인.
  if (deckCtx.exportNote) {
    const n = document.createElement('span');
    n.style.cssText = 'font-size:12px;color:#fca5a5;font-weight:600;padding:0 4px';
    n.textContent = deckCtx.exportNote;
    bar.appendChild(n);
  }

  const a = document.createElement('a');
  a.href = '/ai/app/index.html';
  a.textContent = '보드로';
  a.style.cssText = 'color:#fff;text-decoration:underline;font-size:12.5px;opacity:.85;padding:0 4px';
  bar.appendChild(a);

  // 변형 후보 바와 겹치면 후보 바를 스트립 위로.
  const cand = document.getElementById('aiCandidateBar');
  if (cand) cand.style.bottom = '76px';
}

// 덱 모드 진입. sh:ai:deck 읽고 첫(또는 마지막 열람) ready 장을 연다. S 변경 구독(디바운스 600ms) 등록.
function initDeckMode() {
  const deck = readDeck();
  if (!deck) return;                        // 부재/불량 → 평소 부팅
  deckCtx = { deck, currentPageId: null, overflowIds: new Set(), exportBusy: false, exportLabel: null, exportNote: null };
  const ids = readyPageIds(deck);
  if (!ids.length) { console.warn('[ai-adapter] ready 장 0 — 스트립만 표시'); renderDeckStrip(); registerDeckAutosave(); return; }
  const startId = deck.lastPageId && ids.includes(deck.lastPageId) ? deck.lastPageId : ids[0];
  openDeckPage(startId, { initial: true });
  registerDeckAutosave();
}

// 현재 장 renderState 자동 갱신 — S 변경(notify) 구독, 디바운스 600ms. 어댑터 소유 필드만 만진다.
//   덱 모드에서만 등록(단일/평시 부팅 경로엔 리스너 추가 없음).
function registerDeckAutosave() {
  subscribe(() => {
    if (!deckCtx || !deckCtx.currentPageId) return;
    if (deckCtx.exportBusy) return;          // 덱 PPT export 중 S 스냅샷 스왑이 현재 장 renderState를 오염시키지 않게
    clearTimeout(deckAutosaveTimer);
    deckAutosaveTimer = setTimeout(() => {
      saveRenderState(deckCtx.currentPageId);
      persistDeckNow();
    }, 600);
  });
}

// main.js 훅(initMulti 이후, 첫 renderAll 이전). 성공 시 S/S.user 주입 + resetFormat 재렌더 + 배너.
// 공개 배포에서도 동작한다(2026-07-23 사용자 확정): 버튼·보드·주입은 비용 0(API 없음 = 샘플 체험 모드).
//   실키 호출은 로컬 server.mjs에만 존재 — 배포판은 /api/ai 부재(404)라 보드가 자동으로 샘플 폴백.
//   IS_LOCAL_HOST는 향후 로컬 한정 기능용으로 상수만 유지.
export function initAiAdapter() {
  showBoardLink();                                              // 도식 화면 우하단 AI 기획 진입 버튼 — 항상 노출
  const params = new URLSearchParams(location.search);
  if (params.get('aiDeck')) { initDeckMode(); return; }         // R2 덱 모드 — 단일 aiPage 경로 미진입
  const pageId = params.get('aiPage');
  if (!pageId) return;                                          // AI 진입 아님 → 평소 부팅
  const box = readBridge(pageId);
  if (!box) return;

  const spec = box.spec;
  const design = box.v === 2 && box.design && typeof box.design === 'object' ? box.design : null;
  const pres = spec.presentation && typeof spec.presentation === 'object' ? spec.presentation : null;
  const reason = [];

  // C: 분할 스펙이면 두 구역으로 주입. 성공 시 종료(단일 경로 미진입).
  if (spec.split === 'lr' || spec.split === 'tb') {
    if (injectSplit(spec, design, pres, reason)) return;
    console.warn('[ai-adapter] 분할 주입 실패 — 주입 안 함');
    return;
  }

  // 단일(v1/none) 경로 — 기존 동작 그대로. design은 있으면 병합, 없으면 no-op(회귀 0).
  const rz = resolveZone(spec, pres, reason);
  if (!rz) { console.warn('[ai-adapter] spec.items 없음 — 주입 안 함'); return; }

  applySingle(rz, spec, design, reason);                       // S.user + 서식 patch + 재렌더 + 제목 주입
  if (checkHeadOverflow()) reason.push('head-overflow');       // 헤드 과넘침 검출 전용(완화 없음 — CSS 1차 방어·수정은 사용자)
  markConsumed();
  showHeadBanner(spec);
  console.info('[ai-adapter]', { cat: rz.cat, variant: rz.variant, count: rz.count, reason, fallbackUsed: rz.fallbackUsed });
  console.info('[ai-adapter] reason:', reason.join(' | '));     // reason 전체를 문자열로도 남김(스모크·디버그 가독)

  // 변형 후보 선택 바 — 같은 내용을 다른 형태·프리셋으로 즉시 갈아끼운다(LLM 재호출 없음, 후보 ≥2일 때만).
  const cands = buildCandidates(spec, pres, rz);
  if (cands.length >= 2) showCandidateBar(spec, design, pres, cands, 0);
}
