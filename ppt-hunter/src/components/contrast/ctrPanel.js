// components/contrast/ctrPanel.js — 대비(AS-IS/TO-BE) "대칭 패널 전환" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌(중립 l2 면 패널, AS-IS 항목 리스트) ↔ 우(연포인트 l3 면 패널, TO-BE 항목 리스트).
//   양 패널 동일 구조·크기·패딩·행수(R7 좌우대칭). 강조는 면 진하기(l3)와 글자색으로만.
//   중앙 전환 표시 = accent 원배지 + → 글리프 1개(절제, R10). 외곽 테두리 0(R8).
// 각 항목: 키워드(굵게)+설명(보조) → 좌측 정렬(R2). 텍스트 ellipsis, 폰트 ≥11px, 순검정 금지.
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';
import { S } from '../../state.js';

// 결정적 더미 — 좌(문제)·우(해결) 1:1 대응, 키워드 전부 상이(더미중복 금지)
const ASIS_KW = ['수작업 처리', '정보 분산', '느린 승인', '오류 빈발', '비용 증가', '대응 지연'];
const ASIS_DS = [
  '담당자가 엑셀로 일일이 집계해 마감 때마다 야근이 반복되는 구조',
  '부서별 자료가 제각각 관리되어 같은 숫자도 서로 다르게 보고됨',
  '서면 결재 단계가 많아 완료까지 평균 3일 이상 걸리는 프로세스',
  '같은 데이터를 여러 번 입력하며 단순 실수가 매월 반복해 발생',
  '노후 시스템 유지보수에 인력이 상시 투입되어 고정비가 계속 증가',
  '고객 문의가 여러 채널에 흩어져 처리까지 하루 이상 걸리는 상황',
];
const TOBE_KW = ['자동 집계', '통합 관리', '즉시 결재', '오류 차단', '비용 절감', '신속 대응'];
const TOBE_DS = [
  '시스템이 실시간으로 자동 산출해 마감 작업 없이 바로 확인 가능',
  '단일 플랫폼에서 일원화 운영되어 전 부서가 같은 숫자로 소통',
  '전자결재 도입으로 당일 처리 완료, 병목 구간을 원천 제거',
  '입력 단계 검증 로직으로 오류를 사전에 차단해 재작업 제로화',
  '클라우드 전환으로 운영 인력 투입을 최소화해 고정비를 절감',
  '접수 채널 통합과 자동 분류로 1시간 내 회신 체계를 구축',
];

