// state.js — 전역 상태 단일 소스 + 구독/통지 (대원칙 2: 엔진=상태/로직, 껍데기=화면 분리)
// 패널은 set()으로 상태만 바꾸고, 화면 갱신은 subscribe()한 렌더러가 알아서 한다.

export const S = {
  // 선택
  cat: 'list',           // 대분류 — 기본 화면 = 나열 (2026-07-23 사용자 확정, 구 graph/kpiBar)
  variant: 'lstCard',    // 형태 변주 (나열 대표 = 균등 카드)
  count: 6,              // 항목 수 (1~8) — lstCard 진입 프리셋 기준
  fold: 1,               // 5~6개일 때 줄 접기 선택 (1=한 줄, 2=2줄) — 원칙②

  // 칸 내용 (원칙①)
  cell: 'text',          // text | icon | photo
  textMode: 'both',      // both(키워드+설명) | kw(키워드만) | desc(설명만 — 키워드 숨김, 도형은 유지) | none(텍스트 없음)
  kwAmt: 1,              // 키워드 양 1~3 (전역) — 원칙③
  descAmt: 2,            // 설명 양 1~3 (전역) — 원칙③
  bulletAmt: 2,          // 말머리 항목 수 2~6 — 설명 양과 독립
  bulletDetailAmt: 1,    // 말머리 문구 길이 1~3 — 항목 수·열 수와 독립
  textAlign: 'left',     // left | center | right (요소별 정렬 미설정 시 공통 폴백)
  kwAlign: '',           // 키워드 정렬 개별 채널(전역) — ''=textAlign 폴백. 우클릭/Ctrl+L·E·R로 설정
  descAlign: '',         // 보조설명 정렬 개별 채널(전역) — ''=textAlign 폴백
  labelAlign: '',        // 순서 라벨(STEP/PHASE) 정렬 개별 채널(전역) — ''=center 폴백
  kwWeight: '',          // 키워드 굵기 채널(전역) 100~900 — ''=기본 700. 우클릭 굵기 목록(fonts.js)
  descWeight: '',        // 보조설명 굵기 채널(전역) — ''=기본 400
  numWeight: '',         // 번호 굵기 채널(전역) — ''=기본 800
  iconPos: 'auto',       // 아이콘 위치 9점: auto(칸 납작→ml 인라인 / 아니면 tl 스택) | tl tc tr / ml mc mr / bl bc br. 위행=아이콘위 스택, 아래행=글자위·아이콘아래 벌리기, 중간 ml·mr=정사각 인라인, mc=가운데 스택
  iconGap: 11,           // 아이콘 ↔ 텍스트 여백 px (가로카드)
  previewPos: null,      // (transient) 아이콘 전환 팝업 호버 미리보기용 임시 위치 오버라이드. 평소 null
  iconShrinkAck: '',     // 스택→인라인 제안 팝업 '아니오' 기억(조합 시그니처). 같은 조합 재출현 방지
  photoMode: 'filly',    // 사진 채움: fillx(좌우) | filly(상하) | mid(키워드-사진-설명) | logo(무테·contain 로고 셀, 레퍼 ir_209640 p19)
  photoRatio: 'auto',    // 사진 비율: auto | wide(가로 16:9) | square(정방) | tall(세로 3:4)
  photoGap: 12,          // 사진 ↔ 텍스트 여백 px
  photoIcon: 'off',      // E5(2026-07-02): mid 모드 키워드 옆 아이콘 헤더 — off | on (아이콘+키워드/사진/캡션 3단)

  // 순서 특례 (원칙⑤)
  conn: 'tri',           // line | tri | block
  connSize: 1,           // 연결자 크기 ↔ 칸 여백 연동
  lineW: 1,              // 연결선 두께 pt(≈px) — 합의 기본 1pt, 슬라이더 0.25~4.5 / 0.25단위
  lineStyle: 'solid',    // 연결선 스타일: solid | dash | dot
  lineColor: 'ink',      // 연결선 색: ink(검정 #000 기본) | gray(중립) | soft(포인트 연) | dark(포인트 진) | accent
  arrowHead: 'tri',      // 화살촉: tri(정삼각 기본) | block(PPT 블록) | open(선 V) ※tick은 기각됨(2026-07-02, 재발의 금지)
  tlLineLen: 1,          // 타임라인 선 길이 배율 0.6~1
  tlDotSize: 11,         // 타임라인 점 지름 px (슬라이더 7~20)
  tlDotShape: 'circle',  // 타임라인 점 모양: circle | round | square
  tlDotFill: 'solid',    // 타임라인 점 채움: solid(채움) | ring(흰바탕+테두리)
  chevGap: 1,            // 셰브론 사이 여백 배율 0.5~2
  chevSharp: 1,          // 셰브론 뾰족함(촉 깊이) 배율 0.4~1.8
  chevConn: 0.15,        // 셰브론밴드(연혁) 띠↔카드 연결선 길이 — 위/아래 영역 대비 비율 0.05~0.6
  numScale: 1,           // 순서 큰번호 단계(prcNum) 번호 크기 배율 0.5~1.8
  barDotScale: 1,        // 순서 진행바 단계(prcBar) 점 크기 배율 0.5~1.3
  seqFold: 'v',          // 6개 초과 시 v(세로) | z(가로 2줄)

  // 본문 채우기 (원칙④)
  cardScale: 1,          // 카드 영역 높이가 본문의 몇 %
  cardWidth: 1,          // 카드 영역 너비가 본문의 몇 %
  cardRound: 1,          // 카드 모서리 둥글기 배율 0~2 (슬라이더, 기본 1)
  bodyMode: 'text',      // ⑦ 본문 형식: text(설명문) | bullet(불릿·PPT 기본 글머리) | chips(태그칩 pill, D1 2026-07-02)
  tagUniform: 'auto',    // v15.4 1-7: 태그칩 폭 — auto(글자 폭) | uniform(카드 폭 균일)
  tagRound: 1,           // v15.4 1-7: 태그칩 끝단 둥글기(0=각 · 1=pill)
  iconShape: 'square',   // ⑥ 아이콘 배경: square(각배경) | circle(원배경) | bare(도형off·아이콘만 센터)
  mediaRound: 1,         // ⑥ 아이콘·사진 모서리 둥글기 배율 0~2 (카드 모서리와 독립 슬라이더)
  logoBorder: 'none',    // 로고 그리드(lstLogo) 셀 테두리(D1): none | solid | dash — 연한 accent 선, mediaRound 연동
  cardEdge: 't',         // 가장자리 악센트 위치: t | b | l | r (소제목 헤더 'bar' 켤 때만 적용)
  edgeThick: 4,          // ⑧ 가장자리 악센트 두께(px)
  cardBg: 'tint',        // 카드 배경: tint(연틴트·현행) | white(흰바탕+테두리) | deep(진틴트) | gray(중립 회색채움·accent 무관)
  cardBare: false,       // 전 형태 무테 토글 — 박스 배경·테두리 제거(글자/미디어만)
  cardShadow: 'none',    // 카드 그림자: none(끔·default) | soft(회색) | accent(포인트색) — 무테/도형배경 칸엔 미적용
  cardHeader: 'none',    // 소제목 헤더블록: none | full(풀컬러 각띠) | half(둥근 pill 라벨) | bar(상단 얇은 포인트 바) | arch(상단 반원 아치 밴드·레퍼 ir_466100 p10). full/half/arch=키워드를 띠로, bar=키워드 본문 유지
  headStyle: 'off',      // 카드 내부 구성 프리셋: off | iconLabel(원형아이콘+회색라벨바+강조수치+점선+불릿·레퍼 ir_168360 p05). 외곽은 표준 사각 유지
  cardNum: 'none',       // 번호 마커(전 형태 공통): none | num(01.) | circle | square
  numPos: 'inline',      // 번호 좌우정렬: inline(키워드 앞 세트) | l·c·r(독립 행, 왼/가운데/오른). 세로위치는 stackOrder(무대 드래그)가 담당
  stackOrder: ['num', 'media', 'kw'], // 세로칸 쌓는 순서(요구1 reorder): 번호·미디어(아이콘/사진)·키워드 3개 자유배열. 무대 드래그로 교체. desc는 늘 최하단 고정(reorder 미참여)
  cardNumScale: 1,        // 6방(분리) 번호 배지 크기 배율 — kwScale에서 독립(번호 클릭→코너핸들 드래그). ※기존 numScale은 prcNum 전용이라 이름 분리. inline(세트)은 kwScale 추종 유지
  stepNumGap: 14,         // 나열 단계번호: 번호 박스와 본문카드 사이 간격(px)
  stepNumTextScale: 1,    // 나열 단계번호: 번호 텍스트만 별도 크기
  vAlign: 'top',         // top | center | fill (기본 위)
  iconScale: 1,          // 아이콘 크기 배율 (자동 크기에 곱함, 수동 덮어쓰기)
  photoScale: 1,         // 사진 크기 배율 (자동 크기에 곱함, 수동 덮어쓰기) — 코너 핸들=정비율
  photoW: 1,             // 사진 폭 보정 배율 (비등방, 우엣지 둥근막대 드래그) 0.5~1.5
  photoH: 1,             // 사진 높이 보정 배율 (비등방, 하엣지 둥근막대 드래그) 0.5~1.5
  kwScale: 1,            // 키워드 폰트 배율 (계층 선택 드래그/수동) 0.6~2
  descScale: 1,          // 보조설명 폰트 배율 (계층 선택 드래그/수동) 0.6~2
  kwW: 1,                // 키워드 박스 너비 배율 (좌우 엣지 드래그) 0.4~1
  descW: 1,              // 설명 박스 너비 배율 (좌우 엣지 드래그) 0.4~1

  // 전체 프레임 — 도식 본문 전체를 감싸는 둥근 사각(전 대분류 공통, graph/table/map 제외). 원 스타일 어휘와 동일.
  frame: 'off',          // off | line(테두리) | tint(연틴트) | fill(포인트채움) | gray(연회색채움)
  framePadT: 16,         // 프레임 상단 내부여백 px 0~60 (상·하 분리 — 위 고정, 아래만 조절 가능)
  framePadB: 16,         // 프레임 하단 내부여백 px 0~60
  framePadX: 20,         // 프레임 좌우 내부여백 px 0~60
  frameEven: false,      // 여백 균등 토글: ON이면 상·하·좌우 여백을 framePadEven 한 값으로 통일(정사각 거터)
  framePadEven: 20,      // 균등 여백 px 0~60 (frameEven ON일 때 상·하·좌우 공통값)
  frameRound: 1,         // 프레임 모서리 둥글기 배율 0~2 (× 14px)
  frameLineW: 1,         // 프레임 테두리 굵기 pt 0.25~3 (line일 때만)
  frameB: 0,             // 프레임 배경면 하단 리프트 px 0~300 (0=본문 바닥=현행 룩). 배경면만 올림, 레이아웃 무영향
  frameShiftY: 0,        // 프레임+내부 콘텐츠 통짜 translateY px -120~120 (circleShiftY 선례, 패널 없음·캔버스 드래그 전용)

  // 항목별 카드 박스(v15.4) — 원형 칸(circleCell) 한정: 원+텍스트를 각각 둥근 흰 카드에 수납.
  cellBox: 'off',        // 항목 박스 스타일 5택(v1=원형 칸 한정): off|line|tint|fill|gray. 코너 드래그=둥글기, 상하 드래그=박스 높이
  cellBoxRound: 1,       // 박스 둥글기 배율 0~2 (× 12px)
  cellBoxH: 1,           // 박스 배경면 높이 배율(콘텐츠 무영향) 0.3~1
  cellBoxAnchor: 'top',  // 박스 세로 앵커: center(중앙) | top(위 고정·아래로만 높이 조절)
  cellBoxShiftY: 0,      // 박스 통짜 세로 이동 px (셀 안에서 위아래 미세조정, 셀 높이 ±40% 클램프)

  // 형태별 패널 옵션 (MECE: 형태만 다른 변주는 옵션으로)
  cellStyle: 'text',     // 표 셀 표시: text | oxd(O·✕·△) | harvey(채움원)
  emphasize: 'none',     // 다열 강조: none | center | idx
  empIdx: 0,             // emphasize=idx일 때 강조할 칸
  quadMode: 'axis',      // 2×2: axis(두 축 매트릭스) | swot(강점·약점·기회·위협)
  mode: 'arrow',         // 대비 중앙: arrow(화살표) | chev(< 셰브론) | plain
  fade: false,           // 대비 한쪽 흐림
  rival: false,          // 비교/대비 좌우 대결 색대비 — 우측을 경쟁색(#C2384A)으로 (split2 공유)
  tagL: '',              // 2분할 좌측 라벨 덮어쓰기 (''=분류 기본값: A / AS-IS)
  tagR: '',              // 2분할 우측 라벨 덮어쓰기 (''=분류 기본값: B / TO-BE)
  stackYears: '3',       // 스택컬럼(B-18) 기간(컬럼 수): '2' | '3' | '4'
  statGrid: 'row',       // 강조수치: row(가로 빅넘버) | quad(KPI 2×2)
  emphasizeLast: true,   // 인과 연쇄 결과(마지막) 강조
  dir: 'converge',       // 인과 fan: converge(수렴) | diverge(발산)
  tlOrient: 'h',         // 타임라인 방향: h(가로) | v(세로)
  tlSide: 'alt',         // 타임라인 배치: alt(지그재그) | one(한쪽)
  tlNodeSide: 'alt',     // 원노드 마일스톤 카드 배치: alt(상하 교대) | bottom(하단 정렬) | top(상단 정렬)
  tlNodeMark: 'year',    // 원노드 마일스톤 원 안 표기 기본: 번호 대신 연도. none(빈 원)
  tlNodeCardBg: 'soft',      // 원노드 카드 배경: soft(연틴트 기본) | white | glass(반투명 흰)
  tlNodeConnector: 'line',   // 원노드 원↔카드 연결: line | arrow | none
  tlNodeCardH: 1,            // 원노드 마일스톤 카드 높이 배율 0.5~1.6 (방향별 상한 클램프)
  roadmapDensity: 'balanced',// 로드맵 하위카드 정보량: compact(제목만) | balanced(제목+설명2줄) | rich(제목+설명3줄+기간태그)
  roadmapBottom: 'none',     // 로드맵 하단 활용: none | kpi | owner | note | miniPreview
  roadmapPhaseLabel: 'phase',// 로드맵 단계 라벨: phase | step | quarter | custom(n단계)
  chevEmptyUse: 'none',      // 셰브론 빈 영역 활용: none | subnote | kpi | owner
  chevSide: 'alt',           // 셰브론 카드 배치: alt(지그재그) | top(전부 위) | bottom(전부 아래)
  tlBandScale: 1,        // 정규화 구간 밴드: 막대/행 높이 배율 0.75~1.4
  tlBandYears: '4',      // 정규화 구간 밴드: 축 분할 2~6개년/분기(기본 4칸)
  tlBandMode: 'quarter', // 정규화 구간 밴드: quarter(분기) | year(연도)
  roadSubCount: '1',     // 단계 로드맵 밴드: Phase별 하위 카드 수 1~6
  roadPhaseH: 1,         // 단계 로드맵 밴드: Phase 도형 높이 배율 0.7~1.5
  roadCardH: 1,          // 단계 로드맵 밴드: 하위 카드 높이 배율 0.7~1.5
  tlRailIcon: 'on',       // 세로 레일 카드: 아이콘 박스 on|off (기본 노출)
  tlRailIconSize: 1,      // 세로 레일 카드: 아이콘 박스 크기 배율
  tlRailIconGap: 1,       // 세로 레일 카드: 번호 원↔아이콘 박스 간격 배율
  tlRailCardGap: 1,       // 세로 레일 카드: 아이콘 박스↔본문 카드 간격 배율
  vRoadSubCount: '3',     // 세로 로드맵 스택: 우측 보조설명 수 1~4
  vRoadSubStyle: 'bullet', // 세로 로드맵 스택: bullet | desc
  vRoadPhaseW: 1,          // 세로 로드맵 스택: Phase 도형 너비 배율
  vChapSubCount: '3',     // 세로 챕터 밴드: 우측 하위 항목 수 1~4
  vChapSubStyle: 'box',   // 세로 챕터 밴드: box | bullet | desc
  center: false,         // 순환 ring 중심 허브
  cycleShape: 'circle',  // [deprecated·저장호환] 구 순환 노드 모양. 새 공개 4종은 읽지 않는다.
  cycleRound: 1,         // 둥글기 0~1 (round 모드)
  hubScale: 0.6,         // 순환 허브 크기 (R 대비 비율, MAX=1=노드 중심선)
  cycleNodeMode: 'iconKw', // 순환 A 노드 내용: iconKw(아이콘+키워드) | desc(보조설명) | cards(오른쪽 본문카드)
  cycleSideCards: true,  // 순환 C/D 오른쪽 본문카드
  cycleFlowMark: 'arrow',// 순환 A/C/D 흐름 표시: arrow | dot | none
  cycleFlowScale: 1,     // 순환 A/C/D 흐름 표시 크기 배율 0.5~1.6
  meceGroups: 'auto',    // 나열 MECE그룹 묶음 수: auto(항목수 연동) | 2 | 3
  gridSpan: false,       // 나열 균등카드: 첫 칸 2×2 확대(레퍼 ir_462980 p32). 4개 미만은 균등 폴백
  pfGroups: 3,           // L3: 나열 포트폴리오 행 수 range(2~4). 구 'auto'/문자열 값도 pfRowCount가 하위호환
  pfSplit: 'auto',       // L3: 행별 칸 배분 auto(위적게) | even(균등) | topHeavy(위많이)
  pfRowGap: 18,          // L2: 나열 포트폴리오 행 사이 세로 여백 px 8~48 (기본 구 8→18, 2배+)
  pfRowLine: 'dash',     // 나열 포트폴리오 행 구분선: dash | solid | off (라벨 영역까지 이어짐)
  pfLabelStyle: 'plain', // 나열 포트폴리오 좌측 라벨 스타일: plain(무테) | line(테두리) | fill(색채움 박스)
  pfLabelGap: 16,        // 나열 포트폴리오 라벨↔행카드 가로 여백 px 8~40
  stairBadge: false,     // 순서 점증계단: 인접 카드 경계 원형 단계배지(레퍼 ir_0030R0 p22)
  prcTopRowShiftY: 0,    // 단계+허브 겹침: 상단 가로 단계행만 세로 이동 px
  conclusion: false,     // 나열(균등카드·가로행): 말단 브라켓 묶음 + 결론바(레퍼 ir_163280 p05, #12)
  lstLabelKind: 'sq',    // C1 라벨 리스트 라벨 종류: sq(색네모) | icon(칩 아이콘) | kw(짧은 키워드) | photo(작은 사진)
  lstRowGap: 10,         // C1 라벨 리스트 행(점선↔카드) 세로 여백 px 4~24
  lstLabelGap: 12,       // C1 라벨 리스트 라벨↔카드 가로 여백 px 6~32
  lstMediaW: 1,           // 가로행 사진/아이콘 폭 배율
  conclStyle: 'bracket', // C2 결론 묶음 브라켓 스타일: bracket(ㄷ자) | tick(수평선+중앙꼭지)
  conclRound: 1,         // C2 결론바 둥글기 0~2 (× 기본 11px)
  conclW: 100,           // C2 결론바 좌우폭 % 40~100
  conclH: 54,            // L6(R3) 결론바 높이 px 28~120 step1
  conclShiftY: 0,        // 결론묶음(브라켓+결론바) 세로 오프셋 px (남는 공간 안 위·아래 이동). 범위 -200~120. 콘텐츠·프레임 무영향(원칙#12)
  quadHub: false,        // E1(2026-07-02): 행렬 2×2 중앙 관통 원형 허브 토글(quad/cards/diag/label)
  cmpQuadHub: 'off',     // #24(레퍼 IR 394800 p06): 비교 2×2 중앙 원형 허브 — off | gap(칸 사이 안 겹침) | overlap(4칸 모서리에 겹침·쌍선언). 행렬 quadHub와 독립
  cmpQuadBg: 'tint',     // #32(레퍼 IR 092790 p16): 비교 2×2 분면 배경 — tint(연틴트) | photo(사진, photoBox 경로)
  numStyle: 'fill',      // 나열 번호형 번호 네모: fill(색채움) | line(흰바탕+테두리)
  partOrient: 'h',       // 부분전체 누적막대: h(가로) | v(세로)
  donutGap: 16,          // 부분전체 도넛 ↔ 범례 간격 px (D-7)
  pictoStyle: 'waffle',  // 픽토그램: waffle(네모) | dot(원)
  pyrDir: 'up',          // 계층 피라미드: up(피라미드) | down(깔때기)
  treeOrient: 'v',       // 계층 트리: v(조직도) | h(이슈트리)
  treeMode: 'grouped',   // 조직·이슈 트리 구조: flat(상위-하위) | grouped(균형 그룹) | deep(하위-하위)
  treeNodeH: 1,          // 조직트리 본문 카드 높이 배율 0.7~1.5
  treeNodeW: 1,          // 조직트리 본문 카드 너비 배율 0.65~1.35
  treeSiblingGap: 1,     // 조직/트리 같은 단계 노드 간 여백 배율
  treeLevelGap: 1,       // 조직/트리 상하 단계 간격 배율
  treeLineMode: 'all',   // 조직/트리 연결선: all | none
  treeHiddenLinks: {},   // 개별 숨김 연결선: "parent>child" -> true
  treeLevels: 3,         // 다단 조직도/이슈트리 단계 수 1~3
  treeL1Count: 1,        // 1단 노드 수
  treeL2Count: 3,        // 2단 노드 수
  treeL3Count: 5,        // 3단 노드 수
  treeL3Rows: 'two',     // 이슈트리 3단 5개 이상: one(1줄) | two(4x2)
  treeLinks: {},         // 사용자 연결: child node id -> parent node id
  orgHeaderH: 1,         // 조직체계도 초록 헤더 카드 높이 배율 0.65~1.6
  orgHeaderW: 1,         // 조직체계도 초록 헤더 카드 너비 배율
  orgCardH: 1,           // 조직체계도 본문 카드 높이 배율 0.7~1.5
  orgCardW: 1,           // 조직체계도 본문 카드 너비 배율
  orgSubH: 1,            // 조직체계도 하단 보조영역 높이 배율 0.65~1.6
  orgSubW: 1,            // 조직체계도 하단 보조영역 너비 배율
  swotBodyMode: 'both',  // SWOT: desc | chips | both
  swotDescMode: 'desc',  // SWOT 설명 영역: desc | bullet
  swotChipCount: '4',    // SWOT 칩 개수
  swotChipLayout: 'auto',// SWOT 칩 배치: auto | split | grid
  swotLeftMode: 'kw',    // SWOT TOWS/라벨: 왼쪽 kw | icon
  swotRightMode: 'desc', // SWOT 왼쪽 icon일 때 오른쪽 desc | kw | both
  swotLeftW: 1,          // SWOT 키워드/아이콘 영역 너비 배율
  attrCount: '3',        // 표 속성 열 수 (panelOpts seg 문자열 '2'~'5', layout에서 +캐스팅)
  mergeGroups: 'auto',   // 라벨병합 표 병합 그룹 수: auto(항목수 연동 ~3행/그룹) | '2' | '3'
  headerFill: true,      // 표 헤더 강조 채움
  statViz: 'delta',      // 강조수치 빅넘버 보조 시각요소: delta|bar|none|donut|gauge|spark
  statAlign: 'left',     // 강조수치 빅넘버 숫자 블록 정렬: left|center|right
  statPcts: null,        // 도넛·게이지 직접 드래그 값. {index: 0~100}; null이면 결정적 기본값
  statNumScale: 1,       // KPI/빅넘버 수치 크기
  statDescScale: 1,      // KPI/빅넘버 보조설명 크기
  statDeltaScale: 1,     // KPI 변화 배지 크기
  statCardScale: 1,      // KPI/빅넘버/도넛/게이지 카드 전체 크기
  bignumLayout: 'grid',  // 빅넘버 4개 배치: column|grid (3개는 항상 세로)
  growthAlign: 'bottom', // 점점크게 세로 정렬: bottom|center
  growthLeftScale: 1,    // 점점크게 왼쪽 원 크기
  growthRightScale: 1,   // 점점크게 오른쪽 원 크기
  growthLeftX: 0,        // 점점크게 왼쪽 원 좌우 이동 px
  growthRightX: 0,       // 점점크게 오른쪽 원 좌우 이동 px
  growthRound: 1,        // 점점크게 원↔네모: 1 원, 0 네모
  growthTextScale: 1,    // 점점크게 원 안 텍스트 크기
  growthKeywordScale: 1, // 점점크게 키워드 크기
  growthBridgeScale: 1,  // 점점크게 중앙 그라데이션 크기
  resultBadgeStyle: 'fill',
  resultBadgeScale: 1,
  resultBadgeNumScale: 1,
  resultBadgeLineLen: 12,
  resultBadgeBody: 'text',
  resultBadgeBodyScale: 1,
  quoteStatPos: 'bottom',
  quoteCardScale: 0.7,
  quoteBodyScale: 1,
  quoteStatScale: 1,
  quoteGlyphScale: 1,
  quoteSourceScale: 1,
  stairBadgePos: 'straddle', // 순서 점증계단 배지 위치: straddle(카드 상단변 반걸침) | above(카드 위 여백에 떠 있음) — 레퍼 ir_0030R0 p22
  stairBadgeGap: 8,        // 순서 점증계단 배지 세로 오프셋 px 0~28: straddle=걸침 정도 / above=카드 윗변 위 여백
  snakeShape: 'snake',   // 순서 스네이크 진행 패턴: snake(ㄹ자·2행 역방향) | z(Z자·두 행 좌→우+ㄷ자 복귀선) — 레퍼 ir_814250 p05
  snakeGap: 16,          // 순서 스네이크 카드 간 가로 여백 px 8~48 (화살표 길이 연동)
  // v10.2 동그라미(원형) 칸 — cellShape:circle. 6형태(나열 lstCard·lstRow·lstStep / 순서 prcArrow·prcNum·prcBar)만 노출.
  cellShape: 'rect',       // 칸 모양 축: rect(네모) | rounded(둥근네모) | circle(동그라미 3단 구조). circle만 원형 렌더 분기
  circleStyle: 'line',     // 원 스타일: line(테두리) | tint(연틴트) | fill(포인트채움·무테) | gray(연회색채움·무테). 채움 선택 시 테두리 자동 제거(C2)
  circleBorderW: 1,        // 원 테두리 굵기 pt 0.25~3 step0.05 (기본 1.0pt — PPT 관례)
  circleNum: false,        // 원 안 큰 숫자(bignum) — 키워드/아이콘/사진 대신 순번 큰 숫자, 색=포인트(R4)
  circleLabel: 'none',     // 원 위 라벨: none | stepEn(STEP 01) | stepKo(1단계 — 붙여쓰기·선행0 없음, C1)
  labelWeight: 800,        // 위 라벨(STEP 01 등) 굵기 — Montserrat 정굵기 파일 100~900(우클릭 조절, 기본 ExtraBold)
  circleKwPos: 'above',    // 아이콘·사진 시 키워드 기본 위치(P2-6 A2): above(원 위) | below(원 아래)
  circleGapCT: 10,         // 원↔키워드(잔잔바리 상단) 여백 px 0~40 step0.5 (R1·R3 스무스)
  circleGapKD: 6,          // 키워드↔설명 여백 px 0~28 step0.5 (R1·R3 스무스)
  circleSep: 'none',       // 원 사이 구분자: none | dot(점선) | solid(실선) | arrow(화살표) | plus(PPT 십자) — gapLine 어휘(C8·R8)
  circleSepHead: 1,        // 구분자 화살촉 크기 배율 0.5~1.6 (R8 촉 크기 축소 옵션)
  circleVar: 'even',       // 크기 변주: even(균등) | grow(점증·마지막↑) | center(중앙강조) | shrink(역점증) | first(첫강조) — C7·R7
  circleVarFill: 'same',   // 비강조 원 채움(변주 시): same(동일) | line(테두리) | tint(연틴트) | gray(연회색) — R7
  circleConn: 'arrow',     // 순서 원형 연결: arrow(화살표 체인) | timeline(상단 타임라인선·원 관통) — C1·R2
  circleTlHead: 'arrow',   // 타임라인선 끝단: arrow(화살촉) | plain(민끝) — R2
  circleBadge: false,      // 순서 원 상단 중앙 번호 배지(원 상단 걸침) — C6·R6
  circleBadgeSize: 1,      // 배지 크기 배율 0.6~1.8
  circleBadgeOff: 0,       // 배지 상하 오프셋 px -14~14 step0.5 (R6 상하 이동 슬라이더)
  circleBarW: 2,           // prcBar 원형 진행선 굵기 px 0.5~8 step0.05 (R6 하한 0.5)
  circleBarCap: 'round',   // 진행선 끝단: round | butt (R6)
  circleBarOpacity: 1,     // 진행선 투명도 0.2~1 step0.05 (R6 투명도 슬라이더)
  circleCard: false,       // 원+카드 결합형: 원이 설명카드 상단에 반쯤 얹힘 — C9·R9
  circleCardBody: 'kd',    // 결합카드 내용: d(설명만) | kd(키워드+설명) | kdd(키워드+구분선+설명) — C9
  circleCardLowerH: 0.24,  // 결합카드 하단 활용영역 높이 비율(사진/KPI/태그용)
  circleCardH: 1,          // 결합 설명카드 높이 배율 0.6~1.6 (C9)
  circleCardDivW: 60,      // P2-8 결합 kdd 구분선 너비 % 8~100 (min≈글자2개 폭 ~ max 카드 내측)
  // 원 크기 슬라이더. R6(작업4): 키워드·아이콘·설명 크기는 기존 resize 채널(kwScale·iconScale·descScale)로
  //   조절 → circleKwFs·circleIconScale·circleDescFs 삭제. R2(작업3): circleMix(스타일 믹스) 삭제(단일 스타일).
  circleScale: 1,          // 원 크기 배율 0.5~1.3 (list·process baseD에 곱, resize disc 채널)
  circleLabelScale: 1,     // v15.4 2A: 원형 위 라벨(STEP) 크기 배율 0.6~2 (resize label 채널)
  circleLabelShiftY: 0,    // 원형 위 라벨만 세로 이동 px
  circleShiftY: 0,         // v15.4 2-3: 원 블록 세로 오프셋 px (disc 세로 드래그, circleDiscCy 단일소스로 연결선·구분자 동반 이동)
  cmpBadgeScale: 1,        // v15.4 2A: 비교 배지(%) 크기 배율 0.5~1.5 (resize badge 채널)
  cmpBadgeSymScale: 1,     // v15.4 2A: 대칭 배지 크기 배율 0.6~1.8 (resize sbadge 채널)
  ioLeftN: null,         // C3 io/vio 좌(상) 카드 개수 독립 슬라이더 1~7. null=미설정→현행 count 분배 폴백(게이트 count 호환)
  ioRightN: null,        // C3 io/vio 우(하) 카드 개수 독립 슬라이더 1~7. null=미설정→현행 count 분배 폴백. 둘 다 설정 시에만 독립 적용
  hubW: 1,               // C3 io/vio 중앙 허브 폭 배율 0.6~1.6
  hubH: 1,               // C3 io/vio 중앙 허브 높이 배율 0.6~1.6

  // 그래프 형태별 옵션
  barRound: true,          // 막대/가로막대 둥근머리 (O/X: 둥근머리>직각)
  lineMarkerType: 'open',  // 꺾은선 표식: fill(채움) | open(흰채움) | none(없음) (O/X: open>fill>none)
  lineMarkerSize: 4,       // 표식 반지름 px (2~10)
  lineStrokeType: 'solid', // 선 종류: solid | dash | dot (파선 1승은 표본1 노이즈 → solid 유지)
  lineStrokeW: 2.5,        // 선 굵기 px (1~6)
  lineArea: true,          // 꺾은선 영역 채움 + 그라데이션 (O/X: 채움>선만)
  pieDonut: true,          // 파이 중간 뚫림(도넛) (O/X: 도넛>꽉찬파이)
  donutStyle: 'classic',   // 도넛 디자인: classic | center | slim
  pieDonutSize: 64,        // 도넛 뚫림 크기 % (20~75) (O/X: 크게>작게)
  gaugeRound: true,        // 반원 게이지 끝단 둥글게 (O/X: 둥글게>각)
  growthNote: false,       // 산점도/막대 성장률 브래킷 주석(레퍼 IR 475580 p07) — 두 점 사이 ㄱ자 브래킷+% (90도만)
  scatterDotR: 1,          // B3 산점도 점 반지름 배율 (0.5~3.5, 기본 1) — G-S1 상한 2→3.5
  scatterLabelFs: 11,      // G-S1 산점도 데이터 라벨 폰트 px (9~18, 기본 11)
  quotePanel: 'off',       // B5 전 그래프 공통: 우측 핵심설명 카드 수 off|2|3|4 (구 graphQuote variant 승격) — G-Q1 4 추가
  quoteArrow: 'none',      // G-Q2 인용 연결: none(구분선)|line|block|dline
  yMin: '',                // D4 Y축 시작값(문자열, ''=자동) — 막대·꺾은선·산점도 값축 스케일 오버라이드
  yMax: '',                // D4 Y축 끝값(문자열, ''=자동)
  yStep: '',               // D4 눈금 단위(문자열, ''=자동) — yGrid on 시 이 간격으로 수평 눈금선 렌더(G-Y1)
  yGrid: false,            // G-Y1 값축 수평 눈금선 표시 (막대·가로막대·꺾은선·산점도 공통, 파이 제외)
  yGridColor: 'gray',      // G-Y1 눈금선 색: gray(중립회색)|soft(연포인트)|ink(진한잉크)
  yGridW: 0.5,             // G-Y1 눈금선 굵기 pt (0.25~2, step 0.25)

  // 색·폰트·캔버스
  fscale: 1,             // 폰트 크기 배율 (수동 덮어쓰기)
  descLh: 1.45,          // 보조설명 줄간격
  kwShiftY: 0,           // 키워드만 세로 이동 px
  descShiftY: 0,         // 보조설명만 세로 이동 px
  bulletLayout: 'auto',  // 말머리 배치: auto | vertical | twoCol | threeCol
  kwGap: 5,              // 키워드 ↔ 보조설명 간격 px
  divider: 'off',        // 카드 내부 키워드↔보조설명 구분선: off | solid | dash | dot (원칙①: card가 처리)
  kwTop: 'off',          // 키워드 위 짧은 포인트선: off | on (끝단 각진 네모 — 둥근 캡 금지, 사용자 확정)
  gapLine: 'off',        // 카드 사이 세로 구분자(골격 레벨): off | solid | dash | dot | plus(결합 연산자 +, E2)
  gapLineLen: 1,         // 카드 사이 구분자 길이 비율 0.3~1 (1=풀높이 기본, 줄이면 센터 정렬)
  accent: '#00704A',     // 포인트색 — 기본 = 스타벅스 그린(2026-07-02 사용자 지정)
  accentManual: false,   // 사용자가 색을 직접 고르면 대분류 자동색을 잠근다.
  font: '"Paperlogy",sans-serif', // 기본 폰트 = 페이퍼로지(2026-07-02 사용자 지정)
  ratio: 'r169',         // r169(와이드 16:9) | r43(표준 4:3)
  headTemplate: 'rail',  // 슬라이드 헤드메시지: rail | band | index
  headLayouts: {},       // 템플릿별 사용자가 조정한 헤드/본문 기하값

  // 편집 텍스트 오버라이드 (개선계획 1-1) — slotKey → string | string[](불릿 li). edit.js가 캡처·재주입.
  user: {},
};

