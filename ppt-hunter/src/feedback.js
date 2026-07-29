// feedback.js — 개선요청 2단 모달.
//   1단 게이트(당근ST 팝업): PPT 다운로드 클릭 시. '그냥 다운로드'=바로 받기 / '개선사항 남기고 받기'=2단 폼.
//   2단 폼: 현재 형태 자동 표시 + 기타 카테고리(필수) + 상세 설명(필수) + 사진 붙여넣기 + 이메일.
//   '보내고 다운로드' = 개선요청을 구글시트로 전송함과 동시에 PPT도 다운로드한다.
//   사진은 base64로 보내면 Apps Script가 드라이브에 저장하고 시트 셀엔 클릭 링크(=HYPERLINK)를 남긴다.
// 배포 절차: 구글시트 → 확장 프로그램 → Apps Script에 docs/feedback-apps-script.gs 붙여넣고
//   '웹 앱'으로 배포(액세스: 모든 사용자) → 발급된 URL을 아래 WEBAPP_URL에 넣는다.
// Apps Script 웹앱은 CORS 프리플라이트를 막으므로 mode:'no-cors' + text/plain 으로 보낸다
//   (응답 본문은 못 읽지만 시트 기록은 정상). 그래서 '성공'은 네트워크 오류가 없으면으로 판단.
import { S } from './state.js';
import { CATEGORIES, getVariants } from './variants/index.js';

const WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbytPjpjwcawBSTKcJOe28EtXGC5UqNtNqiESzm6ATcyh4nFJfpqKx9sKasRMdo9lgYIew/exec'; // Apps Script 웹 앱 배포 URL

const MAX_IMAGES = 3;
const MAX_EDGE = 1600;     // 사진 긴 변 최대 px (전송량 절감)
const JPEG_Q = 0.82;

// 붙여넣은 사진 blob을 축소·JPEG 압축해 dataURL로. (스크린샷 PNG → 용량 절감)
function compressImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width: w, height: h } = img;
      const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
      w = Math.round(w * scale); h = Math.round(h * scale);
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';           // 투명 배경 → JPEG용 흰 바탕
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(cv.toDataURL('image/jpeg', JPEG_Q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image decode failed')); };
    img.src = url;
  });
}

// 필수 항목 미입력 안내 팝업(당근ST). 확인 누르면 해당 칸으로 포커스.
function popupWarn(message, focusEl) {
  const ov = document.createElement('div');
  ov.className = 'fbov';
  ov.style.zIndex = '200';
  ov.innerHTML = `<div class="fbwarn"><div class="fbwarnIcon">🥕</div>`
    + `<p>${message}</p><button type="button" class="fbgbtn karrot">확인</button></div>`;
  document.body.appendChild(ov);
  const close = () => { ov.remove(); if (focusEl) focusEl.focus(); };
  const btn = ov.querySelector('button');
  btn.addEventListener('click', close);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  btn.focus();
}

