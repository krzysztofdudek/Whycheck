import type { Source } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';

export function editedSources(before: ReadonlyMap<string, Source>, now: ReadonlyMap<string, Source>): Fault[] {
  return [...before].flatMap(([name, { words, who, when }]) => {
    const found = now.get(name);
    if (found !== undefined && found.words === words && found.who === who && found.when === when) return [];
    const why = found === undefined ? 'a committed source is gone' : 'a committed source was edited';
    return [{ kind: 'edited', where: name, why, next: 'take the edit back, and keep new words as a new source' }];
  });
}
