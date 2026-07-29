// layouts/table.js — 표(table) 대분류 draw. 순수 텍스트표 3종만: clean/zebra/emph.
//   ★ 사용자 지시(2026-06-17 재설계, 2026-07-01 도형표 전량 삭제): 표 안은 "순수 텍스트"(머리글에
//     보조설명·도형 없음). card() 미사용 — 표는 그래프 막대처럼 card가 아닌 골격(텍스트 격자).
//     세로 괘선 없음 / 표 좌우 외곽선 없음 / 맨 아래 테두리만 포인트색 1.5pt / 행 사이 옅은 가로선.
//   도형 계열(basic/check/harvey/badge/price/matrixtbl)은 표 본질(텍스트 분류·값)에 안 맞아 폐기
//     (design-corrections #1). 필요 시 git 이력에서 복구. native PPT export는 export.js emitTable.
//   attrN/attrLabel/cellVal은 chartdata.tableModel이 화면과 같은 값을 쓰도록 export(단일 소스).
import { S } from '../state.js';
import { tint } from '../colors.js';
import { areaPx, bodyBox } from '../layout-core.js';
import { desc, keyword, photoOverride } from '../content.js';
import { ink } from '../tokens.js';

// 속성 열 수 — panelOpts seg는 문자열을 넣으므로 숫자로 캐스팅 + 2~5 클램프.
export function attrN() {
  return Math.max(2, Math.min(5, +S.attrCount || 3));
}

// ── 셀 블록선택·병합·배경 (D3-1) ──────────────────────────────────────────
// 좌표계: 데이터 행 r=0..count-1(헤더 제외) × 열 c=0..attrN. c=0=항목명 열, c=1..attrN=값 열.
// 상태 단일 통로: S.user['tblMerges']=JSON([{r0,c0,r1,c1}]) / S.user['tblbg:r:c']=hex.
//   범위 밖(형태 전환·count/attrN 변경으로 셀이 사라짐) 병합은 렌더 시 자동 무시(에러 없음).

// 표 격자 크기(선택·메뉴 기하가 참조). cols는 항목명 열 포함.
export function tblDims() { return { rows: S.count, cols: attrN() + 1 }; }

// tblMerges 파싱 — 손상/구버전 문자열은 빈 배열로 안전 폴백.
export function parseMerges() {
  const raw = S.user['tblMerges'];
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(m => m && Number.isFinite(m.r0) && Number.isFinite(m.c0)
      && Number.isFinite(m.r1) && Number.isFinite(m.c1)) : [];
  } catch { return []; }
}

// 현재 격자 크기에 유효한 병합만(정규화: r0≤r1,c0≤c1, 격자 안, 1칸 초과). 렌더·병합해제 판정 공용.
export function activeMerges() {
  const { rows, cols } = tblDims();
  const out = [];
  for (const m of parseMerges()) {
    const r0 = Math.min(m.r0, m.r1), r1 = Math.max(m.r0, m.r1);
    const c0 = Math.min(m.c0, m.c1), c1 = Math.max(m.c0, m.c1);
    if (r0 < 0 || c0 < 0 || r1 >= rows || c1 >= cols) continue;   // 범위 밖 → 무시
    if (r0 === r1 && c0 === c1) continue;                          // 1칸은 병합 아님
    out.push({ r0, c0, r1, c1 });
  }
  return out;
}

// 셀(r,c)이 어떤 병합에 속하는지: 'anchor'(좌상단·span 방출) | 'covered'(생략) | null.
function mergeRole(merges, r, c) {
  for (const m of merges) {
    if (r < m.r0 || r > m.r1 || c < m.c0 || c > m.c1) continue;
    return { role: (r === m.r0 && c === m.c0) ? 'anchor' : 'covered', m };
  }
  return { role: null, m: null };
}

// 셀 배경 오버라이드(tblbg:r:c) — 없으면 null.
function cellBg(r, c) {
  const v = S.user[`tblbg:${r}:${c}`];
  return (typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v)) ? v : null;
}

function isNumericLike(v) {
  const s = String(v ?? '').trim();
  if (!s) return false;
  return /^[-+]?[\d,.]+(?:\.\d+)?\s*(?:%|배|억|조|원|명|건|개|M|B|K)?$/i.test(s);
}

