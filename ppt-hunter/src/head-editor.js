// head-editor.js — 헤드메시지 템플릿을 "요소(element) 목록 데이터"로 렌더하고, 로컬에서 각 요소를
//   드래그·슬라이더로 튜닝한 뒤 JSON으로 저장/불러온다.
// ⛔ 공개/로컬 노출 경계 (2026-07-27 사용자 확정 — 2026-07-23 결정을 갱신)
//    공개 배포: 템플릿 **선택 피커만** 노출한다.
//    로컬 전용: 레이아웃 편집 일체 — 편집 토글·슬라이더·숫자칸·정렬 버튼·드래그 오버레이·
//               설정 저장/불러오기. 프리셋 조작 UI를 공개판에 내보내지 않는다는 절대 규칙의 연장이다.
//    헤드 렌더 자체(buildHead·applyHeadLayout)는 가드 없이 항상 동작한다.
import { S, set, subscribe } from './state.js';

const IS_LOCAL_HOST = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
// 배포판: 편집 도구 DOM을 숨기는 데 그치지 않고 **통째로 제거**한다(숨김만 하면 devtools로 되살아난다).
function stripEditTools() {
  document.getElementById('headEditToggle')?.remove();
  document.getElementById('headEditTools')?.remove();
  document.getElementById('headLoadInput')?.remove();
  document.querySelector('.head-layout-overlay')?.remove();
  document.getElementById('stage')?.classList.remove('head-editing');
  document.body.classList.remove('head-editor-focus');
}

// ── 좌표계 ─────────────────────────────────────────────────────────────────
//   본문 왼끝 = x0, .head 상단 = y0. 슬라이드 상단 끝 = y-42, 판 왼끝 = x-30(전폭 bleed).
const SIDE_PAD = 30;               // .pad 좌우 여백
const CONTENT_W = 880;             // 본문 콘텐츠 폭
const BLEED_W = CONTENT_W + SIDE_PAD * 2;   // 940 — 판 전폭

// ── 색 토큰 ────────────────────────────────────────────────────────────────
const COLORS = {
  acc: 'var(--accent)',
  accDark: 'color-mix(in srgb,var(--accent) 70%,#000)',
  accSoft: 'color-mix(in srgb,var(--accent) 14%,#fff)',
  accLine: 'color-mix(in srgb,var(--accent) 30%,transparent)',   // 구분선용 — 포인트색 30% 투명
  white: '#fff',
  ink: '#000',
  line: '#E1E5EA',
  none: 'transparent',
};
const col = token => (token == null ? null : (COLORS[token] || token));

// ── 슬롯 3원칙 (2026-07-26 사용자 확정) ─────────────────────────────────────
//   헤드는 「챕터라벨 / 헤드메시지(제목) / 부연설명」 **3종 중 2~3개 조합**이다.
//   nav·info·slogan·tabA·tabB 는 독립 슬롯이 아니라 "챕터라벨 계열의 위치 변주"이므로
//   모든 텍스트 요소에 slotKind:'label'|'title'|'sub' 를 달아 3계열로 귀속시킨다.
//   (slot 은 텍스트 보관 키라 그대로 두고, slotKind 만 추가 — 렌더·저장 동작은 무변경.)
//
//   ┌ id ─────────────────┬ 라벨(label) ─────────┬ 제목 ┬ 부연 ┬ 조합 ─────────────┐
//   │ a1-rail             │ —                    │  ●   │  ●   │ 제목+부연          │
//   │ a2-edge             │ label                │  ●   │  —   │ 라벨+제목          │
//   │ a3-margin           │ label                │  ●   │  —   │ 라벨+제목          │
//   │ a4-rail-nav         │ label, nav           │  ●   │  —   │ 라벨×2+제목        │
//   │ b5-band             │ label                │  ●   │  ●   │ 라벨+제목+부연     │
//   │ b7-strip            │ meta, info           │  ●   │  —   │ 라벨×2+제목        │
//   │ b9-numtab           │ num, label           │  ●   │  —   │ 라벨×2+제목        │
//   │ b10-numtab-frame    │ num, label, nav      │  ●   │  ●   │ 라벨×3+제목+부연   │
//   │ d13-capsule         │ cap                  │  ●   │  —   │ 라벨+제목          │
//   │ d14-soft-capsule    │ cap                  │  ●   │  —   │ 라벨+제목          │
//   │ d15-tab-pair        │ tabA, tabB           │  ●   │  —   │ 라벨×2+제목        │
//   │ e17-center-capsule  │ cap                  │  ●   │  ●   │ 라벨+제목+부연     │
//   │ e18-center-frame    │ —                    │  ●   │  ●   │ 제목+부연          │
//   │ g24-opposite        │ label                │  ●   │  —   │ 라벨+제목          │
//   │ g26-slogan          │ label, slogan        │  ●   │  —   │ 라벨×2+제목        │
//   └─────────────────────┴──────────────────────┴──────┴──────┴────────────────────┘
//   ※ 텍스트가 아닌 요소(bar/band/strip/frame/rule/deco…)는 골격 장식이라 슬롯이 없다.
//
// ── 22종 템플릿 데이터 (표시 번호는 배열 순서에서 파생) ─────────────────────
// 각 항목: [id, label, meta{headH,headGap,bodyL,bodyR}, els[]]
// 좌표·크기는 2026-07-27 사용자 튜닝 JSON(slidehunter-head-layout/v5)을 기본값으로 승계한 값이다.
// 요소 옵션: anchorBottom=아래끝 맞춤 그룹, nogrow=PPT 텍스트박스 폭 확장 제외, r=배열이면 4모서리 개별 반경.
const TEMPLATES = [
  // a1은 사용자 튜닝 정본(2026-07-23 JSON rail: headH42·gap15·bar 8×52@y-16·title y-18 size30·sub y18 size16) 승계 —
  // 부팅 기본값이라 headH를 늘리면 본문이 줄어 게이트 회귀(93건 실측). 좌표는 손대지 말 것.
  // 2026-07-26: 챕터라벨 제거(사용자 확정) → 제목+부연 2슬롯.
  ['a1-rail', '세로 바 + 제목·부연', { headH: 42, headGap: 15 }, [
    { key: 'bar', kind: 'box', x: 0, y: -16, w: 8, h: 52, fill: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 20, y: -16, w: 860, h: 35.9, size: 29 },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 20, y: 17.9, w: 860, h: 21.1, size: 13.7 },
  ]],
  ['a2-edge', '왼끝 블록 + 2줄 메시지', { headH: 47, headGap: 14 }, [
    { key: 'bar', kind: 'box', x: -30, y: -20, w: 34, h: 64, fill: 'accDark' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 12, y: -20, w: 400, h: 16, size: 13, color: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 12, y: -0.8, w: 868, h: 61.5, size: 35 },
  ]],
  ['a3-margin', '여백 레일 + 미니 바', { headH: 42, headGap: 14 }, [
    { key: 'vline', kind: 'line', vert: true, x: -20, y: -42, w: 1.5, h: 530, fill: 'line' },
    { key: 'dot', kind: 'box', x: -24, y: -6, w: 8, h: 8, r: 99, fill: 'ink' },
    { key: 'minibar', kind: 'box', x: -24, y: 10, w: 8, h: 29, fill: 'acc' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -10, w: 400, h: 16, size: 13, color: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 8, w: 860, h: 60, size: 25 },
  ]],
  // title.w 700→530: 우측 nav(좌끝 560) 와 박스가 겹쳐 fitHeadText 충돌축소가 걸리면 size 44 가 죽는다.
  ['a4-rail-nav', '세로 바 + 목차 내비', { headH: 51, headGap: 14 }, [
    { key: 'bar', kind: 'box', x: 0, y: -14, w: 7, h: 50, fill: 'acc' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 18, y: -14, w: 400, h: 16, size: 13, color: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 18, y: 4, w: 498.5, h: 26, size: 34 },
    { key: 'nav', kind: 'text', slot: 'nav', slotKind: 'label', x: { right: 0 }, y: 28, w: 320, h: 16, size: 12, align: 'right', text: '서론 · 방법 · 결과 · 결론' },
  ]],
  ['b5-band', '전폭 띠 + 좌 보조탭', { headH: 59, headGap: 14 }, [
    { key: 'band', kind: 'box', x: -30, y: -42, w: 'bleed', h: 91, fill: 'acc' },
    { key: 'subtab', kind: 'box', x: -30, y: -42, w: 30, h: 91, fill: 'accDark' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 18, y: -29, w: 400, h: 15, size: 10, color: 'white' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 18, y: -17, w: 700, h: 34, size: 30.5, color: 'white' },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 18, y: 20, w: 700, h: 18, size: 13, color: 'white' },
  ]],
  // 2026-07-26: 챕터라벨(meta)이 상단 정보줄에 떠 있어 뜬금없다는 지적 → 띠(strip -16~58) 안,
  //   제목 바로 위로 이동(y-6, x26 = 제목과 좌측 정렬). strip 뒤에 붙여야 띠에 가리지 않는다.
  ['b7-strip', '정보줄 + 메시지 띠', { headH: 96, headGap: 16 }, [
    { key: 'info', kind: 'text', slot: 'info', slotKind: 'label', x: { right: 0 }, y: -38, w: 300, h: 14, size: 11, align: 'right', text: '프로젝트명 · 14' },
    { key: 'hairline', kind: 'line', x: -30, y: -24, w: 'bleed', h: 1, fill: 'line' },
    { key: 'strip', kind: 'box', x: -30, y: -16, w: 'bleed', h: 74, fill: 'accSoft' },
    { key: 'deco1', kind: 'box', x: 0, y: 4, w: 16.25, h: 29.25, fill: 'accDark' },
    { key: 'deco2', kind: 'box', x: 9.75, y: 10.5, w: 16.25, h: 29.25, fill: 'acc' },
    { key: 'meta', kind: 'text', slot: 'label', slotKind: 'label', x: 36.5, y: -7.8, w: 411.5, h: 14, size: 11, color: 'accDark' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 36.5, y: 9.8, w: 843.5, h: 40, size: 30 },
  ]],
  // 08(사선 투톤 띠) 폐기 — 사용자 확정 2026-07-27.
  // 09·10 = 번호 탭 2종(2026-07-27 신설). 근거 = 본문템플릿예시.pptx 7장 실측(mockups/head-number-tab-variants.html).
  //   탭 좌측 끝단 = 본문카드 좌측 끝단(design x0), 탭은 슬라이드 최상단(y-42)에 밀착한 "아래 두 모서리만 둥근" 사각.
  ['b9-numtab', '번호 탭 기본형', { headH: 42, headGap: 12 }, [
    { key: 'tab', kind: 'box', x: 0, y: -42, w: 47, h: 68.5, r: [0, 0, 8, 8], fill: 'acc' },
    { key: 'num', kind: 'text', slot: 'num', slotKind: 'label', x: 4, y: -8.5, w: 47, h: 26, size: 20, color: 'white', align: 'center', weight: 800, nogrow: true, text: '01' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 57, y: -26.5, w: 400, h: 16, size: 13, color: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 57, y: -9.5, w: 823, h: 36, size: 30 },
  ]],
  // 10 = 09와 탭·번호·라벨·제목이 완전히 동일하고, 아래에 설명 프레임만 더 붙는다(사용자 확정 2026-07-27).
  //   두 템플릿의 차이는 "헤드 아래 설명 층 유무" 하나뿐이어야 한다 — 탭 크기까지 다르면 별개 구조로 안 읽힌다.
  ['b10-numtab-frame', '번호 탭 + 설명 프레임', { headH: 72, headGap: 14 }, [
    { key: 'tab', kind: 'box', x: 0, y: -42, w: 47, h: 68.5, r: [0, 0, 8, 8], fill: 'acc' },
    { key: 'num', kind: 'text', slot: 'num', slotKind: 'label', x: 4, y: -8.5, w: 47, h: 26, size: 20, color: 'white', align: 'center', weight: 800, nogrow: true, text: '01' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 57, y: -26.5, w: 400, h: 16, size: 13, color: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 57, y: -9.5, w: 823, h: 36, size: 30 },
    { key: 'descFrame', kind: 'box', x: 0, y: 36, w: 'body', h: 34, fill: 'accSoft' },
    { key: 'chkbox', kind: 'box', x: 11, y: 45.5, w: 15, h: 15, r: 2.5, fill: 'white', stroke: 'accDark', sw: 1.3 },
    { key: 'check', kind: 'check', x: 12, y: 46.5, w: 13, h: 13, stroke: 'acc' },
    { key: 'desc', kind: 'text', slot: 'sub', slotKind: 'sub', x: 35, y: 45, w: 845, h: 20, size: 14 },
  ]],
  ['d13-capsule', '채움 캡슐 + 제목', { headH: 53, headGap: 14 }, [
    { key: 'cap', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -18, w: 152, h: 24.5, size: 12, color: 'white', align: 'center', fill: 'acc', r: 15, text: '키워드 라벨' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 13, w: 880, h: 43.5, size: 32 },
  ]],
  // 14 = 13과 캡슐·제목의 크기·위치가 완전히 동일하고 색만 다르다(사용자 확정 2026-07-27).
  //   차이는 캡슐 채움(진한 포인트+흰 글 ↔ 연한 포인트+진한 글) 하나뿐.
  ['d14-soft-capsule', '연한 캡슐 + 강조 메시지', { headH: 53, headGap: 14 }, [
    { key: 'cap', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -18, w: 152, h: 24.5, size: 12, color: 'accDark', align: 'center', fill: 'accSoft', r: 15, text: '성과' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 13, w: 880, h: 43.5, size: 32 },
  ]],
  ['d15-tab-pair', '탭 페어(채움+테두리)', { headH: 62.3, headGap: 14 }, [
    { key: 'tabA', kind: 'text', slot: 'tabA', slotKind: 'label', x: 0, y: -18, w: 87.7, h: 23.9, size: 10.4, color: 'white', align: 'center', fill: 'acc', text: 'CHAPTER 01' },
    { key: 'tabB', kind: 'text', slot: 'tabB', slotKind: 'label', x: 87.7, y: -18, w: 87.7, h: 23.9, size: 10.4, color: 'acc', align: 'center', fill: 'white', stroke: 'acc', sw: 1.5, text: '회사 개요' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 11.3, w: 880, h: 42, size: 30.5 },
  ]],
  // 2026-07-27: 헤드 아래 부연설명 신설(사용자 요구) — 캡슐·제목과 같은 가운데 축.
  ['e17-center-capsule', '중앙 캡슐 + 대형 제목', { headH: 73, headGap: 14 }, [
    { key: 'cap', kind: 'text', slot: 'label', slotKind: 'label', x: 'center', y: -20, w: 210.5, h: 23, size: 12, color: 'white', align: 'center', fill: 'acc', r: 13, text: '키워드' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 9, w: 880, h: 42.8, size: 33, align: 'center' },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 0, y: 54, w: 880, h: 20, size: 14, align: 'center' },
  ]],
  // 2026-07-26: 액자 두께 절반(20→10, 사용자 지시). 액자는 export.js emitFrameShape 가 PPT 도형으로 낸다.
  ['e18-center-frame', '중앙 스택 + 전체 액자', { headH: 53, headGap: 14 }, [
    { key: 'frame', kind: 'frame', w: 10, fill: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: -9.5, w: 880, h: 36, size: 32, align: 'center' },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 0, y: 29.5, w: 880, h: 18, size: 14, align: 'center' },
  ]],
  // 2026-07-27: 우측라벨 → 제목 위 좌측정렬 챕터라벨로 이동(사용자 지시). 구분선은 포인트색 30% 투명.
  ['g24-opposite', '챕터라벨 + 제목 + 본문폭 선', { headH: 80, headGap: 14, bodyL: -12, bodyR: -12 }, [
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -14, w: 400, h: 16, size: 12, color: 'acc', text: 'CATEGORY LABEL' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 4, w: 600, h: 34, size: 31.5 },
    { key: 'rule', kind: 'line', x: 0, y: 44, w: 'body', h: 2, fill: 'accLine' },
  ]],
  // title.w 640→530: 우측 slogan(좌끝 540) 과 박스 겹침 → 충돌축소 방지(size 44 유지).
  ['g26-slogan', '라벨·제목 + 우 슬로건', { headH: 72, headGap: 14 }, [
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -14, w: 400, h: 16, size: 13, color: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 2, w: 512, h: 24, size: 31 },
    { key: 'slogan', kind: 'text', slot: 'slogan', slotKind: 'label', x: { right: 0 }, y: -14, w: 340, h: 14, size: 11, align: 'right', text: 'BEYOND SLIDES, TOWARD IMPACT' },
  ]],
  // 27(좌 제목/우 부연 아래끝 맞춤)·30(코너 사선) 폐기 — 사용자 확정 2026-07-27.
  //   anchorBottom 처리 로직은 layoutHead 에 남겨둔다(다음 템플릿에서 재사용).
  // IMPORTANT 2026-07-28: 아래 16~22번은 선택 목업을 옮긴 1차 구현본이며 최종 확정본이 아니다.
  // 사용자가 로컬 편집기에서 좌표·크기·문구를 추가 수정할 예정. 수정 결과 수령 전 임의 확정/확장 금지.
  ['h16-number-stack', '채움 번호 블록 + 제목·부연', { headH: 64, headGap: 14 }, [
    { key: 'numberBlock', kind: 'box', x: 0, y: -14, w: 84, h: 54, r: 3, fill: 'acc' },
    { key: 'num', kind: 'text', slot: 'num', slotKind: 'label', x: 0, y: -1, w: 84, h: 28, size: 24, color: 'white', align: 'center', weight: 800, nogrow: true, text: '01' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 104, y: -14, w: 776, h: 34, size: 30 },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 104, y: 22, w: 776, h: 18, size: 13.5 },
  ]],
  ['h17-title-nav-rule', '제목 + 우측 목차 + 하단선', { headH: 62, headGap: 14 }, [
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: -8, w: 880, h: 36, size: 31 },
    { key: 'nav', kind: 'text', slot: 'nav', slotKind: 'label', x: { right: 0 }, y: 1, w: 300, h: 16, size: 12, align: 'right', text: '현황 · 전략 · 실행 · 성과' },
    { key: 'rule', kind: 'line', x: 0, y: 38, w: 'body', h: 2, fill: 'line' },
    { key: 'accentRule', kind: 'line', x: 0, y: 38, w: 250, h: 3, fill: 'acc' },
  ]],
  ['h18-node-rule', '사각 노드 + 이중 기준선', { headH: 76, headGap: 14 }, [
    { key: 'node', kind: 'box', x: 0, y: -16, w: 12, h: 12, fill: 'acc' },
    { key: 'leadRule', kind: 'line', x: 22, y: -11, w: 145, h: 2, fill: 'acc' },
    { key: 'tailRule', kind: 'line', x: 177, y: -11, w: 703, h: 2, fill: 'line' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 14, w: 880, h: 34, size: 30 },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 0, y: 50, w: 880, h: 18, size: 13.5 },
  ]],
  ['h19-label-link', '라벨 연결선 + 제목', { headH: 58, headGap: 14 }, [
    { key: 'cap', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -18, w: 175, h: 25, size: 11.5, color: 'white', align: 'center', fill: 'acc', r: 13, text: 'BUSINESS OVERVIEW' },
    { key: 'linkRule', kind: 'line', x: 175, y: -6, w: 705, h: 2, fill: 'acc' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 14, w: 880, h: 38, size: 31 },
  ]],
  ['h20-sub-band', '제목 + 채움 부연 바', { headH: 90, headGap: 14 }, [
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 0, y: -20, w: 400, h: 15, size: 11.5, color: 'acc', text: 'BUSINESS OVERVIEW' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 0, w: 880, h: 36, size: 30.5 },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 0, y: 42, w: 880, h: 34, size: 13, color: 'white', fill: 'acc', r: 6 },
  ]],
  ['h21-short-rule-label', '짧은 선 + 챕터 라벨', { headH: 72, headGap: 14 }, [
    { key: 'shortRule', kind: 'line', x: 0, y: -16, w: 90, h: 2, fill: 'acc' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 106, y: -23, w: 400, h: 16, size: 11.5, color: 'acc', text: 'BUSINESS OVERVIEW' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 0, y: 10, w: 880, h: 34, size: 30 },
    { key: 'sub', kind: 'text', slot: 'sub', slotKind: 'sub', x: 0, y: 46, w: 880, h: 18, size: 13.5 },
  ]],
  ['h22-edge-number', '왼끝 번호 블록 + 제목', { headH: 52, headGap: 14 }, [
    { key: 'edgeBlock', kind: 'box', x: -30, y: -18, w: 70, h: 70, r: [0, 0, 8, 0], fill: 'acc' },
    { key: 'num', kind: 'text', slot: 'num', slotKind: 'label', x: -30, y: 2, w: 70, h: 28, size: 24, color: 'white', align: 'center', weight: 800, nogrow: true, text: '01' },
    { key: 'label', kind: 'text', slot: 'label', slotKind: 'label', x: 58, y: -17, w: 400, h: 16, size: 11.5, color: 'acc', text: 'BUSINESS OVERVIEW' },
    { key: 'title', kind: 'text', slot: 'title', slotKind: 'title', x: 58, y: 4, w: 822, h: 36, size: 30 },
  ]],
];