export function initFeedback(downloadPptx) {
  const $ = id => document.getElementById(id);
  const gate = $('fbGate'), detail = $('fbDetail');
  const btnDownload = $('btnDownloadPptx'), btnFeedback = $('btnFeedback');
  if (!detail) return;

  const ta = $('fbText'), send = $('fbSend'), cancel = $('fbCancel'), msg = $('fbMsg');
  const emailEl = $('fbEmail'), kindEl = $('fbKind');
  const catEl = $('fbCat'), variantEl = $('fbVariant');
  const pasteEl = $('fbPaste'), thumbsEl = $('fbThumbs'), pasteHint = $('fbPasteHint');

  let images = [];
  let downloadOnSubmit = true; // 다운로드 게이트 경유=true / 헤더 '개선요청' 버튼=false

  const doDownload = () => { if (typeof downloadPptx === 'function') downloadPptx(); };

  // 대분류·형태 콤보박스 채우기 (형태는 대분류 선택에 따라 갱신)
  function fillCats() {
    catEl.innerHTML = '';
    CATEGORIES.filter(c => c.enabled).forEach(c => {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = c.name;
      catEl.appendChild(o);
    });
  }
  function fillVariants(cat, selectId) {
    variantEl.innerHTML = '';
    const vs = getVariants(cat);
    vs.forEach(v => {
      const o = document.createElement('option');
      o.value = v.id; o.textContent = v.name;
      variantEl.appendChild(o);
    });
    variantEl.value = (selectId != null && vs.some(v => v.id === selectId)) ? selectId
      : (vs[0] ? vs[0].id : '');
  }
  catEl.addEventListener('change', () => fillVariants(catEl.value));

  // ── 사진 썸네일 ──
  function renderThumbs() {
    thumbsEl.innerHTML = '';
    images.forEach((src, i) => {
      const t = document.createElement('div');
      t.className = 'fbthumb';
      const im = document.createElement('img'); im.src = src; t.appendChild(im);
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = '×'; x.title = '삭제';
      x.addEventListener('click', e => { e.stopPropagation(); images.splice(i, 1); renderThumbs(); });
      t.appendChild(x);
      thumbsEl.appendChild(t);
    });
    pasteHint.style.display = images.length ? 'none' : '';
  }

  async function addBlob(blob) {
    if (images.length >= MAX_IMAGES) { msg.textContent = `사진은 최대 ${MAX_IMAGES}장까지예요.`; return; }
    try { images.push(await compressImage(blob)); renderThumbs(); msg.textContent = ''; }
    catch { msg.textContent = '사진을 읽지 못했어요.'; }
  }

  pasteEl.addEventListener('paste', e => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        const f = it.getAsFile(); if (f) addBlob(f);
      }
    }
    e.preventDefault();
  });
  pasteEl.addEventListener('click', () => pasteEl.focus());

  // ── 열기·닫기 ──
  const openGate = () => { if (gate) gate.hidden = false; };
  const closeGate = () => { if (gate) gate.hidden = true; };
  const openDetail = (withDownload = true) => {
    downloadOnSubmit = withDownload;
    images = [];
    ta.value = ''; emailEl.value = ''; kindEl.value = ''; msg.textContent = '';
    fillCats();
    catEl.value = CATEGORIES.some(c => c.id === S.cat) ? S.cat : (catEl.options[0] && catEl.options[0].value);
    fillVariants(catEl.value, S.variant);   // 현재 대분류/형태를 기본 선택으로
    renderThumbs();
    detail.hidden = false;
    setTimeout(() => kindEl.focus(), 0);
  };
  const closeDetail = () => { detail.hidden = true; };

  // PPT 다운로드 = 당근 게이트 먼저. 그냥 다운로드=바로 받기 / 개선사항 남기고 받기=상세 폼.
  if (btnDownload) btnDownload.addEventListener('click', openGate);
  $('fbGateNo')?.addEventListener('click', () => { closeGate(); doDownload(); });
  $('fbGateYes')?.addEventListener('click', () => { closeGate(); openDetail(true); });
  // 헤더 '개선요청' 버튼은 게이트 없이 상세 폼 직접 (여긴 다운로드 없이 전송만)
  if (btnFeedback) btnFeedback.addEventListener('click', () => openDetail(false));

  cancel.addEventListener('click', closeDetail);
  [gate, detail].forEach(ov => ov && ov.addEventListener('click', e => { if (e.target === ov) ov.hidden = true; }));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (gate && !gate.hidden) gate.hidden = true;
    else if (!detail.hidden) closeDetail();
  });

  // ── 전송 + 동시 다운로드 ──
  send.addEventListener('click', async () => {
    const text = ta.value.trim();
    const kind = kindEl.value;
    if (!kind) { popupWarn('<b>개선종류</b>(주황색 3번 칸)를<br>선택해주세요.', kindEl); return; }
    if (!text) { popupWarn('<b>상세 설명</b>을 입력해주세요.', ta); return; }
    const email = emailEl.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = '이메일 형식을 확인해주세요.'; emailEl.focus(); return; }
    if (!WEBAPP_URL) { msg.textContent = '아직 수집 주소가 설정되지 않았어요. (관리자 설정 필요)'; return; }

    const cat = catEl.value, variant = variantEl.value;
    const catName = (CATEGORIES.find(c => c.id === cat) || {}).name || cat;
    const v = getVariants(cat).find(x => x.id === variant);
    const variantName = v ? v.name : variant;

    send.disabled = true; msg.textContent = '보내는 중…';
    const payload = {
      kind, text, email,
      cat, catName,
      variant, variantName,
      images,                                // [dataURL,…] — Apps Script가 드라이브 저장
      ua: navigator.userAgent,
      at: new Date().toISOString(),
    };
    if (downloadOnSubmit) doDownload();      // 다운로드 게이트 경유면 전송과 동시에 PPT 다운로드
    try {
      await fetch(WEBAPP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      msg.textContent = downloadOnSubmit ? '보냈어요 · PPT 다운로드 완료 🙌' : '보냈어요. 고맙습니다! 🙌';
      setTimeout(closeDetail, 1200);
    } catch (e) {
      msg.textContent = downloadOnSubmit ? '전송은 실패했지만 PPT는 다운로드됐어요.' : '전송 실패 — 잠시 후 다시 시도해주세요.';
    } finally {
      send.disabled = false;
    }
  });
}
