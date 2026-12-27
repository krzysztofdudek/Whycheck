import { writeAnswer } from '../core/graph/write-agreed.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { keepSource } from '../steps/keep-source.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

export interface SayOptions {
  sentence: string;
  who: string;
  words: string;
}

// The answer to a question that hangs on a sentence. It becomes a source of the sentence, and the question goes.
export async function say(outside: Outside, { sentence, who, words }: SayOptions): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  const { graph } = world;
  const found = graph.get(sentence);
  if (found === undefined || found.asks === null) {
    const waiting = [...graph.values()].filter(({ asks }) => asks !== null).map(({ name }) => name).join(', ');
    throw new Stopped({ kind: 'say', where: sentence, why: 'no question waits there', next: waiting === '' ? 'no question waits anywhere' : `questions wait at ${waiting}` });
  }
  if (who === '' || flat(words) === '') throw new Stopped({ kind: 'say', where: sentence, why: 'the person or their words are missing', next: 'whycheck say <sentence> "<who>" "<their words>"' });
  const source = keepSource(outside, world, { who, matter: sentence, where: 'an answer to a question of the graph', answers: flat(found.asks.text), words });
  const path = `.whycheck/graph/${found.area}.yaml`;
  outside.files.write(path, writeAnswer(outside.files.read(path) ?? '', sentence, { source, quote: flat(words) }));
  return { text: `kept as   sources/${source}.md\nanswered  ${sentence}\nnow       change its text so that it says what the answer says\n`, exit: 0 };
}
