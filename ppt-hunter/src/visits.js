// visits.js — 방문자 카운터(오늘/전체). map2에서 이식, 네임스페이스 분리.
// 무료 외부 API(abacus, 무인증·CORS). 실패 시 '·' 유지(앱 동작엔 영향 없음).
// 같은 날 재방문/새로고침은 조회만(중복 집계 방지).
export function initVisits() {
  const $ = id => document.getElementById(id);
  const NS = 'slidehunter_copy_v1', BASE = 'https://abacus.jasoncameron.dev';
  let today; try { const k = new Date(Date.now() + 324e5); today = k.toISOString().slice(0, 10).replace(/-/g, ''); } catch (e) { today = '0'; } // KST(UTC+9) 기준 날짜 키
  const tKey = 'd' + today, counted = (localStorage.getItem('sh_visit_day') === today);
  const call = (verb, key) => fetch(`${BASE}/${verb}/${NS}/${key}`).then(r => r.ok ? r.json() : null).then(j => j && typeof j.value === 'number' ? j.value : null).catch(() => null);
  const fmt = n => n.toLocaleString();
  (async () => {
    const verb = counted ? 'get' : 'hit';
    const [total, day] = await Promise.all([call(verb, 'total'), call(verb, tKey)]);
    if (!counted) { try { localStorage.setItem('sh_visit_day', today); } catch (e) {} }
    const vt = $('vTotal'), vd = $('vToday');
    if (total != null && vt) vt.textContent = fmt(total);
    if (day != null && vd) vd.textContent = fmt(day);
  })();
}
