// insights.js — 6-3 숫자 So-What 자동화: 순수 계산 엔진
// AI 아님. 결정적 계산으로 "그래서 뭐?" 헤드라인 후보를 뽑는다.
// DOM/전역 의존 0 — 브라우저·Node 양쪽에서 import 가능.

// ── 포맷 헬퍼 ────────────────────────────────────────────────
// 정수는 정수로, 소수는 1자리로. 큰 수는 천단위 콤마.
function fmtNum(n) {
  if (!isFinite(n)) return String(n);
  const rounded = Math.abs(n % 1) < 1e-9 ? Math.round(n) : Math.round(n * 10) / 10;
  const isInt = Math.abs(rounded % 1) < 1e-9;
  if (isInt) return Math.round(rounded).toLocaleString('en-US');
  // 소수 1자리 — 정수부만 콤마
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const intPart = Math.floor(abs).toLocaleString('en-US');
  const dec = Math.round((abs - Math.floor(abs)) * 10);
  return `${sign}${intPart}.${dec}`;
}

// 퍼센트 반올림(정수 우선, 애매하면 1자리)
function fmtPct(n) {
  if (!isFinite(n)) return String(n);
  const r = Math.round(n * 10) / 10;
  if (Math.abs(r % 1) < 1e-9) return String(Math.round(r));
  return String(r);
}

// ── 단위 파싱 ────────────────────────────────────────────────
// "1,234억" / "56%" / "789 명" 같은 원문에서 단위 추출.
const UNIT_RE = /[0-9.,\s+\-]*([%가-힣a-zA-Z원$€£¥]+)?\s*$/;
function parseUnitFrom(values) {
  if (!Array.isArray(values)) return '';
  for (const v of values) {
    if (typeof v !== 'string') continue;
    const m = v.match(UNIT_RE);
    if (m && m[1]) return m[1].trim();
  }
  return '';
}

// ── 한국어 조사 처리 (받침 판정) ────────────────────────────
// 문자열 마지막 글자에 받침이 있으면 hasBatchim=true.
// 숫자/영문 꼬리는 발음 기준으로 근사. 불확실하면 병렬형 유지.
function lastHangul(str) {
  const s = String(str).trim();
  for (let i = s.length - 1; i >= 0; i--) {
    const code = s.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) return code;
    if (/[0-9]/.test(s[i])) return s[i]; // 숫자면 발음 규칙으로
    if (/[a-zA-Z]/.test(s[i])) return s[i].toUpperCase(); // 영문 → 알파벳 발음 규칙
  }
  return null;
}
// 알파벳 단독 발음의 받침 유무(한국어 표기 기준)
// 받침 있음: L(엘) M(엠) N(엔) R(알) 계열. 나머지 모음끝 발음은 없음.
const ALPHA_BATCHIM = { L: true, M: true, N: true, R: true };
// 숫자 마지막 자릿수 발음의 받침 유무: 0(영)받침,1(일)받침,2(이)없음,3(삼)받침,
// 4(사)없음,5(오)없음,6(육)받침,7(칠)받침,8(팔)받침,9(구)없음
const DIGIT_BATCHIM = { '0': true, '1': true, '2': false, '3': true, '4': false, '5': false, '6': true, '7': true, '8': true, '9': false };
function hasBatchim(str) {
  const h = lastHangul(str);
  if (h === null) return null; // 판정 불가
  if (typeof h === 'string') {
    if (/[0-9]/.test(h)) return DIGIT_BATCHIM[h];
    if (h in ALPHA_BATCHIM) return ALPHA_BATCHIM[h];
    return false; // A,B,C… 모음끝 발음 → 받침 없음
  }
  return (h - 0xac00) % 28 !== 0;
}
// 은/는, 이/가, 을/를, (으)로
function josa(str, withB, noB) {
  const b = hasBatchim(str);
  if (b === null) return `${str}${withB}(${noB})`; // 보류 → 병렬 표기
  return `${str}${b ? withB : noB}`;
}
function eneun(str) { return josa(str, '은', '는'); }
function iga(str) { return josa(str, '이', '가'); }
function euro(str) {
  const b = hasBatchim(str);
  // ㄹ받침은 '로'(예: 물로). 그 외 받침은 '으로'. 받침없음 '로'.
  if (b === null) return `${str}(으)로`;
  if (!b) return `${str}로`;
  const h = lastHangul(str);
  if (typeof h === 'number' && (h - 0xac00) % 28 === 8) return `${str}로`; // ㄹ받침
  if (h === 'L' || h === 'R') return `${str}로`; // 엘/알 = ㄹ받침
  return `${str}으로`;
}

