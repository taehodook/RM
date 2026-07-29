// exceldata.js — 엑셀 복붙(TSV)/파일(.csv/.xlsx) → 표·그래프 데이터 반영 (개선계획 2-B2)
// 그래프·표 대분류 전용(패널 syncVisibility가 노출 제어). 파싱 결과는 전부 기존 오버라이드
// 체계(S.user의 kw:i·num:*)로 흘린다 → undo·자동저장·PPT 네이티브 export가 그대로 따라온다.
// 의존성 0: .xlsx는 zip을 직접 읽고(중앙 디렉터리) 브라우저 내장 DecompressionStream으로 inflate.
import { S, set } from './state.js';

const EXCEL_GRID_KEY = '__excel:grid';
const EXCEL_MAP_KEY = '__excel:map';

function cloneGrid(grid) {
  return grid.map(r => [...r]);
}

function serializeGrid(grid) {
  return grid.map(r => r.map(c => String(c ?? '')).join('\t')).join('\n');
}

function writeExcelText(grid) {
  const ta = document.getElementById('excelText');
  if (ta) ta.value = serializeGrid(grid);
}

function rememberExcelGrid(user, grid, map) {
  user[EXCEL_GRID_KEY] = JSON.stringify(cloneGrid(grid));
  user[EXCEL_MAP_KEY] = JSON.stringify(map);
}

function readLinkedExcel() {
  try {
    const grid = JSON.parse(S.user[EXCEL_GRID_KEY] || 'null');
    const map = JSON.parse(S.user[EXCEL_MAP_KEY] || 'null');
    if (!Array.isArray(grid) || !map) return null;
    return { grid, map };
  } catch {
    return null;
  }
}

function ensureCell(grid, r, c) {
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0) return false;
  while (grid.length <= r) grid.push([]);
  while (grid[r].length <= c) grid[r].push('');
  return true;
}

export function syncLinkedExcelData(key, value) {
  const linked = readLinkedExcel();
  if (!linked) return false;
  const { grid, map } = linked;
  let target = null;

  if (map.cat === 'table') {
    let m = key.match(/^num:attr:(\d+)$/);
    if (m && Number.isInteger(map.headerRow)) target = { r: map.headerRow, c: +m[1] + 1 };
    m = key.match(/^num:cell:(\d+):(\d+)$/);
    if (!target && m) target = { r: map.bodyStart + +m[1], c: +m[2] + 1 };
  } else if (map.cat === 'graph') {
    const m = key.match(/^num:(val|ratio|trend):(\d+)$/);
    if (m && m[1] === map.kind && map.rows?.[+m[2]]) {
      const row = map.rows[+m[2]];
      target = { r: row.r, c: row.valCol };
    }
  }

  if (!target || !ensureCell(grid, target.r, target.c)) return false;
  grid[target.r][target.c] = value == null ? '' : String(value);
  S.user[EXCEL_GRID_KEY] = JSON.stringify(grid);
  writeExcelText(grid);
  return true;
}

// ── TSV/CSV 텍스트 → 2차원 문자열 그리드 ──
// CSV는 따옴표 규칙("a,b"·이중따옴표 이스케이프) 최소 지원. TSV(엑셀 복사 기본)는 따옴표 없음.
export function parseGrid(text, sep = '\t') {
  const rows = [];
  let row = [], cell = '', q = false;
  const pushCell = () => { row.push(cell); cell = ''; };
  const pushRow = () => { pushCell(); if (row.some(c => c.trim() !== '')) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"' && sep === ',' && cell === '') q = true;
    else if (ch === sep) pushCell();
    else if (ch === '\n') pushRow();
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) pushRow();
  return rows.map(r => r.map(c => c.trim()));
}

