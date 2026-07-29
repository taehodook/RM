// components/hierarchy/hirNest.js — 계층 "둥지 단계" 컴포넌트 (card() 미사용)
// 디자인 방향: 좌측 포함 구조(큰 둥근 면 안에 작은 면이 중첩, 연포인트 농도 단계)
//   + 우측 단계별 키워드+설명 범례. 각 층 띠 안엔 번호+키워드 센터(전 층 정렬 통일),
//   범례 행 앞 번호 마커가 둥지 면 색과 1:1 매칭되어 단계를 잇는다.
// 균일 최우선: 둥지 띠 높이 균일(절대배치 calc — 실제 높이 기준 전 층 등분), 범례 행 균등(1fr).
//   외곽 박스 테두리 없음(R8) — 구역은 면 색·여백으로만. data-node는 범례 행(항목 1:1, 중첩 겹침 오탐 방지).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, luminance, accentInk } from '../../colors.js';

// 결정적 더미 — 1(가장 넓은 범위, 바깥) → 5(핵심, 안쪽). 키워드 중복 없음.
const KW = ['시장 생태계', '고객 접점', '사업 영역', '조직 역량', '핵심 가치'];
const DESC = [
  '산업 전반의 흐름과 외부 환경 변화',
  '고객과 만나는 채널과 경험 전반',
  '가치를 만들어내는 핵심 사업 단위',
  '실행을 뒷받침하는 인력과 기술 기반',
  '모든 의사결정의 중심이 되는 기준',
];

// accent=포인트색 hex, n=층 수(2~5), panelH=영역 높이 px
export function hirNest(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), KW.length);

  // 단계별 면 색: 바깥(1) 연 → 안쪽(m) 원색. 농도 단계가 포함 깊이를 드러냄.
  const bg = i => tint(accent, m === 1 ? 0 : 0.9 * (1 - i / (m - 1)));
  // 면 위 번호 색: 흰색 vs 진잉크 중 "실제 대비비"가 높은 쪽. 휘도 임계(0.3) 방식은 중간 농도
  // 틴트(스타벅스 그린 0.45 등)가 경계에 걸려 2.46:1 저대비를 골랐다 — 대비 계산이 정답.
  const cr = (c1, c2) => { const [hi, lo] = [luminance(c1), luminance(c2)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const darkInk = tint(accent, -0.5);
  const numInk = c => (cr('#FFFFFF', c) >= cr(darkInk, c) ? '#FFFFFF' : darkInk);

  // 둥지: 절대배치 중첩 면 — 띠 높이를 calc((100% - K)/m)로 묶어 "실제" 컨테이너 높이 기준
  //   전 층 균등(R: 4층만 얇은 바 금지). panelH는 폰트 산정에만 쓴다(추정치라 px 배치 금지).
  const inset = space.md;                                        // 중첩 면 사이 간격
  const K = inset * (m - 1);                                     // 측면·하단 인셋 누적분
  const bandH = Math.max(34, (panelH - K) / m);                  // 띠 높이 추정(폰트용)

  // 범례 행 균등 높이. 둥지 띠·범례 행 공통 폰트(원칙③ 한 화면 통일) — R14: 칸 높이 비례.
  const gap = space.md;
  const rowH = Math.max(48, (panelH - gap * (m - 1)) / m);
  const cellH = Math.min(bandH, rowH);
  const kwFs = Math.round(Math.min(26, Math.max(13, cellH * 0.2)));
  const dsFs = Math.round(Math.max(11, kwFs * 0.72));
  const numFs = kwFs;
  // R12: 한글 어절 중간 꺾임 금지 — 모든 텍스트 keep-all
  const keep = 'word-break:keep-all;overflow-wrap:break-word;';
  const ell1 = `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${keep}`;
  const clamp3 = `display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;${keep}`;

  // ── 좌: 둥지(면 레이어 + 띠 라벨 레이어, 둘 다 절대배치) ──
  // 면 i: top = 띠높이×i, 좌우·하단 인셋 = i×inset (포함 구조). 라벨은 띠 영역에 센터(R2 정렬 통일).
  const top = i => `calc((100% - ${K}px) * ${i} / ${m})`;
  const stripH = `calc((100% - ${K}px) / ${m})`;
  const rects = [...Array(m).keys()].map(i =>
    `<div style="position:absolute;top:${top(i)};left:${i * inset}px;right:${i * inset}px;bottom:${i * inset}px;`
    + `background:${bg(i)};border-radius:${i === 0 ? radius.lg : radius.md}px;"></div>`
  ).join('');
  const labels = [...Array(m).keys()].map(i => {
    const fg = numInk(bg(i));
    return `<div style="position:absolute;top:${top(i)};left:${i * inset}px;right:${i * inset}px;height:${stripH};`
      + `display:flex;align-items:center;justify-content:center;gap:${space.sm}px;`
      + `padding:0 ${space.md}px;box-sizing:border-box;overflow:hidden;">`
      + `<span style="flex:0 0 auto;font-weight:800;font-size:${numFs}px;color:${fg};line-height:1;">${i + 1}</span>`
      + `<span style="min-width:0;font-weight:800;font-size:${kwFs}px;color:${fg};line-height:1.2;${ell1}">${KW[i]}</span>`
      + `</div>`;
  }).join('');
  const nestCol = `<div style="position:relative;height:100%;min-width:0;min-height:0;">${rects}${labels}</div>`;

  // ── 우: 범례(번호 마커 = 둥지 면 색, 키워드+설명 좌측 정렬 R2) ──
  // R14: 콘텐츠 세로 센터 + 설명 2~3줄 허용(clamp3)으로 면 채움 — 1줄 ellipsis 금지.
  const msz = Math.round(Math.min(44, Math.max(28, rowH * 0.42)));
  const legendRows = [...Array(m).keys()].map(i => {
    const c = bg(i);
    return `<div data-node style="display:flex;align-items:center;gap:${space.md}px;`
      + `background:${layer.l2};border-radius:${radius.md}px;padding:${space.sm}px ${space.lg}px;`
      + `min-width:0;min-height:0;box-sizing:border-box;overflow:hidden;">`
      + `<div style="width:${msz}px;height:${msz}px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;`
      + `background:${c};border-radius:${radius.sm}px;">`
      + `<span style="font-weight:800;font-size:${numFs}px;color:${numInk(c)};line-height:1;">${i + 1}</span>`
      + `</div>`
      + `<div style="display:flex;flex-direction:column;justify-content:center;gap:${space.xs}px;min-width:0;">`
      + `<div style="font-weight:800;font-size:${kwFs}px;color:${accentInk(accent)};line-height:1.2;${ell1}">${KW[i]}</div>`
      + `<div style="font-weight:500;font-size:${dsFs}px;color:${ink.soft};line-height:1.38;${clamp3}">${DESC[i]}</div>`
      + `</div></div>`;
  }).join('');
  const legendCol =
    `<div style="display:grid;grid-auto-rows:minmax(0,1fr);gap:${gap}px;height:100%;min-width:0;min-height:0;">${legendRows}</div>`;

  // 행 트랙: 컨테이너 높이에 정확히 묶는다(minmax(0,100%)) — auto 트랙이 내용 크기로 늘어나
  // #body 아래로 밀려나는 무대밖 결함 방지 (panelH는 추정치라 px 고정 금지).
  return `<div style="display:grid;grid-template-columns:42fr 58fr;grid-template-rows:minmax(0,100%);gap:${space.xl}px;`
    + `width:100%;height:100%;background:${layer.l1};">${nestCol}${legendCol}</div>`;
}