// 초기 기본값 스냅샷(어떤 set보다 먼저, S 원본 그대로). 형태 전환 시 서식 리셋의 기준.
const DEFAULTS = { ...S, stackOrder: [...S.stackOrder], user: {} };
// 형태(대분류·변주)를 바꿔도 유지할 키 — 테마(색·폰트·비율)와 내용(항목수·편집 텍스트)·선택 자체.
const KEEP = new Set(['cat', 'variant', 'count', 'accent', 'accentManual', 'font', 'ratio', 'headTemplate', 'headLayouts', 'user']);

// "현재 설정 복사"(v15.3.5 워크플로) — 기본값과 다른 서식 키만 JSON으로. cat/variant/count/cell/textMode는 항상 포함.
//   결과 = 사용자가 붙여주면 preset 랜딩에 쓰는 자족 스냅샷. user(편집 텍스트)·transient 키는 제외.
export function copyableSettings() {
  const out = { cat: S.cat, variant: S.variant, count: S.count, cell: S.cell, textMode: S.textMode };
  const SKIP = new Set(['cat', 'variant', 'count', 'cell', 'textMode', 'user', 'previewPos']);
  for (const k in DEFAULTS) {
    if (SKIP.has(k)) continue;
    const dv = DEFAULTS[k], cv = S[k];
    if (Array.isArray(dv)) { if (JSON.stringify(dv) !== JSON.stringify(cv)) out[k] = cv; }
    else if (cv !== dv) out[k] = cv;
  }
  return out;
}

