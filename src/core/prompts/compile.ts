import type { Graph } from '../graph/sentence.ts';
import type { Term } from '../graph/terms.ts';
import { flat } from '../text/words.ts';
import { termsText } from './terms-text.ts';

export function wholeSystem(graph: Graph, terms: readonly Term[]): string {
  return `${termsText(terms, [...graph.values()].map(({ text }) => text))}The sentences below are the only truth about how a product works.\n\n${[...graph.values()].map(({ name, text }) => `[${name}] ${flat(text)}`).join('\n')}`;
}