const TEMPLATE_MAP = Object.freeze(Object.fromEntries(TEMPLATES.map(t => [t[0], { label: t[1], meta: t[2], els: t[3] }])));

// ── 요소 표시명(한글) ───────────────────────────────────────────────────────
//   편집 UI(오버레이 이름표·패널 "요소 선택" 칩)에 영문 키 대신 쓴다. 키의 의미는 22종 전체에서
//   일관되므로(예: bar=세로바) 요소마다 name을 박지 않고 키→이름 중앙 맵으로 둔다.
//   요소 데이터에 name을 직접 넣으면 그 값이 우선한다(키 의미가 갈리는 예외용).
const EL_NAMES = {
  title: '헤드메시지', sub: '부연설명', label: '챕터라벨', meta: '라벨', info: '러닝헤더',
  nav: '목차내비', slogan: '슬로건', aside: '우측라벨', cap: '캡슐', tabA: '탭A', tabB: '탭B',
  subtab: '보조탭', bar: '세로바', vline: '세로선', dot: '점', minibar: '미니바',
  band: '띠', strip: '메시지띠', back: '배경', slant: '사선', corner: '코너', frame: '액자',
  rule: '구분선', hairline: '구분선', deco1: '장식1', deco2: '장식2', check: '체크',
  tab: '번호탭', num: '번호', desc: '설명', descFrame: '설명프레임', chkbox: '체크박스',
  numberBlock: '번호 블록', edgeBlock: '왼끝 번호 블록', node: '사각 노드',
  accentRule: '강조선', leadRule: '앞 기준선', tailRule: '뒤 기준선',
  linkRule: '라벨 연결선', shortRule: '짧은 선',
};
const elName = el => el.name || EL_NAMES[el.key] || el.key;

// 표시 번호는 배열 순서에서 파생한다(1..N). 라벨에 번호를 박아두면 템플릿을 더하거나 뺄 때마다
//   결번·중복이 생겨 사용자와 번호로 대화할 수 없다(2026-07-27 재부여).
export const HEAD_TEMPLATE_META = Object.freeze(TEMPLATES.map(([id, label], i) =>
  Object.freeze({ id, name: label, no: i + 1, label: `${String(i + 1).padStart(2, '0')}. ${label}` })));
export const HEAD_TEMPLATE_IDS = new Set(HEAD_TEMPLATE_META.map(m => m.id));

// 구버전 headTemplate 값 → 신규 id 마이그레이션.
const MIGRATE = {
  rail: 'a1-rail', band: 'b5-band', index: 'a1-rail',
  'chapter-split': 'd15-tab-pair', 'opposite-label': 'g24-opposite',
  'centered-message': 'd13-capsule', 'statement-box': 'd13-capsule',
  // 2026-07-27 삭제분 — 저장해 둔 사용자 화면이 깨지지 않게 살아있는 최근접 템플릿으로 넘긴다.
  'g25-breadcrumb': 'a4-rail-nav',   // 좌제목 + 우 목차 내비
  'h29-label-title': 'a1-rail',      // 라벨 + 제목 → 세로 바(30 폐기)
  'g27-split-sub': 'g26-slogan',     // 27 폐기
  'b8-slant': 'b5-band',             // 08 폐기 → 전폭 띠
  'h30-corner': 'a1-rail',           // 30 폐기
};
const FALLBACK = 'a1-rail';
const migrate = t => (TEMPLATE_MAP[t] ? t : (MIGRATE[t] || FALLBACK));

// ── 레이아웃(오버라이드 병합) ───────────────────────────────────────────────
// 반환: { headH, headGap, bodyL, bodyR, els:{ [key]:{x,y,w,h,size} } }
export function getHeadLayout(template = S.headTemplate) {
  const tid = migrate(template);
  const { meta } = TEMPLATE_MAP[tid];
  const base = {
    headH: meta.headH, headGap: meta.headGap ?? 14,
    bodyL: meta.bodyL ?? 0, bodyR: meta.bodyR ?? 0, els: {},
  };
  const saved = S.headLayouts?.[tid];
  if (saved && saved.els && typeof saved.els === 'object') {  // v5 형태만 인정(구버전은 무시)
    if (Number.isFinite(saved.headH)) base.headH = saved.headH;
    if (Number.isFinite(saved.headGap)) base.headGap = saved.headGap;
    if (Number.isFinite(saved.bodyL)) base.bodyL = saved.bodyL;
    if (Number.isFinite(saved.bodyR)) base.bodyR = saved.bodyR;
    base.els = { ...saved.els };
  }
  return base;
}

function commitLayout(tid, cfg) {
  const next = { ...(S.headLayouts || {}), [tid]: { headH: cfg.headH, headGap: cfg.headGap, bodyL: cfg.bodyL, bodyR: cfg.bodyR, els: cfg.els } };
  set({ headLayouts: next });
}

