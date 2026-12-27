import type { Kept, Said } from '../core/graph/kept.ts';
import { keptWords, keptYes, nameOf } from '../core/graph/kept.ts';
import { sourceText } from '../core/graph/read-source.ts';
import { flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';

function keep({ files, clock }: Outside, { sources }: Kept, said: Said, found: string | null): string {
  if (found !== null) return found;
  const wanted = nameOf(clock.today(), said);
  let name = wanted;
  for (let number = 2; sources.has(name); number++) name = `${wanted} ${number}`;
  files.write(`.whycheck/sources/${name}.md`, sourceText({ who: said.who, when: clock.today(), where: said.where, answers: said.answers === undefined || flat(said.answers) === '' ? null : flat(said.answers), words: said.words }));
  return name;
}

// Keeps somebody's words as a source and gives its name. The same words of the same person about the same matter are kept once.
export function keepSource(outside: Outside, kept: Kept, said: Said): string {
  return keep(outside, kept, said, keptWords(kept, said, outside.clock.today()));
}

// The same for a yes to the named sentences. answers says what the person was shown.
export function keepYes(outside: Outside, kept: Kept, said: Said, names: readonly string[]): string {
  return keep(outside, kept, said, keptYes(kept, said, { today: outside.clock.today(), names }));
}

// The same for words that only answer Whycheck, such as a yes to stories. They have done their work, so no fragment of them waits for a fate.
export function keepAnswer(outside: Outside, kept: Kept, said: Said, names: readonly string[]): string {
  const name = keepYes(outside, kept, said, names);
  const path = `.whycheck/cuts/${name}.yaml`;
  if (outside.files.read(path) === null) outside.files.write(path, `- { quote: ${JSON.stringify(flat(said.words))}, why: answer }\n`);
  return name;
}
