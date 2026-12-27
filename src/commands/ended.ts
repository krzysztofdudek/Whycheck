import type { Answer } from '../core/report/fault.ts';
import { CUT_SHORT } from '../core/sieve/questions.ts';
import type { Outside } from '../ports/outside.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

const LIKELY = 0.5;

// An agent sometimes ends its turn with the promise of an answer. The decision model sees that in any language. Without one nothing is said.
export async function ended({ files, sieve }: Outside, message: string): Promise<Answer> {
  const { settings, graph } = openWorld(files, TOP);
  if (graph.size === 0 || settings.private || message.trim() === '') return { text: '', exit: 0 };
  const answer = await sieve.ask(settings.decisions.model, { message }, { cut: CUT_SHORT });
  if ((answer?.cut ?? 0) <= LIKELY) return { text: '', exit: 0 };
  return { text: 'Your last message says that an answer follows, and the person has not got it. Write the answer now, whole, and nothing else.\n', exit: 1 };
}
