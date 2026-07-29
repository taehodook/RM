// components/contrast/ctrRows.js — 대비 "행별 전환" 컴포넌트 (card() 미사용)
// 디자인 방향: 각 행이 [AS-IS 값(중립 면)] → [화살표] → [TO-BE 값(연포인트 면)]로 가로 전환.
//   좌우 둘 다 면 처리(R7 대등), 외곽 박스 없음(R8), 행 균일·간격 일정.
//   상단에 AS-IS / TO-BE 컬럼 라벨을 얇게 두어 구역 의미를 명확히(R1).
//   각 셀: 키워드(굵게)+설명(보조) → 좌측 정렬(R2).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, accentInk } from '../../colors.js';
import { S } from '../../state.js';

// 결정적 더미 — 행별 AS-IS/TO-BE 쌍 (서로 다른 키워드, 중복 없음)
// 설명은 2줄 분량(가로 폭 전체 활용)으로 작성 — 짧은 한 줄 설명은 우측 빈 면을 만든다.
const ROWS = [
  { ak: '수작업 집계', ad: '엑셀로 매일 3시간씩 수기 정리하고 취합 과정에서 누락과 중복이 자주 발생', bk: '자동 리포트', bd: '대시보드가 실시간으로 자동 집계해 별도 취합 작업 없이 즉시 확인 가능' },
  { ak: '부서별 단절', ad: '데이터가 팀마다 따로 관리되어 같은 지표도 부서별 숫자가 서로 다름', bk: '통합 플랫폼', bd: '전사 단일 소스로 일원화해 모든 부서가 동일한 기준 숫자를 공유' },
  { ak: '월 1회 결산', ad: '실적 확인까지 한 달이 걸려 문제를 발견해도 대응 시점을 놓침', bk: '일 단위 결산', bd: '매일 아침 전일 실적을 확인하고 이상 징후에 당일 바로 대응' },
  { ak: '경험 의존 판단', ad: '담당자 개인의 감과 경험에 따라 의사결정이 좌우되고 근거가 남지 않음', bk: '데이터 기반 판단', bd: '지표와 근거 데이터를 기반으로 객관적이고 추적 가능한 결정' },
  { ak: '높은 오류율', ad: '수기 입력 과정에서 오타·누락 오류가 빈번해 재작업 비용이 발생', bk: '검증 자동화', bd: '입력 단계에서 자동 검증 규칙을 적용해 오류를 사전에 차단' },
  { ak: '제한된 접근', ad: '사무실 PC에서만 조회할 수 있어 외근·출장 중에는 확인 불가', bk: '어디서나 접근', bd: '모바일과 웹 어디서든 동일한 화면으로 즉시 조회 가능' },
];

