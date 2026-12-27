import type { Term } from '../graph/terms.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { termsText } from './terms-text.ts';

export interface ChangedFile {
  path: string;
  diff: string;
  near: readonly string[];
}

export function linesPrompt(files: readonly ChangedFile[], others: readonly string[], terms: readonly Term[]): string {
  const parts = files.map(({ path, diff, near }, index) => `#${index} ${path}\nAGREED, and behind this file:\n${near.length === 0 ? '- nothing' : near.join('\n')}\nCHANGE, with + before what is new and - before what is gone:\n${fence(diff)}`);
  return `${FENCE_RULE}\n\n${termsText(terms, files.flatMap(({ near }) => near))}${parts.join('\n\n')}\n${others.length === 0 ? '' : `\nAgreed for other parts of the product:\n${others.join('\n')}\n`}
No code may do anything that no sentence asks for, also when no result shows it. Which NEW lines do something beyond the sentences, so that taking it out would leave every sentence kept? Examples are a cache, a retry, a silent default, a swallowed error, a limit, a log or a switch nobody asked for. How the code is divided, its names, types and comments, moving code, and what any program needs in order to run are form: do not name them. A sentence is kept by several files together, so the part of it that this file does is asked for. Leave out what you are not sure of.

Answer with this JSON array alone: [{"n":0,"line":"one new line of that piece, copied exactly without the +","what":"what it does beyond the sentences, one line"}], and [] when there is nothing.`;
}
