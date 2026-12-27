import type { Term } from '../graph/terms.ts';
import { speaksOf } from '../graph/terms.ts';

// The meanings of the words that stand in these texts, to be put before them. Empty when none does.
export function termsText(terms: readonly Term[], texts: readonly string[]): string {
  const used = terms.filter((term) => texts.some((text) => speaksOf(text, term)));
  return used.length === 0 ? '' : `WHAT WORDS MEAN here:\n${used.map(({ name, means }) => `${name}: ${means}`).join('\n')}\n\n`;
}

export function termsPrompt(terms: readonly Term[]): string {
  return `A list of words says what each of them means, so that nobody has to guess. It must not decide anything about the product: only the sentences do.\n\n${terms.map(({ name, means }, index) => `${index}. ${name}: ${means}`).join('\n')}\n\nWhich of these meanings decide something that no sentence decides, such as who or what is left out, or say something else than the sentences do with this word? Name only what you are sure of.\n\nAnswer with this JSON array alone: [{"n":0,"why":"one line"}], and [] when all only explain.`;
}