function tableTone(a, mode = 'accent') {
  return {
    headBg: mode === 'gray' ? '#2f3542' : a,
    headInk: '#fff',
    rowBg: mode === 'gray' ? '#f3f5f7' : tint(a, 0.9),
    rowBgAlt: mode === 'gray' ? '#eef1f4' : tint(a, 0.94),
    cellAlt: mode === 'gray' ? '#fafbfc' : tint(a, 0.975),
    line: mode === 'gray' ? '#d8dde3' : tint(a, 0.76),
    strongLine: mode === 'gray' ? '#9aa3ad' : tint(a, 0.38),
    valInk: '#1f2933',
  };
}

// anchor 셀의 grid span — { attr, css } 반환. attr=data-merge 마커, css=style 안에 넣을 span 선언.
//   좌상단(anchor)만 span을 방출하고 covered 셀은 아예 생략 → grid 자동배치가 흐름을 채운다.
function mergeSpan(roleObj) {
  if (!roleObj || roleObj.role !== 'anchor') return { attr: '', css: '' };
  const m = roleObj.m;
  const rs = m.r1 - m.r0 + 1, cs = m.c1 - m.c0 + 1;
  return { attr: ' data-merge="1"', css: `grid-column:span ${cs};grid-row:span ${rs};` };
}

// 병합 라벨(tblMerge) — n행을 g그룹으로 연속 분할. mergeGroups='auto'면 3~4행/그룹 목표로 자동.
// 반환: 길이 n의 배열, 각 원소는 그 행이 속한 그룹의 [시작행, 그룹크기]. 첫 행이 라벨 셀(span) 소유.
function mergeSpans(n) {
  const raw = S.mergeGroups;
  let g;
  if (raw === '2' || raw === '3') g = Math.min(+raw, n);
  else g = Math.max(2, Math.min(Math.round(n / 3) || 2, n));   // auto: 그룹당 ~3행
  g = Math.max(1, Math.min(g, n));
  // n을 g그룹으로 최대한 균등 분배(앞 그룹부터 +1). 예: n=7,g=3 → 3,2,2.
  const base = Math.floor(n / g), extra = n % g;
  const sizes = Array.from({ length: g }, (_, k) => base + (k < extra ? 1 : 0));
  const spanOf = new Array(n).fill(null);
  let r = 0;
  for (const sz of sizes) { spanOf[r] = { start: r, size: sz }; r += sz; }
  return spanOf;
}

// 그룹 라벨(결정적). num:grp:k 오버라이드 흡수 — 인라인 편집·tableModel 공용.
const GRP_LABELS = ['그룹 A', '그룹 B', '그룹 C', '그룹 D'];
export function grpLabel(k) {
  const raw = S.user[`num:grp:${k}`];
  return raw !== undefined ? String(raw) : GRP_LABELS[k % GRP_LABELS.length];
}

// 속성 헤더 라벨(결정적). 표 빈출 컬럼명. 사용자 오버라이드(num:attr:j) 흡수 — 화면·tableModel 공용.
const ATTR_LABELS = ['속도', '비용', '보안', '확장성', '지원'];
export function attrLabel(j) {
  const raw = S.user[`num:attr:${j}`];
  return raw !== undefined ? String(raw) : ATTR_LABELS[j % ATTR_LABELS.length];
}

// 행 i × 열 j 결정적 셀값(0~100). 시드 분산 — 행·열마다 다르되 재현 가능.
const CELL_SEED = [72, 58, 64, 45, 51, 38, 30, 22];
function baseCellVal(i, j) {
  const v = CELL_SEED[(i * 3 + j * 5) % CELL_SEED.length];
  return Math.max(8, Math.min(99, v + ((i + j) % 3) * 6 - 6));
}
// 사용자 오버라이드(개선계획 2-B1, num:cell:i:j) 흡수 — 문자열 그대로, 없으면 더미 기본값.
// chartdata.js가 이미 layouts/table.js를 import 중이라, 여기서 chartdata를 역참조하면 순환이
// 생긴다 → 오버라이드 인식을 cellVal 자체에 둬서 순환을 피한다(chartdata.dataCell은 얇은 재export).
export function cellVal(i, j) {
  const key = `num:cell:${i}:${j}`;
  const raw = S.user[key];
  return raw !== undefined ? raw : baseCellVal(i, j);
}

