import type { Example, Result } from '../examples/example.ts';
import { callText, resultText } from '../examples/example.ts';
import { placeText } from '../places/place.ts';
import type { Fault } from '../report/fault.ts';
import { cut } from '../text/words.ts';

export interface Difference {
  example: Example;
  before: Result;
  now: Result;
}

export function differences(examples: readonly Example[], before: readonly (Result | null)[], now: readonly (Result | null)[]): Difference[] {
  return examples.flatMap((example, index) => {
    const [was, is] = [before[index] ?? null, now[index] ?? null];
    return was === null || is === null || resultText(was) === resultText(is) ? [] : [{ example, before: was, now: is }];
  });
}

export function unaskedDifferences(found: readonly Difference[], changedAreas: ReadonlySet<string>): Fault[] {
  return found.filter(({ example }) => !changedAreas.has(example.area)).map(({ example, before, now }) => ({
    kind: 'differs',
    where: example.of,
    why: `${callText(example)} gave ${cut(resultText(before), 160)} and now gives ${cut(resultText(now), 160)}, and no sentence behind it changed`,
    next: `take the change of ${placeText(example.at)} back, or change the graph first, with a source`,
  }));
}
