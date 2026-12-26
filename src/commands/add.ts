import { unreadFragments } from '../core/checks/fates.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { cut, flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { Said } from '../steps/keep-source.ts';
import { keepSource } from '../steps/keep-source.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

// Takes in a source, word for word, and shows its fragments, each of which needs a fate.
export async function add(outside: Outside, said: Said): Promise<Answer> {
  if (said.who === '' || said.matter === '' || said.where === '' || flat(said.words) === '') throw new Stopped({ kind: 'add', where: said.matter, why: 'the person, the matter, the place or the words are missing', next: 'whycheck add "<who>" "<matter>" --where "<where>", with the words on standard input' });
  const name = keepSource(outside, openWorld(outside.files, TOP).sources, said);
  const { sources, graph, cuts } = openWorld(outside.files, TOP);
  const source = sources.get(name);
  const left = source === undefined ? [] : unreadFragments(source, [...graph.values()], cuts);
  return { text: `kept as   sources/${name}.md\n${left.map(({ why }) => `unread    ${cut(why.slice(why.indexOf('"') + 1, -1), 200)}\n`).join('')}\nGive each fragment a fate: quote it in a sentence, or cut it in .whycheck/cuts/${name}.yaml. whycheck check says what is left.\n`, exit: 0 };
}