// ── 텍스트표 공통 빌더 ── 순수 텍스트·도형 없음·세로선 없음·하단 포인트선.
//   게이트: 항목명 셀만 data-node+.kw(폰트편차·겹침·잘림 검사 대상). 값/머리글은 텍스트 골격.
function txtTable({ zebra = false, emph = false }) {
  const a = S.accent, n = S.count, an = attrN();
  const cols = `1.6fr repeat(${an}, minmax(0, 1fr))`;
  const tone = tableTone(a, zebra ? 'gray' : 'accent');
  const hi = emph ? Math.min(an - 1, 1) : -1;   // 강조 속성열(추천)
  // 좁은 구역(멀티도식, 폭<300): 열 폭이 좁아 항목명(nowrap)이 실잘림 → 패딩·폰트를 폭 비례로
  //   조이고, 항목명은 nowrap 대신 keep-all 줄바꿈 허용(말줄임 금지 원칙). 넓은 무대(≥300) 룩 불변.
  const narrow = areaPx().w < 300;
  const fzHead = narrow ? 12 : 13, fzCell = narrow ? 12 : 14;
  const padName = narrow ? '0 8px' : '0 14px', padVal = narrow ? '0 7px' : '0 12px';
  const padHeadName = narrow ? '8px 8px' : '8px 14px', padHeadVal = narrow ? '8px 6px' : '8px 10px';
  const kwWrap = narrow
    ? 'white-space:normal;word-break:keep-all;line-height:1.25;overflow:hidden'
    : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  // 헤더행 — 텍스트만(굵게), 하단 구분선. 강조열은 포인트색 텍스트.
  let body = `<div style="display:flex;align-items:center;justify-content:flex-start;padding:${padHeadName};border-bottom:2px solid ${tone.strongLine};background:${tone.headBg};font-weight:800;font-size:${fzHead}px;color:${tone.headInk};min-width:0;overflow:hidden">항목</div>`;
  for (let j = 0; j < an; j++) {
    const on = j === hi;
    body += `<div style="display:flex;align-items:center;justify-content:center;padding:${padHeadVal};border-bottom:2px solid ${tone.strongLine};background:${tone.headBg};font-weight:800;font-size:${fzHead}px;color:${tone.headInk};min-width:0;overflow:hidden"><span contenteditable="true" data-num="num:attr:${j}" style="outline:none;min-width:1em;display:inline-block">${attrLabel(j)}</span>${on ? `<span style="width:5px;height:5px;margin-left:6px;border-radius:50%;background:${tone.headInk};opacity:.85"></span>` : ''}</div>`;
  }
  // 데이터행 — 항목명(좌, data-node+kw) + 값(중앙). 맨 아래행만 포인트색 굵은선.
  const merges = activeMerges();
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const rbg = zebra && i % 2 === 1 ? tone.cellAlt : '#fff';
    const rowHeadBg = i % 2 === 1 ? tone.rowBgAlt : tone.rowBg;
    const bb = last ? `2px solid ${tone.strongLine}` : `1px solid ${tone.line}`;
    // 항목명 셀(c=0)
    const nameRole = mergeRole(merges, i, 0);
    if (nameRole.role !== 'covered') {
      const sp = mergeSpan(nameRole);
      const ubg = cellBg(i, 0);
      body += `<div data-node data-r="${i}" data-c="0"${sp.attr} style="${sp.css}display:flex;align-items:center;justify-content:flex-start;padding:${padName};background:${ubg || rowHeadBg};border-bottom:${bb};min-width:0;overflow:hidden">`
        + `<span class="kw" contenteditable="true" style="outline:none;font-weight:800;font-size:${fzCell}px;color:${ink.strong};${kwWrap}">${keyword(i, 1, 'table')}</span></div>`;
    }
    for (let j = 0; j < an; j++) {
      const c = j + 1;
      const role = mergeRole(merges, i, c);
      if (role.role === 'covered') continue;                  // 병합에 흡수된 셀은 생략
      const sp = mergeSpan(role);
      const on = j === hi;
      const ubg = cellBg(i, c);
      const v = cellVal(i, j);
      const numeric = isNumericLike(v);
      const cbg = ubg || (on ? tint(a, 0.9) : rbg);
      body += `<div data-r="${i}" data-c="${c}"${sp.attr} style="${sp.css}display:flex;align-items:center;justify-content:${numeric ? 'flex-end' : 'flex-start'};padding:${padVal};background:${cbg};border-bottom:${bb};min-width:0;overflow:hidden">`
        + `<span contenteditable="true" data-num="num:cell:${i}:${j}" style="font-weight:${on ? 800 : 600};font-size:${fzCell}px;color:${on ? tint(a, -0.42) : tone.valInk};outline:none;min-width:1em;display:inline-block;text-align:${numeric ? 'right' : 'left'}">${v}</span></div>`;
    }
  }
  return `<div style="${bodyBox()};display:grid;grid-template-columns:${cols};grid-template-rows:auto repeat(${n}, minmax(0, 1fr))">${body}</div>`;
}