// 요소의 유효 기하값(오버라이드 우선). x는 우앵커면 우측 오프셋, 'center'면 auto('center')일 수 있다.
const numOr = (a, b) => (Number.isFinite(a) ? a : b);
function effGeom(el, ov) {
  const size = numOr(ov?.size, el.size);
  const y = numOr(ov?.y, el.y);
  const h = numOr(ov?.h, el.h);
  const wSpecial = el.w === 'bleed' || el.w === 'body';
  const w = wSpecial ? el.w : numOr(ov?.w, el.w);
  let x;
  if (el.x && typeof el.x === 'object') x = numOr(ov?.x, el.x.right); // 우앵커 = 오프셋
  else if (el.x === 'center') x = Number.isFinite(ov?.x) ? ov.x : 'center';
  else x = numOr(ov?.x, el.x);
  return { x, y, w, h, size };
}

// 유효 기하 → design-space 배치(left/top/width/height). 원점 = .head 박스 좌상단.
//   .head 는 .body 와 같은 좌우 마진(bodyL/bodyR)을 쓰므로(끝단 일치 — style.css) 헤드 폭 = headInnerW.
//   따라서 'body' 폭 요소는 left 0, 우앵커·center 도 headInnerW 기준이다.
const headInnerW = cfg => CONTENT_W - cfg.bodyL - cfg.bodyR;
function toPx(el, g, cfg) {
  const innerW = headInnerW(cfg);
  let width, left;
  if (el.w === 'bleed') { width = BLEED_W; left = numOr(g.x, -SIDE_PAD) - cfg.bodyL; }
  else if (el.w === 'body') { width = innerW; left = 0; }
  else {
    width = g.w;
    if (g.x === 'center') left = (innerW - width) / 2;
    else if (el.x && typeof el.x === 'object') left = innerW - g.x - width; // 우앵커
    else left = g.x;
  }
  return { left, top: g.y, width, height: g.h };
}

// ── DOM 생성 ────────────────────────────────────────────────────────────────
function textWeight(el) {
  if (el.weight != null) return el.weight;
  if (el.slot === 'title') return 800;
  if (el.fill && el.fill !== 'none') return 700; // 칩
  if (el.slot === 'label') return 700;
  return 500;
}

function defaultText(el) {
  if (el.text != null) return el.text;
  if (el.slot === 'title') return '제목을 입력하세요';
  if (el.slot === 'sub') return '슬라이드 부연 설명을 입력하세요';
  if (el.slot === 'label') return '01. 챕터 라벨';
  return '';
}

// 재주입용 텍스트 저장소: 공통(title/sub)은 템플릿 넘어 이어받고, 고유 슬롯은 templateId:key로 세션 보관.
let sharedTitle = null, sharedSub = null;
const slotStore = new Map();

function captureTexts(head, oldTid) {
  head.querySelectorAll('[data-head-slot]').forEach(node => {
    const slot = node.dataset.headSlot;
    const txt = node.textContent;
    if (slot === 'title') sharedTitle = txt;
    else if (slot === 'sub') sharedSub = txt;
    else if (oldTid) slotStore.set(`${oldTid}:${node.dataset.headKey}`, txt);
  });
}

function resolveText(el, tid) {
  if (el.slot === 'title' && sharedTitle != null) return sharedTitle;
  if (el.slot === 'sub' && sharedSub != null) return sharedSub;
  const stored = slotStore.get(`${tid}:${el.key}`);
  if (stored != null) return stored;
  return defaultText(el);
}

const SVGNS = 'http://www.w3.org/2000/svg';

// r 은 숫자(4모서리 공통) 또는 [좌상,우상,우하,좌하] 배열(번호 탭처럼 아래 두 모서리만 둥근 경우).
const radiusCss = r => (Array.isArray(r) ? r.map(v => `${v}px`).join(' ') : `${r}px`);
const maxRadius = r => (Array.isArray(r) ? Math.max(...r) : (r || 0));