// 칸 서식 옵션을 기본값으로 되돌린 뒤 patch를 얹어 적용(형태 전환용).
// KEEP 키는 손대지 않고, patch가 그 위에 최종 덮어쓴다(cat/variant/형태 preset 등).
export function resetFormat(patch = {}) {
  const reset = {};
  for (const k in DEFAULTS) {
    if (KEEP.has(k)) continue;
    const dv = DEFAULTS[k];
    reset[k] = Array.isArray(dv) ? [...dv] : dv;
  }
  set({ ...reset, ...patch });
}

const subscribers = [];

// 상태 변경을 구독. 변경 시 fn()이 호출된다.
export function subscribe(fn) {
  subscribers.push(fn);
}

// 상태 일부를 갱신하고 구독자에게 통지.
export function set(patch) {
  pushUndo(Object.keys(patch));
  Object.assign(S, patch);
  notify();
}

// 강제 통지 (상태를 직접 만진 뒤 알리고 싶을 때)
export function notify() {
  subscribers.forEach(fn => fn());
  saveSoon();
}

// ── undo/redo (2-A2) — set() 직전 스냅샷 스택. 슬라이더 드래그(같은 키 연속 set) 폭주 방지 코얼레싱. ──
const UNDO_MAX = 60;
const undoStack = [], redoStack = [];
let coSig = null, coUntil = 0; // 코얼레싱: 같은 키 조합의 연속 변경(600ms 내)은 undo 1건
const snap = () => JSON.stringify(S);
function applySnap(js) {
  const o = JSON.parse(js);
  for (const k of Object.keys(S)) if (!(k in o)) delete S[k];
  Object.assign(S, o);
  coSig = null; // 언두 후 첫 변경은 새 엔트리
  notify();
}
// keys: 이번 변경이 만지는 상태 키(코얼레싱 시그니처). edit.js(텍스트 편집)도 ['user']로 호출한다.
export function pushUndo(keys) {
  const sig = keys.slice().sort().join(',');
  const now = Date.now();
  if (sig === coSig && now < coUntil) { coUntil = now + 600; return; }
  undoStack.push(snap());
  if (undoStack.length > UNDO_MAX) undoStack.shift();
  redoStack.length = 0;
  coSig = sig; coUntil = now + 600;
}
export function undo() {
  if (!undoStack.length) return false;
  redoStack.push(snap());
  applySnap(undoStack.pop());
  return true;
}
export function redo() {
  if (!redoStack.length) return false;
  undoStack.push(snap());
  applySnap(redoStack.pop());
  return true;
}

