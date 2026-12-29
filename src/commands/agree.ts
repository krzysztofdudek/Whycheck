import { approvedHash } from '../core/checks/consent.ts';
import { coversHash } from '../core/checks/covered.ts';
import type { Graph, Sentence } from '../core/graph/sentence.ts';
import { writeAgreed } from '../core/graph/write-agreed.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { flat, nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { keepAnswer, keepSource } from '../steps/keep-source.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

// The one thing to approve that is no sentence: which files are held against the graph.
const COVERS = 'covers';
const CONFIG = '.whycheck/config.yaml';
const USE = 'whycheck agree "<who>" "<their words>" <sentence>... --answers "<what they were shown, in the words they saw>"';

export interface AgreeOptions {
  who: string;
  words: string;
  // What the person was shown, in the words they saw.
  answers: string;
  names: readonly string[];
}

function toApprove(graph: Graph, name: string): Sentence {
  const found = graph.get(name);
  if (found === undefined) throw new Stopped({ kind: 'agree', where: name, why: 'there is no such sentence', next: `did you mean ${nearest(name, [...graph.keys()], 3).join(', ')}?` });
  if (found.chosen === null) throw new Stopped({ kind: 'agree', where: name, why: 'there is nothing to approve: nothing stands under chosen', next: 'leave it out' });
  return found;
}

export async function agree(outside: Outside, { who, words, answers, names }: AgreeOptions): Promise<Answer> {
  const { files } = outside;
  const world = openWorld(files, TOP);
  const { graph, settings } = world;
  const covers = names.includes(COVERS);
  const sentences = names.filter((name) => name !== COVERS).map((name) => toApprove(graph, name));
  const [first] = sentences;
  if ((first === undefined && !covers) || flat(words) === '') throw new Stopped({ kind: 'agree', where: who, why: 'the words or the sentences are missing', next: USE });
  if (flat(answers) === '') throw new Stopped({ kind: 'agree', where: who, why: 'what the person was shown is missing, and nothing was written', next: USE });
  // Words that only say which files count wait for no sentence.
  const source = (first === undefined ? keepAnswer : keepSource)(outside, world, { who, matter: first?.name ?? COVERS, where: 'a talk with an agent', answers, words });
  for (const [area, group] of Map.groupBy(sentences, (one) => one.area)) {
    const path = `.whycheck/graph/${area}.yaml`;
    files.write(path, group.reduce((text, one) => writeAgreed(text, one.name, { source, quote: flat(words) }, approvedHash(one)), files.read(path) ?? ''));
  }
  if (covers) files.write(CONFIG, writeAgreed(files.read(CONFIG) ?? '', null, { source, quote: flat(words) }, coversHash(settings.covers)));
  return { text: `kept as   sources/${source}.md\n${sentences.map((one) => `approved  ${one.name}\n`).join('')}${covers ? 'approved  which files are held against the graph\n' : ''}`, exit: 0 };
}
