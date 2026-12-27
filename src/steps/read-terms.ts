import { jsonIn, pointsAt, word } from '../core/prompts/answer.ts';
import { wholeSystem } from '../core/prompts/compile.ts';
import { termsPrompt } from '../core/prompts/terms-text.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, remembered, settledFor, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

// Does a meaning decide something, although only sentences may?
export async function readTermsChanged({ models }: Outside, { before, now, full }: Change, verdicts: Verdicts): Promise<Judged> {
  const changed = now.terms.filter(({ name, means }) => full || before.terms.find((one) => one.name === name)?.means !== means);
  if (changed.length === 0) return judged({});
  const prompt = termsPrompt(changed);
  const system = wholeSystem(now.graph, []);
  const line = verdictLine('terms', JSON.stringify([system, prompt]));
  const { ask, known } = remembered([{ line }], verdicts);
  if (ask.length === 0) return known;
  const found = jsonIn((await models.ask({ who: 'strong', shape: 'list', fits: (one) => pointsAt(one, changed.length), system, prompt })) ?? '', '[');
  if (!pointsAt(found, changed.length)) return judged({ silent: ['terms.yaml'] });
  const faults = (found as { n?: unknown; why?: unknown }[]).flatMap(({ n, why }) => (typeof n === 'number' && changed[n] !== undefined ? [{ kind: 'term', where: changed[n].name, why: `it decides something: ${word(why)}`, next: 'write that as a sentence with its source, and leave here only what the word means' }] : []));
  return together([known, settledFor(line, judged({ faults }))]);
}
