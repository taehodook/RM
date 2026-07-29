// components/hierarchy/hirFunnel.js — 계층 "깔때기+수치" 컴포넌트 (card() 미사용)
// 디자인 방향: 위 넓고 아래 좁은 깔때기 층(clip-path 사다리꼴). 각 층 키워드+수치를 도형 안에,
//   설명은 우측 범례로 분리(도형 안 글자 깨짐 방지). 층↔범례 행이 1:1 높이 정렬(층 정렬 일관).
//   층 면색은 같은 계열 명도 그라데이션(위=진, 아래=연), 범례 행은 중립면(layer.l2)으로 대등 처리(R7).
import { space, radius, ink, layer } from '../../tokens.js';
import { tint, onColor, accentInk } from '../../colors.js';

const KW = ['시장 인지', '관심 유입', '구매 검토', '최초 구매', '충성 고객'];
const VAL = ['52,000', '24,800', '9,640', '3,120', '1,280'];
const DESC = [
  '광고·검색으로 브랜드를 처음 접한 잠재 고객층',
  '콘텐츠를 소비하며 관심을 드러낸 방문자',
  '가격과 기능을 비교하며 구매를 저울질하는 단계',
  '첫 결제를 완료해 전환에 성공한 신규 고객',
  '재구매와 추천을 이어가는 핵심 고객 기반',
];

// accent=포인트색 hex, n=층 수(2~5), panelH=영역 높이 px
export function hirFunnel(accent, n, panelH) {
  const m = Math.min(Math.max(n, 2), 5);

  // 깔때기 경계 폭(%): 위 100 → 아래 44, m층이 균등 분할
  const TOP_W = 100, BOT_W = 44;
  const widthAt = i => TOP_W - (TOP_W - BOT_W) * (i / m);

  // 층 면색: 위(가장 큰 층)=accent 진, 아래로 갈수록 연 — 같은 계열 명도 변주
  const fills = [...Array(m).keys()].map(i => tint(accent, m === 1 ? 0 : (i / (m - 1)) * 0.55));

  const gap = space.sm;
  const layerH = (panelH - gap * (m - 1)) / m;

  // 칸 크기 연동 폰트(원칙③: 모든 층 동일 크기), 최소 11px 보장
  const kwFs = Math.round(Math.min(19, Math.max(13, layerH * 0.24)));
  const valFs = Math.max(12, kwFs - 1);
  const lgKwFs = Math.max(12, kwFs - 3);
  const lgDsFs = Math.max(11, kwFs - 5);
  const ell = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const clamp2 =
    'overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2';

  // 좌: 깔때기 층 (사다리꼴 clip-path, 텍스트는 좁은 아랫변 폭 안쪽에만 — 삐져나옴 금지 R6)
  const layers = [...Array(m).keys()].map(i => {
    const wTop = widthAt(i), wBot = widthAt(i + 1);
    const xT = (100 - wTop) / 2, xB = (100 - wBot) / 2;
    const clip = `polygon(${xT}% 0%,${100 - xT}% 0%,${100 - xB}% 100%,${xB}% 100%)`;
    const fg = onColor(fills[i]);
    const innerW = Math.max(24, wBot - 8); // 아랫변보다 좁게 — 사선 영역 침범 방지
    return `<div data-node style="flex:1;min-height:0;background:${fills[i]};clip-path:${clip};`
      + `display:flex;align-items:center;justify-content:center">`
      + `<div style="width:${innerW}%;text-align:center;${ell}">`
      + `<span style="font-weight:800;font-size:${kwFs}px;color:${fg};line-height:1.2">${KW[i]}</span>`
      + `<span style="font-weight:600;font-size:${valFs}px;color:${fg};opacity:.82;margin-left:${space.sm}px">${VAL[i]}</span>`
      + `</div></div>`;
  }).join('');

  // 우: 층별 설명 범례 — 층과 같은 gap·flex:1로 행 높이 1:1 정렬, 중립면으로 대등 처리(R7)
  const kwInk = accentInk(accent);
  const legend = [...Array(m).keys()].map(i => {
    return `<div data-node style="flex:1;min-height:0;display:flex;align-items:center;gap:${space.md}px;`
      + `background:${layer.l2};border-radius:${radius.md}px;padding:${space.sm}px ${space.lg}px">`
      + `<div style="flex:none;width:12px;height:12px;border-radius:3px;background:${fills[i]}"></div>`
      + `<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">`
      + `<div style="font-weight:800;font-size:${lgKwFs}px;color:${kwInk};line-height:1.2;${ell}">${KW[i]}</div>`
      + `<div style="font-weight:500;font-size:${lgDsFs}px;color:${ink.soft};line-height:1.3;${clamp2}">${DESC[i]}</div>`
      + `</div></div>`;
  }).join('');

  return `<div style="display:flex;gap:${space.xl}px;width:100%;height:100%;background:${layer.l1}">`
    + `<div style="flex:1.15;min-width:0;display:flex;flex-direction:column;gap:${gap}px">${layers}</div>`
    + `<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:${gap}px">${legend}</div>`
    + `</div>`;
}