function makeNode(el, tid) {
  if (el.kind === 'frame') {
    const f = document.createElement('div');
    f.dataset.headEl = 'frame';
    f.dataset.pptShape = 'frame';   // export.js walk()가 "윤곽선 있는 빈 박스" 대신 채움 액자 도형으로 낸다
    f.style.cssText = `position:absolute;inset:0;border:${el.w || 2}px solid ${col(el.fill) || 'var(--accent)'};pointer-events:none;z-index:0;box-sizing:border-box;`;
    return { node: f, target: 'stage' };
  }
  const div = document.createElement('div');
  div.dataset.headEl = el.kind;
  div.dataset.headKey = el.key;
  div.style.position = 'absolute';
  div.style.boxSizing = 'border-box';

  if (el.kind === 'box') {
    if (el.fill) div.style.background = col(el.fill);
    if (el.stroke) div.style.border = `${el.sw || 1}px solid ${col(el.stroke)}`;
    if (el.r != null) div.style.borderRadius = radiusCss(el.r);
  } else if (el.kind === 'line') {
    div.style.background = col(el.fill) || COLORS.line;
  } else if (el.kind === 'poly') {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${el.w} ${el.h}`);
    svg.style.cssText = 'display:block;width:100%;height:100%;overflow:visible;';
    const poly = document.createElementNS(SVGNS, 'polygon');
    poly.setAttribute('points', el.pts);
    poly.setAttribute('fill', col(el.fill) || 'var(--accent)');
    svg.appendChild(poly);
    div.appendChild(svg);
  } else if (el.kind === 'check') {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.style.cssText = 'display:block;width:100%;height:100%;overflow:visible;';
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', 'M5 13 L10 18 L19 6');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', col(el.stroke) || 'var(--accent)');
    p.setAttribute('stroke-width', '3');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    div.appendChild(svg);
  } else if (el.kind === 'text') {
    div.contentEditable = 'true';
    div.dataset.headSlot = el.slot || el.key;
    if (el.slot === 'title') div.classList.add('title');
    if (el.slot === 'sub') div.classList.add('sub');
    if (el.key === 'tabB') div.classList.add('head-tab-alt'); // deck 호환(테두리 탭)
    const chip = el.fill && el.fill !== 'none';
    div.style.color = col(el.color) || COLORS.ink;
    div.style.fontWeight = textWeight(el);
    div.style.textAlign = el.align || 'left';
    // 칩(캡슐·탭)·nogrow 요소는 고정 크기 라벨 박스다. export(emitText)의 "부모 우측까지 폭 확장"이 걸리면
    // 가운데정렬 박스가 헤드 폭만큼 넓어지며 좌측이 슬라이드 밖으로 밀린다(.cardnum과 같은 사유).
    if (chip || el.nogrow) div.dataset.nogrow = '1';
    if (chip) {
      div.style.background = col(el.fill);
      if (el.stroke) div.style.border = `${el.sw || 1}px solid ${col(el.stroke)}`;
      if (el.r != null) div.style.borderRadius = radiusCss(el.r);
      div.style.display = 'flex';
      div.style.alignItems = 'center';
      div.style.justifyContent = el.align === 'right' ? 'flex-end' : el.align === 'center' ? 'center' : 'flex-start';
      div.style.whiteSpace = 'nowrap';
      div.style.lineHeight = '1';
    } else {
      div.style.lineHeight = '1.15';
    }
    div.dataset.headSlotkind = el.slotKind || (el.slot === 'title' ? 'title' : el.slot === 'sub' ? 'sub' : 'label');
    // 빈 텍스트는 화면에서 완전히 사라져 "부연설명이 안 보인다"가 된다(사용자 조우 2026-07-27).
    //   비었을 때만 흐린 안내 문구를 CSS ::before 로 띄운다. 텍스트 노드가 아니라 export 에는 안 실린다.
    div.dataset.ph = defaultText(el) || '텍스트';
    div.textContent = resolveText(el, tid);
  }
  return { node: div, target: 'head' };
}

function removeFrame() {
  document.querySelectorAll('#stage > [data-head-el="frame"]').forEach(n => n.remove());
}

// 구조 재생성(템플릿 전환 시에만). 텍스트 보존.
function buildHead(head, tid) {
  if (head.dataset.headBuilt === tid) return;
  captureTexts(head, head.dataset.headBuilt || null);
  removeFrame();
  head.innerHTML = '';
  const stage = document.getElementById('stage');
  const { els } = TEMPLATE_MAP[tid];
  for (const el of els) {
    const { node, target } = makeNode(el, tid);
    if (target === 'stage') { if (stage) stage.insertBefore(node, stage.firstChild); } // 콘텐츠 아래(맨 뒤 페인트)
    else head.appendChild(node);
  }
  head.dataset.headBuilt = tid;
}

// ── 무대 폭 → design-space 배율 k ───────────────────────────────────────────
// .stage 는 width:100%;max-width:940px 라 창이 좁으면 940 미만으로 줄어든다. 헤드 좌표는 940 설계
// 기준 절대 px이라, 스케일하지 않으면 좁은 무대에서 콘텐츠 박스를 넘고 export(=DOM 실측 px)가 그
// 넘친 폭을 그대로 슬라이드 inch로 써서 텍스트박스가 슬라이드 밖으로 나간다(실측: 무대 614px에서
// a1 title 우측 19.33in / 슬라이드 13.333in). 폰트도 px 고정이면 좁을수록 export pt가 커진다.
// → 가로·세로·폰트를 전부 k배 해서 "무대 폭·판형과 무관하게 비율 유지 + export 창크기 독립"으로 만든다.
//   k = (.pad 내부 콘텐츠 폭) / CONTENT_W.  .pad 좌우 패딩은 고정 30px이라 clientWidth에서 빼서 잰다.
//   레이아웃 px(clientWidth)로 재므로 무대에 CSS transform 이 걸려도 영향받지 않는다.
let layoutRetry = 0;
function headScale() {
  const pad = document.querySelector('#stage > .pad');
  if (!pad) return null;
  const cs = getComputedStyle(pad);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const stageW = pad.clientWidth;                       // = 무대 콘텐츠 폭(테두리 없음)
  const inner = stageW - padL - (parseFloat(cs.paddingRight) || 0);
  if (!(inner > 0)) return null;                        // 레이아웃 전 → 호출부가 rAF 재시도
  return { pad, k: inner / CONTENT_W, padL, stageW };
}

// ── 헤드메시지 자동 높이(2줄 대응, 2026-07-27) ──────────────────────────────
//   제목·부연은 글이 길어지면 정의된 h 를 넘겨 여러 줄이 된다. 그때
//   ① 그 요소의 박스를 실측 높이까지 늘리고(폰트를 줄이지 않는다)
//   ② 초과분 Δ 만큼 **아래 요소**를 밀고
//   ③ 감싸는 골격(띠·배경·설명프레임)은 필요한 만큼만 키우고
//   ④ anchorBottom 그룹은 실측 높이 기준으로 아래끝을 맞추고
//   ⑤ 실제 콘텐츠 바닥이 headH 를 넘으면 --head-h 를 늘려 **본문 시작을 내린다**.
//   측정 → 적용은 1회뿐이다(재측정 루프 없음). 결과는 DOM 인라인 스타일에만 쓰고
//   S.headLayouts·저장 JSON 에는 절대 기록하지 않는다(저장된 y 는 1줄 기준 정본).
const GROW_EPS = 0.5;   // design px — 이보다 작은 초과분은 무시
const isChipEl = el => !!(el.fill && el.fill !== 'none');
const isGrowSlot = el => el.kind === 'text' && (el.slotKind === 'title' || el.slotKind === 'sub');

function applyHeadAutoHeight(placed, cfg, pad, k) {
  // ① 실측 — 제목·부연만 박스를 늘린다. 나머지는 정의값 유지.
  for (const p of placed) {
    if (p.el.kind !== 'text') continue;
    p.measured = isChipEl(p.el) ? p.box.height : p.node.scrollHeight / k;
    p.finalH = isGrowSlot(p.el) ? Math.max(p.box.height, p.measured) : p.box.height;
    p.renderH = Math.min(p.finalH, p.measured);
  }
  // ② 초과분 Δ (위에서부터 누적)
  const grows = placed
    .filter(p => isGrowSlot(p.el) && p.finalH - p.box.height > GROW_EPS)
    .map(p => ({ key: p.el.key, top: p.box.top, bottom: p.box.top + p.box.height, delta: p.finalH - p.box.height }))
    .sort((a, b) => a.top - b.top);

  // ③ 아래 요소 밀기 (정의된 박스 아래에서 시작하는 요소만)
  for (const p of placed) {
    let shift = 0;
    for (const g of grows) {
      if (g.key === p.el.key) continue;
      const wraps = p.box.top <= g.top + 0.5 && p.box.top + p.box.height >= g.bottom - 0.5;
      if (!wraps && p.box.top >= g.bottom - 0.5) shift += g.delta;
    }
    p.top = p.box.top + shift;
    p.h = p.el.kind === 'text' ? (p.finalH ?? p.box.height) : p.box.height;
  }
  // ④ 아래끝 맞춤 — 줄 수가 달라도 박스 하단이 같은 선에 오게(27번).
  const anchored = placed.filter(p => p.el.anchorBottom && p.el.kind === 'text');
  if (anchored.length > 1) {
    const bottom = Math.max(...anchored.map(p => p.top + p.renderH));
    for (const p of anchored) p.top = bottom - p.renderH;
  }
  // ⑤ 감싸는 골격은 넘친 만큼만 키운다(안 넘치면 그대로 — 사용자 튜닝 유지).
  for (const p of placed) {
    if (p.el.kind === 'text' || p.el.kind === 'frame') continue;
    let need = 0;
    for (const s of placed) {
      if (!isGrowSlot(s.el)) continue;
      const wraps = p.box.top <= s.box.top + 0.5 && p.box.top + p.box.height >= s.box.top + s.box.height - 0.5;
      if (wraps) need = Math.max(need, (s.top + s.renderH) - (p.top + p.box.height));
    }
    if (need > GROW_EPS) p.h = p.box.height + need;
  }
  // ⑥ 반영 + 본문 시작점
  let contentBottom = 0;
  for (const p of placed) {
    p.node.style.top = `${(p.top * k).toFixed(2)}px`;
    const boxH = p.h * k;
    if (p.el.kind !== 'text') { p.node.style.height = `${boxH.toFixed(2)}px`; continue; }
    const baseSize = parseFloat(p.node.dataset.headBaseSize) || 12;
    p.node.dataset.headBoxHeight = boxH.toFixed(2);
    p.node.dataset.headMaxLines = String(Math.max(1, Math.floor((boxH + 1) / Math.max(1, baseSize * 1.15))));
    // 칩은 flex 세로중앙이라 height 유지, 일반 텍스트는 넘쳐도 보이게 auto + maxHeight.
    if (isChipEl(p.el)) p.node.style.height = `${boxH.toFixed(2)}px`;
    else p.node.style.maxHeight = `${boxH.toFixed(2)}px`;
    contentBottom = Math.max(contentBottom, p.top + p.renderH);
  }
  pad.style.setProperty('--head-h', `${(Math.max(cfg.headH, contentBottom) * k).toFixed(2)}px`);
}

// 기하 적용(매 렌더). 4개 CSS 변수 + 요소별 인라인 좌표. 전부 k배(design px → 화면 px).
function layoutHead(head, tid, cfgOverride) {
  const cfg = cfgOverride || getHeadLayout(tid);
  const sc = headScale();
  if (!sc) {                                            // 무대가 아직 0폭 → 다음 프레임에 한 번 재시도
    if (layoutRetry++ < 20) requestAnimationFrame(() => applyHeadLayout());
    return;
  }
  layoutRetry = 0;
  const { pad, k, padL, stageW } = sc;
  pad.style.setProperty('--head-gap', `${cfg.headGap * k}px`);
  pad.style.setProperty('--head-body-l', `${cfg.bodyL * k}px`);
  pad.style.setProperty('--head-body-r', `${cfg.bodyR * k}px`);
  const { els } = TEMPLATE_MAP[tid];
  const placed = [];
  for (const el of els) {
    if (el.kind === 'frame') {
      const f = document.querySelector('#stage > [data-head-el="frame"]');
      if (f) f.style.borderWidth = `${(((cfg.els?.[el.key]?.size) ?? el.w ?? 2) * k).toFixed(2)}px`;
      continue;
    }
    const node = head.querySelector(`[data-head-key="${el.key}"]`);
    if (!node) continue;
    const g = effGeom(el, cfg.els?.[el.key]);
    const px = toPx(el, g, cfg);
    let left = px.left * k, width = px.width * k;
    // 전폭(bleed) 요소는 판 좌우 끝까지 닿아야 한다. .pad 패딩(30px)은 스케일되지 않으므로
    // 940*k 로 잡으면 좁은 무대에서 좌우에 흰 틈이 생긴다 → 실측 무대 폭을 그대로 쓴다.
    // (사용자 드래그 오프셋은 기본값 대비 증분만 k배로 반영)
    if (el.w === 'bleed') {
      left = -(padL + cfg.bodyL * k) + (px.left + SIDE_PAD + cfg.bodyL) * k;
      width = stageW;
    }
    node.style.left = `${left.toFixed(2)}px`;
    node.style.top = `${(px.top * k).toFixed(2)}px`;
    node.style.width = `${width.toFixed(2)}px`;
    node.style.height = `${(px.height * k).toFixed(2)}px`;
    if (el.kind === 'text') {
      const baseSize = g.size * k;
      node.dataset.headBaseSize = baseSize.toFixed(2);
      node.style.fontSize = `${baseSize.toFixed(2)}px`;
      if (!isChipEl(el)) {
        node.style.height = 'auto';
        node.style.overflow = 'hidden';
        if (isGrowSlot(el)) {
          // 제목·부연은 항상 줄바꿈 허용 + 상한 없이 실측 → 2줄이 되면 박스가 따라 커진다.
          node.style.whiteSpace = 'normal';
          node.style.maxHeight = 'none';
        } else {
          const maxLines = Math.max(1, Math.floor((px.height * k + 1) / Math.max(1, baseSize * 1.15)));
          node.style.whiteSpace = maxLines === 1 ? 'nowrap' : 'normal';
          node.style.maxHeight = `${(px.height * k).toFixed(2)}px`;
        }
      }
    }
    placed.push({ el, node, box: px });
  }
  applyHeadAutoHeight(placed, cfg, pad, k);
  fitHeadText(head);
}

const HEAD_FLOOR = Object.freeze({ title: 16, sub: 11, label: 10 });

function headTextOverflow(node) {
  const maxH = parseFloat(node.dataset.headBoxHeight) || node.clientHeight;
  const nowrap = node.dataset.headMaxLines === '1';
  return node.scrollHeight > maxH + 1 || (nowrap && node.scrollWidth > node.clientWidth + 1);
}

function overlapPx(a, b) {
  const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
  const x = Math.min(ar.right, br.right) - Math.max(ar.left, br.left);
  const y = Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top);
  return x > 1 && y > 1;
}

function shrinkHeadNode(node, floorPx) {
  let size = parseFloat(node.style.fontSize) || parseFloat(getComputedStyle(node).fontSize);
  let guard = 40;
  while (headTextOverflow(node) && size > floorPx + 0.05 && guard-- > 0) {
    size = Math.max(floorPx, size - 1);
    node.style.fontSize = `${size.toFixed(2)}px`;
  }
  return !headTextOverflow(node);
}

// 헤드 텍스트 실측 보정.
// ① 템플릿 기본 크기로 복원 → ② 요소 박스 안에서만 단계 축소 → ③ 제목·부연 충돌 시 제목 우선 축소.
// 텍스트 원문은 바꾸지 않으며, 최저 크기에서도 남는 과잉은 overflow:hidden으로 겹침을 차단한다.
export function fitHeadText(head = document.querySelector('.head')) {
  if (!head) return true;
  const sc = headScale();
  const k = sc?.k || 1;
  const nodes = [...head.querySelectorAll('[data-head-slot][data-head-base-size]')]
    .filter(node => getComputedStyle(node).display !== 'none' && node.offsetParent !== null);
  if (!nodes.length) return true;

  for (const node of nodes) {
    const base = parseFloat(node.dataset.headBaseSize);
    if (base > 0) node.style.fontSize = `${base.toFixed(2)}px`;
    delete node.dataset.headOverflow;
  }
  for (const node of nodes) {
    const role = node.dataset.headSlotkind || 'label';
    const base = parseFloat(node.dataset.headBaseSize) || 12;
    const floor = Math.min(base, (HEAD_FLOOR[role] || HEAD_FLOOR.label) * k);
    if (!shrinkHeadNode(node, floor)) node.dataset.headOverflow = '1';
  }

  // 템플릿에 제목과 부연/라벨이 가까운 경우 자체 박스에는 들어가도 bbox가 겹칠 수 있다.
  // 충돌 쌍마다 제목을 먼저, 그 다음 작은 텍스트를 줄인다.
  let guard = 30;
  while (guard-- > 0) {
    let pair = null;
    for (let i = 0; i < nodes.length && !pair; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (overlapPx(nodes[i], nodes[j])) { pair = [nodes[i], nodes[j]]; break; }
      }
    }
    if (!pair) break;
    const target = pair.find(n => n.dataset.headSlotkind === 'title') || pair[0];
    const role = target.dataset.headSlotkind || 'label';
    const base = parseFloat(target.dataset.headBaseSize) || 12;
    const floor = Math.min(base, (HEAD_FLOOR[role] || HEAD_FLOOR.label) * k);
    const size = parseFloat(target.style.fontSize) || base;
    if (size <= floor + 0.05) { target.dataset.headOverflow = '1'; break; }
    target.style.fontSize = `${Math.max(floor, size - 1).toFixed(2)}px`;
  }
  return !nodes.some(node => node.dataset.headOverflow === '1' || headTextOverflow(node));
}

// 무대 폭이 바뀌면 k가 바뀌므로 헤드를 다시 배치한다(배포판 포함 — 편집기 가드 밖).
//   폭 변화가 없으면 조기 반환해 --head-h 변경 → 재관측 루프를 막는다.
let stageRO = null;
let headAutoFitBound = false;
function bindStageResize() {
  if (stageRO) return;
  const stage = document.getElementById('stage');
  if (!stage) return;
  let lastW = stage.clientWidth;
  stageRO = new ResizeObserver(() => {
    const w = stage.clientWidth;
    if (w === lastW) return;
    lastW = w;
    applyHeadLayout();
  });
  stageRO.observe(stage);
}

function bindHeadAutoFit() {
  if (headAutoFitBound) return;
  headAutoFitBound = true;
  // 글자를 치는 동안에도 2줄 대응(아래 요소 밀기 + 본문 시작 내리기)이 즉시 따라와야 하므로
  // fitHeadText 만이 아니라 배치 전체를 다시 계산한다. 텍스트 노드 내용은 건드리지 않아 캐럿은 유지된다.
  document.addEventListener('input', e => {
    if (e.target?.closest?.('.head [data-head-slot]')) applyHeadLayout();
  });
}

export function applyHeadLayout() {
  const head = document.querySelector('.head');
  if (!head) return;
  const tid = migrate(S.headTemplate);
  head.dataset.template = tid;
  buildHead(head, tid);
  layoutHead(head, tid);
  bindStageResize();
  bindHeadAutoFit();
  queueOverlaySync();
}

// ── 피커(로컬 전용) ─────────────────────────────────────────────────────────
// 버튼 미니 프리뷰: 같은 요소 데이터로 960×540 가상 캔버스에 역변환해 그린다.
//   콘텐츠 x0 → svg x40, head y0 → svg y42.
const PV_W = 960, PV_H = 540, PV_OX = 40, PV_OY = 42;

function previewSvg(tid) {
  const { els } = TEMPLATE_MAP[tid];
  const cfg = getHeadLayout(tid);
  const parts = [];
  // 본문 자리에 연회색 카드 3개
  const cardY = PV_OY + cfg.headH + (cfg.headGap ?? 14) + 8;
  const cardW = (CONTENT_W - 24) / 3;
  for (let i = 0; i < 3; i++) {
    parts.push(`<rect x="${PV_OX + i * (cardW + 12)}" y="${cardY}" width="${cardW}" height="${PV_H - cardY - 40}" rx="10" fill="#eef1f5"/>`);
  }
  for (const el of els) {
    if (el.kind === 'frame') {
      parts.push(`<rect x="3" y="3" width="${PV_W - 6}" height="${PV_H - 6}" fill="none" stroke="var(--accent)" stroke-width="${(el.w || 2) * 2}"/>`);
      continue;
    }
    const g = effGeom(el, cfg.els?.[el.key]);
    const px = toPx(el, g, cfg);
    // toPx 원점 = .head 좌상단(= 콘텐츠 좌끝 + bodyL). 프리뷰 원점은 콘텐츠 좌끝이라 bodyL 만큼 보정.
    const X = PV_OX + cfg.bodyL + px.left, Y = PV_OY + px.top;
    if (el.kind === 'box' || el.kind === 'line') {
      const fill = el.kind === 'line' ? (col(el.fill) || COLORS.line) : (col(el.fill) || 'var(--accent)');
      parts.push(`<rect x="${X}" y="${Y}" width="${Math.max(1, px.width)}" height="${Math.max(1, px.height)}" rx="${maxRadius(el.r)}" fill="${fill}"${el.stroke ? ` stroke="${col(el.stroke)}" stroke-width="${(el.sw || 1) * 1.5}"` : ''}/>`);
    } else if (el.kind === 'poly') {
      const pts = el.pts.split(' ').map(p => { const [ux, uy] = p.split(',').map(Number); return `${X + ux},${Y + uy}`; }).join(' ');
      parts.push(`<polygon points="${pts}" fill="${col(el.fill) || 'var(--accent)'}"/>`);
    } else if (el.kind === 'check') {
      parts.push(`<path d="M${X + px.width * 0.2} ${Y + px.height * 0.55} L${X + px.width * 0.42} ${Y + px.height * 0.78} L${X + px.width * 0.8} ${Y + px.height * 0.25}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
    } else if (el.kind === 'text') {
      const chip = el.fill && el.fill !== 'none';
      if (chip) {
        parts.push(`<rect x="${X}" y="${Y}" width="${Math.max(1, px.width)}" height="${Math.max(1, px.height)}" rx="${maxRadius(el.r) || 4}" fill="${col(el.fill)}"${el.stroke ? ` stroke="${col(el.stroke)}" stroke-width="2"` : ''}/>`);
      } else {
        const barH = Math.min(Math.max(px.height, 8), (g.size || 14) * 1.4);
        const barW = Math.min(px.width, defaultText(el).length * (g.size || 14) * 0.62 + 10);
        const bx = el.align === 'right' ? X + px.width - barW : el.align === 'center' ? X + (px.width - barW) / 2 : X;
        parts.push(`<rect x="${bx}" y="${Y}" width="${Math.max(6, barW)}" height="${barH}" rx="${barH / 2}" fill="rgba(60,70,90,.28)"/>`);
      }
    }
  }
  return `<svg class="ht-pv-svg" viewBox="0 0 ${PV_W} ${PV_H}" preserveAspectRatio="xMidYMid meet">${parts.join('')}</svg>`;
}

