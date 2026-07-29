// optMatrix.js — 형태별 패널 옵션 유효성(실측). tools/probe-opts.mjs가 측정한 결과.
// 1=그 형태에서 옵션이 화면에 반영됨(패널에 노출) / 0=눌러도 변화 없음(패널에서 숨김).
// 키: '<대분류>/<변주>'. 형태를 추가·수정하면 `node tools/probe-opts.mjs` 재실행 후 이 표를 갱신한다.
// fill(본문채우기)은 전 형태 유효라 숨김 대상 아님(참고용으로만 포함).
export const OPT_MATRIX = {
  'list/lstCard':       { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'list/lstRow':        { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'list/lstStep':       { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'list/mece':          { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'process/prcArrow':   { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'process/prcNum':     { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'process/prcBar':     { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'process/prcChev':    { align:1, fill:1, round:1, bg:0, shadow:0, header:0, num:1, numPos:1 },
  'process/prcVert':    { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'process/prcStair':   { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'compare/vs':         { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'compare/cmpBand':    { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'compare/cmpBadgeSym':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'compare/cols':       { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'compare/bidir':      { align:1, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'compare/badge':      { align:1, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'compare/pros':       { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'compare/vsgroup':    { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'compare/quad':       { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 }, // 2×2 분면(셀=compact card·틴트배경): 그림자·헤더 무효(probe 실측)
  'swot/basic':         { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 }, // SWOT 대분류(C4): quad와 동형 렌더 → 동일(probe 실측)
  'stat/donut':         { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/gauge':         { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/bignum':        { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/bignumhero':    { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/growth':        { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/kpi':           { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/badge':         { align:1, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'stat/quote':         { align:1, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'graph/bar':          { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'graph/hbar':         { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'graph/line':         { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'graph/pie':          { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'graph/gauge':        { align:1, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'contrast/ctrPanel':  { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'contrast/ctrRows':   { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'contrast/ctrFade':   { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'contrast/ctrTopBot': { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'contrast/ctrNumPair':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'contrast/ctrSplitBig':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/hirSteps':   { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/hirTrap':    { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/hirNest':    { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/hirFunnel':  { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/hirBars':    { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/hirRows':    { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'pyramid/pyramid':    { align:1, fill:1, round:1, bg:0, shadow:0, header:0, num:1, numPos:1 },
  'tree/org':           { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 }, // 조직·트리 신설(2026-07-02 실측)
  'tree/issue':         { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'parts/stackven':     { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 }, // 계층→부분전체 이동(2026-07-02)
  'timelinev/tlRail':   { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 }, // 타임라인 세로 분리(2026-07-02)
  'timeline/center':    { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'timelinev/vaxis':    { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'timeline/chevband':  { align:1, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 }, // align: 실측 유효(좌/중). probe는 좁은 칸 우측정렬을 미감지해 0으로 보고 → 수동 1 유지.
  'timeline/tlnode':    { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:0, numPos:0 }, // 원노드 마일스톤(v10.2 D3): 외부 카드=일반 card(). 원 안 표기(tlNodeMark)가 유일 번호 통로 → 카드 번호배지 옵션 숨김(회색 카드 뒤 번호 중복 제거).
  'timeline/periodBand':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 }, // 구간 밴드=자체 트랙/라벨, 카드 서식 무효
  'timeline/roadmapBand':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 }, // 로드맵 밴드=자체 Phase/하위카드, 카드 서식 무효
  'timelinev/vRoadmapStack':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'timelinev/vChapterBand':{ align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'parts/donut':        { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'parts/stacked':      { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'parts/pictogram':    { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'parts/stackcol':     { align:0, fill:1, round:1, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'parts/ringSeg':      { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 }, // 링 세그먼트: 요인=공통 card(짝수 좌우/홀수 우1열) → 카드 서식 유효

  'cycle/ring':          { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'cycle/cySegmentRing': { align:0, fill:1, round:0, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'cycle/cyPolygon':     { align:0, fill:1, round:0, bg:1, shadow:0, header:0, num:0, numPos:0 },
  'cycle/cyRibbon':      { align:0, fill:1, round:0, bg:1, shadow:0, header:0, num:0, numPos:0 },

  'relation/hub':       { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'relation/funnel':    { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 },
  'relation/radial':    { align:1, fill:1, round:1, bg:1, shadow:1, header:1, num:1, numPos:1 }, // 요인=공통 card → 카드 서식 유효. 허브=hubBox(별도). 연결선 없음
  'table/tblClean':     { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 }, // 표=순수 텍스트 격자(카드 면 없음, 2026-07-02)
  'table/tblZebra':     { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'table/tblEmph':      { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },

  // 동그라미(원형) 대분류 — 네모용 일반 옵션 전부 무효(원형은 자체 circleStyle·circleSep 등 사용). probe-opts 실측(v15.3.5 R4).
  'clist/cgrid':        { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'cproc/cArrow':       { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'cproc/cNum':         { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'cproc/cBar':         { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
  'cproc/cCombo':       { align:0, fill:1, round:0, bg:0, shadow:0, header:0, num:0, numPos:0 },
};
