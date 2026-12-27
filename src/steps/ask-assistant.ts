import { resultText } from '../core/examples/example.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { answerPrompt } from '../core/prompts/hunt.ts';
import { cut, flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { confirmed } from './confirmed.ts';
import type { Change } from './find-change.ts';

function isVerdict(read: unknown): read is { breaks: boolean; why?: unknown } {
  return typeof read === 'object' && read !== null && 'breaks' in read && typeof read.breaks === 'boolean';
}

// The hard questions of an area go to the place where a model of the product answers, and a judge holds each answer against the sentences.
export async function askAssistant(outside: Outside, { now, touched, files }: Change, verdicts: Verdicts): Promise<Judged> {
  const { models, product } = outside;
  const asked = now.questions.filter(({ area, at }) => files.has(at.file) || [...touched].some((name) => now.graph.get(name)?.area === area));
  return together(await Promise.all(asked.map(async ({ area, at, questions }) => {
    const sentences = [...now.graph.values()].filter((one) => one.area === area).map(({ text }) => `- ${flat(text)}`);
    const answers = await product.run('', questions.map((question) => ({ at, args: [question] })), now.settings);
    return together(await Promise.all(questions.map(async (question, index) => {
      const [answer, where] = [answers[index] ?? null, `${area}: ${cut(question, 60)}`];
      if (answer === null || 'throws' in answer) return judged({ silent: [where] });
      const prompt = answerPrompt(sentences, question, resultText(answer));
      const line = verdictLine('answer', prompt);
      const { ask, known } = remembered([{ line }], verdicts);
      if (ask.length === 0) return known;
      const said = jsonIn((await models.ask({ who: 'strong', shape: 'object', fits: isVerdict, system: 'You judge the answers of an assistant.', prompt })) ?? '', '{');
      if (!isVerdict(said)) return judged({ silent: [where] });
      const found = said.breaks ? [{ n: 0, text: `asked "${cut(question, 100)}": ${word(said.why)}` }] : [];
      return confirmed(outside, prompt, found, [{ line, where, fault: (why) => ({ kind: 'answer', where, why, next: `mend ${at.file}` }) }]);
    })));
  })));
}
