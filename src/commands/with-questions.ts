import type { Answer } from '../core/report/fault.ts';
import { Stopped, columns } from '../core/report/fault.ts';
import type { Models, Waiting } from '../ports/models.ts';

function list(all: readonly Waiting[]): string {
  const [waiting, later] = [all.filter((one) => !one.later), all.filter((one) => one.later)];
  const rows = (some: readonly Waiting[]): string => columns(some.map(({ who, file, wrong }) => [who, wrong === null ? file : `${file}  again: ${wrong}`]));
  const early = later.length === 0 ? '' : `needed later: ${later.length}\n${rows(later)}\n   next: start a helper for it now, in the background, and go on without waiting.\n`;
  if (waiting.length === 0) return early;
  return `questions wait: ${waiting.length}\n${rows(waiting)}\n   next: start one helper for each, all at the same time, with the words "Read <file> and do what it says." strong is a model as strong as Sonnet, small the cheapest one. Answer none yourself. Then run the same command again.\n${early}`;
}

// Runs a command. What it has to have judged is written down as questions, and it goes on from there when it is run again with the answers.
export async function withQuestions(models: Models, command: () => Promise<Answer>): Promise<Answer> {
  try {
    const { text, exit } = await command();
    const waiting = models.waiting();
    return waiting.length === 0 ? { text, exit } : { text: `${text}\n${list(waiting)}`, exit: exit === 0 && models.waits() ? 2 : exit };
  } catch (error) {
    // A command stops where it cannot go on without an answer.
    if (!(error instanceof Stopped) || models.waiting().length === 0) throw error;
    return { text: list(models.waiting()), exit: 2 };
  }
}
