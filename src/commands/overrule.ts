import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { counted, flat } from '../core/text/words.ts';
import { FAILED, VERDICTS, readVerdicts, verdictsText } from '../core/verdicts/verdicts.ts';
import { jsonIn } from '../core/prompts/answer.ts';
import { isConfirmed, setAsidePrompt } from '../core/prompts/confirm.ts';
import type { Outside } from '../ports/outside.ts';
import { keepAnswer } from '../steps/keep-source.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

export interface OverruleOptions {
  where: string;
  who: string;
  words: string;
}

// A model can be wrong. A person's word sets its finding aside for as long as what it read stays the same.
export async function overrule(outside: Outside, { where, who, words }: OverruleOptions): Promise<Answer> {
  const { files } = outside;
  const { passed, failed } = readVerdicts(files.read(VERDICTS), files.read(FAILED));
  const [found] = [...failed].reverse().filter(([line, faults]) => !passed.has(line) && faults.some((one) => one.where === where));
  if (found === undefined) throw new Stopped({ kind: 'overrule', where, why: 'no model has a finding there', next: 'copy the place from the output of whycheck check' });
  if (who === '' || flat(words) === '') throw new Stopped({ kind: 'overrule', where, why: 'the person or their words are missing', next: 'whycheck overrule <place> "<who>" "<their words>"' });
  const [line, faults] = found;
  const said = jsonIn((await outside.models.ask({ who: 'strong', shape: 'object', fits: isConfirmed, system: 'You read what a person answered.', prompt: setAsidePrompt(faults.map(({ why }) => why), words) })) ?? '', '{');
  if (!isConfirmed(said)) return { text: '', exit: 2 };
  if (!said.right) throw new Stopped({ kind: 'overrule', where, why: 'these words do not say that the finding is none', next: 'do what the person said, or ask them again' });
  const source = keepAnswer(outside, openWorld(files, TOP), { who, matter: `not a fault in ${where}`, where: 'a talk with an agent', answers: faults.map(({ why }) => why).join(' '), words }, []);
  // Another command may have written them while the answer was waited for.
  const fresh = readVerdicts(files.read(VERDICTS), files.read(FAILED));
  files.write(VERDICTS, verdictsText([...fresh.passed, line]));
  files.write(FAILED, JSON.stringify([...fresh.failed].filter(([one]) => one !== line)));
  return { text: `kept as   sources/${source}.md\nset aside ${counted(faults.length, 'finding')} of one reading at ${where}\n`, exit: 0 };
}