function toNumber(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/[,\s]/g, '').replace(/[^0-9.\-]/g, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return NaN;
    return parseFloat(cleaned);
  }
  return NaN;
}

// ── 라벨 시계열 패턴 추론 ────────────────────────────────────
// 반환: null | { unit: '분기'|'개월'|'년'|'구간' }
function detectTimeSeries(labels) {
  if (!Array.isArray(labels) || labels.length < 2) return null;
  const strs = labels.map((l) => String(l));
  const has = (re) => strs.filter((s) => re(s)).length >= Math.ceil(strs.length / 2);

  // 분기: Q1, 1분기, 2024Q3, 3Q
  if (has((s) => /(\bQ\s*[1-4]\b)|[1-4]\s*분기|분기/i.test(s))) return { unit: '분기' };
  // 월: 1월, 12월, Jan, 2024-03, M1
  if (has((s) => /([1-9]|1[0-2])\s*월|\bM\s*[0-9]{1,2}\b|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}[-/]\d{1,2}/i.test(s))) return { unit: '개월' };
  // 연도: 2024, '24년, FY24, 24년
  if (has((s) => /(19|20)\d{2}\s*년?|\bFY\s*\d{2,4}\b|\d{2,4}\s*년/i.test(s))) return { unit: '년' };
  return null;
}

