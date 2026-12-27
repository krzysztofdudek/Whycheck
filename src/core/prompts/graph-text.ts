import type { Area } from '../graph/areas.ts';
import { fence } from './fence.ts';

export function areaText({ own, above, contract }: Area): string {
  const list = (all: Area['own']): string => all.map(({ name, text }) => `[${name}] ${text}`).join('\n');
  return `CONTRACT, how the functions are called:\n${fence(contract)}\n\nSENTENCES, each holds and nothing beyond them does:\n${list(own)}${above.length === 0 ? '' : `\n\nWhat they follow from:\n${list(above)}`}`;
}
