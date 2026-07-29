// components/timeline/tlRail.js — 타임라인 "레일 카드" 컴포넌트 (card() 미사용)
// 디자인 방향(IR 연혁식): 세로 연속 레일 + 좌측 날짜 컬럼(accent) + 레일 위 번호 디스크
//   + 우측 토큰 카드(키워드+설명). 기존 tl-axis(가는 선+떠있는 compact)와 달리 각 마일스톤이
//   한 단위로 읽히고, 시점(연도)이 좌측에 정렬돼 스캔이 쉽다. 절제된 그래픽(레일·디스크)만 사용.
import { space, radius, ink, layer, surface } from '../../tokens.js';
import { tint, onColor } from '../../colors.js';
import { S } from '../../state.js';
import { iconOverride } from '../../content.js';

const KW = ['창업 / 설립', '시드 투자 유치', '제품 정식 출시', '시장 점유 확대', '시리즈 A', '해외 진출', '흑자 전환', '코스닥 상장'];
const DESC = [
  '핵심 멤버로 법인 설립',
  '초기 자금 확보·팀 구성',
  '첫 정식 버전 시장 공개',
  '주요 고객사 레퍼런스 확보',
  '대규모 투자로 성장 가속',
  '글로벌 거점 마련',
  '안정적 수익 구조 달성',
  '공개 시장 데뷔',
];

