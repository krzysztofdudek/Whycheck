import type { Example, Result } from '../examples/example.ts';
import { callText, resultText } from '../examples/example.ts';
import type { Area } from '../graph/areas.ts';
import { placeText } from '../places/place.ts';
import type { Fault } from '../report/fault.ts';
import { cut } from '../text/words.ts';

export function isFresh(example: Example, areas: readonly Area[]): boolean {
  return areas.some(({ name, hash }) => name === example.area && hash === example.graph);
}

export interface Run {
  example: Example;
  result: Result | null;
}

export function brokenExamples(runs: readonly Run[]): Fault[] {
  return runs.filter(({ example, result }) => result === null || resultText(result) !== resultText(example.result)).map(({ example, result }) => {
    const came = result === null ? 'did not run' : 'gives' in result ? `gives ${cut(resultText(result), 200)}` : `throws "${cut(result.throws, 120)}"`;
    return {
      kind: 'broken',
      where: example.of,
      why: `${callText(example)} ${came}, and the graph says ${cut(resultText(example.result), 200)}`,
      next: `mend ${placeText(example.at)}`,
    };
  });
}
