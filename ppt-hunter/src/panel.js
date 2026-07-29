// panel.js ??醫뚯륫 ?⑤꼸 諛곗꽑 (猿띾뜲湲?. 而⑦듃濡???set()?쇰줈 ?곹깭留?諛붽씔??
// ?붾㈃ 媛깆떊? main.js媛 subscribe(render) ?대몢誘濡??ш린???좉꼍 ???⑤룄 ?쒕떎.
// ?? ?⑤꼸 ?먯껜???쒖떆(媛ㅻ윭由?on, 蹂二쇰ぉ濡? ?뱀뀡 show/hide)???곹깭???곕씪 ?ㅼ떆 洹몃┛??

import { S, set, subscribe, resetFormat, copyableSettings } from './state.js';
import { parseGrid, parseFile, applyGrid } from './exceldata.js';
import { CATEGORIES, getVariants, getVariant } from './variants/index.js';
import { catThumb, varThumb } from './thumbs.js';
import { OPT_MATRIX } from './optMatrix.js';
import { analyze, analyzeTable } from './insights.js';
import { graphModel, tableModel } from './chartdata.js';
import { showToast } from './export.js';
import { injectFontWeights } from './fonts.js';
import { categoryAccent } from './colors.js';
import {
  clearEntryPreset,
  exportEntryPresetBundle,
  getCategoryDefaultVariant,
  getEntryPreset,
  getSavedEntryPreset,
  saveEntryPreset,
} from './smartPreset.js';

const $ = id => document.getElementById(id);
let stagePanelFocus = null;

// 諛붿씤???덉??ㅽ듃由???syncControls()媛 ?곹깭?뭊I ??룞湲고솕???ъ궗???뺥깭 ?꾪솚 由ъ뀑 ??.
const SEGS = [];
const RANGES = [];

// ?좉? 洹몃９: data-* 踰꾪듉 臾띠쓬?먯꽌 ?대┃??寃껊쭔 on, ?곹깭 媛깆떊
function bindSeg(containerId, btnSelector, dataKey, stateKey, cast = v => v) {
  const el = $(containerId);
  if (!el) return;
  SEGS.push({ containerId, btnSelector, dataKey, stateKey, cast });
  el.addEventListener('click', e => {
    const b = e.target.closest(btnSelector);
    if (!b) return;
    set({ [stateKey]: cast(b.dataset[dataKey]) });
    el.querySelectorAll(btnSelector).forEach(x => x.classList.toggle('on', x === b));
  });
}

function bindRange(id, valId, stateKey, fmt = v => v) {
  const el = $(id);
  if (!el) return;
  RANGES.push({ id, valId, stateKey, fmt });
  el.addEventListener('input', function () {
    set({ [stateKey]: +this.value });
    if (valId) $(valId).textContent = fmt(+this.value);
  });
}

// ?곹깭(S) ???⑤꼸 ?뺤쟻 而⑦듃濡??쒖떆 ?숆린?? set()???ㅼ떆 洹몃━吏 ?딅뒗 由щ낯 而⑦듃濡?seg 踰꾪듉 on쨌?щ씪?대뜑 媛???
// ?꾩옱 S媛믪쑝濡?留욎텣?? ?뺥깭 ?꾪솚(resetFormat)쨌undo/redo쨌?먮룞???蹂듭썝 ???몄텧???쒖떆 ?닿툔?⑥쓣 留됰뒗??
export function syncControls() {
  for (const s of SEGS) {
    const el = $(s.containerId);
    if (!el) continue;
    el.querySelectorAll(s.btnSelector).forEach(b => b.classList.toggle('on', s.cast(b.dataset[s.dataKey]) === S[s.stateKey]));
  }
  for (const r of RANGES) {
    const el = $(r.id);
    if (!el) continue;
    el.value = S[r.stateKey];
    if (r.valId) { const v = $(r.valId); if (v) v.textContent = r.fmt(S[r.stateKey]); }
  }
  // D4 Y異??レ옄 ?낅젰(臾몄옄???곹깭 洹몃?濡?諛섏쁺 ??蹂듭썝/undo ??媛??좎?).
  for (const id of ['yMin', 'yMax', 'yStep']) { const el = $(id); if (el) el.value = S[id] ?? ''; }
  // C-3: circleRound 미정의면 슬라이더를 1(완전 원)로 표시(상태 기본이 아직 없을 수 있음).
  { const el = $('circleRound'); if (el && S.circleRound == null) { el.value = 1; const v = $('circleRoundV'); if (v) v.textContent = '100'; } }
  // ?대옒???녿뒗/而ㅼ뒪? 而⑦듃濡?
  const ip = $('iconPos');
  if (ip) ip.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === S.iconPos));
  document.querySelectorAll('.cbg').forEach(b => b.classList.toggle('on',
    b.dataset.fill === 'bare' ? !!S.cardBare : (!S.cardBare && b.dataset.fill === S.cardBg)));
}

// ?? 媛ㅻ윭由??遺꾨쪟) ??
function renderGallery() {
  $('gallery').innerHTML = CATEGORIES.map(c =>
    `<div class="gcard ${c.id === S.cat ? 'on' : ''} ${c.enabled ? '' : 'dim'}" data-cat="${c.id}" data-enabled="${c.enabled}">
       <div class="th">${catThumb(c.thumb, S.accent)}</div><div class="gn">${c.name}</div>
     </div>`).join('');
  $('gallery').querySelectorAll('.gcard').forEach(el => el.onclick = () => {
    if (el.dataset.enabled !== 'true') {
      alert('???遺꾨쪟??2李??뺤옣)?먯꽌 異붽??⑸땲?? 吏湲덉? 1李?MVP ??鍮꾧탳쨌?섏뿴쨌?쒖꽌 3醫낆엯?덈떎.');
      return;
    }
    const cat = el.dataset.cat;
    const first = getCategoryDefaultVariant(cat, getVariants(cat));
    const patch = { cat, ...(first ? getEntryPreset(cat, first.id, first, S) : { variant: null }) };
    if (!S.accentManual) patch.accent = categoryAccent(cat, S.accent);
    resetFormat(patch); // ?뺥깭 諛붽씀硫?移??쒖떇? 湲곕낯媛믪쑝濡??뚮쭏쨌??ぉ?섎뒗 ?좎?)
    syncControls();
  });
}

// ?? ?뺥깭 蹂二???
function renderVariants() {
  const vs = getVariants(S.cat).filter(v => v.impl !== false);
  $('variants').innerHTML = vs.map(v =>
    `<div class="vc ${v.id === S.variant ? 'on' : ''}" data-v="${v.id}">
       <div class="vt">${varThumb(v.thumb, S.accent)}</div><div class="vn">${v.name}</div>
     </div>`).join('');
  $('variants').querySelectorAll('.vc').forEach(el => el.onclick = () => {
    const v = getVariants(S.cat).find(x => x.id === el.dataset.v);
    const patch = v ? getEntryPreset(S.cat, el.dataset.v, v, S) : { variant: el.dataset.v };
    resetFormat(patch); // 蹂二?諛붽퓭??移??쒖떇 湲곕낯媛믪쑝濡?
    syncControls();
  });
}

