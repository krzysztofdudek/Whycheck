import { approvedHash } from '../core/checks/consent.ts';
import { sourceText } from '../core/graph/read-source.ts';
import { writeAgreed } from '../core/graph/write-agreed.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { flat, nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { openWorld } from '../steps/open-world.ts';

export interface AgreeOptions {
  who: string;
  words: string;
  names: readonly string[];
}

export async function agree({ files, clock }: Outside, { who, words, names }: AgreeOptions): Promise<Answer> {
  const { graph, sources } = openWorld(files, '');
  const sentences = names.map((name) => {
    const found = graph.get(name);
    if (found === undefined) throw new Stopped({ kind: 'agree', where: name, why: 'there is no such sentence', next: `did you mean ${nearest(name, [...graph.keys()], 3).join(', ')}?` });
    if (found.chosen === null) throw new Stopped({ kind: 'agree', where: name, why: 'there is nothing to approve: nothing stands under chosen', next: 'leave it out' });
    return found;
  });
  const quote = flat(words);
  if (sentences.length === 0 || quote === '') throw new Stopped({ kind: 'agree', where: who, why: 'the words or the sentences are missing', next: 'whycheck agree "<who>" "<their words>" <sentence>...' });
  const kept = [...sources.values()].find((one) => one.who === who && flat(one.words) === quote)?.name;
  const wanted = `${clock.today()} ${who}, ${sentences[0]?.name}`.replace(/[\\/:*?"<>|]/g, ' ');
  let name = kept ?? wanted;
  for (let number = 2; kept === undefined && sources.has(name); number++) name = `${wanted} ${number}`;
  if (kept === undefined) files.write(`.whycheck/sources/${name}.md`, sourceText(who, clock.today(), 'a talk with an agent', words));
  for (const [area, group] of Map.groupBy(sentences, (one) => one.area)) {
    const path = `.whycheck/graph/${area}.yaml`;
    files.write(path, group.reduce((text, one) => writeAgreed(text, one.name, { source: name, quote }, approvedHash(one)), files.read(path) ?? ''));
  }
  return { text: `kept as   sources/${name}.md\n${sentences.map((one) => `approved  ${one.name}\n`).join('')}`, exit: 0 };
}