// ── 피커 아이콘 ─────────────────────────────────────────────────────────────
// 실제 슬라이드를 축소한 프리뷰는 3열 그리드에서 너무 작아 "뭔지 모르겠다"는 지적을 받았다(2026-07-27).
//   → 구조만 남긴 굵은 도형 글리프로 교체. 56×36 좌표계, 회색 막대=텍스트 / 포인트색=장식.
const IC_A = 'var(--accent)';                                  // 장식
const IC_S = 'color-mix(in srgb,var(--accent) 20%,#fff)';      // 연한 장식
const IC_D = 'color-mix(in srgb,var(--accent) 72%,#000)';      // 진한 장식
const IC_T = '#C2C8D2';                                        // 텍스트 막대
const IC_L = '#DFE4EA';                                        // 보조선
const r_ = (x, y, w, h, f, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const ro = (x, y, w, h, s, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#fff" stroke="${s}" stroke-width="1.6"/>`;
// 상단 접지 탭 — 아래 두 모서리만 둥근 사각
const tab_ = (x, w, h, f, rad = 3) =>
  `<path d="M${x} 0 h${w} v${h - rad} a${rad} ${rad} 0 0 1 -${rad} ${rad} h-${w - rad * 2} a${rad} ${rad} 0 0 1 -${rad} -${rad} Z" fill="${f}"/>`;

const TEMPLATE_ICONS = {
  'a1-rail': r_(3, 7, 4, 21, IC_A) + r_(12, 9, 36, 5, IC_T, 1) + r_(12, 19, 26, 4, IC_T, 1),
  'a2-edge': r_(0, 5, 10, 25, IC_D) + r_(15, 10, 34, 5, IC_T, 1) + r_(15, 20, 28, 5, IC_T, 1),
  'a3-margin': r_(4, 2, 1.5, 32, IC_L) + `<circle cx="4.7" cy="10" r="2.6" fill="#111"/>` + r_(3.2, 16, 3, 11, IC_A)
    + r_(12, 9, 36, 5, IC_T, 1) + r_(12, 19, 26, 4, IC_T, 1),
  'a4-rail-nav': r_(3, 7, 4, 21, IC_A) + r_(12, 10, 24, 5, IC_T, 1) + r_(12, 20, 18, 4, IC_T, 1)
    + r_(40, 10, 5, 3, IC_L, 1) + r_(46.5, 10, 5, 3, IC_L, 1) + r_(53, 10, 3, 3, IC_L, 1),
  'b5-band': r_(0, 2, 56, 17, IC_A) + r_(0, 2, 7, 17, IC_D) + r_(11, 6, 28, 4, '#fff', 1) + r_(11, 13, 17, 3, 'rgba(255,255,255,.7)', 1),
  'b7-strip': r_(0, 3, 56, 1.5, IC_L) + r_(0, 9, 56, 17, IC_S) + r_(4, 13, 4, 9, IC_D) + r_(7.5, 15, 4, 9, IC_A)
    + r_(15, 14, 30, 5, IC_T, 1) + r_(15, 22, 20, 3, IC_T, 1),
  'b9-numtab': tab_(3, 13, 17, IC_A) + r_(20, 8, 31, 5, IC_T, 1) + r_(20, 18, 21, 4, IC_T, 1),
  'b10-numtab-frame': tab_(3, 12, 15, IC_A) + r_(19, 6, 30, 4.5, IC_T, 1) + r_(19, 14, 20, 3.5, IC_T, 1)
    + r_(0, 24, 56, 10, IC_S) + ro(3, 26.5, 5, 5, IC_D, 1) + r_(11, 28, 34, 3, IC_T, 1),
  'd13-capsule': r_(3, 5, 25, 10, IC_A, 5) + r_(3, 21, 45, 6, IC_T, 1.5),
  'd14-soft-capsule': r_(3, 5, 25, 10, IC_S, 5) + r_(3, 21, 45, 6, IC_T, 1.5),
  'd15-tab-pair': r_(3, 5, 17, 10, IC_A) + ro(20, 5, 17, 10, IC_A) + r_(3, 21, 45, 6, IC_T, 1.5),
  'e17-center-capsule': r_(18, 4, 20, 9, IC_A, 4.5) + r_(10, 18, 36, 6, IC_T, 1.5) + r_(18, 28, 20, 3, IC_T, 1),
  'e18-center-frame': `<rect x="1.6" y="1.6" width="52.8" height="32.8" fill="none" stroke="${IC_A}" stroke-width="3.2"/>`
    + r_(14, 13, 28, 5, IC_T, 1) + r_(19, 22, 18, 3, IC_T, 1),
  'g24-opposite': r_(3, 5, 14, 3.5, IC_A, 1) + r_(3, 13, 34, 6, IC_T, 1.5)
    + r_(3, 27, 50, 2.2, 'color-mix(in srgb,var(--accent) 30%,transparent)'),
  'g26-slogan': r_(3, 6, 12, 3.5, IC_A, 1) + r_(3, 14, 27, 6, IC_T, 1.5) + r_(40, 15, 13, 3.5, IC_L, 1),
  'h16-number-stack': r_(2, 5, 14, 26, IC_A, 1) + r_(21, 7, 31, 7, IC_T, 1.5) + r_(21, 20, 23, 4, IC_T, 1),
  'h17-title-nav-rule': r_(3, 8, 28, 6, IC_T, 1.5) + r_(39, 9, 4, 2.5, IC_L, 1)
    + r_(45, 9, 4, 2.5, IC_L, 1) + r_(51, 9, 3, 2.5, IC_L, 1)
    + r_(3, 27, 50, 2, IC_L) + r_(3, 27, 15, 3, IC_A),
  'h18-node-rule': r_(3, 4, 6, 6, IC_A) + r_(12, 6, 13, 2, IC_A) + r_(27, 6, 26, 2, IC_L)
    + r_(3, 16, 40, 6, IC_T, 1.5) + r_(3, 27, 25, 3, IC_T, 1),
  'h19-label-link': r_(3, 4, 22, 9, IC_A, 4.5) + r_(25, 8, 28, 2, IC_A) + r_(3, 20, 42, 6, IC_T, 1.5),
  'h20-sub-band': r_(3, 3, 14, 3, IC_A, 1) + r_(3, 10, 38, 6, IC_T, 1.5) + r_(3, 23, 50, 10, IC_A, 2),
  'h21-short-rule-label': r_(3, 5, 13, 2, IC_A) + r_(19, 4, 17, 3, IC_A, 1)
    + r_(3, 14, 40, 6, IC_T, 1.5) + r_(3, 26, 25, 3, IC_T, 1),
  'h22-edge-number': `<path d="M0 2 h14 v29 h-11 a3 3 0 0 1 -3 -3 Z" fill="${IC_A}"/>`
    + r_(20, 5, 15, 3, IC_A, 1) + r_(20, 13, 33, 7, IC_T, 1.5),
};
const iconSvg = id => `<svg class="ht-ic-svg" viewBox="0 0 56 36" preserveAspectRatio="xMidYMid meet">${TEMPLATE_ICONS[id] || ''}</svg>`;

export function mountHeadTemplatePicker() {
  if (!IS_LOCAL_HOST) stripEditTools();   // 공개판: 피커는 그대로 두고 편집 도구만 제거
  const picker = document.getElementById('headTemplate');
  if (!picker) return;
  if (!HEAD_TEMPLATE_IDS.has(S.headTemplate)) set({ headTemplate: migrate(S.headTemplate) });
  picker.innerHTML = HEAD_TEMPLATE_META.map(({ id, name, no }) => (
    `<button class="ht${S.headTemplate === id ? ' on' : ''}" data-ht="${id}" type="button" aria-label="${name} 헤드메시지">
      <span class="ht-icon">${iconSvg(id)}</span><span class="ht-cap"><b>${String(no).padStart(2, '0')}</b>${name}</span>
    </button>`
  )).join('');
  // 개수 표기는 코드에서 파생시킨다 — HTML에 박아두면 템플릿을 더하거나 뺄 때마다 낡는다.
  const n = HEAD_TEMPLATE_META.length;
  const cnt = document.querySelector('.head-template-count');
  if (cnt) cnt.textContent = `${n}개`;
  const saveBtn = document.querySelector('[data-head-act="save"]');
  if (saveBtn) saveBtn.innerHTML = `<i class="ti ti-download"></i> ${n}개 저장`;
}

// ── 편집기(로컬 전용) ───────────────────────────────────────────────────────
let editing = false;
let overlay = null;
let toolsEl = null;
let toggleEl = null;
let syncQueued = false;
let drag = null;
let marquee = null;
let selectedKeys = [];   // 다중 선택(요소 key 배열, 선택 순서 유지)

const ELSLIDERS = ['x', 'y', 'w', 'h', 'size'];
const CFGSLIDERS = ['headH', 'headGap', 'bodyL', 'bodyR'];
const clampV = (v, min, max) => Math.max(min, Math.min(max, Number(v)));

// ── 값 한계 정본 ────────────────────────────────────────────────────────────
//   min/max = 슬라이더 범위 = 드래그 clamp(두 곳에 흩어져 값이 어긋나던 것을 하나로 모음).
//   hard    = 숫자 직접입력 안전 한계(슬라이더 범위를 넘는 정확한 값 입력 허용).
const LIMITS = Object.freeze({
  headH: { min: 42, max: 140, step: 1, hard: [20, 400] },
  headGap: { min: 0, max: 48, step: 1, hard: [-40, 200] },
  bodyL: { min: -36, max: 180, step: 1, hard: [-300, 700] },
  bodyR: { min: -36, max: 180, step: 1, hard: [-300, 700] },
  x: { min: -120, max: 920, step: 0.5, hard: [-400, 2000] },
  y: { min: -120, max: 320, step: 0.5, hard: [-400, 2000] },
  w: { min: 2, max: 940, step: 0.5, hard: [1, 2000] },
  h: { min: 2, max: 400, step: 0.5, hard: [1, 2000] },
  size: { min: 8, max: 96, step: 0.5, hard: [4, 200] },
});
const clampSlider = (n, v) => clampV(v, LIMITS[n].min, LIMITS[n].max);
const clampHard = (n, v) => clampV(v, LIMITS[n].hard[0], LIMITS[n].hard[1]);
const round2 = v => Math.round(Number(v) * 100) / 100;

// 슬라이더·숫자입력의 min/max/step 을 LIMITS 로 통일(HTML 하드코딩 값에 의존하지 않는다).
function applyInputLimits() {
  if (!toolsEl) return;
  const put = (el, lo, hi, step) => { if (!el) return; el.min = String(lo); el.max = String(hi); el.step = String(step); };
  for (const n of CFGSLIDERS) {
    const L = LIMITS[n];
    put(toolsEl.querySelector(`input[data-head-cfg="${n}"]`), L.min, L.max, L.step);
    put(toolsEl.querySelector(`input[data-head-out="${n}"]`), L.hard[0], L.hard[1], L.step);
  }
  for (const n of ELSLIDERS) {
    const L = LIMITS[n];
    put(toolsEl.querySelector(`input[data-head-el="${n}"]`), L.min, L.max, L.step);
    put(toolsEl.querySelector(`input[data-head-elout="${n}"]`), L.hard[0], L.hard[1], L.step);
  }
}

// ── 선택(다중) ──────────────────────────────────────────────────────────────
const isSel = k => selectedKeys.includes(k);

function setSelection(keys) {
  selectedKeys = [...new Set(keys)];
  rebuildElChips();
  queueOverlaySync();
}
function toggleSel(key, additive) {
  if (additive) selectedKeys = isSel(key) ? selectedKeys.filter(k => k !== key) : [...selectedKeys, key];
  else selectedKeys = (selectedKeys.length === 1 && selectedKeys[0] === key) ? [] : [key];
  rebuildElChips();
  queueOverlaySync();
}

function queueOverlaySync() {
  if (!editing || syncQueued) return;
  syncQueued = true;
  requestAnimationFrame(() => { syncQueued = false; syncOverlay(); });
}

function draggableEls(tid) {
  return TEMPLATE_MAP[tid].els.filter(el => el.kind !== 'poly' && el.kind !== 'frame');
}

function currentTid() { return migrate(S.headTemplate); }

function rebuildElChips() {
  const wrap = document.getElementById('headElChips');
  if (!wrap) return;
  const tid = currentTid();
  const els = TEMPLATE_MAP[tid].els;
  selectedKeys = selectedKeys.filter(k => els.some(e => e.key === k));
  // 칩은 3계열(label/title/sub) + 골격 장식(shape)으로 구분만 표시한다(동작 무변경).
  wrap.innerHTML = els.map(el => (
    `<button type="button" class="head-el-chip${isSel(el.key) ? ' on' : ''}" data-el-key="${el.key}"
      data-slot-kind="${el.kind === 'text' ? (el.slotKind || 'label') : 'shape'}"
      title="${elName(el)} · ${el.kind === 'text' ? ({ label: '챕터라벨', title: '헤드메시지', sub: '부연설명' }[el.slotKind || 'label']) : '골격 장식'}">${elName(el)}</button>`
  )).join('');
  syncElSliders();
  syncAlignBar();
}

function selDefs(tid = currentTid()) {
  const els = TEMPLATE_MAP[tid].els;
  return selectedKeys.map(k => els.find(e => e.key === k)).filter(Boolean);
}

// 요소 1개 × 슬라이더 1축의 현재 상태(비활성 여부 + 값). 단일·다중 선택이 같은 규칙을 쓴다.
function elAxisState(def, name, cfg) {
  const g = effGeom(def, cfg.els?.[def.key]);
  const frame = def.kind === 'frame';
  let disabled = false;
  if (frame) disabled = name !== 'size';
  else if ((def.w === 'bleed' || def.w === 'body') && name === 'w') disabled = true;
  else if ((def.kind === 'box' || def.kind === 'line' || def.kind === 'check') && name === 'size') disabled = true;
  let val;
  if (name === 'x') val = frame ? 0 : (typeof g.x === 'number' ? g.x : 0);
  else if (name === 'size') val = g?.size ?? (frame ? (def.w || 2) : 0);
  else val = g?.[name] ?? 0;
  return { disabled, val: Number(val) || 0 };
}

function syncElSliders() {
  if (!toolsEl) return;
  const cfg = getHeadLayout(currentTid());
  const defs = selDefs();
  ELSLIDERS.forEach(name => {
    const input = toolsEl.querySelector(`input[data-head-el="${name}"]`);
    const out = toolsEl.querySelector(`input[data-head-elout="${name}"]`);
    if (!input) return;
    const states = defs.map(d => elAxisState(d, name, cfg)).filter(s => !s.disabled);
    const disabled = !states.length;
    input.disabled = disabled;
    if (out) out.disabled = disabled;
    if (disabled) {
      input.value = String(clampSlider(name, 0));
      delete input.dataset.prev;
      if (out) { out.value = ''; out.placeholder = '—'; }
      return;
    }
    const vals = states.map(s => s.val);
    const same = vals.every(v => Math.abs(v - vals[0]) < 0.01);
    const shown = same ? vals[0] : vals.reduce((a, b) => a + b, 0) / vals.length;
    input.value = String(clampSlider(name, shown));
    input.dataset.prev = input.value;              // 다중 선택 슬라이더 = 상대 델타 기준점
    if (out) { out.value = same ? String(round2(shown)) : ''; out.placeholder = same ? '' : '—'; }
  });
}

function syncCommonSliders(cfg = getHeadLayout(currentTid())) {
  if (!toolsEl) return;
  CFGSLIDERS.forEach(k => {
    const input = toolsEl.querySelector(`input[data-head-cfg="${k}"]`);
    const out = toolsEl.querySelector(`input[data-head-out="${k}"]`);
    if (input) input.value = String(clampSlider(k, cfg[k]));
    if (out) out.value = String(round2(cfg[k]));
  });
}

// ── 정렬 가이드·스냅(로컬 전용) ─────────────────────────────────────────────
//   전부 design-space px 기준이다(화면 px = design px × k). 드래그 델타를 k로 나눠 design 증분으로
//   바꾸는 기존 규약(onPointerMove)을 그대로 따른다.
const SNAP_TOL = 3;      // design px — 이 안이면 가이드 표시 + 스냅
const SNAP_SHOW = 0.6;   // 스냅 후 "붙었다"고 보고 선을 그릴 오차

function elBoxDesign(el, cfg) { return toPx(el, effGeom(el, cfg.els?.[el.key]), cfg); }

// 스냅 후보(design-space). v = 세로선(x좌표), h = 가로선(y좌표).
//   본문 좌·우 끝단이 최우선이라 맨 앞에 둔다(동점이면 먼저 온 후보가 이긴다).
function snapTargets(tid, cfg, skipKey) {
  const skip = skipKey instanceof Set ? skipKey : new Set(skipKey ? [skipKey] : []);
  const innerW = headInnerW(cfg);
  const v = [0, innerW, (BLEED_W / 2) - SIDE_PAD - cfg.bodyL];  // 본문 좌끝·우끝·슬라이드 가로중앙
  const h = [];
  for (const el of TEMPLATE_MAP[tid].els) {
    if (skip.has(el.key) || el.kind === 'frame') continue;
    const b = elBoxDesign(el, cfg);
    v.push(b.left, b.left + b.width, b.left + b.width / 2);
    h.push(b.top, b.top + b.height, b.top + b.height / 2);
  }
  return { v, h };
}

// edges(움직이는 쪽 좌표들) ↔ targets 중 가장 가까운 쌍 → 이동량. 없으면 0.
function bestSnap(edges, targets) {
  let best = 0, dist = SNAP_TOL + 1;
  for (const t of targets) for (const e of edges) {
    const d = Math.abs(t - e);
    if (d < dist - 1e-6) { dist = d; best = t - e; }
  }
  return dist <= SNAP_TOL ? best : 0;
}

// 이동(스냅) 반영 후 실제로 일치하는 축을 가이드로 수집.
function matchedGuides(edges, targets, axis, shift, tol = SNAP_SHOW) {
  const out = [];
  for (const t of targets) {
    if (edges.some(e => Math.abs(t - (e + shift)) <= tol)) out.push({ axis, pos: t });
  }
  return out;
}

// 가이드선 렌더 — .head 좌상단이 design 원점이라 head 실측 rect + k로 화면 좌표를 만든다.
function renderSnapGuides(guides) {
  const wrap = overlay?.querySelector('.head-snapguides');
  if (!wrap) return;
  if (!guides || !guides.length) { if (wrap.childElementCount) wrap.innerHTML = ''; return; }
  const stage = document.getElementById('stage');
  const head = document.querySelector('.head');
  if (!stage || !head) return;
  const sr = stage.getBoundingClientRect(), hr = head.getBoundingClientRect();
  const k = headScale()?.k || 1;
  const ox = hr.left - sr.left, oy = hr.top - sr.top;
  const seen = new Set();
  wrap.innerHTML = guides.filter(g => {
    const id = `${g.axis}:${g.pos.toFixed(1)}`;
    if (seen.has(id)) return false;
    seen.add(id); return true;
  }).map(g => (g.axis === 'x'
    ? `<b class="head-snapguide v" style="left:${(ox + g.pos * k).toFixed(1)}px"></b>`
    : `<b class="head-snapguide h" style="top:${(oy + g.pos * k).toFixed(1)}px"></b>`)).join('');
}

let guideTimer = null;
function flashSnapGuides(guides) {   // 슬라이더 조작용 — 잠깐 보였다 사라진다
  renderSnapGuides(guides);
  clearTimeout(guideTimer);
  guideTimer = setTimeout(() => renderSnapGuides([]), 1100);
}

// 슬라이더(X/Y/W)로 값이 바뀐 뒤 현재 위치가 어떤 축과 맞는지 표시(스냅은 하지 않는다 — 입력값 존중).
//   다중 선택이면 그룹 바운딩 박스 기준으로 본다.
function showGuidesFor(tid) {
  const cfg = getHeadLayout(tid);
  const defs = selGroupDefs(tid);
  if (!defs.length) { flashSnapGuides([]); return; }
  const b = defs.length === 1 ? elBoxDesign(defs[0], cfg) : groupBox(defs, cfg);
  if (!b) { flashSnapGuides([]); return; }
  const T = snapTargets(tid, cfg, new Set(defs.map(d => d.key)));
  flashSnapGuides([
    ...matchedGuides([b.left, b.left + b.width, b.left + b.width / 2], T.v, 'x', 0, SNAP_TOL),
    ...matchedGuides([b.top, b.top + b.height, b.top + b.height / 2], T.h, 'y', 0, SNAP_TOL),
  ]);
}

// ── 그룹(다중 선택) 조작 ────────────────────────────────────────────────────
//   그룹은 **편집 중 상태일 뿐 저장 대상이 아니다** — 결과는 언제나 요소별 오버라이드로 커밋된다.
function selGroupDefs(tid = currentTid()) {
  const sel = new Set(selectedKeys);
  return draggableEls(tid).filter(el => sel.has(el.key));   // poly·frame 은 그룹 조작 제외
}

function groupBox(defs, cfg) {
  let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
  for (const el of defs) {
    const b = elBoxDesign(el, cfg);
    L = Math.min(L, b.left); T = Math.min(T, b.top);
    R = Math.max(R, b.left + b.width); B = Math.max(B, b.top + b.height);
  }
  return L < Infinity ? { left: L, top: T, width: Math.max(1, R - L), height: Math.max(1, B - T) } : null;
}

// design-space 박스(L,T,W,H)를 요소 오버라이드로 되돌린다.
//   우앵커(x:{right}) 요소는 오프셋으로, 'center' 요소는 수치 x로 굳는다. bleed/body 폭은 x·w 불변.
function setElBox(el, cfg, ov, L, T, W, H) {
  ov.y = T;
  ov.h = clampHard('h', H);
  if (el.w === 'body' || el.w === 'bleed') return ov;
  ov.w = clampHard('w', W);
  if (el.x && typeof el.x === 'object') ov.x = headInnerW(cfg) - L - ov.w;
  else ov.x = L;
  return ov;
}

// 그룹 이동/스케일을 cfg 에 반영. dir=null 이면 이동, 아니면 8방향 크기조절.
//   스케일 시 텍스트 size 도 같은 배율(PPT 그룹 크기조절 거동) — 세로 배율이 없으면(가로 전용) 폰트는 유지.
function applyGroupTransform(cfg, st, dx, dy, opt) {
  const { defs, box0, g0, tid } = st;
  const dir = opt.dir;
  const skip = new Set(defs.map(d => d.key));
  const T = opt.alt ? null : snapTargets(tid, cfg, skip);
  const W = box0.width, H = box0.height;
  let sx = 1, sy = 1, mx = dx, my = dy;
  let guides = [];

  if (!dir) {                                     // ── 이동 ──
    if (T) {
      const gx = bestSnap([box0.left + dx, box0.left + dx + W, box0.left + dx + W / 2], T.v);
      const gy = bestSnap([box0.top + dy, box0.top + dy + H, box0.top + dy + H / 2], T.h);
      mx += gx; my += gy;
      guides = [
        ...matchedGuides([box0.left + mx, box0.left + mx + W, box0.left + mx + W / 2], T.v, 'x', 0),
        ...matchedGuides([box0.top + my, box0.top + my + H, box0.top + my + H / 2], T.h, 'y', 0),
      ];
    }
    for (const el of defs) {
      const b = g0.get(el.key).b;
      cfg.els[el.key] = setElBox(el, cfg, { ...(cfg.els[el.key] || {}) }, b.left + mx, b.top + my, b.width, b.height);
    }
    return guides;
  }

  // ── 크기조절 ── 꼭지점 = 등방(대각선 투영), 변 중앙 = 한 축(Shift 면 등방)
  const sgnX = dir.includes('e') ? 1 : dir.includes('w') ? -1 : 0;
  const sgnY = dir.includes('s') ? 1 : dir.includes('n') ? -1 : 0;
  const corner = sgnX !== 0 && sgnY !== 0;
  const uniform = corner || opt.shift;
  if (uniform) {
    const proj = corner ? (sgnX * dx * W + sgnY * dy * H) / (W * W + H * H)
      : (sgnX ? sgnX * dx / W : sgnY * dy / H);
    sx = sy = Math.max(0.05, 1 + proj);
  } else {
    if (sgnX) sx = Math.max(0.05, (W + sgnX * dx) / W);
    if (sgnY) sy = Math.max(0.05, (H + sgnY * dy) / H);
  }
  // 움직이는 변을 정렬 축에 스냅 → 배율 보정(등방이면 두 축 동시)
  if (T) {
    const edgeX = sgnX > 0 ? box0.left + W * sx : sgnX < 0 ? box0.left + W - W * sx : null;
    const edgeY = sgnY > 0 ? box0.top + H * sy : sgnY < 0 ? box0.top + H - H * sy : null;
    const shX = edgeX == null ? 0 : bestSnap([edgeX], T.v);
    const shY = edgeY == null ? 0 : bestSnap([edgeY], T.h);
    if (shX) { const d = sgnX * shX / W; sx += d; if (uniform) sy += d; }
    else if (shY) { const d = sgnY * shY / H; sy += d; if (uniform) sx += d; }
    sx = Math.max(0.05, sx); sy = Math.max(0.05, sy);
  }
  const ax = sgnX > 0 ? box0.left : sgnX < 0 ? box0.left + W : box0.left + W / 2;
  const ay = sgnY > 0 ? box0.top : sgnY < 0 ? box0.top + H : box0.top + H / 2;
  const sizeScale = uniform ? sx : (sgnY ? sy : 1);
  for (const el of defs) {
    const { b, g } = g0.get(el.key);
    const ov = setElBox(el, cfg, { ...(cfg.els[el.key] || {}) },
      ax + (b.left - ax) * sx, ay + (b.top - ay) * sy, b.width * sx, b.height * sy);
    if (el.kind === 'text' && Number.isFinite(g.size) && sizeScale !== 1) ov.size = clampHard('size', g.size * sizeScale);
    cfg.els[el.key] = ov;
  }
  if (T) {
    const nb = { left: ax + (box0.left - ax) * sx, top: ay + (box0.top - ay) * sy, width: W * sx, height: H * sy };
    guides = [
      ...matchedGuides([nb.left, nb.left + nb.width], T.v, 'x', 0),
      ...matchedGuides([nb.top, nb.top + nb.height], T.h, 'y', 0),
    ];
  }
  return guides;
}

// ── 정렬·배분(PPT "맞춤") ───────────────────────────────────────────────────
function alignSelection(mode) {
  const tid = currentTid();
  const cfg = getHeadLayout(tid);
  const defs = selGroupDefs(tid);
  if (!defs.length) return;
  const box = groupBox(defs, cfg);
  const innerW = headInnerW(cfg);
  const els = { ...cfg.els };
  const items = defs.map(el => ({ el, b: elBoxDesign(el, cfg) }));
  const put = (el, b, L, T) => { els[el.key] = setElBox(el, cfg, { ...(cfg.els[el.key] || {}) }, L, T, b.width, b.height); };

  if (mode === 'left') items.forEach(({ el, b }) => put(el, b, box.left, b.top));
  else if (mode === 'right') items.forEach(({ el, b }) => put(el, b, box.left + box.width - b.width, b.top));
  else if (mode === 'centerX') items.forEach(({ el, b }) => put(el, b, box.left + (box.width - b.width) / 2, b.top));
  else if (mode === 'top') items.forEach(({ el, b }) => put(el, b, b.left, box.top));
  else if (mode === 'bottom') items.forEach(({ el, b }) => put(el, b, b.left, box.top + box.height - b.height));
  else if (mode === 'centerY') items.forEach(({ el, b }) => put(el, b, b.left, box.top + (box.height - b.height) / 2));
  else if (mode === 'bodyL') items.forEach(({ el, b }) => put(el, b, 0, b.top));
  else if (mode === 'bodyR') items.forEach(({ el, b }) => put(el, b, innerW - b.width, b.top));
  else if (mode === 'distH' || mode === 'distV') {
    if (items.length < 3) return;
    const horiz = mode === 'distH';
    const sorted = [...items].sort((a, b) => (horiz ? a.b.left - b.b.left : a.b.top - b.b.top));
    const span = horiz ? box.width : box.height;
    const used = sorted.reduce((a, it) => a + (horiz ? it.b.width : it.b.height), 0);
    const gap = (span - used) / (sorted.length - 1);
    let cur = horiz ? box.left : box.top;
    for (const { el, b } of sorted) {
      put(el, b, horiz ? cur : b.left, horiz ? b.top : cur);
      cur += (horiz ? b.width : b.height) + gap;
    }
  } else return;

  commitLayout(tid, { ...cfg, els });
  requestAnimationFrame(() => showGuidesFor(tid));
}

// 선택 전체에 한 축 값을 적용. isDelta=true 면 상대 이동(다중 선택 배치가 깨지지 않는다).
function applyElValue(name, v, isDelta) {
  const tid = currentTid();
  const cfg = getHeadLayout(tid);
  const els = { ...cfg.els };
  let changed = false;
  for (const def of selDefs(tid)) {
    const st = elAxisState(def, name, cfg);
    if (st.disabled) continue;
    els[def.key] = { ...(cfg.els[def.key] || {}), [name]: clampHard(name, isDelta ? st.val + v : v) };
    changed = true;
  }
  if (changed) commitLayout(tid, { ...cfg, els });
}

function syncAlignBar() {
  const wrap = document.getElementById('headAlignWrap');
  if (!wrap) return;
  const n = selGroupDefs().length;
  wrap.hidden = n < 1;
  wrap.querySelectorAll('[data-head-align]').forEach(btn => {
    const m = btn.dataset.headAlign;
    const need = (m === 'distH' || m === 'distV') ? 3 : (m === 'bodyL' || m === 'bodyR') ? 1 : 2;
    btn.disabled = n < need;
  });
  const cnt = wrap.querySelector('[data-head-selcount]');
  if (cnt) cnt.textContent = `${selectedKeys.length}개 선택`;
}

function relRect(el, sr, pad = 0) {
  const r = el.getBoundingClientRect();
  return { left: r.left - sr.left - pad, top: r.top - sr.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
}

function syncOverlay() {
  if (!editing || !overlay || overlay.hidden) return;
  const stage = document.getElementById('stage');
  const head = document.querySelector('.head');
  const body = document.getElementById('body');
  if (!stage || !head || !body) return;
  const sr = stage.getBoundingClientRect();
  const tid = currentTid();
  const guideWrap = overlay.querySelector('.head-guides');
  const wanted = new Set(draggableEls(tid).map(e => e.key));
  guideWrap.querySelectorAll('[data-guide-key]').forEach(gd => { if (!wanted.has(gd.dataset.guideKey)) gd.remove(); });
  let gi = 0;   // 가이드 DOM 순서 = 요소 순서. 템플릿을 갈아탈 때 재사용된 가이드(예: title)가 앞에 남아
                //   뒤 요소(띠 등) 밑에 깔리면 클릭이 가로채인다 → 매 동기화마다 순서를 맞춘다.
  for (const el of draggableEls(tid)) {
    const node = head.querySelector(`[data-head-key="${el.key}"]`);
    if (!node) continue;
    let gd = guideWrap.querySelector(`[data-guide-key="${el.key}"]`);
    if (!gd) {
      gd = document.createElement('div');
      gd.className = 'head-guide-el';
      gd.dataset.guideKey = el.key;
      gd.dataset.headDrag = 'el';
      gd.innerHTML = `<span></span><i data-head-drag="elSize"></i>`;
      guideWrap.appendChild(gd);
    }
    if (guideWrap.children[gi] !== gd) guideWrap.insertBefore(gd, guideWrap.children[gi] || null);
    gi++;
    const span = gd.firstElementChild;
    if (span && span.textContent !== elName(el)) span.textContent = elName(el);
    gd.classList.toggle('on', isSel(el.key));
    const rc = relRect(node, sr, 3);
    gd.classList.toggle('flip', rc.top < 18);   // 무대 상단에 붙은 요소는 이름표를 아래로 뒤집는다
    Object.assign(gd.style, { left: `${rc.left}px`, top: `${rc.top}px`, width: `${Math.max(6, rc.width)}px`, height: `${Math.max(6, rc.height)}px` });
  }
  // 그룹 바운딩 박스(2개 이상 선택) — 화면 rect 는 실제 노드 rect 합집합(bleed 특례까지 반영).
  const gb = overlay.querySelector('.head-groupbox');
  if (gb) {
    const defs = selGroupDefs(tid);
    let l = Infinity, t = Infinity, r = -Infinity, b2 = -Infinity;
    for (const el of defs) {
      const node = head.querySelector(`[data-head-key="${el.key}"]`);
      if (!node) continue;
      const rc = relRect(node, sr, 0);
      l = Math.min(l, rc.left); t = Math.min(t, rc.top);
      r = Math.max(r, rc.left + rc.width); b2 = Math.max(b2, rc.top + rc.height);
    }
    const show = defs.length >= 2 && l < Infinity;
    gb.hidden = !show;
    if (show) Object.assign(gb.style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(4, r - l)}px`, height: `${Math.max(4, b2 - t)}px` });
  }
  const br = body.getBoundingClientRect();
  const boundary = overlay.querySelector('.head-guide-boundary');
  Object.assign(boundary.style, { left: `${br.left - sr.left}px`, top: `${br.top - sr.top}px`, width: `${br.width}px` });
  const top = br.top - sr.top, height = br.height;
  Object.assign(overlay.querySelector('.head-guide-body-l').style, { left: `${br.left - sr.left}px`, top: `${top}px`, height: `${height}px` });
  Object.assign(overlay.querySelector('.head-guide-body-r').style, { left: `${br.right - sr.left}px`, top: `${top}px`, height: `${height}px` });
  // 마퀴(사각 블록) 선택 캐처는 헤드 영역(무대 상단 ~ 본문 시작)만 덮는다 — 본문 카드 클릭을 막지 않는다.
  const catcher = overlay.querySelector('.head-marquee-catch');
  if (catcher) catcher.style.height = `${Math.max(0, top)}px`;
}

function setEditing(v) {
  editing = !!v;
  if (overlay) overlay.hidden = !editing;
  if (toolsEl) toolsEl.hidden = !editing;
  if (toggleEl) {
    toggleEl.classList.toggle('on', editing);
    toggleEl.innerHTML = editing ? '<i class="ti ti-check"></i> 편집 완료' : '<i class="ti ti-adjustments-horizontal"></i> 레이아웃 편집';
  }
  document.getElementById('stage')?.classList.toggle('head-editing', editing);
  if (!editing) {
    clearTimeout(guideTimer); renderSnapGuides([]);
    selectedKeys = []; marquee = null;
    const gb = overlay?.querySelector('.head-groupbox'); if (gb) gb.hidden = true;
    const mq = overlay?.querySelector('.head-marquee'); if (mq) mq.hidden = true;
    syncAlignBar();
  }
  if (editing) { syncCommonSliders(); rebuildElChips(); queueOverlaySync(); }
}

// 화면 좌표 위에 있는(가장 위에 그려진) 요소 key — 마퀴 클릭·그룹 진입용.
function elAtPoint(cx, cy, tid = currentTid()) {
  const head = document.querySelector('.head');
  if (!head) return null;
  let hit = null;
  for (const el of draggableEls(tid)) {
    const n = head.querySelector(`[data-head-key="${el.key}"]`);
    if (!n) continue;
    const r = n.getBoundingClientRect();
    if (cx >= r.left - 2 && cx <= r.right + 2 && cy >= r.top - 2 && cy <= r.bottom + 2) hit = el.key;
  }
  return hit;   // 뒤에 그려진(=위에 보이는) 요소가 이긴다
}

function updateMarquee(e) {
  const { sr, x0, y0 } = marquee;
  const L = Math.min(x0, e.clientX), R = Math.max(x0, e.clientX);
  const T = Math.min(y0, e.clientY), B = Math.max(y0, e.clientY);
  if (R - L > 3 || B - T > 3) marquee.moved = true;
  const box = overlay?.querySelector('.head-marquee');
  if (box) {
    box.hidden = !marquee.moved;
    Object.assign(box.style, { left: `${L - sr.left}px`, top: `${T - sr.top}px`, width: `${R - L}px`, height: `${B - T}px` });
  }
  if (!marquee.moved) return;
  const head = document.querySelector('.head');
  const hits = [];
  for (const el of draggableEls(currentTid())) {
    const n = head?.querySelector(`[data-head-key="${el.key}"]`);
    if (!n) continue;
    const r = n.getBoundingClientRect();
    if (r.right >= L && r.left <= R && r.bottom >= T && r.top <= B) hits.push(el.key);   // 걸치면 선택
  }
  setSelection(marquee.additive ? [...marquee.base, ...hits] : hits);
}

function onPointerDown(e) {
  const handle = e.target.closest('[data-head-drag]');
  if (!handle || !editing) return;
  e.preventDefault(); e.stopPropagation();
  const stage = document.getElementById('stage');
  const sr = stage?.getBoundingClientRect();
  const kind = handle.dataset.headDrag; // el | elSize | group | groupSize | marquee | boundary | bodyL | bodyR
  const additive = e.shiftKey || e.ctrlKey || e.metaKey;

  if (kind === 'marquee') {
    marquee = { pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, sr, moved: false, additive, base: [...selectedKeys] };
    handle.setPointerCapture?.(e.pointerId);
    return;
  }
  const guide = handle.closest('[data-guide-key]');
  const key = guide?.dataset.guideKey || null;
  if (key && kind === 'el') {
    if (additive) toggleSel(key, true);
    else if (!isSel(key)) setSelection([key]);
  }
  if (kind === 'group' && additive) {                 // 그룹 위 Shift/Ctrl 클릭 = 그 요소만 선택 토글
    const hit = elAtPoint(e.clientX, e.clientY);
    if (hit) toggleSel(hit, true);
    return;
  }
  const tid = currentTid();
  const base = getHeadLayout(tid);
  drag = {
    pointerId: e.pointerId, kind, key, tid,
    startX: e.clientX, startY: e.clientY,
    scaleX: sr && stage.offsetWidth ? sr.width / stage.offsetWidth : 1,   // 무대 CSS transform 배율
    scaleY: sr && stage.offsetHeight ? sr.height / stage.offsetHeight : 1,
    k: headScale()?.k || 1,                                              // design-space 배율(결함1)
    base, lastCfg: null, moved: false,
  };
  if (kind === 'group' || kind === 'groupSize') {
    const defs = selGroupDefs(tid);
    drag.defs = defs;
    drag.box0 = groupBox(defs, base);
    drag.g0 = new Map(defs.map(el => [el.key, { g: effGeom(el, base.els[el.key]), b: elBoxDesign(el, base) }]));
    drag.dir = handle.dataset.dir || null;
    if (!drag.box0) { drag = null; return; }
  }
  handle.setPointerCapture?.(e.pointerId);
}

function onPointerMove(e) {
  if (marquee && e.pointerId === marquee.pointerId) { updateMarquee(e); return; }
  if (!drag || e.pointerId !== drag.pointerId) return;
  // 포인터 델타(화면 px) → design-space 증분. 편집·저장값은 항상 design-space(k 적용 전)로 유지한다.
  const dx = (e.clientX - drag.startX) / (drag.scaleX || 1) / (drag.k || 1);
  const dy = (e.clientY - drag.startY) / (drag.scaleY || 1) / (drag.k || 1);
  if (Math.abs(e.clientX - drag.startX) > 2 || Math.abs(e.clientY - drag.startY) > 2) drag.moved = true;
  const cfg = { ...drag.base, els: { ...drag.base.els } };
  const { kind, key, tid } = drag;
  if (kind === 'boundary') cfg.headH = clampSlider('headH', drag.base.headH + dy);
  else if (kind === 'bodyL') cfg.bodyL = clampSlider('bodyL', drag.base.bodyL + dx);
  else if (kind === 'bodyR') cfg.bodyR = clampSlider('bodyR', drag.base.bodyR - dx);
  else if (kind === 'group' || kind === 'groupSize') {
    if (!drag.moved) return;
    drag.guides = applyGroupTransform(cfg, drag, dx, dy, { dir: kind === 'groupSize' ? drag.dir : null, alt: e.altKey, shift: e.shiftKey });
  } else if (key) {
    const el = TEMPLATE_MAP[tid].els.find(x => x.key === key);
    const g = effGeom(el, drag.base.els[key]);
    const ov = { ...(drag.base.els[key] || {}) };
    const freeX = el.w !== 'body' && el.w !== 'bleed';
    if (kind === 'el') {
      ov.y = g.y + dy;
      if (el.x && typeof el.x === 'object') ov.x = g.x - dx;             // 우앵커: 오른쪽 이동 = 오프셋 감소
      else if (freeX) ov.x = (typeof g.x === 'number' ? g.x : (headInnerW(drag.base) - g.w) / 2) + dx;
    } else if (kind === 'elSize') {
      if (freeX) ov.w = clampSlider('w', g.w + dx);
      ov.h = clampSlider('h', g.h + dy);
    }
    cfg.els[key] = ov;
    // ── 정렬 스냅(Alt 누르면 해제) ──
    drag.guides = [];
    if (!e.altKey && el.kind !== 'frame') {
      const T = snapTargets(tid, cfg, key);
      const b = elBoxDesign(el, cfg);
      const edgesX = kind === 'elSize' ? [b.left + b.width] : [b.left, b.left + b.width, b.left + b.width / 2];
      const edgesY = kind === 'elSize' ? [b.top + b.height] : [b.top, b.top + b.height, b.top + b.height / 2];
      const sx = freeX ? bestSnap(edgesX, T.v) : 0;
      const sy = bestSnap(edgesY, T.h);
      if (sx) {
        if (kind === 'elSize') ov.w = clampSlider('w', ov.w + sx);
        else if (el.x && typeof el.x === 'object') ov.x -= sx;           // 우앵커는 부호 반대
        else ov.x += sx;
      }
      if (sy) { if (kind === 'elSize') ov.h = clampSlider('h', ov.h + sy); else ov.y += sy; }
      cfg.els[key] = ov;
      drag.guides = [...matchedGuides(edgesX, T.v, 'x', sx), ...matchedGuides(edgesY, T.h, 'y', sy)];
    }
  }
  drag.lastCfg = cfg;
  layoutHead(document.querySelector('.head'), tid, cfg);
  syncCommonSliders(cfg);
  syncElSliders();
  renderSnapGuides(drag.guides);
  queueOverlaySync();
}

function onPointerUp(e) {
  if (marquee && e.pointerId === marquee.pointerId) {
    const box = overlay?.querySelector('.head-marquee');
    if (box) box.hidden = true;
    if (!marquee.moved && !marquee.additive) setSelection([]);   // 빈 곳 클릭 = 선택 해제
    marquee = null;
    return;
  }
  if (!drag || e.pointerId !== drag.pointerId) return;
  // 그룹 안 개별 선택(PPT 그룹 진입): 그룹 박스를 끌지 않고 그냥 클릭하면 그 요소만 단일 선택.
  if (drag.kind === 'group' && !drag.moved) {
    const hit = elAtPoint(e.clientX, e.clientY, drag.tid);
    if (hit) setSelection([hit]);
  }
  if (drag.lastCfg) commitLayout(drag.tid, drag.lastCfg);
  drag = null;
  clearTimeout(guideTimer);
  renderSnapGuides([]);       // 가이드는 드래그 중에만 보인다
}

function saveLayouts() {
  const payload = {
    schema: 'slidehunter-head-layout/v5',
    savedAt: new Date().toISOString(),
    activeTemplate: currentTid(),
    templates: Object.fromEntries(HEAD_TEMPLATE_META.map(({ id }) => [id, getHeadLayout(id)])),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `slidehunter-head-layout-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function loadLayouts(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || data.schema !== 'slidehunter-head-layout/v5' || !data.templates || typeof data.templates !== 'object') {
        alert('형식이 맞지 않는 파일입니다 (slidehunter-head-layout/v5 아님).');
        return;
      }
      const next = { ...(S.headLayouts || {}) };
      for (const [id, cfg] of Object.entries(data.templates)) {
        if (!TEMPLATE_MAP[id] || !cfg || typeof cfg !== 'object' || typeof cfg.els !== 'object') continue;
        next[id] = { headH: cfg.headH, headGap: cfg.headGap, bodyL: cfg.bodyL, bodyR: cfg.bodyR, els: cfg.els || {} };
      }
      set({ headLayouts: next });
      syncCommonSliders(); rebuildElChips();
    } catch {
      alert('JSON을 읽지 못했습니다.');
    }
  };
  reader.readAsText(file);
}

export function initHeadEditor() {
  // 공개판: 편집기를 마운트하지 않는다(핸들러·오버레이·단축키 전부 미등록). DOM도 이미 제거된 상태.
  if (!IS_LOCAL_HOST) { stripEditTools(); return; }
  const stage = document.getElementById('stage');
  toggleEl = document.getElementById('headEditToggle');
  toolsEl = document.getElementById('headEditTools');
  if (!stage || !toggleEl || !toolsEl) return;
  const focusMode = new URLSearchParams(location.search).has('headEditor');
  document.body.classList.toggle('head-editor-focus', focusMode);

  overlay = document.createElement('div');
  overlay.className = 'head-layout-overlay';
  overlay.dataset.uiLayer = '1';
  overlay.hidden = true;
  const GB_DIRS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  overlay.innerHTML = `
    <div class="head-marquee-catch" data-head-drag="marquee"></div>
    <div class="head-guides"></div>
    <div class="head-groupbox" hidden>
      <div class="head-gb-move" data-head-drag="group"></div>
      ${GB_DIRS.map(d => `<i data-head-drag="groupSize" data-dir="${d}"></i>`).join('')}
    </div>
    <div class="head-marquee" hidden></div>
    <div class="head-snapguides"></div>
    <div class="head-guide-boundary" data-head-drag="boundary"><span>본문 시작</span></div>
    <div class="head-guide-body-l" data-head-drag="bodyL"></div>
    <div class="head-guide-body-r" data-head-drag="bodyR"></div>`;
  stage.appendChild(overlay);
  applyInputLimits();

  toggleEl.addEventListener('click', () => setEditing(!editing));

  toolsEl.addEventListener('input', e => {
    const cfgInput = e.target.closest('input[data-head-cfg]');
    if (cfgInput) {
      const k = cfgInput.dataset.headCfg;
      const tid = currentTid();
      const cfg = getHeadLayout(tid);
      cfg[k] = clampSlider(k, cfgInput.value);
      commitLayout(tid, cfg);
      return;
    }
    const elInput = e.target.closest('input[data-head-el]');
    if (elInput && selectedKeys.length) {
      const name = elInput.dataset.headEl;
      const tid = currentTid();
      const v = Number(elInput.value);
      const prev = Number(elInput.dataset.prev);
      elInput.dataset.prev = String(v);
      // 단일 = 절대값, 다중 = 상대 델타(절대값 덮어쓰기는 배치를 깨뜨린다).
      if (selectedKeys.length === 1) applyElValue(name, v, false);
      else applyElValue(name, Number.isFinite(prev) ? v - prev : 0, true);
      // 슬라이더 미세조정 중에도 정렬 축을 보여준다(값은 건드리지 않는다 — 입력값 존중).
      if (name === 'x' || name === 'y' || name === 'w') requestAnimationFrame(() => showGuidesFor(tid));
    }
  });

  // 숫자 직접 입력 — Enter·blur(=change)에만 반영. 슬라이더 범위를 넘어도 안전 한계까지 허용한다.
  toolsEl.addEventListener('change', e => {
    const cfgNum = e.target.closest('input[data-head-out]');
    if (cfgNum) {
      const k = cfgNum.dataset.headOut;
      const tid = currentTid();
      const cfg = getHeadLayout(tid);
      if (cfgNum.value !== '') { cfg[k] = clampHard(k, cfgNum.value); commitLayout(tid, cfg); }
      syncCommonSliders();
      return;
    }
    const elNum = e.target.closest('input[data-head-elout]');
    if (elNum && selectedKeys.length && elNum.value !== '') {
      applyElValue(elNum.dataset.headElout, Number(elNum.value), false);   // 숫자 입력은 언제나 절대값
    }
  });

  document.getElementById('headElChips')?.addEventListener('click', e => {
    const chip = e.target.closest('[data-el-key]');
    if (!chip) return;
    toggleSel(chip.dataset.elKey, e.shiftKey || e.ctrlKey || e.metaKey);
  });

  document.getElementById('headAlignWrap')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-head-align]');
    if (btn && !btn.disabled) alignSelection(btn.dataset.headAlign);
  });

  toolsEl.querySelector('[data-head-act="reset"]')?.addEventListener('click', () => {
    const tid = currentTid();
    const next = { ...(S.headLayouts || {}) };
    delete next[tid];
    set({ headLayouts: next });
    syncCommonSliders(); rebuildElChips();
  });
  toolsEl.querySelector('[data-head-act="save"]')?.addEventListener('click', saveLayouts);
  const loadInput = document.getElementById('headLoadInput');
  toolsEl.querySelector('[data-head-act="load"]')?.addEventListener('click', () => loadInput?.click());
  loadInput?.addEventListener('change', e => { const f = e.target.files?.[0]; if (f) loadLayouts(f); e.target.value = ''; });

  overlay.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', queueOverlaySync);
  document.addEventListener('keydown', e => {
    if (!editing) return;
    const t = e.target;
    if (t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName || '')) {
      if (e.key === 'Escape') t.blur?.();
      return;
    }
    // Esc = 선택 해제. 전용 편집 모드(?headEditor=1)에선 편집을 끄지 않는다 —
    //   그 화면은 토글이 숨겨져 있어 한 번 꺼지면 다시 켤 수 없다(사용자 실제 조우).
    if (e.key === 'Escape') {
      if (selectedKeys.length) setSelection([]);
      else if (!document.body.classList.contains('head-editor-focus')) setEditing(false);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      setSelection(draggableEls(currentTid()).map(el => el.key));
    }
  });
  new ResizeObserver(queueOverlaySync).observe(stage);

  subscribe(() => {
    applyHeadLayout();
    if (editing) { syncCommonSliders(); rebuildElChips(); }
  });
  applyHeadLayout();
  if (focusMode) {
    setEditing(true);
    requestAnimationFrame(() => document.getElementById('slideHeadSec')?.scrollIntoView({ block: 'start' }));
  }
}