// ── .xlsx(zip) → 그리드. 첫 시트만. ──
const td = new TextDecoder();
async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
}
async function unzipEntries(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip 아님');
  const cnt = dv.getUint16(e + 10, true);
  let off = dv.getUint32(e + 16, true);
  const files = {};
  for (let i = 0; i < cnt; i++) {
    const method = dv.getUint16(off + 10, true);
    const csize = dv.getUint32(off + 20, true);
    const nameLen = dv.getUint16(off + 28, true), extraLen = dv.getUint16(off + 30, true), cmtLen = dv.getUint16(off + 32, true);
    const lho = dv.getUint32(off + 42, true);
    const name = td.decode(u8.subarray(off + 46, off + 46 + nameLen));
    const lN = dv.getUint16(lho + 26, true), lE = dv.getUint16(lho + 28, true);
    const raw = u8.subarray(lho + 30 + lN + lE, lho + 30 + lN + lE + csize);
    files[name] = { method, raw };
    off += 46 + nameLen + extraLen + cmtLen;
  }
  return files;
}
const xmlUnesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d));
const colIdx = (ref) => { let n = 0; for (const ch of ref) { if (ch >= 'A' && ch <= 'Z') n = n * 26 + ch.charCodeAt(0) - 64; else break; } return n - 1; };

export async function parseXlsx(buf) {
  const files = await unzipEntries(buf);
  const read = async (name) => {
    const f = files[name];
    if (!f) return null;
    return td.decode(f.method === 0 ? f.raw : await inflateRaw(f.raw));
  };
  // 공유 문자열 — <si> 안 <t> 전부 이어붙임(서식 런 분할 대응)
  const sstXml = await read('xl/sharedStrings.xml');
  const sst = sstXml ? [...sstXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m =>
    xmlUnesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''))) : [];
  // 첫 시트(xl/worksheets/sheet*.xml 중 번호 최소)
  const sheetName = Object.keys(files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0])[0];
  if (!sheetName) throw new Error('시트 없음');
  const xml = await read(sheetName);
  const grid = [];
  for (const rm of xml.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const ri = +rm[1] - 1;
    // 자기닫힘 빈 셀(<c r=".." s=".."/>)을 명시 분기 — 종전 (?:inner</c>)? 선택 그룹은
    // 빈 셀에서 "다음 셀"의 </c>까지 삼켜 옆 셀 값을 당겨오는 버그가 있었다(xlsx 실측 검출).
    for (const cm of rm[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ci = colIdx(cm[1]);
      const attrs = cm[2] || '', inner = cm[3] || '';
      let val = '';
      const v = inner.match(/<v>([\s\S]*?)<\/v>/);
      const it = inner.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/); // inlineStr
      if (/t="s"/.test(attrs) && v) val = sst[+v[1]] ?? '';
      else if (it) val = xmlUnesc(it[1]);
      else if (v) val = xmlUnesc(v[1]);
      if (val === '') continue;
      (grid[ri] = grid[ri] || [])[ci] = val;
    }
  }
  // 희소 배열 정리 + 빈 행 제거
  return grid.filter(r => r && r.some(c => c != null && String(c).trim() !== ''))
    .map(r => [...r].map(c => c == null ? '' : String(c).trim()));
}

// ── 그리드 → 상태 반영 ──
// 숫자 셀 판정은 "셀 전체" 엄격 매치만 인정한다. 종전 parseFloat 방식은 선두 숫자를 허용해
// ("1분기"→1) 라벨열을 값열로 오판하는 실측 버그가 있었다. 순수 숫자(콤마·소수점)+한정 단위만 숫자.
const NUM_RE = /^[-+]?[\d,]*\.?\d+\s*[%원억만]?$/;
const isNumCell = (s) => NUM_RE.test(String(s ?? '').trim());
const parseNum = (s) => {
  if (!isNumCell(s)) return null;
  const n = parseFloat(String(s).trim().replace(/[,%원억만\s]/g, ''));
  return Number.isFinite(n) ? n : null;
};