// 슬라이드 전환처럼 편집 문맥 자체가 바뀔 때 이전 장의 undo가 새 장에 적용되지 않게 비운다.
export function clearHistory() {
  undoStack.length = 0;
  redoStack.length = 0;
  coSig = null;
  coUntil = 0;
}

// ── 자동저장/복원 (2-A1) — S 직렬화 → localStorage. notify마다 디바운스 저장. ──
const SAVE_KEY = 'slidehunter:save:v1';
let saveTimer = null;
export function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, t: Date.now(), s: { ...S, previewPos: null } }));
    } catch { /* 프라이빗 모드·용량 초과 — 저장만 조용히 포기 */ }
  }, 400);
}
// 저장분 로드(없으면 null). 스키마가 다른 옛 저장분은 S에 있는 키만 걸러 쓴다(restoreSaved).
export function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    return o && o.v === 1 && o.s ? o : null;
  } catch { return null; }
}
export function restoreSaved(saved) {
  const patch = {};
  for (const k of Object.keys(S)) if (k in saved.s) patch[k] = saved.s[k];
  patch.previewPos = null;
  // 2026-07 판형 개편: 제거된 1:1 저장본은 표준 4:3으로 자동 이관한다.
  if (patch.ratio === 'r11') patch.ratio = 'r43';
  // 말머리 개수가 설명 양에 묶여 있던 저장본은 기존 화면을 유지한 채 새 독립 값으로 이관한다.
  if (!(Object.prototype.hasOwnProperty.call(saved.s, 'bulletAmt')) && patch.bodyMode === 'bullet') {
    patch.bulletAmt = Math.max(2, Math.min(6, +patch.descAmt || 2));
  }
  // C4 마이그레이션: 옛 SWOT(비교 quad + quadMode='swot')을 신 SWOT 대분류로. 허브·사진배경 옵션은 그대로 이월.
  if (patch.cat === 'compare' && patch.variant === 'quad' && patch.quadMode === 'swot') {
    patch.cat = 'swot'; patch.variant = 'basic'; patch.quadMode = 'axis';
  }
  // 순환형 2026-07 개편: 폐기된 공개 변주를 승인된 4종 중 가장 가까운 형태로 이관한다.
  // kw:i/desc:i 등 S.user는 그대로 두고, 형태 전용 골격 텍스트(t:cycle:oldVariant:*)는 키 특성상 새 형태에 주입되지 않는다.
  if (patch.cat === 'cycle') {
    if (patch.variant === 'cyOrbit') patch.variant = 'ring';
    else if (patch.variant === 'cyHubSide') {
      patch.variant = 'ring'; patch.cycleNodeMode = 'cards'; patch.center = true;
    } else if (patch.variant === 'cySpiral') patch.variant = 'cyRibbon';
    else if (patch.variant === 'ringContrast') patch.variant = 'ring';
  }
  set(patch); // set 경유 → undo 1건(복원 직후 Ctrl+Z = 복원 취소)
}
export function clearSaved() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* noop */ }
}
