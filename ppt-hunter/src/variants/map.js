// variants/map.js — 지도 대분류 (G 지도 신설). 블록맵/타일맵 방식(의존성 0, 실제 지리 좌표 아님).
// 전 변주 미디어 invariant 면제: 지도는 사진·아이콘이 무의미(타일·핀·버블이 곧 시각요소) → ['photo','icon'].
// 시도명은 골격 SVG text, 거점/권역 항목만 공통 card() — 원칙① 준수.
export const map = {
  id: 'map',
  name: '지도',
  variants: [
    { id: 'tile', name: '시도 타일맵', layout: 'mp-tile', thumb: 'mptile', impl: true, min: 2, max: 8, invariantWaivers: ['photo', 'icon'] },
    { id: 'heat', name: '히트맵 농도', layout: 'mp-heat', thumb: 'mpheat', impl: true, min: 2, max: 8, invariantWaivers: ['photo', 'icon'] },
    { id: 'bubble', name: '거점 버블', layout: 'mp-bubble', thumb: 'mpbubble', impl: true, min: 2, max: 8, invariantWaivers: ['photo', 'icon'] },
    { id: 'pin', name: '핀 마커', layout: 'mp-pin', thumb: 'mppin', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    { id: 'region', name: '권역 카드', layout: 'mp-region', thumb: 'mpregion', impl: true, min: 2, max: 8, invariantWaivers: ['photo', 'icon'] },
    { id: 'flow', name: '확산 흐름', layout: 'mp-flow', thumb: 'mpflow', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
  ],
};
