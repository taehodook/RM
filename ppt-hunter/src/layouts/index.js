// layouts/index.js — layout 키 → draw 함수 레지스트리. 분류별 파일의 layouts를 병합.
// 새 분류 추가 = 여기에 import 한 줄 + 스프레드 한 칸.
import { layouts as compare } from './compare.js';
import { layouts as list } from './list.js';
import { layouts as process } from './process.js';
import { layouts as contrast } from './contrast.js';
import { layouts as timeline } from './timeline.js';
import { layouts as cycle } from './cycle.js';
import { layouts as parts } from './parts.js';
import { layouts as pyramid } from './hierarchy.js';
import { layouts as relation } from './relation.js';
import { layouts as stat } from './stat.js';
import { layouts as swot } from './swot.js';
import { layouts as graph } from './graph.js';
import { layouts as table } from './table.js';
import { layouts as map } from './map.js';

export const LAYOUTS = {
  ...compare,
  ...list,
  ...process,
  ...contrast,
  ...timeline,
  ...cycle,
  ...parts,
  ...pyramid,
  ...relation,
  ...stat,
  ...swot,
  ...graph,
  ...table,
  ...map,
};