function drawTblLabel() {
  const a = S.accent, n = Math.min(S.count, 6);
  const tone = tableTone(a, 'accent');
  const rows = [];
  for (let i = 0; i < n; i++) {
    const img = photoOverride(i);
    const media = img
      ? `<img src="${img}" style="width:100%;height:100%;object-fit:cover;display:block">`
      : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,${tint(a, 0.86)},${tint(a, 0.58)});color:${tint(a, -0.35)};font-size:22px;font-weight:900">${String(i + 1).padStart(2, '0')}</div>`;
    rows.push(`<div data-node style="display:grid;grid-template-columns:112px minmax(0,1.45fr) repeat(2,minmax(92px,.55fr));align-items:stretch;min-height:0;background:${i % 2 ? '#fff' : tint(a, 0.985)};border-bottom:${i === n - 1 ? `2px solid ${tone.strongLine}` : `1px solid ${tone.line}`};overflow:hidden">
      <div style="padding:10px 12px;display:flex;align-items:center;justify-content:center;min-width:0">
        <div class="cellmedia" style="width:88px;height:54px;border-radius:6px;overflow:hidden;background:${tint(a, 0.9)}">${media}</div>
      </div>
      <div style="padding:10px 14px;display:flex;flex-direction:column;justify-content:center;gap:5px;min-width:0;overflow:hidden">
        <div style="display:flex;align-items:center;gap:8px;min-width:0">
          <span style="flex:0 0 auto;border-radius:999px;background:${tint(a, 0.88)};border:1px solid ${tint(a, 0.58)};padding:3px 9px;font-size:11px;font-weight:800;color:${tint(a, -0.35)}">CASE ${i + 1}</span>
          <span class="kw" contenteditable="true" style="outline:none;min-width:0;font-size:14px;font-weight:850;color:${ink.strong};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${keyword(i, 1, 'table')}</span>
        </div>
        <div contenteditable="true" style="outline:none;font-size:12px;font-weight:500;color:#5b6470;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${desc(1, 'table', 42)}</div>
      </div>
      ${[0, 1].map(j => {
        const v = cellVal(i, j);
        const numeric = isNumericLike(v);
        return `<div style="padding:10px 14px;display:flex;align-items:center;justify-content:${numeric ? 'flex-end' : 'flex-start'};min-width:0;border-left:1px solid ${tint(a, 0.86)}">
          <span contenteditable="true" data-num="num:cell:${i}:${j}" style="outline:none;font-size:17px;font-weight:850;color:${j === 0 ? tint(a, -0.4) : tone.valInk};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:${numeric ? 'right' : 'left'}">${v}</span>
        </div>`;
      }).join('')}
    </div>`);
  }
  const head = `<div style="display:grid;grid-template-columns:112px minmax(0,1.45fr) repeat(2,minmax(92px,.55fr));background:${tone.headBg};color:${tone.headInk};border-bottom:2px solid ${tone.strongLine};font-weight:850;font-size:13px;overflow:hidden">
    <div style="padding:8px 14px">이미지</div>
    <div style="padding:8px 14px">라벨</div>
    <div style="padding:8px 14px;text-align:right"><span contenteditable="true" data-num="num:attr:0" style="outline:none">${attrLabel(0)}</span></div>
    <div style="padding:8px 14px;text-align:right"><span contenteditable="true" data-num="num:attr:1" style="outline:none">${attrLabel(1)}</span></div>
  </div>`;
  return `<div style="${bodyBox()};display:flex;flex-direction:column;min-height:0">${head}<div style="flex:1 1 0;display:flex;flex-direction:column;min-height:0">${rows.join('')}</div></div>`;
}

