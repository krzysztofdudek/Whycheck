import { sourceText } from '../core/graph/read-source.ts';
import type { Source } from '../core/graph/sentence.ts';
import { flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';

export interface Said {
  who: string;
  matter: string;
  where: string;
  words: string;
}

// Keeps somebody's words as a source and gives its name. The same words of the same person are kept once.
export function keepSource({ files, clock }: Outside, sources: ReadonlyMap<string, Source>, { who, matter, where, words }: Said): string {
  const kept = [...sources.values()].find((one) => one.who === who && flat(one.words) === flat(words))?.name;
  if (kept !== undefined) return kept;
  const wanted = `${clock.today()} ${who}, ${matter}`.replace(/[\\/:*?"<>|]/g, ' ');
  let name = wanted;
  for (let number = 2; sources.has(name); number++) name = `${wanted} ${number}`;
  files.write(`.whycheck/sources/${name}.md`, sourceText(who, clock.today(), where, words));
  return name;
}
