// tokens.js — 디자인 토큰 단일 소스.
// 사용자가 준 PPT 레퍼런스 quality-rulebook(M0~M10·R1~R6, deck-from-brief/references)에서 추출한 기준을 박았다.
// 모든 컴포넌트가 이 토큰을 소비 → 레퍼런스 수준의 일관성. (원칙① 개정: 토큰 공통·컴포넌트 특화)
import { tint, accentInk } from './colors.js';

// 텍스트 2단 — 키워드·보조설명 전역 기본색 = 쌩검정 #000(사용자 확정, 2026-07-04, 3회 교정).
//   strong(키워드)·soft(보조설명) 모두 #000. faint(극보조 라벨)만 흐린 회색 유지.
//   예외: 채움 위 대비색(onColor)·강조수치(accentInk/numInk)·semantic은 별도 토큰이라 영향 없음.
export const ink = { strong: '#000000', soft: '#000000', faint: '#A8B0BC' };

// 표면(구역 구분) — 외곽 테두리가 아니라 "면 색 차"로 구역을 나눈다(IR 레퍼런스 + 사용자 취향).
//   L1 캔버스(흰) > L2 중립 회색 면 #F2F4F6 > L3 강조 면(accent 연) > L4 풀필(accent, 1회)
//   IR designs 공유: surfaceGray #F2F4F6(중립) / surfaceBlue(연포인트, accent 기반).
export const layer = { l1: '#FFFFFF', l2: '#F2F4F6' };

// 간격(px, 940 스테이지 기준). 룰북 M7 카드 padding 30-40px ≈ 스테이지 18-24px.
export const space = { xs: 4, sm: 8, md: 12, lg: 18, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16 };

// 변화/상태 의미색 — 포인트색과 무관한 고정색(PPT 흰 배경 대비 확보).
export const semantic = {
  up: { fg: '#1F8A57', bg: '#E7F6EE' },
  down: { fg: '#C2384A', bg: '#FBECEE' },
  info: { fg: '#2C6FB5', bg: '#E8F1FA' },
};

// 포인트색 1개 → 컴포넌트 표면 토큰. 룰북 M3(단일 포인트색)·M4(4단 명도)·R1(60-30-10).
export function surface(accent) {
  return {
    accent,
    l2: layer.l2,                  // 중립 카드 — 명도로 구역 구분(외곽선 대신)
    l3: tint(accent, 0.88),        // 강조 카드 — accent 연(룰북 L3 #DCE7FF 정신)
    cardBd: tint(accent, 0.74),    // 테두리(필요할 때만 — 기본은 명도 구분 권장)
    numInk: accentInk(accent),     // 큰 수치 — accent 글자(밝은 액센트는 자동 어둡게)
    ink: ink.strong,               // 본문 — 쌩검정 #000(2026-07-04)
    label: ink.soft,               // 라벨/보조 텍스트 — 쌩검정 #000
    track: tint(accent, 0.88),     // 진행 트랙 배경
    fill: accent,
  };
}