// ?? ?뺥깭蹂??듭뀡 (variant.panelOpts 湲곕컲 ?숈쟻 ?뚮뜑 ???뺥깭 異붽? ??panel ?섏젙 遺덊븘?? ??
const OPT_LABELS = {
  none: '없음', center: '가운데', idx: '지정', left: '왼쪽', right: '오른쪽',
  text: '텍스트', oxd: 'O/X/△', harvey: '하비볼',
  axis: '2x2 축', swot: 'SWOT', h: '가로', v: '세로', up: '위로', down: '아래로',
  arrow: '화살표', gap: '간격', plain: '단순', converge: '수렴', diverge: '발산',
  alt: '지그재그', one: '한쪽', icon: '아이콘', waffle: '와플', width: '폭', up2: '상승',
  circle: '동그라미', round: '둥근네모', square: '네모',
  '0.7': '작게', '1': '보통', '1.3': '크게',
  auto: '자동', '2': '2개', '3': '3개', '4': '4개', '5': '5개',
  fill: '채움', open: '흰 채움', solid: '실선', dash: '파선', dot: '점선', block: '블록',
  delta: '변화 배지', bar: '진행바', donut: '도넛', gauge: '게이지', spark: '추세선',
  sq: '색네모', kw: '키워드', photo: '사진',
  bracket: 'ㄷ자 괄호', tick: '꼭지선',
  snake: 'ㄹ자', z: 'Z자(정방)',
  straddle: '상단 걸침', above: '위 여백',
  line: '테두리', off: '끄기', even: '균등', topHeavy: '위 많이',
  quarter: '분기', year: '연도',
};
// ?뺥깭 ?듭뀡 ?뱀뀡 ?섎떒 怨듯넻 ?꾧뎄: ?꾩옱 ?ㅼ젙 蹂듭궗 + cat/variant蹂???湲곕낯??????대낫?닿린.
// 로컬 작업 전용: 배포판(workers.dev 등)에선 저장본·설정 복사 도구를 아예 렌더하지 않는다(노하우 유출 방지).
const IS_LOCAL_HOST = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
function presetToolsHtml() {
  if (!IS_LOCAL_HOST) return '';
  const saved = !!getSavedEntryPreset(S.cat, S.variant);
  return `<div class="preset-tools">
    <button id="copySettingsBtn" type="button">현재 설정 복사</button>
    <button id="saveEntryPresetBtn" type="button">${saved ? '이 기본형 덮어쓰기' : '이 형태 기본형 저장'}</button>
    <button id="copyEntryPresetsBtn" type="button">저장본 전체 복사</button>
    <button id="clearEntryPresetBtn" type="button" ${saved ? '' : 'disabled'}>저장본 삭제</button>
    <div class="hint" id="entryPresetHint">${saved ? '저장됨: 이 형태를 다시 누르면 이 설정으로 열립니다.' : '마음에 드는 상태를 저장해두면 나중에 한 번에 전달할 수 있습니다.'}</div>
  </div>`;
}
// R1(?묒뾽1): renderFormOpts瑜?硫깅벑?쇰줈. subscribe()媛 留??곹깭蹂寃쎈쭏??innerHTML???듭㎏ ?ъ깮?깊븯硫?
//   ?щ씪?대뜑 ?쒕옒洹?以?<input>???뚭눼???ъ씤??罹≪쿂媛 ?딄릿??"六묐퍚"). ?꾩옱 ?뚮뜑 ?쒓렇?덉쿂(cat/variant/?듭뀡??瑜?
//   湲곗뼲?대몢怨? 媛숈쑝硫?innerHTML ?ъ깮???놁씠 湲곗〈 而⑦듃濡ㅼ쓽 媛뮻톙n?곹깭쨌媛믩씪踰⑤쭔 ?숆린?뷀븳?? ?쒓렇?덉쿂媛
//   ?щ씪吏??뚮쭔(?뺥깭쨌蹂二??꾪솚) ?щ퉴??
let formOptsSig = null;
function formSig(opts) {
  return S.cat + '/' + S.variant + '/' + S.count + '/' + (opts ? Object.keys(opts).filter(k => !opts[k].when || opts[k].when(S)).join(',') : '');
}
// ?쒓렇?덉쿂 ?숈씪 ?? 湲곗〈 DOM 媛믩쭔 媛깆떊(?ъ깮???놁쓬). range=.value, seg 踰꾪듉=on?대옒?? 媛믩씪踰??띿뒪??
function syncFormOpts(el, opts) {
  for (const [key, o] of Object.entries(opts)) {
    if (o.when && !o.when(S)) continue;
    if (o.type === 'toggle') {
      const b = el.querySelector(`[data-opt="${key}"] button`);
      if (b) b.classList.toggle('on', !!S[key]);
    } else if (o.type === 'range') {
      const inp = el.querySelector(`input[data-opt="${key}"]`);
      const cur = S[key] !== undefined ? S[key] : (o.min + o.max) / 2;
      // ?쒕옒洹?以묒씤 ?щ씪?대뜑??釉뚮씪?곗?媛 ?대? .value瑜?伊먭퀬 ?덉쑝誘濡? ?ъ빱?ㅺ? ?꾨땺 ?뚮쭔 媛믪쓣 諛?대꽔?붾떎.
      if (inp && document.activeElement !== inp && +inp.value !== +cur) inp.value = cur;
      const vEl = $('opt_' + key + '_v');
      if (vEl) vEl.textContent = o.fmt ? o.fmt(cur) : cur;
    } else {
      const seg = el.querySelector(`.seg[data-opt="${key}"]`);
      if (seg) seg.querySelectorAll('button[data-val]').forEach(b => b.classList.toggle('on', S[key] === b.dataset.val));
    }
  }
}
function renderFormOpts() {
  const el = $('formOpts');
  if (!el) return;
  const v = getVariant(S.cat, S.variant);
  const opts = v && v.panelOpts;
  el.style.display = '';
  const sig = formSig(opts);
  // 硫깅벑 寃쎈줈: ?쒓렇?덉쿂 ?숈씪 + DOM???대? ?뚮뜑???곹깭硫?媛믩쭔 ?숆린???쒕옒洹?以?DOM ?뚭눼 諛⑹?).
  if (sig === formOptsSig && el.querySelector('h3')) {
    if (opts && Object.keys(opts).length) syncFormOpts(el, opts);
    return;
  }
  formOptsSig = sig;
  let h = '<h3>형태 옵션</h3>';
  if (!opts || !Object.keys(opts).length) { el.innerHTML = h + presetToolsHtml(); return; }
  let prevType = null;
  for (const [key, o] of Object.entries(opts)) {
    if (o.when && !o.when(S)) continue;
    // v15.4 1-10: ?낅┰ ?좉?(on/off) 洹몃９?????뺥깭 ?좏깮(seg/range)怨?援щ텇?좎쑝濡?遺꾨━ ??媛숈? ?뺥깭?듭뀡泥섎읆 ?ㅼ꽎??蹂댁씠??臾몄젣.
    if (o.type === 'toggle' && prevType && prevType !== 'toggle') h += `<div style="height:0;border-top:1px solid var(--line);margin:3px 0 9px"></div>`;
    if (o.type === 'toggle') {
      h += `<div class="opt-row" data-opt-row="${key}" style="margin-bottom:7px;padding:1px 0"><div class="seg" data-opt="${key}" data-toggle="1"><button class="${S[key] ? 'on' : ''}" data-val="t">${o.label}</button></div></div>`;
    } else if (o.type === 'range') {
      const cur = S[key] !== undefined ? S[key] : (o.min + o.max) / 2;
      const disp = o.fmt ? o.fmt(cur) : cur;
      h += `<div class="opt-row" data-opt-row="${key}" style="margin-bottom:8px;padding:2px 0"><label style="font-size:11px;font-weight:600;color:var(--ink-soft);display:flex;justify-content:space-between;margin-bottom:5px"><span>${o.label}</span><span id="opt_${key}_v">${disp}</span></label>`
        + `<input type="range" data-opt="${key}" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${cur}" style="width:100%;accent-color:var(--ui);cursor:pointer"/></div>`;
    } else {
      // v15.4 0-1: ?쇰꺼??踰꾪듉怨?媛숈? ??媛濡????붾떎. seg媛 ?⑥? ??쓣 李⑥??섍퀬 踰꾪듉??洹??덉뿉???묓엺???쇰꺼? ??긽 泥?以??쇱そ).
      h += `<div class="opt-row" data-opt-row="${key}" style="display:flex;align-items:flex-start;gap:8px;margin-bottom:8px;padding:2px 0"><label style="font-size:11px;font-weight:600;color:var(--ink-soft);flex:0 0 auto;padding-top:5px">${o.label}</label><div class="seg" data-opt="${key}" style="flex:1 1 auto;min-width:0">`;
      h += o.choices.map(c => `<button class="${S[key] === c ? 'on' : ''}" data-val="${c}">${(o.labels && o.labels[c]) || OPT_LABELS[c] || c}</button>`).join('');
      h += '</div></div>';
    }
    prevType = o.type;
  }
  el.innerHTML = h + presetToolsHtml();
}

