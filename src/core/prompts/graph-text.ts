import type { Area } from '../graph/areas.ts';
import type { Sentence } from '../graph/sentence.ts';
import { flat } from '../text/words.ts';
import { fence } from './fence.ts';
import { termsText } from './terms-text.ts';

export function areaText({ own, above, contract, terms }: Area): string {
  const list = (all: Area['own']): string => all.map(({ name, text }) => `[${name}] ${text}`).join('\n');
  return `CONTRACT, how the functions are called:\n${fence(contract)}\n\n${termsText(terms, [...own, ...above].map(({ text }) => text))}SENTENCES, each holds and nothing beyond them does:\n${list(own)}${above.length === 0 ? '' : `\n\nWhat they follow from:\n${list(above)}`}`;
}

export function agreedText({ text, chosen }: Sentence): string {
  return `- ${flat(text)}${chosen === null ? '' : ` decided: ${flat(chosen)}`}`;
}
