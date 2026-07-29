// fonts.js — 폰트별 굵기 파일 매핑 + 동적 @font-face 지연 주입 (폰트 개편 2단계).
//   style.css는 폰트당 1굵기(Regular/Medium)만 등록한다(초기 로딩 절약). 사용자가 폰트를 고르거나
//   굵기를 바꾸려 하면, 그 폰트가 보유한 모든 굵기의 @font-face를 그때 주입한다(한 폰트 1회).
//   같은 font-family에 weight별 src를 등록 → CSS font-weight 값이 자동으로 맞는 파일을 쓴다(faux-bold 아님).
//   PPT export는 export.js가 별도로 굵기별 설치명으로 치환한다(웹 @font-face ≠ PPT 폰트명).

// weight(100~900) → 폰트폴더 파일명. 드롭다운 노출 7종 위주(나머지 프리셋 폰트는 1굵기라 생략 = faux).
export const FONT_WEIGHTS = {
  'Paperlogy': { 100: 'Paperlogy-1Thin.ttf', 200: 'Paperlogy-2ExtraLight.ttf', 300: 'Paperlogy-3Light.ttf', 400: 'Paperlogy-4Regular.ttf', 500: 'Paperlogy-5Medium.ttf', 600: 'Paperlogy-6SemiBold.ttf', 700: 'Paperlogy-7Bold.ttf', 800: 'Paperlogy-8ExtraBold.ttf', 900: 'Paperlogy-9Black.ttf' },
  'S-Core Dream': { 100: 'SCDream1.otf', 200: 'SCDream2.otf', 300: 'SCDream3.otf', 400: 'SCDream4.otf', 500: 'SCDream5.otf', 600: 'SCDream6.otf', 700: 'SCDream7.otf', 800: 'SCDream8.otf', 900: 'SCDream9.otf' },
  'Freesentation': { 100: 'Freesentation-1Thin.ttf', 200: 'Freesentation-2ExtraLight.ttf', 300: 'Freesentation-3Light.ttf', 400: 'Freesentation-4Regular.ttf', 500: 'Freesentation-5Medium.ttf', 600: 'Freesentation-6SemiBold.ttf', 700: 'Freesentation-7Bold.ttf', 800: 'Freesentation-8ExtraBold.ttf', 900: 'Freesentation-9Black.ttf' },
  'AtoZ': { 100: '에이투지체-1Thin.ttf', 200: '에이투지체-2ExtraLight.ttf', 300: '에이투지체-3Light.ttf', 400: '에이투지체-4Regular.ttf', 500: '에이투지체-5Medium.ttf', 600: '에이투지체-6SemiBold.ttf', 700: '에이투지체-7Bold.ttf', 800: '에이투지체-8ExtraBold.ttf', 900: '에이투지체-9Black.ttf' },
  'Pretendard': { 100: 'Pretendard-Thin.otf', 200: 'Pretendard-ExtraLight.otf', 300: 'Pretendard-Light.otf', 400: 'Pretendard-Regular.otf', 500: 'Pretendard-Medium.otf', 600: 'Pretendard-SemiBold.otf', 700: 'Pretendard-Bold.otf', 800: 'Pretendard-ExtraBold.otf', 900: 'Pretendard-Black.otf' },
  'Noto Sans KR': { 200: 'NotoSansKR-ExtraLight.ttf', 300: 'NotoSansKR-Light.ttf', 400: 'NotoSansKR-Regular.ttf', 500: 'NotoSansKR-Medium.ttf', 600: 'NotoSansKR-SemiBold.ttf', 700: 'NotoSansKR-Bold.ttf', 800: 'NotoSansKR-ExtraBold.ttf', 900: 'NotoSansKR-Black.ttf' },
  'Gmarket Sans': { 300: 'GmarketSansTTFLight.ttf', 500: 'GmarketSansTTFMedium.ttf', 700: 'GmarketSansTTFBold.ttf' },
  'Montserrat': { 100: 'Montserrat-Thin.ttf', 200: 'Montserrat-ExtraLight.ttf', 300: 'Montserrat-Light.ttf', 400: 'Montserrat-Regular.ttf', 500: 'Montserrat-Medium.ttf', 600: 'Montserrat-SemiBold.ttf', 700: 'Montserrat-Bold.ttf', 800: 'Montserrat-ExtraBold.ttf', 900: 'Montserrat-Black.ttf' },
};

export const WEIGHT_LABEL = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };

// font-family 문자열("...","..." → 첫 패밀리명)에서 순수 폰트명 추출.
export function famOf(family) { return (family || '').split(',')[0].replace(/["']/g, '').trim(); }

const injected = new Set();
// 선택 폰트가 보유한 모든 굵기의 @font-face를 head에 1회 주입(이후 CSS font-weight로 자동 선택).
export function injectFontWeights(family) {
  const fam = famOf(family);
  if (injected.has(fam)) return;
  injected.add(fam);
  const map = FONT_WEIGHTS[fam];
  if (!map) return;                              // 매핑 없는 폰트(1굵기 프리셋)는 faux-bold로 폴백
  const css = Object.entries(map)
    .map(([w, file]) => `@font-face{font-family:"${fam}";src:url("/폰트/${file}");font-weight:${w};font-display:swap;}`)
    .join('');
  const st = document.createElement('style');
  st.dataset.fontWeights = fam;
  st.textContent = css;
  document.head.appendChild(st);
}

// 현재 폰트가 지원하는 굵기 목록(오름차순 weight 배열). 매핑 없으면 빈 배열(굵기 선택 UI 숨김).
export function weightsOf(family) {
  const map = FONT_WEIGHTS[famOf(family)];
  return map ? Object.keys(map).map(Number).sort((a, b) => a - b) : [];
}