// ?? ?⑤꼸 ?뱀뀡 show/hide + 以꾩젒湲??덈궡 (?곹깭 ?섏〈) ??
function syncVisibility() {
  // 怨꾩링쨌媛뺤“?섏튂쨌洹몃옒?꽷룻몴: 誘몃뵒??臾댁쓽誘???移몃궡??湲???꾩씠肄??ъ쭊) ?좉? ?④?, 湲?먮쭔
  // v15.4 0-8: ?꾩옱 蹂二쇨? ?꾩씠肄샕룹궗吏꾩쓣 ????waive?섎㈃(?먯”??而댄룷?뚰듃 ?? 移몃궡??硫붾돱媛 臾댁쓽誘????④?.
  const vMeta = getVariant(S.cat, S.variant);
  const mediaWaived = !!vMeta && (vMeta.invariantWaivers || []).includes('icon') && (vMeta.invariantWaivers || []).includes('photo');
  const statPhotoCapable = S.cat === 'stat' && (S.variant === 'bignum' || (S.variant === 'badge' && S.resultBadgeBody === 'photo'));
  const noMedia = (mediaWaived && !statPhotoCapable) || S.cat === 'pyramid' || (S.cat === 'stat' && !statPhotoCapable) || S.cat === 'graph' || S.cat === 'table' || S.cat === 'map';
  const focus = stagePanelFocus;
  const isTextFocus = focus === 'text';
  const isIconFocus = focus === 'icon';
  const isPhotoFocus = focus === 'photo';
  const isShapeFocus = focus === 'shape';
  const cycleOwnsContent = S.cat === 'cycle';
  const cycleIconMode = cycleOwnsContent && S.variant === 'ring' && S.cycleNodeMode === 'iconKw';
  const showIconShape = !noMedia && (S.cell === 'icon' || isIconFocus || cycleIconMode);
  $('cellType').style.display = (noMedia || cycleOwnsContent || S.cat === 'stat') ? 'none' : '';
  $('iconSec').style.display = (!noMedia && (S.cell === 'icon' || isIconFocus || cycleIconMode)) ? '' : 'none';
  $('photoSec').style.display = (!cycleOwnsContent && !noMedia && (S.cell === 'photo' || isPhotoFocus)) ? '' : 'none';
  ['photoScale', 'photoGap'].forEach(id => { const row = $(id)?.closest('.ctrl'); if (row) row.style.display = 'none'; });
  $('textMode').style.display = cycleOwnsContent ? 'none' : ((noMedia || S.cell === 'text' || isTextFocus) ? 'flex' : 'none');
  $('bodyMode').style.display = (!cycleOwnsContent && S.textMode !== 'kw' && S.textMode !== 'none') ? 'flex' : 'none';     // ??蹂몃Ц ?뺤떇: ?ㅻ챸 ?덉쓣 ??both쨌desc)
  $('dividerSec').style.display = (!cycleOwnsContent && S.textMode === 'both') ? '' : 'none';     // 援щ텇?? ?ㅼ썙?쒋넄?ㅻ챸 ?ъ씠 ??both留?
  { const bs = $('bulletSec'); if (bs) bs.style.display = (!cycleOwnsContent && S.bodyMode === 'bullet' && S.textMode !== 'kw' && S.textMode !== 'none') ? '' : 'none'; }
  { const ts = $('tagSec'); if (ts) ts.style.display = (!cycleOwnsContent && S.bodyMode === 'chips' && S.textMode !== 'kw' && S.textMode !== 'none') ? '' : 'none'; } // v15.4 1-7: ?쒓렇移??좏깮 ?쒕쭔
  { const dc = $('descAmtCtrl'); if (dc) dc.style.display = S.bodyMode === 'bullet' ? 'none' : ''; }
  { const dl = $('descAmtLabel'); if (dl) dl.textContent = S.bodyMode === 'chips' ? '태그 수' : '설명'; }
  { const ah = $('amtHint'); if (ah) ah.textContent = S.bodyMode === 'bullet' ? '말머리 수와 가로 분할은 위에서 따로 조절합니다.' : '모든 칸이 같은 양으로 통일됩니다. (줄 수 통일)'; }
  { const gs = $('gapLineStyleGroup'); if (gs) gs.style.display = (S.gapLine && S.gapLine !== 'off' && S.gapLine !== 'plus') ? '' : 'none'; }
  $('gapLineLenCtrl').style.display = (S.gapLine && S.gapLine !== 'off' && S.gapLine !== 'plus') ? '' : 'none'; // 援щ텇??湲몄씠: ?좎씪 ?뚮쭔(+?곗궛?먮뒗 怨좎젙 ?ш린)
  $('photoIconRow').style.display = S.photoMode === 'mid' ? '' : 'none'; // E5 ?꾩씠肄??ㅻ뜑: 媛?대뜲(mid) 紐⑤뱶留?
  { const iss = $('iconShapeSec'); if (iss) iss.style.display = showIconShape ? '' : 'none'; }
  $('iconShape').style.display = showIconShape ? 'flex' : 'none';      // ???꾩씠肄?諛곌꼍: ?꾩씠肄섏씪 ?뚮쭔
  $('rowMediaRound').style.display = 'none'; // 작업화면의 노란 핸들로 직접 조작
  $('rowHeadStyle').style.display = (!noMedia && (S.cell !== 'text' || isIconFocus || isPhotoFocus)) ? '' : 'none'; // ?대? 援ъ꽦(iconLabel) ??誘몃뵒???덉쓣 ?뚮쭔
  $('rowEdge').style.display = S.cardHeader === 'bar' ? '' : 'none';      // ?낆꽱???꾩튂 ???곷떒諛?耳??뚮쭔
  $('rowEdgeThick').style.display = S.cardHeader === 'bar' ? '' : 'none'; // ?낆꽱???먭퍡 ???곷떒諛?耳??뚮쭔
  $('donutGapSec').style.display = (S.cat === 'parts' && (S.variant === 'donut' || S.variant === 'stackven')) ? '' : 'none';
  $('connSec').style.display = S.cat === 'process' ? '' : 'none';
  // ?묒? ?곗씠???낅젰: 洹몃옒?꽷룻몴 ?遺꾨쪟 ?꾩슜(?ъ슜???뺤젙 2026-07-02 ???ㅻⅨ 遺꾨쪟?먯꽑 ?④?)
  const exSec = $('excelSec'); if (exSec) exSec.style.display = (S.cat === 'graph' || S.cat === 'table') ? '' : 'none';
  // D4 Y異?而⑦듃濡? 洹몃옒???遺꾨쪟 + 媛믪텞 ?덈뒗 ?뺥깭(?뚯씠쨌寃뚯씠吏 ?쒖쇅)?먯꽌留??몄텧.
  const axSec = $('axisSec'); if (axSec) axSec.style.display = (S.cat === 'graph' && S.variant !== 'pie' && S.variant !== 'gauge') ? '' : 'none';
  // ?곌껐???듭뀡: ?좎쓣 洹몃━???뺥깭?먯꽌留??몄텧 (?쒗솚 ring, ?쒖꽌 chain/fan/line?곌껐?? ?몃━, ??꾨씪??異?
  // 순환은 형태 옵션의 cycleFlowMark/cycleFlowScale로 표시를 제어한다.
  // 범용 화살촉·파선 패널을 함께 보이면 B에도 무의미하고 A/C/D에는 중복 제어가 되므로 순환 전체에서 숨긴다.
  const hasLines = S.cat === 'timeline' || S.cat === 'timelinev' || S.cat === 'relation'
    || (S.cat === 'process' && S.variant !== 'prcChev' && S.conn === 'line')
    || S.cat === 'tree';
  $('lineSec').style.display = hasLines ? '' : 'none';
  // ?쒗솚 ?붿궡??紐⑥뼇: ring ?꾩슜
  // ??꾨씪???먃룹꽑: axis 怨꾩뿴(以묒븰???몃줈異?留?
  $('tlDotSec').style.display = ((S.cat === 'timeline' && S.variant === 'center') || (S.cat === 'timelinev' && S.variant === 'vaxis')) ? '' : 'none';
  // ?곕툕濡?毓곗”?㉱룹뿬諛? ?쒖꽌 ?곕툕濡?+ ??꾨씪???곕툕濡좊객??
  $('chevSec').style.display = ((S.cat === 'process' && S.variant === 'prcChev') || (S.cat === 'timeline' && S.variant === 'chevband')) ? '' : 'none';
  // ?곕툕濡??좊뒗 蹂몃Ц ?믪씠濡????먭퍡留?議곗젅 ?????뉕쾶 ?섑븳 ?뺤옣. 移대뱶?뺤? 0.5 ?좎?(?덈Т ?뉗쑝硫?湲?먭? ???ㅼ뼱媛?.
  const isChevBand = (S.cat === 'process' && S.variant === 'prcChev') || (S.cat === 'timeline' && S.variant === 'chevband');
  $('cardScale').min = isChevBand ? 0.25 : (S.cell === 'text' ? 0.1 : 0.5); // 湲?먮쭔?대㈃ ?ㅼ썙???ㅻ챸??留욊쾶 ????쾶(留⑥쐞쨌?꾨옒 ?щ갚留?
  // ?곌껐??湲몄씠: ?곕툕濡좊객???고쁺)留????졻넄移대뱶 ?곌껐??
  $('chevConnCtrl').style.display = (S.cat === 'timeline' && S.variant === 'chevband') ? '' : 'none';
  // 6 珥덇낵 + 媛濡??④퀎(flow)???뚮쭔 ?몃줈/媛濡?以??좏깮 ?몄텧 (?먯튃??
  $('seqFold').style.display = (S.cat === 'process' && S.variant === 'flow' && S.count > 6) ? 'flex' : 'none';

  // 以??묎린(?먯튃?? ?덈궡쨌?좏깮 踰꾪듉 ???섏뿴?먯꽌留??섎?
  const fc = $('foldChoice'), fh = $('foldHint'), n = S.count;
  if (S.cat === 'list' || S.cat === 'clist') {
    if (n >= 5 && n <= 6) {
      fc.style.display = 'flex';
      fh.textContent = '5~6개: 한 줄 / 2줄 선택 (사진·아이콘 넣으려면 2줄 추천)';
    } else {
      fc.style.display = 'none';
      fh.textContent = n <= 4 ? '1~4개: 한 줄' : '7~8개: 자동 2줄 (칸 크기 보장)';
    }
  } else if (S.cat === 'process' || S.cat === 'cproc') {
    fc.style.display = 'none';
    fh.textContent = (S.variant === 'flow' && n > 6) ? '6개 초과 시 아래 순서 패널에서 세로/가로 줄 선택' : '순서는 연결 패널에서 조절합니다.';
  } else { // 鍮꾧탳
    fc.style.display = 'none';
    fh.textContent = '비교는 좌우로 자동 분배합니다.';
  }

  // ?뺥깭蹂?臾댄슚 ?듭뀡 ?④?(?ㅼ륫 留ㅽ듃由?뒪 OPT_MATRIX). 留ㅽ듃由?뒪???녿뒗 ?뺥깭(?좏삎)???꾨? ?몄텧(?덉쟾 湲곕낯).
  const eff = OPT_MATRIX[S.cat + '/' + S.variant];
  const showRow = (id, key) => { const el = $(id); if (el) el.style.display = (!eff || eff[key]) ? '' : 'none'; };
  { const al = $('alignSec'); if (al) al.style.display = 'none'; }
  showRow('rowRound', 'round');
  showRow('rowBg', 'bg');
  showRow('rowShadow', 'shadow');
  showRow('rowHeader', 'header');
  showRow('rowNum', 'num');
  showRow('rowNumPos', 'numPos');
  // v15.4: ?ㅼ뿴 鍮꾧탳(cols)??醫뚯긽???쒕쾲 諛곗?媛 ?대? 踰덊샇 ??븷 ??移대뱶 踰덊샇 ?듭뀡 以묐났?대씪 ?④?.
  if (S.cat === 'compare' && S.variant === 'cols') { const rn = $('rowNum'), rp = $('rowNumPos'); if (rn) rn.style.display = 'none'; if (rp) rp.style.display = 'none'; }
  // 移?紐⑥뼇 ?뱀뀡: ?덉쓽 6?됱씠 ?꾨? 臾댄슚硫??ㅻ뜑吏??④?
  const shapeKeys = ['round', 'bg', 'shadow', 'header', 'num', 'numPos'];
  $('cardShapeSec').style.display = (isShapeFocus || !eff || shapeKeys.some(k => eff[k])) ? '' : 'none';
  // C-3: 동그라미 칸(cellShape:circle)일 때만 원형 둥글기 슬라이더 노출. 네모 둥글기(rowRound)는 원형엔 무효라 숨기고, 칸 모양 섹션은 강제 노출.
  const isCircleCell = S.cellShape === 'circle';
  { const el = $('rowCircleRound'); if (el) el.style.display = isCircleCell ? '' : 'none'; }
  if (isCircleCell) { const rr = $('rowRound'); if (rr) rr.style.display = 'none'; $('cardShapeSec').style.display = ''; }

  // ?꾩껜 ?꾨젅?? 洹몃옒?꽷룻몴쨌吏?꾨뒗 export native 寃쎈줈???꾨젅???꾨씫 ?????④?. ??援듦린???뚮몢由?line)???뚮쭔.
  const frameable = !(S.cat === 'graph' || S.cat === 'table' || S.cat === 'map')
    && !(S.cat === 'clist' && S.variant !== 'cgridFrame');
  const fSec = $('frameSec'); if (fSec) fSec.style.display = frameable ? '' : 'none';
  const fOn = frameable && S.frame && S.frame !== 'off';
  const flw = $('rowFrameLineW'); if (flw) flw.style.display = (fOn && S.frame === 'line') ? '' : 'none';
  const setDisp = (id, show) => { const el = $(id); if (el) el.style.display = show ? '' : 'none'; };
  setDisp('rowFrameRound', fOn); setDisp('rowFrameEven', fOn);
  // ?щ갚 洹좊벑 ON ??洹좊벑 ?щ씪?대뜑留?/ OFF ??媛쒕퀎 ?겶룻븯쨌醫뚯슦 ?щ씪?대뜑留?
  setDisp('rowFramePadEven', fOn && S.frameEven);
  for (const id of ['rowFramePadT', 'rowFramePadB', 'rowFramePadX']) setDisp(id, fOn && !S.frameEven);
  setDisp('rowFrameB', fOn);                                    // ?섎떒 ?щ━湲? frame?쟯ff硫???긽(洹좊벑 臾닿?)
}

