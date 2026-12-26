import { resultText } from '../core/examples/example.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { answerPrompt } from '../core/prompts/hunt.ts';
import { cut, flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, together } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

// The hard questions of an area go to the place where a model of the product answers, and a judge holds each answer against the sentences.
export async function askAssistant({ models, product }: Outside, { now, touched, files }: Change): Promise<Judged> {
  const asked = now.questions.filter(({ area, at }) => files.has(at.file) || [...touched].some((name) => now.graph.get(name)?.area === area));
  return together(await Promise.all(asked.map(async ({ area, at, questions }) => {
    const sentences = [...now.graph.values()].filter((one) => one.area === area).map(({ text }) => `- ${flat(text)}`);
    const answers = await product.run('', questions.map((question) => ({ at, args: [question] })), now.settings);
    return together(await Promise.all(questions.map(async (question, index) => {
      const answer = answers[index] ?? null;
      if (answer === null || 'throws' in answer) return judged({ silent: [`${area}: ${cut(question, 60)}`] });
      const said = jsonIn((await models.ask({ model: now.settings.models.talk, effort: 'low', system: 'You judge the answers of an assistant.', prompt: answerPrompt(sentences, question, resultText(answer)) })) ?? '', '{') as { breaks?: unknown; why?: unknown } | null | undefined;
      if (typeof said?.breaks !== 'boolean') return judged({ silent: [`${area}: ${cut(question, 60)}`] });
      return judged(said.breaks ? { faults: [{ kind: 'answer', where: area, why: `asked "${cut(question, 100)}": ${word(said.why)}`, next: `mend ${at.file}` }] } : {});
    })));
  })));
}
