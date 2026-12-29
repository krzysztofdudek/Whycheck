import type { Kept, Said } from '../core/graph/kept.ts';
import { keptAlready, nameAfter } from '../core/graph/kept.ts';
import { sourceText } from '../core/graph/read-source.ts';
import { flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';

// What the person was shown stays as it was given. Only its line breaks go, because it stands on one line of the source.
function shownIn({ answers }: Said): string | null {
  return answers === undefined || flat(answers) === '' ? null : answers.replace(/\s+/g, ' ').trim();
}

// Keeps somebody's words as a source and gives its name.
export function keepSource({ files, clock }: Outside, { sources }: Kept, said: Said): string {
  const today = clock.today();
  const found = keptAlready(sources, said, today);
  if (found !== null) return found;
  const name = nameAfter(sources, said, today);
  files.write(`.whycheck/sources/${name}.md`, sourceText({ who: said.who, when: today, where: said.where, answers: shownIn(said), words: said.words }));
  return name;
}

// The same for words that only answer Whycheck, such as a yes to stories. They have done their work, so no fragment of them waits for a fate.
export function keepAnswer(outside: Outside, kept: Kept, said: Said): string {
  const name = keepSource(outside, kept, said);
  const path = `.whycheck/cuts/${name}.yaml`;
  if (outside.files.read(path) === null) outside.files.write(path, `- { quote: ${JSON.stringify(flat(said.words))}, why: answer }\n`);
  return name;
}