// 그래프: 값열 = 숫자(엄격) 비중 최대 열(동률이면 왼쪽) + 라벨열 = 그 외 첫 열. 헤더 행은 자동 스킵.
function applyGraph(grid) {
  const rows = grid.map((r, ri) => ({ r, ri })).filter(x => x.r.length);
  if (!rows.length) return { ok: false, msg: '데이터가 없습니다' };
  const cols = Math.max(...rows.map(x => x.r.length));
  let valCol = -1, best = 0, numCols = 0;
  for (let j = 0; j < cols; j++) {
    const cnt = rows.filter(x => isNumCell(x.r[j])).length;
    if (cnt > 0) numCols++;
    if (cnt > best) { best = cnt; valCol = j; }
  }
  if (valCol < 0 || best === 0) return { ok: false, msg: '숫자 열을 찾지 못했습니다' };
  const labCol = [...Array(cols).keys()].find(j => j !== valCol) ?? -1;
  const numRows = rows.filter(x => isNumCell(x.r[valCol]));
  const data = numRows.slice(0, 8);
  if (data.length < 1) return { ok: false, msg: '숫자 행이 없습니다' };
  const kind = S.variant === 'pie' ? 'ratio' : S.variant === 'line' ? 'trend' : 'val';
  const user = { ...S.user };
  data.forEach(({ r }, i) => {
    user[`num:${kind}:${i}`] = parseNum(r[valCol]);
    if (labCol >= 0 && r[labCol]) user[`kw:${i}`] = r[labCol];
  });
  rememberExcelGrid(user, grid, { cat: 'graph', kind, rows: data.map(x => ({ r: x.ri, valCol, labCol })) });
  writeExcelText(grid);
  set({ user, count: Math.max(1, Math.min(8, data.length)) });
  let msg = `그래프에 ${data.length}개 값 반영`;
  if (numCols > 1) msg += ' · 여러 숫자 열 — 첫 열 사용';
  if (numRows.length > 8) msg += ` · ${numRows.length}행 중 8행만 반영`;
  return { ok: true, msg };
}

// 표: 첫 행이 전부 숫자가 아니면 헤더(속성명), 첫 열=항목명, 나머지=셀. 열 2~5·행 최대 8.
function applyTable(grid) {
  if (!grid.length) return { ok: false, msg: '데이터가 없습니다' };
  const hasHeader = grid[0].slice(1).some(c => c !== '' && !isNumCell(c));
  const header = hasHeader ? grid[0] : null;
  const bodyAll = hasHeader ? grid.slice(1) : grid;
  const body = bodyAll.slice(0, 8);
  if (!body.length) return { ok: false, msg: '데이터 행이 없습니다' };
  const an = Math.max(2, Math.min(5, Math.max(...body.map(r => r.length)) - 1));
  const user = { ...S.user };
  if (header) for (let j = 0; j < an; j++) { if (header[j + 1]) user[`num:attr:${j}`] = header[j + 1]; }
  body.forEach((r, i) => {
    if (r[0]) user[`kw:${i}`] = r[0];
    for (let j = 0; j < an; j++) { const v = r[j + 1]; if (v !== undefined && v !== '') user[`num:cell:${i}:${j}`] = v; }
  });
  rememberExcelGrid(user, grid, { cat: 'table', headerRow: hasHeader ? 0 : null, bodyStart: hasHeader ? 1 : 0 });
  writeExcelText(grid);
  set({ user, count: Math.max(1, Math.min(8, body.length)), attrCount: String(an) });
  let msg = `표에 ${body.length}행 × ${an}열 반영`;
  if (bodyAll.length > 8) msg += ` · ${bodyAll.length}행 중 8행만 반영`;
  return { ok: true, msg };
}

// 진입점 — 현재 대분류에 맞춰 반영. 그래프·표 외에서는 패널이 섹션을 숨기지만 이중 방어.
export function applyGrid(grid) {
  if (S.cat === 'graph') return applyGraph(grid);
  if (S.cat === 'table') return applyTable(grid);
  return { ok: false, msg: '그래프·표에서만 사용할 수 있습니다' };
}

// 파일 → 그리드 (확장자로 분기)
export async function parseFile(file) {
  if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer());
  const text = await file.text();
  return parseGrid(text, /\.tsv$/i.test(file.name) ? '\t' : text.includes('\t') ? '\t' : ',');
}