// ── 메인 ─────────────────────────────────────────────────────
export function analyze(input) {
  const empty = { insights: [], chartHint: null };
  if (!input || !Array.isArray(input.values)) return empty;

  const rawValues = input.values;
  const labels = (Array.isArray(input.labels) ? input.labels : []).map((l) => String(l));
  const values = rawValues.map(toNumber);
  const n = values.length;

  // 단위: 입력 unit 우선, 없으면 원문 파싱
  const unit = (input.unit != null && input.unit !== '') ? String(input.unit) : parseUnitFrom(rawValues);
  const u = unit || '';

  const label = (i) => (labels[i] != null && labels[i] !== '') ? labels[i] : `항목${i + 1}`;

  // 엣지: 길이 0
  if (n === 0) return empty;

  // 엣지: 길이 1 → single
  if (n === 1) {
    if (!isFinite(values[0])) return empty;
    return {
      insights: [{ text: `${label(0)} ${fmtNum(values[0])}${u}`, score: 1, kind: 'single' }],
      chartHint: chartHint(labels, values, input.kind),
    };
  }

  const ts = detectTimeSeries(labels);
  const finiteVals = values.filter((v) => isFinite(v));
  if (finiteVals.length === 0) return empty;

  const candidates = [];

  // 시계열/추이 데이터에서만 "순서"가 의미를 갖는다. 범주형(지역·제품 등)에서 첫칸↔끝칸 비교(delta)나
  // 연속 상승/하락(streak)은 라벨 순서가 임의라 헤드라인으로 부적절 → max/min/share/합계가 답.
  const ordered = !!ts || input.kind === 'line';

  // 1. 증감(delta): last vs first — 시계열/추이일 때만
  const first = values[0], last = values[n - 1];
  if (ordered && isFinite(first) && isFinite(last) && first !== 0) {
    const ratio = last / first - 1;
    if (isFinite(ratio)) {
      const pct = Math.abs(ratio) * 100;
      const sign = ratio >= 0 ? '+' : '-';
      candidates.push({
        kind: 'delta',
        text: `${label(n - 1)} ${fmtNum(last)}${u} — ${label(0)} 대비 ${sign}${fmtPct(pct)}%`,
        score: clamp01(pct / 100), // 100% 변화면 만점 근처
        raw: pct,
      });
    }
  }

  // 2. CAGR — 시계열 & 양수 시작/끝일 때만
  if (ts && isFinite(first) && isFinite(last) && first > 0 && last > 0 && n >= 3) {
    const cagr = Math.pow(last / first, 1 / (n - 1)) - 1;
    if (isFinite(cagr)) {
      const pct = cagr * 100;
      const dir = pct >= 0 ? '성장' : '감소';
      candidates.push({
        kind: 'cagr',
        text: `연평균 ${fmtPct(Math.abs(pct))}% ${dir}`,
        score: clamp01(Math.abs(pct) / 50) * 0.7, // 중간 가중
        raw: Math.abs(pct),
      });
    }
  }

  // 3. 최대(max) / 4. 최소(min)
  let maxI = -1, minI = -1;
  for (let i = 0; i < n; i++) {
    if (!isFinite(values[i])) continue;
    if (maxI < 0 || values[i] > values[maxI]) maxI = i;
    if (minI < 0 || values[i] < values[minI]) minI = i;
  }
  if (maxI >= 0) {
    candidates.push({
      kind: 'max',
      text: `${iga(label(maxI))} ${euro(fmtNum(values[maxI]) + u)} 최고`,
      score: 0.45,
      raw: values[maxI],
    });
  }
  if (minI >= 0 && minI !== maxI) {
    candidates.push({
      kind: 'min',
      text: `${iga(label(minI))} ${euro(fmtNum(values[minI]) + u)} 최저`,
      score: 0.4,
      raw: values[minI],
    });
  }

  // 5. 비중 1위(share) — pie / 합계~100 / 전부 양수
  const sum = finiteVals.reduce((a, b) => a + b, 0);
  const allPositive = finiteVals.every((v) => v > 0);
  const isShareCtx = input.kind === 'pie' || (allPositive && sum > 0 && Math.abs(sum - 100) <= 15 * (u === '%' ? 1 : 999) && u === '%')
    || (input.kind === 'pie');
  const shareEligible = input.kind === 'pie' || (allPositive && sum > 0 && u === '%' && Math.abs(sum - 100) <= 15) || (allPositive && sum > 0 && (input.kind === 'pie'));
  if ((input.kind === 'pie' || (allPositive && sum > 0)) && maxI >= 0) {
    const topShare = (values[maxI] / sum) * 100;
    // pie이거나 합이 100 근처일 때만 "비중"으로 말이 됨
    const shareMakesSense = input.kind === 'pie' || (u === '%' && Math.abs(sum - 100) <= 15) || Math.abs(sum - 100) <= 5;
    if (isFinite(topShare) && shareMakesSense) {
      const majority = topShare >= 50 ? '과반' : '최대';
      // 파이는 "비중 과반/최대"가 헤드라인감 → share를 1순위로. pie일 때만 가산(다른 kind 무영향).
      const pieBoost = input.kind === 'pie' ? 0.3 : 0;
      candidates.push({
        kind: 'share',
        text: `${label(maxI)} 비중 ${fmtPct(topShare)}%로 ${majority}`,
        score: clamp01(topShare / 100) + (topShare >= 50 ? 0.15 : 0) + pieBoost,
        raw: topShare,
      });
    }
  }

  // 6. 연속 추세(streak) — 최장 상승/하락 구간. 시계열/추이일 때만(범주형 순서는 임의).
  const streak = longestStreak(values);
  if (ordered && streak && streak.len >= 3) {
    const unitWord = ts ? ts.unit : '구간';
    const dir = streak.up ? '상승' : '하락';
    candidates.push({
      kind: 'streak',
      text: `${streak.len}${unitWord} 연속 ${dir}`,
      score: clamp01(streak.len / n) * 0.6 + 0.1,
      raw: streak.len,
    });
  }

  // 7. 합계·평균(sum)
  if (isFinite(sum) && finiteVals.length > 0) {
    const avg = sum / finiteVals.length;
    candidates.push({
      kind: 'sum',
      text: `합계 ${fmtNum(sum)}${u} · 평균 ${fmtNum(avg)}${u}`,
      score: 0.15,
      raw: sum,
    });
  }

  // ── 선별: 스코어 내림차순, 같은 kind 중복 억제, 상위 3 ──
  candidates.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const picked = [];
  for (const c of candidates) {
    if (seen.has(c.kind)) continue;
    seen.add(c.kind);
    picked.push({ text: c.text, score: round3(c.score), kind: c.kind });
    if (picked.length >= 3) break;
  }

  return { insights: picked, chartHint: chartHint(labels, values, input.kind) };
}

