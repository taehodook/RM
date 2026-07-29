// variants/parts.js — 부분전체 대분류. 도넛(순환과 공유) / 누적막대 / 픽토그램.
export const parts = {
  id: 'parts',
  name: '부분전체',
  variants: [
    { id: 'donut', name: '도넛 + 범례', layout: 'donut', thumb: 'donut', impl: true, min: 3, max: 6, needs: ['ratio'] },
    { id: 'stacked', name: '누적 막대 100%', layout: 'pt-stacked', thumb: 'stacked', impl: true, min: 2, max: 6, needs: ['ratio'],
      panelOpts: { partOrient: { label: '방향', type: 'seg', choices: ['h', 'v'], def: 'h' } } },
    { id: 'pictogram', name: '픽토그램 (와플)', layout: 'pt-picto', thumb: 'pictogram', impl: true, min: 2, max: 5, needs: ['ratio'],
      panelOpts: { pictoStyle: { label: '스타일', type: 'seg', choices: ['waffle', 'dot'], def: 'waffle' } } },
    // 스택 컬럼(매칭표 B-18): 다년 누적막대 + 증감 화살표. 추세+구성 동시 표현, IR 빈출 1위
    { id: 'stackcol', name: '스택 컬럼 (다년 추세)', layout: 'pt-stackcol', thumb: 'stackcol', impl: true, min: 2, max: 5, needs: ['ratio'],
      panelOpts: { stackYears: { label: '기간(년)', type: 'seg', choices: ['2', '3', '4'], def: '3' } } },
    // 누적 벤(포함 관계): 계층에서 이동(2026-07-02 대분류 세분화) — 부분이 전체에 포함되는 관계라 부분전체 소속이 맞음.
    { id: 'stackven', name: '누적 벤 (포함 관계)', layout: 'hi-stackven', thumb: 'stackven', impl: true, min: 2, max: 6, invariantWaivers: ['photo', 'icon'] },
    // 링 세그먼트(D2a·D2b): 도넛 링 분할(항목수 2~8) + 세그 안 아이콘 + 중앙 핵심주제. 짝수=좌우 카드/홀수=우측 1열.
    { id: 'ringSeg', name: '링 세그먼트', layout: 'pt-ring', thumb: 'ringseg', impl: true, min: 2, max: 8 },
  ],
};