// accent=포인트색 hex, n=좌우 각 항목수(2~6), panelH=영역 높이 px
//   textMode='kw'면 설명 생략(키워드만), cardScale=폰트 크기 배율(패널 '높이' 슬라이더 연동)
export function ctrPanel(accent, n, panelH, textMode = 'both', cardScale = 1, panelW = 9999) {
  const m = Math.min(Math.max(n, 2), 6);
  const showDs = textMode !== 'kw' && textMode !== 'none';
  const showKw = textMode !== 'desc' && textMode !== 'none';

  const l2 = layer.l2;               // 좌 패널 면(중립 회색)
  const l3 = tint(accent, 0.88);     // 우 패널 면(연포인트)
  const aInk = accentInk(accent);    // 연면 위 강조 글자(대비 확보)

  // 좁은 구역(멀티도식): 좌우 2패널 구조는 유지하되 패딩·행높이·설명줄수를 조여 텍스트 폭을 확보한다.
  //   폭<350px면 기존 패딩(pad 24 + 행 18)이 텍스트 폭을 14~54px까지 눌러 키워드가 실잘림/세로 낙하했다
  //   (330px 구역 실증: 임계 300에선 원패딩이라 kw 1개 잘림) → 패딩 축소로 텍스트 폭을 되살리고,
  //   낮은 구역은 행높이·설명줄수를 자동 감축(잘림 없이 줄 수만 줄임).
  //   넓은 무대(≥350px)에선 아래 값이 전부 기존값으로 수렴 → 844×385 룩 불변.
  const narrow = panelW < 350;
  const pad = narrow ? space.sm : space.xl;       // 패널 내부 패딩(좁으면 축소)
  const rowPadV = narrow ? space.xs : space.sm;   // 행 상하 패딩
  const rowPadH = narrow ? space.sm : space.lg;   // 행 좌우 패딩
  const headH = 26;                  // 헤더 라벨 높이
  const headMb = space.md;           // 헤더 아래 간격
  const rowGap = space.sm + 2;       // 항목 행 간격(좌우 동일)

  // 패널 내부 가용 높이 → 행 높이/폰트 (좌우 동일 계산식 = 대칭의 핵심)
  // 행 높이 상한(R3): 큰 칸에 작은 글자 덩그러니 금지 — 남는 높이는 행 묶음을 세로 중앙 배치
  const innerH = panelH - pad * 2 - headH - headMb;
  const rowMax = 118;
  const rowH = Math.min(rowMax, Math.max(narrow ? 22 : 44, (innerH - rowGap * (m - 1)) / m));
  // 칸 크기 연동 폰트(R14): 키워드 = 행높이의 0.20 비례(13~26px), 설명 = 0.72배 — cardScale로 사용자 크기 조절
  const kwBaseFs = Math.min(26, Math.max(13, rowH * 0.20)) * cardScale;
  const kwFs = Math.max(11, Math.round(kwBaseFs * (+S.kwScale || 1)));
  const dsFs = Math.max(11, Math.round(kwBaseFs * 0.72 * (+S.descScale || 1)));
  // 한글 어절 보존(R12): keep-all — "데/이터로" 식 어절 중간 꺾임 금지
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;word-break:keep-all';
  // 설명 줄 수: 넓은 무대는 3줄 고정(룩 불변). 좁은 구역은 행 높이에 맞춰 3→0으로 감축(말줄임·잘림 없이 줄 수만).
  const kwLh = Math.ceil(kwFs * 1.2), dsLh = Math.ceil(dsFs * 1.35);
  let descLinesN = 3;
  if (narrow) {
    const budget = rowH - rowPadV * 2 - (showKw ? kwLh + space.xs : 0);
    descLinesN = Math.max(0, Math.min(3, Math.floor(budget / dsLh)));
    if (!showKw && showDs) descLinesN = Math.max(1, descLinesN);   // desc-only 칸을 비우지 않음
  }
  const showDsRow = showDs && descLinesN >= 1;
  const clampN =
    'overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;'
    + `-webkit-line-clamp:${descLinesN};line-clamp:${descLinesN};word-break:keep-all`;
  const kwMove = (+S.kwShiftY || 0) ? `transform:translateY(${Math.round(+S.kwShiftY)}px);` : '';
  const descMove = (+S.descShiftY || 0) ? `transform:translateY(${Math.round(+S.descShiftY)}px);` : '';

  // 한 패널을 그리는 공통 함수 — 좌/우가 똑같은 구조로 처리됨(R7)
  // bg=패널 면색, label=AS-IS/TO-BE, labelInk=라벨색, kws/dss=항목, kwInk=키워드색
  const panel = (bg, label, labelInk, kws, dss, kwInk) => {
    const header =
      `<div data-node data-el="label" contenteditable="true" style="display:flex;align-items:center;height:${headH}px;flex:0 0 auto;`
      + `margin-bottom:${headMb}px;font-weight:800;font-size:15px;letter-spacing:0.04em;`
      + `font-family:Montserrat,sans-serif;color:${labelInk};${ell}">${label}</div>`;

    const rows = [...Array(m).keys()].map(i => {
      // 항목 = 흰 면(l1) 행 카드: 키워드+설명 세로 적층·세로 중앙(R14), 좌측 정렬(R2)
      // 설명은 2~3줄 허용(clamp3)으로 가로 폭 전체를 활용 — 1줄 ellipsis 금지
      return `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;justify-content:center;`
        + `gap:${space.xs}px;flex:1 1 0;min-height:0;max-height:${rowMax}px;background:${layer.l1};`
        + `border-radius:${radius.md}px;padding:${rowPadV}px ${rowPadH}px">`
        + (showKw ? `<div class="kw" data-el="kw" contenteditable="true" style="font-weight:800;font-size:${kwFs}px;color:${kwInk};line-height:1.2;${ell};${kwMove}">${kws[i]}</div>` : '')
        + (showDsRow ? `<div class="desc" data-el="desc" contenteditable="true" style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.35;${clampN};${descMove}">${dss[i]}</div>` : '')
        + `</div>`;
    }).join('');

    // 행 묶음 래퍼: 행 높이 상한으로 남는 공간은 세로 중앙 정렬(R3 — 휑한 면 방지)
    const body = `<div style="display:flex;flex-direction:column;justify-content:center;`
      + `gap:${rowGap}px;flex:1 1 auto;min-height:0">${rows}</div>`;

    return `<div data-node data-handle="card:corner" style="display:flex;flex-direction:column;flex:1 1 0;min-width:0;height:100%;`
      + `background:${bg};border-radius:${radius.lg}px;padding:${pad}px">${header}${body}</div>`;
  };

  const left = panel(l2, 'AS-IS', ink.soft, ASIS_KW, ASIS_DS, ink.strong);
  const right = panel(l3, 'TO-BE', aInk, TOBE_KW, TOBE_DS, ink.strong); // kw는 쌩검정(교정#8) — TO-BE 강조는 면(l3)·라벨색이 담당

  // 중앙 전환 배지 — accent 풀필 원 1개 + → 글리프(사선 path 회피). 좁은 구역은 배지·여백 축소(칼럼 폭 확보).
  const midSz = narrow ? 28 : 38;
  const mid = `<div data-node data-handle="line:corner" style="display:flex;align-items:center;justify-content:center;flex:0 0 auto;`
    + `align-self:center;width:${midSz}px;height:${midSz}px;border-radius:50%;background:${accent};`
    + `color:${onColor(accent)};font-weight:800;font-size:${narrow ? 15 : 18}px;line-height:1;margin:0 ${narrow ? space.xs : space.sm}px">&#8594;</div>`;

  return `<div style="display:flex;align-items:stretch;width:100%;height:100%;background:${layer.l1}">`
    + `${left}${mid}${right}</div>`;
}