// ── chartHint ────────────────────────────────────────────────
function chartHint(labels, values, kind) {
  if (kind === 'pie') return 'pie';
  if (kind === 'line') return 'line';
  const finite = values.filter((v) => isFinite(v));
  if (finite.length === 0) return null;
  if (detectTimeSeries(labels)) return 'line';
  const sum = finite.reduce((a, b) => a + b, 0);
  const allPositive = finite.length === values.length && finite.every((v) => v > 0);
  if (allPositive && sum >= 90 && sum <= 110) return 'pie';
  if (finite.length >= 2) return 'bar';
  return null;
}

// ── 유틸 ─────────────────────────────────────────────────────
function longestStreak(values) {
  let best = null;
  let runLen = 1, runUp = null;
  for (let i = 1; i < values.length; i++) {
    const a = values[i - 1], b = values[i];
    if (!isFinite(a) || !isFinite(b) || a === b) {
      runLen = 1; runUp = null; continue;
    }
    const up = b > a;
    if (runUp === up) {
      runLen++;
    } else {
      runUp = up; runLen = 2; // 두 점 = 1 변화 구간, 노드 2개
    }
    // len = 노드 수 (예: 3분기 연속 상승 = 4개 점? -> 여기선 변화방향 유지 노드 수)
    const nodeLen = runLen;
    if (!best || nodeLen > best.len) best = { len: nodeLen, up };
  }
  return best;
}

function clamp01(x) {
  if (!isFinite(x)) return 0;
  return Math.max(0, Math.min(1, x));
}
function round3(x) {
  return Math.round(x * 1000) / 1000;
}

// ── 표 격자 → analyze 위임 ──────────────────────────────────
export function analyzeTable(grid) {
  const empty = { insights: [], chartHint: null };
  if (!Array.isArray(grid) || grid.length === 0) return empty;

  // 헤더 유무 판단: 첫 행이 전부 비숫자면 헤더로 간주
  const firstRow = grid[0] || [];
  const firstRowNumeric = firstRow.slice(1).some((c) => isFinite(toNumber(c)));
  const bodyRows = firstRowNumeric ? grid : grid.slice(1);

  if (bodyRows.length === 0) return empty;

  const cols = Math.max(...bodyRows.map((r) => (Array.isArray(r) ? r.length : 0)));
  // 첫 숫자열 찾기 (열 1부터 — 열 0은 라벨로 가정)
  let valCol = -1;
  for (let c = 1; c < cols; c++) {
    const colVals = bodyRows.map((r) => toNumber(r[c]));
    if (colVals.some((v) => isFinite(v))) { valCol = c; break; }
  }
  if (valCol < 0) {
    // 첫 열 자체가 숫자열일 수도
    const col0 = bodyRows.map((r) => toNumber(r[0]));
    if (col0.some((v) => isFinite(v))) {
      return analyze({ labels: bodyRows.map((_, i) => `행${i + 1}`), values: col0 });
    }
    return empty;
  }

  const labels = bodyRows.map((r) => String(r[0]));
  const rawValues = bodyRows.map((r) => r[valCol]);
  return analyze({ labels, values: rawValues });
}
