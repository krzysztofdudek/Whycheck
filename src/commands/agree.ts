import { approvedHash } from '../core/checks/consent.ts';
import type { Graph, Sentence } from '../core/graph/sentence.ts';
import { writeAgreed } from '../core/graph/write-agreed.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { flat, nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { keepSource } from '../steps/keep-source.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

export interface AgreeOptions {
  who: string;
  words: string;
  names: readonly string[];
}

function toApprove(graph: Graph, name: string): Sentence {
  const found = graph.get(name);
  if (found === undefined) throw new Stopped({ kind: 'agree', where: name, why: 'there is no such sentence', next: `did you mean ${nearest(name, [...graph.keys()], 3).join(', ')}?` });
  if (found.chosen === null) throw new Stopped({ kind: 'agree', where: name, why: 'there is nothing to approve: nothing stands under chosen', next: 'leave it out' });
  return found;
}

export async function agree(outside: Outside, { who, words, names }: AgreeOptions): Promise<Answer> {
  const { files } = outside;
  const { graph, sources } = openWorld(files, TOP);
  const sentences = names.map((name) => toApprove(graph, name));
  const [first] = sentences;
  if (first === undefined || flat(words) === '') throw new Stopped({ kind: 'agree', where: who, why: 'the words or the sentences are missing', next: 'whycheck agree "<who>" "<their words>" <sentence>...' });
  const source = keepSource(outside, sources, { who, matter: first.name, where: 'a talk with an agent', words });
  for (const [area, group] of Map.groupBy(sentences, (one) => one.area)) {
    const path = `.whycheck/graph/${area}.yaml`;
    files.write(path, group.reduce((text, one) => writeAgreed(text, one.name, { source, quote: flat(words) }, approvedHash(one)), files.read(path) ?? ''));
  }
  return { text: `kept as   sources/${source}.md\n${sentences.map((one) => `approved  ${one.name}\n`).join('')}`, exit: 0 };
}