// ?됀룻룿?몃? CSS 蹂?섎줈 諛섏쁺
// C-5: 무대 요소 타입(포커스 범주) → 순차로 깜빡일 패널 섹션 id 배열. 존재하는 것만 재생(없으면 스킵).
//   추가 확장 시 이 테이블만 손대면 된다. divider는 아직 무대에서 타입이 안 나오지만 미래 대비로 유지.
// 타임라인 대분류(가로·세로) 전용 안내 문구 — 무대 클릭 시 STAGE_FOCUS_SEQ 기본 msg 대신 이걸 띄운다.
//   타임라인은 단계 라벨·연도칩·KPI 등 형태 고유 어휘가 많아 일반 카드 안내보다 구체 문구가 필요.
const TL_MSG = {
  badge: '연도 클릭: 날짜/연도 텍스트를 바로 수정할 수 있어요.',
  kw: '카드 클릭: 키워드·설명·줄간격을 조절해요.',
  desc: '카드 클릭: 키워드·설명·줄간격을 조절해요.',
  label: '단계 라벨 클릭: 라벨 텍스트와 크기를 조절해요.',
  phase: '단계 영역 클릭: 하단 보조정보(KPI·담당자)를 켤 수 있어요.',
  stat: 'KPI 클릭: 수치 텍스트와 크기를 조절해요.',
  num: '노드 클릭: 마커 크기를 조절해요. 원 안 표기는 형태 옵션에서.',
  line: '선 클릭: 선 두께·길이·화살촉을 조절해요.',
};

const STAGE_FOCUS_SEQ = {
  kw: [
    { id: 'textTuneSec', msg: '키워드 선택: 폰트 슬라이더로 글자 크기 조절' },
    { id: 'textTuneSec', msg: '칸 간격 슬라이더 · 위아래 이동은 드래그로' },
    { id: 'amtSec', msg: '키워드 양(1~3줄)은 여기서 조절' },
    { id: 'fillSec', msg: '카드 높이·너비로 여백 정리' },
  ],
  desc: [
    { id: 'textTuneSec', msg: '설명 선택: 폰트 크기·줄간격 슬라이더' },
    { id: 'amtSec', msg: '설명은 2~3줄이 가장 안정적 — 설명 양 조절' },
    { id: 'contentSec', msg: '설명문/말머리/태그칩 형식 변경' },
    { id: 'fillSec', msg: '카드 높이로 설명 공간 확보' },
  ],
  label: [
    { id: 'textTuneSec', msg: '라벨: 코너 드래그로 크기, 위아래 드래그로 위치' },
    { id: 'textTuneSec', msg: '라벨 굵기는 우클릭 메뉴에서' },
  ],
  icon: [
    { id: 'iconSec', msg: '아이콘 위치를 9점에서 선택' },
    { id: 'iconShapeSec', msg: '아이콘 배경 모양 변경' },
    { id: 'contentSec', msg: '글자/아이콘/사진 전환은 항목 구성에서' },
  ],
  photo: [
    { id: 'photoSec', msg: '사진 채움 방식·비율 변경' },
    { id: 'photoSec', msg: '사진 크기·여백 슬라이더는 아래 두 줄' },
    { id: 'fillSec', msg: '카드 높이로 사진 영역 확보' },
  ],
  num: [
    { id: 'cardShapeSec', msg: '번호 스타일: 없음/01./원형/네모 · 위치' },
    { id: 'cardShapeSec', msg: '번호끼리 드래그하면 자리 스왑' },
  ],
  stepnum: [
    { target: 'opt:stepNumTextScale', msg: '번호 글자 크기: 번호만 키우거나 줄입니다.' },
    { target: 'opt:stepNumW', msg: '번호 상자 너비: 파란 번호 박스 폭을 조절합니다.' },
    { target: 'opt:stepNumGap', msg: '번호-본문카드 간격: 두 영역 사이 간격을 조절합니다.' },
    { id: 'cardShapeSec', msg: '단계 번호 스타일·위치 변경' },
  ],
  roadCard: [
    { target: 'opt:roadCardH', msg: '로드맵 하위카드 높이: 아래 카드들만 독립 조절합니다.' },
    { target: 'opt:roadSubCount', msg: '하위 카드 개수: Phase 아래 카드 수를 바꿉니다.' },
    { target: 'opt:roadmapDensity', msg: '카드 정보량: 제목만/설명 포함/상세형을 고릅니다.' },
  ],
  orgHeader: [
    { target: 'opt:orgHeaderH', msg: '초록 헤더 높이: 부서 헤더 카드만 독립 조절합니다.' },
    { target: 'opt:orgHeaderW', msg: '좌우 둥근바를 드래그하면 초록 헤더 너비를 조절합니다.' },
    { target: 'opt:orgCardH', msg: '본문카드 높이: 아래 설명 카드만 조절합니다.' },
    { target: 'opt:orgSubH', msg: '하단영역 높이: 보조 영역을 조절합니다.' },
  ],
  accent: [
    { target: 'rowEdge', msg: '악센트 위치: 카드 상단·하단·왼쪽·오른쪽을 선택합니다.' },
    { target: 'rowEdgeThick', msg: '악센트 두께: 작업화면 둥근바 또는 이 슬라이더로 조절합니다.' },
  ],
  swotLeft: [
    { target: 'opt:swotLeftW', msg: '키워드·아이콘 영역 너비: 오른쪽 둥근바를 드래그해 조절합니다.' },
    { target: 'opt:swotLeftMode', msg: '왼쪽 영역을 키워드 또는 아이콘으로 바꿉니다.' },
    { target: 'opt:swotRightMode', msg: '오른쪽 영역의 키워드·설명 구성을 바꿉니다.' },
  ],
  prcNum: [{ target: 'opt:numScale', msg: '번호 크기: 작업화면 코너 핸들 또는 이 슬라이더로 조절합니다.' }],
  prcDot: [{ target: 'opt:barDotScale', msg: '단계 점 크기: 작업화면 코너 핸들 또는 이 슬라이더로 조절합니다.' }],
  swotChip: [
    { target: 'opt:swotChipCount', msg: 'SWOT 칩 개수: 남은 여백을 칩으로 채웁니다.' },
    { target: 'opt:swotChipLayout', msg: 'SWOT 칩 배치: 자동/분할/격자를 선택합니다.' },
    { target: 'opt:swotBodyMode', msg: '본문 구성: 설명만/칩만/설명+칩으로 전환합니다.' },
  ],
  badge: [
    { id: 'cardShapeSec', msg: '배지: 카드 배경·강조와 함께 조절' },
    { id: 'textTuneSec', msg: '배지 크기는 코너 드래그로' },
  ],
  sbadge: [
    { id: 'cardShapeSec', msg: '배지: 카드 배경·강조와 함께 조절' },
    { id: 'textTuneSec', msg: '배지 크기는 코너 드래그로' },
  ],
  phase: [
    { id: 'textTuneSec', msg: '단계 라벨: 코너 드래그로 폭 조절' },
    { id: 'fillSec', msg: '본문 채우기로 전체 균형' },
  ],
  stat: [
    { id: 'textTuneSec', msg: '수치 크기: 폰트 슬라이더 (드래그도 가능)' },
    { id: 'cardShapeSec', msg: '카드 배경·강조색 변경' },
  ],
  disc: [
    { id: 'cardShapeSec', msg: '동그라미 둥글기·배경 조절' },
    { id: 'fillSec', msg: '본문 채우기: 높이·너비' },
    { id: 'frameSec', msg: '전체 프레임으로 감싸기' },
  ],
  leftshape: [
    { id: 'contentSec', msg: '왼쪽 도형: 항목 구성에서 형식 변경' },
    { id: 'fillSec', msg: '높이·너비 조절' },
  ],
  cellBox: [
    { id: 'cardShapeSec', msg: '칸 모양: 둥글기·배경·테두리' },
    { id: 'cardShapeSec', msg: '그림자·소제목 헤더·번호도 여기서' },
    { id: 'fillSec', msg: '높이·너비로 본문 채우기' },
    { id: 'frameSec', msg: '전체 프레임·여백' },
  ],
  card: [
    { id: 'cardShapeSec', msg: '칸 모양: 둥글기·배경·테두리' },
    { id: 'cardShapeSec', msg: '그림자·소제목 헤더·번호도 여기서' },
    { id: 'fillSec', msg: '높이·너비로 본문 채우기' },
    { id: 'frameSec', msg: '전체 프레임·여백' },
  ],
  frame: [
    { id: 'frameSec', msg: '프레임 스타일·여백 조절' },
    { id: 'fillSec', msg: '본문 크기와 균형 맞추기' },
  ],
  line: [
    { id: 'lineSec', msg: '선 두께 슬라이더 (0.25 단위)' },
    { id: 'lineSec', msg: '파선·점선, 화살촉 모양 변경' },
    { id: 'connSec', msg: '순서 연결자: 선/삼각형/블록' },
  ],
  divider: [{ id: 'dividerPanelSec', msg: '구분자: 선 종류와 길이 조절' }],
  lstSepLen: [{ target: 'opt:lstSepLen', msg: '구분선 길이: 라벨 리스트의 선 폭을 조절합니다.' }],
};