// ── 병합 라벨 매트릭스(tblMerge) ── 첫 열이 연속 동일 그룹 세로 병합(rowspan) + 우측 일반 값 셀.
//   순수 텍스트·도형 없음·세로선 없음·하단 포인트선. 병합 라벨 셀만 옅은 포인트 면(구분감).
//   게이트: 병합 라벨 셀 = data-node+.kw(1개, grid-row span). 값 셀은 텍스트 골격(num:cell).
//   겹침 무오탐: rowspan 기하는 인접 비겹침(메타 '병합셀무오탐' 검증) — 라벨 셀 우측에 값 셀 나란히.
function drawTblMerge() {
  const a = S.accent, n = S.count, an = attrN();
  const cols = `1.3fr repeat(${an}, minmax(0, 1fr))`;
  const lineC = tint(a, 0.72);
  const headBd = tint(a, 0.4);
  const headInk = '#000';           // 표 머리글(키워드역) 쌩검정 #000(2026-07-04)
  const valInk = tint(a, -0.2);
  const grpBg = tint(a, 0.9);           // 병합 라벨 셀 옅은 포인트 면
  const grpInk = '#000';                // 병합 라벨(키워드역) 쌩검정 #000(2026-07-04)
  const spans = mergeSpans(n);
  // 헤더행 — 첫 칸 '구분'(라벨열 머리글) + 속성 라벨. 하단 구분선.
  let body = `<div style="display:flex;align-items:center;justify-content:flex-start;padding:5px 14px 9px;border-bottom:2px solid ${headBd};font-weight:800;font-size:13px;color:${headInk};min-width:0;overflow:hidden">구분</div>`;
  for (let j = 0; j < an; j++) {
    body += `<div style="display:flex;align-items:center;justify-content:center;padding:5px 10px 9px;border-bottom:2px solid ${headBd};font-weight:800;font-size:13px;color:${headInk};min-width:0;overflow:hidden"><span contenteditable="true" data-num="num:attr:${j}" style="outline:none;min-width:1em;display:inline-block">${attrLabel(j)}</span></div>`;
  }
  // 데이터행 — 그룹 첫 행에만 병합 라벨 셀(span) 방출. 값 셀은 매 행. 마지막 행만 포인트 굵은선.
  //   그룹 라벨열(c=0)은 이미 구조적 rowspan → 사용자 병합 대상에서 제외(배경만 허용). 값 셀(c≥1)만 사용자 병합.
  const merges = activeMerges();
  let grpIdx = 0;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const bb = last ? `2px solid ${a}` : `1px solid ${lineC}`;
    const sp = spans[i];
    if (sp) {
      // 그룹 라벨: grid-row span으로 그룹 행수만큼 세로 병합. 그룹 마지막 행이 마지막 데이터행이면 포인트선.
      const grpLast = sp.start + sp.size === n;
      const gbb = grpLast ? `2px solid ${a}` : `1px solid ${lineC}`;
      const ubg = cellBg(i, 0);
      body += `<div data-node data-r="${i}" data-c="0" style="grid-row:span ${sp.size};display:flex;align-items:center;justify-content:flex-start;padding:0 14px;background:${ubg || grpBg};border-bottom:${gbb};min-width:0;overflow:hidden">`
        + `<span class="kw" contenteditable="true" data-num="num:grp:${grpIdx}" style="outline:none;font-weight:700;font-size:14px;color:${grpInk};line-height:1.25;overflow:hidden">${grpLabel(grpIdx)}</span></div>`;
      grpIdx++;
    }
    for (let j = 0; j < an; j++) {
      const c = j + 1;
      const role = mergeRole(merges, i, c);
      if (role.role === 'covered') continue;
      const msp = mergeSpan(role);
      const ubg = cellBg(i, c);
      body += `<div data-r="${i}" data-c="${c}"${msp.attr} style="${msp.css}display:flex;align-items:center;justify-content:center;padding:0 10px;background:${ubg || 'transparent'};border-bottom:${bb};min-width:0;overflow:hidden">`
        + `<span contenteditable="true" data-num="num:cell:${i}:${j}" style="font-weight:600;font-size:14px;color:${valInk};outline:none;min-width:1em;display:inline-block">${cellVal(i, j)}</span></div>`;
    }
  }
  return `<div style="${bodyBox()};display:grid;grid-template-columns:${cols};grid-template-rows:auto repeat(${n}, minmax(0, 1fr))">${body}</div>`;
}

// tb-clean: 정석 미니멀(머리글 굵은 텍스트 + 가로 구분선 + 하단 포인트선)
function drawTblClean() { return txtTable({}); }
// tb-zebra: 줄무늬(짝수행 옅은 면)로 행 가독 보강
function drawTblZebra() { return txtTable({ zebra: true }); }
// tb-emph: 추천 열 강조(포인트색 텍스트 + 옅은 세로 음영)
function drawTblEmph() { return txtTable({ emph: true }); }

export const layouts = {
  'tb-clean': drawTblClean,
  'tb-zebra': drawTblZebra,
  'tb-emph': drawTblEmph,
  'tb-merge': drawTblMerge,
  'tb-label': drawTblLabel,
};
