import type { Answer } from '../core/report/fault.ts';
import { shownFaults } from '../core/report/verdict-text.ts';
import { CUT_SHORT } from '../core/sieve/questions.ts';
import type { Outside } from '../ports/outside.ts';
import { brokenNow } from '../steps/broken-now.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

const LIKELY = 0.5;
const SHOWN = 3;

// An agent sometimes ends its turn with the promise of an answer. The decision model sees that in any language. Without one nobody looks.
async function isPromise({ files, sieve }: Outside, message: string): Promise<boolean> {
  const { settings } = openWorld(files, TOP);
  if (settings.private || message.trim() === '') return false;
  const answer = await sieve.ask(settings.decisions.model, { message }, { cut: CUT_SHORT });
  return (answer?.cut ?? 0) > LIKELY;
}

// When an agent ends its turn, two things send it back: an answer the person did not get, and code that nobody asked for.
export async function ended(outside: Outside, message: string): Promise<Answer> {
  if (openWorld(outside.files, TOP).graph.size === 0) return { text: '', exit: 0 };
  const [promise, faults] = await Promise.all([isPromise(outside, message), brokenNow(outside)]);
  const parts = [
    promise ? 'Your last message says that an answer follows, and the person has not got it. Write the answer now, whole, and nothing else.\n' : '',
    faults.length === 0 ? '' : `The code does something that nobody agreed. Take it back, or finish what the person decided: the sentence first, then the code. Then tell the person how it stands.\n\n${shownFaults(faults.slice(0, SHOWN))}`,
  ].filter((one) => one !== '');
  return { text: parts.join('\n'), exit: parts.length === 0 ? 0 : 1 };
}