// raw 무대 타입 → syncVisibility가 쓰는 coarse 범주(text/icon/photo/shape). null이면 coarse 강제노출 없이 시퀀스만.
const FOCUS_CAT = type => type === 'icon' ? 'icon'
  : type === 'photo' ? 'photo'
    : ['kw', 'desc', 'num', 'label', 'stepnum', 'badge', 'sbadge', 'stat', 'phase', 'roadCard', 'orgHeader', 'swotChip'].includes(type) ? 'text'
      : ['disc', 'cellBox', 'shape', 'card', 'leftshape', 'frame', 'line', 'lstSepLen', 'divider', 'accent', 'swotLeft'].includes(type) ? 'shape'
        : null;

let flashSeqTimers = [];
let focusRoundKey = '', focusRoundIdx = 0;
function clearFlashSeq() { flashSeqTimers.forEach(clearTimeout); flashSeqTimers = []; }
// 섹션 id 배열을 ~220ms 간격으로 순차 flash. 새 호출이 들어오면 진행 중 시퀀스를 취소하고 새로 시작(겹침 방지).
function playFlashSeq(ids) {
  clearFlashSeq();
  const list = (ids || [])
    .map(x => typeof x === 'string' ? x : (x.target || x.id))
    .filter(target => isVisibleTarget(target));
  if (!list.length) return;
  list.forEach((target, i) => { flashSeqTimers.push(setTimeout(() => flashPanelTarget(target), i * 220)); });
}