// accent=포인트색 hex, n=항목수(2~6, 좌우 각 n개), panelH=영역 높이 px
//   textMode='kw'면 설명 생략(키워드만), cardScale=폰트 크기 배율(패널 '높이' 슬라이더 연동)
//   panelW=영역 폭 px(멀티도식 좁은 구역 압축 판정용. 미지정=넓음으로 간주 → 기존 룩 불변)
export function ctrRows(accent, n, panelH, textMode = 'both', cardScale = 1, panelW = 9999) {
  const m = Math.min(Math.max(n, 2), ROWS.length);
  const showKw = textMode !== 'desc' && textMode !== 'none';
  const showDs = textMode !== 'kw' && textMode !== 'none';

  const l3 = tint(accent, 0.88);    // TO-BE 연포인트 면
  const aInk = accentInk(accent);   // 액센트 글자(밝은 액센트 자동 보정)

  // 좁은 구역(멀티도식, 폭<300): 셀 좌우 패딩·중앙 화살표 칼럼을 조여 텍스트 폭을 되살린다
  //   (ctrPanel narrow 압축과 동형). 넓은 무대(≥300)에선 전부 기존값 수렴 → 844×385 룩 불변.
  const narrow = panelW < 300;
  const gap = space.sm + 2;         // 행 간 간격
  const headH = 22;                 // 컬럼 라벨 줄
  const padH = narrow ? space.sm : space.lg;
  const midW = narrow ? 22 : space.xxl + 6;   // 중앙 화살표 칼럼 폭
  const innerGap = space.xs + 2;    // 키워드↔설명 간격

  // R14/R3: 칸을 panelH에 꽉 채우지 않는다 — 칸 높이는 콘텐츠 기반 고정값.
  //   단, 합계가 panelH를 절대 못 넘게(무대밖 결함) 가용 행높이 안에서 "설명 2줄 → 1줄 →
  //   키워드만" 순으로 밀도를 낮추며, 각 단계에서 들어가는 최대 폰트(13~26px)를 고른다.
  //   행높이는 반올림된 실제 px 합으로 검증 → 추정식 오차로 인한 1~5px 삐져나옴 차단.
  const avail = Math.floor((panelH - headH - gap * m) / m); // 행당 가용 높이
  let kwFs = 13, dsLines = 0, padV = space.sm - 2;
  // 밀도 사다리: 설명 2줄→1줄→0줄(키워드만). 단 desc-only(키워드 숨김)에선 0줄로 내려가면
  //   칸이 텅 빈다(빈노드 결함) → 최저 1줄 보장 + 키워드 줄 높이를 예산에서 제외.
  const lineOpts = showDs ? (showKw ? [2, 1, 0] : [2, 1]) : [0];
  outer:
  for (const lines of lineOpts) {
    for (let k = 26; k >= 13; k--) {
      const p = Math.min(space.md, Math.max(6, Math.round(k * 0.5))); // 폰트 연동 패딩(빽빽하면 축소)
      const h = p * 2 + (showKw ? Math.ceil(k * 1.25) : 0)
        + (lines ? (showKw ? innerGap : 0) + Math.ceil(Math.max(11, Math.round(k * 0.72)) * 1.42) * lines : 0);
      if (h <= avail) { kwFs = k; dsLines = lines; padV = p; break outer; }
    }
  }
  if (showDs && !showKw && dsLines === 0) dsLines = 1; // 어떤 경우에도 desc-only 칸을 비우지 않는다
  const kwBaseFs = kwFs * cardScale;
  kwFs = Math.max(11, Math.round(kwBaseFs * (+S.kwScale || 1)));
  let dsFs = Math.round(Math.max(11, kwBaseFs * 0.72 * (+S.descScale || 1)));
  // 좁은 구역: nowrap 키워드가 셀 텍스트 폭을 넘으면 실잘림 → 최장 키워드가 들어가는 폰트로
  //   축소(하한 11px). 말줄임·글자깨짐 대신 폰트 축소(브리프 확정 순서: 패딩→줄수→폰트).
  if (narrow) {
    const cellW = (panelW - midW - space.sm * 2) / 2;          // grid 칼럼 실폭(칼럼 gap=space.sm×2)
    const textW = Math.max(30, cellW - padH * 2);
    const maxLen = Math.max(...ROWS.slice(0, m).flatMap(r => [r.ak.length, r.bk.length]));
    const fitFs = Math.floor(textW / (maxLen * 0.92));         // 한글 자폭 ≈ 0.92em(공백 포함 근사)
    kwFs = Math.max(11, Math.min(kwFs, fitFs));
    dsFs = Math.max(11, Math.min(dsFs, kwFs));                 // 설명이 키워드보다 커지는 역전 방지
  }
  const kwLh = Math.ceil(kwFs * 1.25);                   // px 고정 line-height(잘림 방지)
  const dsLh = Math.ceil(dsFs * 1.42);
  const dsH = dsLh * dsLines;                            // 설명 박스 = 정확히 dsLines줄 높이 확보
  const rowH = padV * 2 + (showKw ? kwLh : 0) + (dsLines ? (showKw ? innerGap : 0) + dsH : 0); // 콘텐츠 기반 행높이(클리핑 불가) — 숨긴 kw 줄은 예산 제외
  const arFs = Math.round(Math.min(26, Math.max(15, rowH * 0.22)));
  // R12: 한글 어절 중간 꺾임 금지
  const kwSty = `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;word-break:keep-all`;
  const dsSty = `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${dsLines};`
    + `overflow:hidden;word-break:keep-all`;
  const kwMove = (+S.kwShiftY || 0) ? `transform:translateY(${Math.round(+S.kwShiftY)}px);` : '';
  const descMove = (+S.descShiftY || 0) ? `transform:translateY(${Math.round(+S.descShiftY)}px);` : '';

  // 셀(키워드 1줄 + 설명 2줄 고정, 좌측·상단 정렬) — AS-IS 중립 면 / TO-BE 연포인트 면
  //   R11: 같은 행 카드는 flex-start + 동일 패딩 → 키워드 시작 높이 일치.
  //   설명은 min-height로 2줄분(dsH px)을 항상 확보 → 받침 하단 잘림 없음.
  const cell = (bg, kw, kwColor, ds) =>
    `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;justify-content:${dsLines ? 'flex-start' : 'center'};gap:${innerGap}px;`
    + `background:${bg};border-radius:${radius.md}px;padding:${padV}px ${padH}px;min-width:0;box-sizing:border-box">`
    + (showKw ? `<div class="kw" data-el="kw" contenteditable="true" style="flex:none;font-weight:800;font-size:${kwFs}px;color:${kwColor};line-height:${kwLh}px;${kwSty};${kwMove}">${kw}</div>` : '')
    + (dsLines
      ? `<div class="desc" data-el="desc" contenteditable="true" style="flex:none;min-height:${dsH}px;font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:${dsLh}px;${dsSty};${descMove}">${ds}</div>`
      : '')
    + `</div>`;

  const rows = ROWS.slice(0, m).map(r =>
    cell(layer.l2, r.ak, ink.strong, r.ad)
    + `<div data-handle="line:corner" style="display:flex;align-items:center;justify-content:center;`
    + `font-size:${arFs}px;font-weight:700;color:${aInk};line-height:1">&#8594;</div>`
    + cell(l3, r.bk, ink.strong, r.bd) // kw는 쌩검정(교정#8) — TO-BE 강조는 면(l3)·화살표색이 담당
  ).join('');

  // 컬럼 라벨(센터 — 라벨 단독 키워드)
  const head = (txt, color) =>
    `<div data-node data-el="label" contenteditable="true" style="display:flex;align-items:flex-end;justify-content:center;`
    + `font-weight:800;font-size:12px;letter-spacing:1.5px;color:${color}">${txt}</div>`;

  // 콘텐츠 기반 고정 행높이 — 남는 세로 공간은 칸 "밖" 여백으로(align-content:center, R3/R14)
  return `<div style="display:grid;grid-template-columns:1fr ${midW}px 1fr;`
    + `grid-template-rows:${headH}px repeat(${m},${rowH}px);align-content:center;`
    + `gap:${gap}px ${space.sm}px;width:100%;height:100%;box-sizing:border-box;background:${layer.l1}">`
    + head('AS-IS', ink.soft) + `<div></div>` + head('TO-BE', aInk)
    + rows
    + `</div>`;
}