function railIconSvg(i, sz) {
  const sw = Math.max(1.8, Math.round(sz * 0.09));
  const common = `width:${sz}px;height:${sz}px;display:block;color:${ink.strong}`;
  const attrs = `fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;
  const k = i % 6;
  if (k === 0) return `<svg viewBox="0 0 24 24" style="${common}"><polyline ${attrs} points="4 14 10 14 10 6 20 6"/><polyline ${attrs} points="16 3 20 6 16 9"/><circle cx="5" cy="18" r="2" fill="currentColor"/></svg>`;
  if (k === 1) return `<svg viewBox="0 0 24 24" style="${common}"><rect x="5" y="5" width="14" height="14" rx="3" ${attrs}/><line x1="8" y1="12" x2="16" y2="12" ${attrs}/><line x1="12" y1="8" x2="12" y2="16" ${attrs}/></svg>`;
  if (k === 2) return `<svg viewBox="0 0 24 24" style="${common}"><circle cx="12" cy="12" r="7" ${attrs}/><polyline points="8.5 12.5 11 15 16 9" ${attrs}/></svg>`;
  if (k === 3) return `<svg viewBox="0 0 24 24" style="${common}"><rect x="4" y="7" width="16" height="10" rx="2" ${attrs}/><line x1="8" y1="7" x2="8" y2="17" ${attrs}/><line x1="16" y1="7" x2="16" y2="17" ${attrs}/></svg>`;
  if (k === 4) return `<svg viewBox="0 0 24 24" style="${common}"><circle cx="12" cy="12" r="7" ${attrs}/><line x1="12" y1="8" x2="12" y2="16" ${attrs}/><line x1="9" y1="11" x2="15" y2="11" ${attrs}/></svg>`;
  return `<svg viewBox="0 0 24 24" style="${common}"><polyline points="5 15 9 11 13 14 19 8" ${attrs}/><polyline points="15 8 19 8 19 12" ${attrs}/><line x1="5" y1="19" x2="19" y2="19" ${attrs}/></svg>`;
}

// accent=포인트색 hex, n=항목수(3~7), panelH=영역 높이 px
export function tlRail(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), KW.length);
  const s = surface(accent);
  const startYear = Math.max(2019, 2027 - m);

  const RAILX = 17;                     // 레일 세로 위치(%) — 좌측 날짜 컬럼 다음
  const rowGap = Math.max(7, Math.min(13, panelH / m * 0.12));
  const slotH = panelH / m;             // 한 항목 세로 슬롯
  const cardH = Math.max(38, Math.min(slotH - rowGap, slotH * 0.76)); // 겹쳐 보이지 않도록 슬롯 여백 우선
  const kwFs = Math.round(Math.min(17, Math.max(13, cardH * 0.30)));
  const descFs = Math.round(Math.max(11, kwFs * 0.80));
  const yearFs = Math.round(Math.min(16, Math.max(12, cardH * 0.26)));
  const disc = Math.round(Math.min(24, Math.max(18, cardH * 0.32)));
  const lw = 2.5;
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const showIcon = (S.tlRailIcon || 'on') !== 'off';

  // 아이콘 정사각 박스(디스크 우측·카드 좌측) — data-el="icon" 규약으로 resize.js 선택/교체 배선을 그대로 탄다.
  //   크기는 tlRailIconSize×iconScale(코너 드래그) 반영. 카드 left를 박스 폭만큼 calc로 민다.
  //   결정론 좌표(노드와 같은 y%). 기본 cell=text여도 아이콘은 보인다.
  const iconScale = Math.max(0.5, Math.min(1.4, (S.iconScale == null ? 1 : +S.iconScale) * (S.tlRailIconSize == null ? 1 : +S.tlRailIconSize)));
  const boxSz = Math.round(Math.max(20, Math.min(34, cardH * 0.62, slotH - rowGap) * iconScale));
  const gapMul = Math.max(0.45, Math.min(2, +S.tlRailIconGap || 1));
  const cardGapMul = Math.max(0.45, Math.min(2, +S.tlRailCardGap || 1));
  const iconGap = Math.round(disc / 2 + space.sm * gapMul);      // 디스크 우측 끝 ~ 박스 사이 여백
  const cardGap = Math.round(space.md * cardGapMul);             // 박스 우측 ~ 카드 여백
  const yearGap = Math.max(8, Math.round(disc * 0.38));           // 연도 텍스트 우측 끝 ~ 번호 원 좌측 최소 여백
  const yearW = `calc(${RAILX}% - ${Math.round(disc / 2 + yearGap)}px)`;
  const iconLeftCss = `calc(${RAILX}% + ${iconGap}px)`;
  const cardLeftCss = showIcon
    ? `calc(${RAILX}% + ${iconGap + boxSz + cardGap}px)`
    : `calc(${RAILX}% + ${Math.round(disc / 2) + space.lg}px)`;

  // 연속 레일: 첫 노드 중심 ~ 마지막 노드 중심
  const firstC = (0.5 / m * 100), lastC = ((m - 0.5) / m * 100);
  const rail = `<div style="position:absolute;left:${RAILX}%;top:${firstC}%;bottom:${100 - lastC}%;`
    + `width:${lw}px;transform:translateX(-50%);background:${tint(accent, 0.66)};border-radius:${lw}px"></div>`;

  const items = [...Array(m).keys()].map(i => {
    const y = (i + 0.5) / m * 100;
    const year = startYear + i;
    const yearEl = `<div contenteditable="true" style="position:absolute;left:0;width:${yearW};max-width:${RAILX - 3}%;top:${y}%;`
      + `transform:translateY(-50%);text-align:right;font-weight:800;font-size:${yearFs}px;color:${s.numInk};letter-spacing:.01em">${year}</div>`;
    const node = `<div class="circledisc" style="position:absolute;left:${RAILX}%;top:${y}%;transform:translate(-50%,-50%);`
      + `width:${disc}px;height:${disc}px;border-radius:50%;background:${accent};`
      + `display:flex;align-items:center;justify-content:center;z-index:2;`
      + `box-shadow:0 0 0 3px ${layer.l1}">`
      + `<span style="font-weight:800;font-size:${Math.round(disc * 0.5)}px;color:${onColor(accent)}">${i + 1}</span></div>`;
    // 아이콘 박스: 사용자 교체(iconOverride) SVG 우선, 없으면 기본 tabler 글리프. 색=쌩검정, 테두리=accent.
    const ov = iconOverride(i);
    const iconSz = Math.round(boxSz * 0.56);
    const iconInner = ov
      ? `<span data-usericon style="display:flex;align-items:center;justify-content:center;width:${iconSz}px;height:${iconSz}px;color:${ink.strong}">${ov}</span>`
      : railIconSvg(i, iconSz);
    const iconBox = showIcon ? `<div data-el="icon" style="position:absolute;left:${iconLeftCss};top:${y}%;transform:translateY(-50%);`
      + `width:${boxSz}px;height:${boxSz}px;box-sizing:border-box;border:2px solid ${accent};border-radius:${radius.md}px;`
      + `background:${layer.l1};display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;z-index:2">${iconInner}</div>` : '';
    const card = `<div data-node style="position:absolute;left:${cardLeftCss};right:0;top:${y}%;`
      + `transform:translateY(-50%);height:${cardH}px;box-sizing:border-box;`
      + `background:${layer.l2};border-radius:${radius.md}px;padding:${Math.round(cardH * 0.16)}px ${space.lg}px;`
      + `display:flex;flex-direction:column;justify-content:center;overflow:hidden">`
      + `<div contenteditable="true" style="font-weight:700;font-size:${kwFs}px;color:${ink.strong};line-height:1.2;max-width:100%;${ell}">${KW[i]}</div>`
      + `<div contenteditable="true" style="font-weight:500;font-size:${descFs}px;color:${ink.soft};line-height:1.3;margin-top:2px;max-width:100%;${ell}">${DESC[i]}</div>`
      + `</div>`;
    return yearEl + node + iconBox + card;
  }).join('');

  return `<div style="position:relative;width:100%;height:100%;box-sizing:border-box;background:${layer.l1}">${rail}${items}</div>`;
}