function flashPanelSection(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove('panel-focus-flash');
  void el.offsetWidth;
  el.classList.add('panel-focus-flash');
  const panel = el.closest('.panel');
  if (!panel) {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  const pr = panel.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  const target = panel.scrollTop + (er.top - pr.top) - (panel.clientHeight - er.height) / 2;
  const max = panel.scrollHeight - panel.clientHeight;
  panel.scrollTo({ top: Math.max(0, Math.min(max, target)), behavior: 'smooth' });
}

function flashOptRow(key) {
  const row = document.querySelector(`[data-opt-row="${key}"]`);
  if (!row) return;
  row.classList.remove('opt-focus-flash');
  void row.offsetWidth;
  row.classList.add('opt-focus-flash');
  const panel = row.closest('.panel');
  if (!panel) {
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  const pr = panel.getBoundingClientRect();
  const rr = row.getBoundingClientRect();
  const target = panel.scrollTop + (rr.top - pr.top) - (panel.clientHeight - rr.height) / 2;
  const max = panel.scrollHeight - panel.clientHeight;
  panel.scrollTo({ top: Math.max(0, Math.min(max, target)), behavior: 'smooth' });
}

function flashPanelTarget(target) {
  if (!target) return;
  if (typeof target === 'string' && target.startsWith('opt:')) return flashOptRow(target.slice(4));
  return flashPanelSection(target);
}

function isVisibleTarget(target) {
  if (!target) return false;
  const el = (typeof target === 'string' && target.startsWith('opt:'))
    ? document.querySelector(`[data-opt-row="${target.slice(4)}"]`)
    : $(target);
  return !!(el && el.offsetParent !== null);
}

function resolveStageFocusSeq(type) {
  if ((S.cat === 'process' || S.cat === 'cproc') && S.circleCard && ['card', 'circleCombo', 'kw', 'desc', 'stat'].includes(type)) {
    return [
      { target: 'opt:circleCardBody', msg: '왼쪽 형태 옵션에서 결합카드 내용 형식을 바꿔보세요.' },
      { target: 'opt:circleCardLowerH', msg: '하단 활용영역 높이: 아래 영역은 윗선 기준으로 아래로만 늘어납니다.' },
      { target: 'opt:circleCardH', msg: '결합카드 높이: 카드 전체 높이와 하단 활용영역 밸런스를 맞춰보세요.' },
      { target: 'opt:circleCardDivW', msg: '구분선 너비: 상단 설명부와 하단 활용영역 경계를 정리할 수 있어요.' },
    ];
  }
  if (S.cat === 'tree') {
    if (S.variant === 'orgSystem' && ['orgHeader', 'orgCard', 'orgSubCard', 'card', 'line', 'kw', 'desc'].includes(type)) {
      if (type === 'orgHeader') return [
        { target: 'opt:orgHeaderH', msg: '상하 둥근바: 초록 헤더 높이를 직접 조절합니다.' },
        { target: 'opt:orgHeaderW', msg: '좌우 둥근바: 초록 헤더 너비를 직접 조절합니다.' },
      ];
      if (type === 'orgCard') return [
        { target: 'opt:orgCardH', msg: '상하 둥근바: 본문카드 높이를 직접 조절합니다.' },
        { target: 'opt:orgCardW', msg: '좌우 둥근바: 본문카드 너비를 직접 조절합니다.' },
      ];
      if (type === 'orgSubCard') return [
        { target: 'opt:orgSubH', msg: '상하 둥근바: 하단영역 높이를 직접 조절합니다.' },
        { target: 'opt:orgSubW', msg: '좌우 둥근바: 하단영역 너비를 직접 조절합니다.' },
      ];
      return [
        { target: 'opt:orgSubMode', msg: '왼쪽 형태 옵션에서 하위 영역 형식을 목록·칩·없음으로 바꿀 수 있어요.' },
        { target: 'opt:orgHeaderH', msg: '헤더카드 높이: 초록 부서 헤더만 독립 조절합니다.' },
        { target: 'opt:orgCardH', msg: '본문카드 높이: 조직 본문 카드 높이를 더 키우거나 줄일 수 있어요.' },
        { target: 'opt:orgSubH', msg: '하단영역 높이: 보조 카드 영역을 더 크게 활용할 수 있어요.' },
        { target: 'opt:orgLineStyle', msg: '연결선 스타일: 조직선 가독성을 실선·점선·파선으로 맞춰보세요.' },
      ];
    }
    if (['treeCard', 'card', 'line', 'kw', 'desc'].includes(type)) {
      const seq = [];
      if (S.variant === 'org') seq.push({ target: 'opt:treeOrient', msg: '방향: 기본 조직도를 세로형 또는 가로형으로 전환합니다.' });
      if (S.variant !== 'orgDeep' && S.variant !== 'issue' && S.variant !== 'org') {
        seq.push({ target: 'opt:treeMode', msg: '구조: 상위-하위 / 그룹형 / 다단형 구조를 바로 바꿀 수 있어요.' });
      }
      seq.push(
        { target: 'opt:treeNodeH', msg: '본문카드 높이: 조직 카드 높이를 올려서 설명량을 확보하세요.' },
        { target: 'opt:treeNodeW', msg: '노드 너비: 좌우 둥근바로 작업화면에서 직접 조절합니다.' },
        { target: 'opt:treeSiblingGap', msg: '조직 간 여백: 같은 단계 카드 사이 간격을 조절합니다.' },
        { target: 'opt:treeLevelGap', msg: '상하 단계 간격: 부모와 하위 카드 사이 간격을 조절합니다.' },
        { target: 'opt:treeLineMode', msg: '연결선: 전체 표시/전체 없음을 전환합니다. 선 우클릭으로 개별 숨김도 됩니다.' },
      );
      if (S.variant === 'orgDeep' || S.variant === 'issue') {
        seq.push({ target: 'opt:treeLevels', msg: '다단 구조: 1~3단으로 정리하고 2단·3단 항목 수를 설정합니다.' });
      }
      if (S.variant === 'issue') {
        seq.push({ target: 'opt:treeL3Rows', msg: '3단 5개 이상: 1줄로 길게 둘지, 4×2 두 줄로 아래로 늘릴지 선택합니다.' });
      }
      return seq;
    }
  }
  if (S.cat === 'timeline' && S.variant === 'roadmapBand' && ['phase', 'roadCard', 'kw', 'desc'].includes(type)) {
    return [
      { target: 'opt:roadPhaseH', msg: 'Phase 높이: 위쪽 단계 도형만 조절합니다.' },
      { target: 'opt:roadCardH', msg: '하위카드 높이: 아래 카드들만 독립 조절합니다.' },
      { target: 'opt:roadSubCount', msg: '하위 카드 수: Phase별 카드 개수를 바꿉니다.' },
      { target: 'opt:roadmapDensity', msg: '정보량: 제목만/설명 포함/상세형을 바꿉니다.' },
    ];
  }
  if (S.cat === 'swot' && ['swotLeft', 'swotChip', 'kw', 'desc', 'label', 'icon'].includes(type)) {
    if (type === 'swotLeft') return STAGE_FOCUS_SEQ.swotLeft;
    return [
      { target: 'opt:swotBodyMode', msg: '본문 구성: 설명만/칩만/설명+칩을 선택합니다.' },
      { target: 'opt:swotDescMode', msg: '설명 형식: 문장 또는 말머리로 바꿉니다.' },
      { target: 'opt:swotChipCount', msg: '칩 개수: 빈 여백을 채우도록 늘릴 수 있습니다.' },
      { target: 'opt:swotChipLayout', msg: '칩 배치: 자동/분할/격자로 정리합니다.' },
      { target: 'opt:swotLeftMode', msg: 'TOWS/라벨형 왼쪽 영역을 키워드·아이콘으로 전환합니다.' },
      { target: 'opt:swotRightMode', msg: '왼쪽이 아이콘일 때 오른쪽 내용을 키워드/설명/둘 다로 바꿉니다.' },
    ];
  }
  return STAGE_FOCUS_SEQ[type] || (type === 'shape' ? STAGE_FOCUS_SEQ.cellBox : []);
}

function focusPanelForStageEl(type) {
  const cat = FOCUS_CAT(type);
  const seqAllRaw = resolveStageFocusSeq(type);
  if (!cat && !seqAllRaw.length) return;
  // coarse 범주가 있으면 종전대로 강제노출(iconSec 등). divider 등 cat 없는 타입은 시퀀스만.
  if (cat) {
    stagePanelFocus = cat;
    syncVisibility();
    syncControls();
  }
  // syncVisibility 후 실제 표시 중인 섹션만 남긴다(display:none 섹션 flash 방지).
  const seq = seqAllRaw
    .map(x => x.target ? x : { ...x, target: x.id })
    .filter(x => isVisibleTarget(x.target));
  if (!seq.length) return;
  const key = type;
  focusRoundIdx = key === focusRoundKey ? (focusRoundIdx + 1) % seq.length : 0;
  focusRoundKey = key;
  playFlashSeq([seq[focusRoundIdx]]);   // 클릭할 때마다 관련 메뉴 1개씩 로테이션
  // 타임라인(가로·세로)이면 형태 전용 문구로 덮어쓴다 — 로테이션(flash)은 그대로.
  const msg = (S.cat === 'timeline' || S.cat === 'timelinev') && TL_MSG[type] ? TL_MSG[type] : seq[focusRoundIdx].msg;
  if (msg) showToast(msg);
}

function applyTheme() {
  document.documentElement.style.setProperty('--accent', S.accent);
  document.documentElement.style.setProperty('--font', S.font);
  document.documentElement.style.setProperty('--desc-lh', S.descLh);
  injectFontWeights('Montserrat'); // 위 라벨(STEP 01) 영문 굵기 — 우클릭 조절이 가짜굵기 아닌 정굵기 파일을 쓰게 1회 주입
  injectFontWeights(S.font); // ?좏깮 ?고듃??援듦린 ?뚯씪 吏??二쇱엯(1?? ??援듦린 梨꾨꼸쨌?고겢由?援듦린 紐⑸줉??
}

// 罹붾쾭??鍮꾩쑉 ?대옒???좉?
function applyRatio() {
  const st = $('stage');
  st.classList.remove('r169', 'r11', 'r43');
  st.classList.add(S.ratio === 'r43' ? 'r43' : 'r169');
}

// ?? ?듭떖 硫붿떆吏(6-3): 洹몃옒?꽷룻몴 ?곗씠?곗뿉??So-What ?ㅻ뱶?쇱씤 ?꾨낫瑜?戮묒븘 移⑹쑝濡??쒖븞 ??
// ?쒖닔 怨꾩궛(insights.js). ?곗씠??蹂寃쎈쭏??subscribe쨌?묒?諛섏쁺) ?ш퀎?? 移??대┃ ???쒕ぉ???쎌엯.
function updateInsights() {
  const sec = $('insightSec'), chips = $('insightChips'), hint = $('insightHint');
  if (!sec || !chips) return;
  const hide = () => { sec.style.display = 'none'; chips.innerHTML = ''; };

  let r = null;
  try {
    if (S.cat === 'graph') {
      const m = graphModel();
      r = analyze({ labels: m.categories, values: m.series[0].values, kind: m.kind });
    } else if (S.cat === 'table') {
      const m = tableModel();
      r = analyzeTable([m.headers, ...m.rows]);
    }
  } catch (e) { r = null; }

  if (!r || !r.insights || r.insights.length === 0) { hide(); return; }

  chips.innerHTML = '';
  for (const ins of r.insights.slice(0, 3)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'insight-chip';
    b.dataset.text = ins.text;
    b.textContent = ins.text;
    b.style.cssText = 'text-align:left;border:1px solid var(--accent);border-radius:999px;'
      + 'background:#fff;color:var(--ink,#1a1a1a);font:inherit;font-size:12px;font-weight:600;'
      + 'padding:6px 12px;cursor:pointer;line-height:1.3;white-space:normal';
    chips.appendChild(b);
  }
  if (hint) hint.textContent = '데이터에서 자동 추출한 핵심 메시지 후보';
  sec.style.display = '';

  // ?뺥깭 異붿쿇(6-3 3?④퀎): ?곗씠??紐⑥뼇(chartHint)???꾩옱 洹몃옒???뺥깭? ?ㅻⅤ硫??꾪솚 ?쒖븞.
  // hbar??bar 怨꾩뿴濡?痍④툒(留됰? 異붿쿇???대? 留뚯”). 洹몃옒???遺꾨쪟留?
  let rec = $('insightRec');
  const HINT_LABEL = { line: '꺾은선', pie: '파이', bar: '막대' };
  const satisfied = !r.chartHint || r.chartHint === S.variant
    || (r.chartHint === 'bar' && (S.variant === 'bar' || S.variant === 'hbar'));
  if (S.cat === 'graph' && r.chartHint && HINT_LABEL[r.chartHint] && !satisfied) {
    if (!rec) { rec = document.createElement('div'); rec.id = 'insightRec'; sec.appendChild(rec); }
    rec.style.cssText = 'margin-top:8px;font-size:12px;color:var(--ink-soft);display:flex;align-items:center;gap:8px;flex-wrap:wrap';
    rec.innerHTML = `<span>이 데이터에는 <b style="color:var(--accent)">${HINT_LABEL[r.chartHint]}</b> 그래프가 더 맞아요.</span>`
      + `<button type="button" id="insightRecBtn" style="border:0;border-radius:7px;background:var(--ui);color:#fff;font:inherit;font-size:11px;font-weight:700;padding:4px 10px;cursor:pointer">바꾸기</button>`;
    rec.querySelector('#insightRecBtn').onclick = () => set({ variant: r.chartHint });
  } else if (rec) { rec.style.display = 'none'; rec.innerHTML = ''; }
}

// 移??대┃ ???쒕ぉ(.head .title) ?띿뒪??援먯껜.
// 二쇱쓽: title? #body 諛?.head)?대씪 edit.js???щ’ ?쒓퉭 ??곸씠 ?꾨땲?????먮룞???undo?????≫엺??
// ????띿뒪?몃? ?먮룞?쒕ぉ怨??ㅻⅨ 媛믪쑝濡?諛붽씀硫?renderer.js syncTitle??"?ъ슜???몄쭛"?쇰줈 ?먯젙??
// ?댄썑 ?щ젋?붿뿉????媛믪쓣 ?좎??쒕떎(?ㅼ륫 ?뺤씤). ?붾㈃쨌?좎? 蹂댁옣? ??寃쎈줈濡?異⑸텇.
function applyInsightToTitle(text) {
  const t = document.querySelector('.head .title');
  if (!t) return;
  t.textContent = text;
  const hint = $('insightHint');
  if (hint) hint.textContent = '제목에 적용됨';
}

export function initPanel() {
  window.addEventListener('sh:stage-select', e => focusPanelForStageEl(e.detail?.type));
  window.addEventListener('sh:stage-delete', () => { syncVisibility(); syncControls(); });

  bindSeg('headTemplate', '.ht', 'ht', 'headTemplate');

  // ?좉? 洹몃９??  bindSeg('foldChoice', '.fc', 'fold', 'fold', Number);
  bindSeg('cellType', '.ct', 'ct', 'cell');
  bindSeg('textMode', '.tm', 'tm', 'textMode');
  bindSeg('bodyMode', '.bm', 'bm', 'bodyMode');     // ??蹂몃Ц ?뺤떇
  bindSeg('bulletLayout', '.bl', 'bl', 'bulletLayout');
  bindSeg('tagUniform', '.tu', 'tu', 'tagUniform'); // v15.4 1-7: ?쒓렇移???
  bindSeg('divider', '.dv', 'dv', 'divider');       // ?ㅼ썙?쒋넄?ㅻ챸 移대뱶 ?대? 援щ텇??
  bindSeg('kwTop', '.kt', 'kt', 'kwTop');           // ?ㅼ썙????吏㏃? ?ъ씤?몄꽑
  bindSeg('gapLine', '.gl', 'gl', 'gapLine');       // 移대뱶 ?ъ씠 ?몃줈 援щ텇??怨④꺽 ?덈꺼)
  bindSeg('iconShape', '.ish', 'ish', 'iconShape'); // ???꾩씠肄?諛곌꼍
  bindSeg('cardEdge', '.ce', 'ce', 'cardEdge');     // ??媛?μ옄由??낆꽱???꾩튂
  bindSeg('frame', '.fr', 'fr', 'frame');           // ?꾩껜 ?꾨젅???ㅽ???
  bindSeg('textAlign', '.ta', 'ta', 'textAlign');
  bindSeg('photoMode', '.pm', 'pm', 'photoMode');
  bindSeg('photoIcon', '.pi', 'pi', 'photoIcon');   // E5: mid 紐⑤뱶 ?꾩씠肄??ㅻ뜑
  bindSeg('photoRatio', '.pr', 'pr', 'photoRatio');
  bindSeg('cardShadow', '.csh', 'csh', 'cardShadow');
  bindSeg('cardHeader', '.chd', 'chd', 'cardHeader');
  bindSeg('headStyle', '.hs', 'hs', 'headStyle');   // 移대뱶 ?대? 援ъ꽦 ?꾨━??iconLabel ???먰삎?꾩씠肄?媛뺤“?섏튂)
  bindSeg('cardNum', '.cnum', 'cnum', 'cardNum');
  bindSeg('numPos', '.npos', 'npos', 'numPos');
  bindSeg('connType', '.cn', 'cn', 'conn');
  bindSeg('seqFold', '.sf', 'sf', 'seqFold');
  bindSeg('vAlign', '.va', 'va', 'vAlign');
  bindSeg('lineStyle', '.lst', 'lst', 'lineStyle'); // ?ㅼ꽑/?뚯꽑/?먯꽑
  bindSeg('arrowHead', '.ah', 'ah', 'arrowHead');   // ?붿궡珥??뺤궪媛?釉붾줉/?쟗
  bindSeg('lineColor', '.lc', 'lc', 'lineColor');   // ????
  bindSeg('tlDotShape', '.tds', 'tds', 'tlDotShape');
  bindSeg('tlDotFill', '.tdf', 'tdf', 'tlDotFill');

  // ?꾩씠肄??꾩튂 (踰꾪듉???대옒???놁쓬)
  $('cellType')?.addEventListener('click', e => {
    if (!e.target.closest('.ct')) return;
    stagePanelFocus = null;
    syncVisibility();
  });

  $('iconPos').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    set({ iconPos: b.dataset.p });
    $('iconPos').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  });

  // ?щ씪?대뜑??
  // 媛쒖닔: ?뺥깭蹂?max瑜??섍꺼 諛硫?max濡??섎룎由ш퀬 ?덈궡(珥덇낵遺꾩씠 議곗슜???섎젮 ?쇰? 二쇰뜕 寃?諛⑹?).
  (() => {
    const el = $('count');
    if (!el) return;
    RANGES.push({ id: 'count', valId: 'countV', stateKey: 'count', fmt: v => v });
    el.addEventListener('input', function () {
      const v = getVariant(S.cat, S.variant);
      const mx = v && v.max ? v.max : 8;
      let n = +this.value;
      if (n > mx) { n = mx; this.value = mx; showToast(`이 형태는 ${mx}개까지 담을 수 있어요`); }
      set({ count: n });
      $('countV').textContent = n;
    });
  })();
  bindRange('kwAmt', 'kwAmtV', 'kwAmt');
  bindRange('descAmt', 'descAmtV', 'descAmt');
  bindRange('bulletAmt', 'bulletAmtV', 'bulletAmt');
  bindRange('bulletDetailAmt', 'bulletDetailAmtV', 'bulletDetailAmt');
  bindRange('connSize', 'connSizeV', 'connSize', v => v.toFixed(1));
  bindRange('cardScale', 'cardScaleV', 'cardScale', v => Math.round(v * 100));
  bindRange('cardWidth', 'cardWidthV', 'cardWidth', v => Math.round(v * 100));
  bindRange('iconScale', 'iconScaleV', 'iconScale', v => Math.round(v * 100));
  bindRange('iconGap', 'iconGapV', 'iconGap');
  bindRange('photoScale', 'photoScaleV', 'photoScale', v => Math.round(v * 100));
  bindRange('photoGap', 'photoGapV', 'photoGap');
  bindRange('tagRound', 'tagRoundV', 'tagRound', v => Math.round(v * 100)); // v15.4 1-7: ?쒓렇移??κ?湲?
  bindRange('fscale', 'fscaleV', 'fscale', v => Math.round(v * 100));
  bindRange('descLh', 'descLhV', 'descLh', v => v.toFixed(2));
  bindRange('kwGap', 'kwGapV', 'kwGap');
  bindRange('gapLineLen', 'gapLineLenV', 'gapLineLen', v => Math.round(v * 100));
  bindRange('donutGap', 'donutGapV', 'donutGap');
  bindRange('lineW', 'lineWV', 'lineW', v => v);
  bindRange('tlDotSize', 'tlDotSizeV', 'tlDotSize');
  bindRange('tlLineLen', 'tlLineLenV', 'tlLineLen', v => Math.round(v * 100));
  bindRange('chevSharp', 'chevSharpV', 'chevSharp', v => Math.round(v * 100));
  bindRange('chevGap', 'chevGapV', 'chevGap', v => Math.round(v * 100));
  bindRange('chevConn', 'chevConnV', 'chevConn', v => Math.round(v * 100));
  bindRange('cardRound', 'cardRoundV', 'cardRound', v => Math.round(v * 100));
  bindRange('circleRound', 'circleRoundV', 'circleRound', v => Math.round(v * 100)); // C-3: 동그라미 칸 둥글기(0=네모~1=완전 원)
  bindRange('mediaRound', 'mediaRoundV', 'mediaRound', v => Math.round(v * 100)); // ???꾩씠肄샕룹궗吏??κ?湲?移대뱶? ?낅┰)
  bindRange('edgeThick', 'edgeThickV', 'edgeThick', v => v); // ??媛?μ옄由??낆꽱???먭퍡
  bindRange('frameRound', 'frameRoundV', 'frameRound', v => Math.round(v * 100)); // ?꾩껜 ?꾨젅???κ?湲?
  bindSeg('frameEven', 'button', 'fe', 'frameEven', v => v === 'on');             // ?щ갚 洹좊벑 ?좉?
  bindRange('framePadEven', 'framePadEvenV', 'framePadEven', v => v);              // ?꾨젅??洹좊벑 ?щ갚
  bindRange('framePadT', 'framePadTV', 'framePadT', v => v);                       // ?꾨젅???곷떒 ?щ갚
  bindRange('framePadB', 'framePadBV', 'framePadB', v => v);                       // ?꾨젅???섎떒 ?щ갚
  bindRange('framePadX', 'framePadXV', 'framePadX', v => v);                       // ?꾨젅??醫뚯슦 ?щ갚
  bindRange('frameLineW', 'frameLineWV', 'frameLineW', v => v.toFixed(2));         // ?꾨젅????援듦린
  bindRange('frameB', 'frameBV', 'frameB', v => v);                                // ?꾨젅???섎떒 ?щ━湲?諛곌꼍硫대쭔)
  // 諛곌꼍: 梨꾩?/?뚮몢由???以??쇰뵒?????곹깭??cardBg(3??+cardBare(?좉?) 遺꾨━ ?좎?(?몃옓 C ?묒젏 蹂댁〈)
  const cbgEl = $('cardBg');
  if (cbgEl) cbgEl.addEventListener('click', e => {
    const b = e.target.closest('.cbg'); if (!b) return;
    const f = b.dataset.fill;
    if (f === 'bare') set({ cardBare: true });
    else set({ cardBg: f, cardBare: false });
    cbgEl.querySelectorAll('.cbg').forEach(x => x.classList.toggle('on', x === b));
  });

  // ?ъ씤?몄깋: ?ㅼ?移?+ 而щ윭?쇱빱
  $('swatches').addEventListener('click', e => {
    const b = e.target.closest('.sw');
    if (!b) return;
    set({ accent: b.dataset.c, accentManual: true });
    $('swatches').querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
  });

  // 而ㅼ뒪? ?뚯궗?? ?ㅼ씠?곕툕 <input type="color"> ?쇱빱. ?ㅼ?移?以??앹뿉 ?숈쟻 ?쎌엯(index.html 遺덈?).
  // 踰꾪듉 ?먯껜媛 ?꾩옱 而ㅼ뒪? ?됱쓣 蹂댁뿬二쇰뒗 ?ㅼ?移????대┃?섎㈃ ?⑥? color input???대┝.
  (() => {
    const wrap = $('swatches');
    const swMore = wrap.querySelector('.swmore');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sw swcustom';
    btn.title = '커스텀 색';
    btn.id = 'swCustomBtn';
    const input = document.createElement('input');
    input.type = 'color';
    input.id = 'swCustomInput';
    input.value = S.accent;
    wrap.insertBefore(btn, swMore);
    wrap.insertBefore(input, swMore);

    const applyCustom = hex => {
      btn.style.background = hex;
      btn.dataset.c = hex;
      set({ accent: hex, accentManual: true });
      wrap.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === btn));
    };
    btn.addEventListener('click', () => input.click());
    input.addEventListener('input', () => applyCustom(input.value));
  })();

  // ???붾낫湲??쒕∼?ㅼ슫 (???6?????섎㉧吏). ?앹뾽 ??.sw????#swatches ?꾩엫??洹몃?濡??곸슜.
  const swMoreBtn = $('swMoreBtn'), swPop = $('swPop');
  if (swMoreBtn && swPop) {
    // ?앹뾽? position:fixed ??由щ낯/罹붾쾭?ㅼ쓽 overflow ?대━?묒쓣 ?リ퀬 ?묒뾽?붾㈃ ?꾨줈 ?щ떎.
    // ????踰꾪듉 湲곗??쇰줈 醫뚰몴瑜?怨꾩궛?쒕떎.
    const placePop = () => {
      const a = $('swatches').getBoundingClientRect(); // ???ㅼ?移??곸뿭 ?쇱そ 湲곗?
      swPop.style.top = (a.bottom + 6) + 'px';
      swPop.style.left = a.left + 'px';
    };
    swMoreBtn.addEventListener('click', e => {
      e.stopPropagation();
      swPop.hidden = !swPop.hidden;
      if (!swPop.hidden) placePop();
    });
    swPop.addEventListener('click', () => { swPop.hidden = true; }); // ??怨좊Ⅴ硫??ロ옒
    document.addEventListener('click', e => { if (!e.target.closest('.swmore')) swPop.hidden = true; });
  }

  // ?고듃 쨌 罹붾쾭??
  $('font').addEventListener('change', function () { set({ font: this.value }); });
  bindSeg('ratio', '.rt', 'r', 'ratio');

  // ?묒? ?곗씠??(2-B2): 蹂듬텤(TSV)쨌?뚯씪(.csv/.tsv/.xlsx) ??洹몃옒????諛섏쁺. 洹몃옒?꽷룻몴?먯꽌留??몄텧.
  const exHint = (m, ok) => { const h = $('excelHint'); if (h) { h.textContent = m; h.style.color = ok ? 'var(--accent)' : '#E8472A'; } };
  const exApply = (grid) => { try { const r = applyGrid(grid); exHint(r.msg, r.ok); if (r.ok) { syncControls(); updateInsights(); } } catch (e) { exHint('반영 실패 - 데이터 형식을 확인해주세요', false); } };
  $('excelApply')?.addEventListener('click', () => {
    const t = $('excelText').value || '';
    if (!t.trim()) { exHint('엑셀 범위를 복사해 붙여넣은 뒤 눌러주세요', false); return; }
    exApply(parseGrid(t, t.includes('\t') ? '\t' : ','));
  });
  $('excelFile')?.addEventListener('change', async function () {
    const f = this.files && this.files[0];
    this.value = ''; // 媛숈? ?뚯씪 ?ъ꽑???덉슜
    if (!f) return;
    try { exApply(await parseFile(f)); }
    catch (e) { exHint('파일을 읽지 못했습니다 (.csv/.tsv/.xlsx 지원)', false); }
  });

  // D4 Y異?而⑦듃濡? 臾몄옄??洹몃?濡?S?????''=?먮룞). layout(axisRange)???좏슚?굿룻뤃諛??대떦.
  for (const id of ['yMin', 'yMax', 'yStep']) {
    $(id)?.addEventListener('input', function () { set({ [id]: this.value.trim() }); });
  }

  // ?곹깭媛 諛붾??뚮쭏???⑤꼸???숈쟻 遺遺꾨룄 媛깆떊
  // ?뺥깭蹂??듭뀡 ?대┃ (?대깽???꾩엫)
  $('formOpts').addEventListener('click', e => {
    const copyBtn = e.target.closest('#copySettingsBtn');
    if (copyBtn) {
      const json = JSON.stringify(copyableSettings(), null, 2);
      const done = () => { copyBtn.textContent = '복사됨'; setTimeout(() => { copyBtn.textContent = '현재 설정 복사'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json).then(done).catch(done);
      else { try { const ta = document.createElement('textarea'); ta.value = json; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch (_) {} done(); }
      return;
    }
    const savePresetBtn = e.target.closest('#saveEntryPresetBtn');
    if (savePresetBtn) {
      const ok = saveEntryPreset(copyableSettings());
      savePresetBtn.textContent = ok ? '저장됨' : '저장 실패';
      formOptsSig = null;
      renderFormOpts();
      return;
    }
    const copyPresetsBtn = e.target.closest('#copyEntryPresetsBtn');
    if (copyPresetsBtn) {
      const json = JSON.stringify(exportEntryPresetBundle(), null, 2);
      const done = () => { copyPresetsBtn.textContent = '전체 복사됨'; setTimeout(() => { copyPresetsBtn.textContent = '저장본 전체 복사'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json).then(done).catch(done);
      else { try { const ta = document.createElement('textarea'); ta.value = json; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch (_) {} done(); }
      return;
    }
    const clearPresetBtn = e.target.closest('#clearEntryPresetBtn');
    if (clearPresetBtn && !clearPresetBtn.disabled) {
      clearEntryPreset(S.cat, S.variant);
      clearPresetBtn.textContent = '삭제됨';
      formOptsSig = null;
      renderFormOpts();
      return;
    }
    const b = e.target.closest('button[data-val]');
    if (!b) return;
    const seg = b.closest('[data-opt]');
    if (!seg) return;
    const key = seg.dataset.opt;
    set({ [key]: seg.dataset.toggle ? !S[key] : b.dataset.val });
  });
  // ?뺥깭蹂??듭뀡 ?щ씪?대뜑 (range ???
  $('formOpts').addEventListener('input', e => {
    const inp = e.target.closest('input[type=range][data-opt]');
    if (!inp) return;
    const key = inp.dataset.opt;
    const v = +inp.value;
    set({ [key]: v });
    const valEl = $('opt_' + key + '_v');
    if (valEl) {
      const vo = getVariant(S.cat, S.variant)?.panelOpts?.[key];
      valEl.textContent = vo && vo.fmt ? vo.fmt(v) : v;
    }
  });

  // ?듭떖 硫붿떆吏 移??대┃(?꾩엫) ???쒕ぉ ?쎌엯
  const insightChips = $('insightChips');
  if (insightChips) insightChips.addEventListener('click', e => {
    const btn = e.target.closest('.insight-chip');
    if (!btn) return;
    applyInsightToTitle(btn.dataset.text);
  });

  subscribe(() => {
    renderGallery();
    renderVariants();
    renderFormOpts();
    syncVisibility();
    applyTheme();
    applyRatio();
    updateInsights();
  });

  // 理쒖큹 1??
  renderGallery();
  renderVariants();
  renderFormOpts();
  syncVisibility();
  applyTheme();
  applyRatio();
  updateInsights();
}
