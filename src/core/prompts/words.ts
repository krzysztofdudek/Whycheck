import type { Graph, Quote, Sentence, Source } from '../graph/sentence.ts';
import type { Term } from '../graph/terms.ts';
import { flat, wholeAround } from '../text/words.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { termsText } from './terms-text.ts';

// One thing that somebody said and that was written down or put aside.
export interface Item {
  where: string;
  text: string;
}

type Sources = ReadonlyMap<string, Source>;

// A quote with the whole sentence it was taken from, because a "not" before it changes everything.
function said({ source, quote }: Quote, sources: Sources): string {
  const words = flat(sources.get(source)?.words ?? '');
  const whole = wholeAround(flat(quote), words);
  return whole === flat(quote) ? `"${whole}"` : `"${flat(quote)}", taken from: "${whole}"`;
}

// A short yes says nothing without what it answered.
function answered(source: Source | undefined): string {
  return source?.answers === null || source === undefined ? '' : `\n  Answers: ${flat(source.answers)}`;
}

function shownTo(source: Source | undefined): string {
  return fence(flat(source?.answers ?? `nothing is written down, only where it was said: ${source?.where ?? ''}`));
}

export function sentenceItem(one: Sentence, graph: Graph, sources: Sources): Item {
  const grounds = [...one.quotes.map((quote) => `${said(quote, sources)}${answered(sources.get(quote.source))}`), ...one.parents.map((name) => `another agreed sentence: ${flat(graph.get(name)?.text ?? '')}`)];
  const chosen = one.chosen === null ? '' : `\nWHAT THE AGENT DECIDED ITSELF: ${flat(one.chosen)}\nWHAT THE PERSON ANSWERED TO THAT: ${one.agreed === null ? 'nothing' : `${fence(said(one.agreed, sources))}\nWHAT THE PERSON WAS SHOWN OR ASKED: ${shownTo(sources.get(one.agreed.source))}`}`;
  return { where: one.name, text: `SENTENCE: ${flat(one.text)}\nIT FOLLOWS FROM:\n${fence(grounds.map((ground) => `- ${ground}`).join('\n'))}${chosen}` };
}

interface Words {
  quote: string;
  shown: string | null;
}

function withAnswered({ quote, shown }: Words): string {
  return fence(`${flat(quote)}${shown === null ? '' : `\nAnswers: ${flat(shown)}`}`);
}

export function cutItem(source: string, quote: string, why: string, shown: string | null): Item {
  return { where: source, text: `PUT ASIDE as ${why}: ${withAnswered({ quote, shown })}` };
}

export function takenBackItem(source: string, old: Words, newer: Words): Item {
  return { where: source, text: `PUT ASIDE as taken back by newer words:\nOLD: ${withAnswered(old)}\nNEWER: ${withAnswered(newer)}` };
}

export function yesItem(where: string, shown: string, words: string): Item {
  return { where, text: `SHOWN TO A PERSON: ${fence(shown)}\nTHE PERSON SAID: ${fence(words)}` };
}

export function wordsPrompt(items: readonly Item[], terms: readonly Term[]): string {
  return `${FENCE_RULE}\n\n${termsText(terms, items.map(({ text }) => text))}${items.map(({ text }, index) => `#${index}\n${text}`).join('\n\n')}

Each of these was written down from what people said. Which are wrong? Where Answers: stands with a quote, it is what the person was shown or asked when they said it: read both together, so a short yes, such as "Yes.", stands for what was shown.
- A SENTENCE is wrong when there is an ordinary situation in which somebody who follows it does something else than somebody who follows what it follows from and what was decided and approved: another number, unit, person or side of a limit, a lost exception, a rule that nobody said or decided. When what the agent decided begins with "The whole sentence", all of the sentence was the agent's: then it is wrong only where it contradicts what it follows from.
- What the agent decided is wrong when the person's answer is no yes to it: a refusal, an objection, another wish, or words about another matter. It is wrong too when what the person was shown is about another matter than this sentence, and when the answer is so short that it says nothing by itself and nobody wrote down what it answers. A general yes, such as "go ahead" or "do as you proposed", is a yes to what was shown.
- PUT ASIDE as background or answer is wrong when the words claim or wish something about how the product is to work. As a wish it is wrong when the person demands it now. As waiting for the answer to a question it is right, also when the person wants it now, unless the question leaves out what the words ask for. As taken back by newer words it is wrong when the words under NEWER: do not take back those under OLD:.
- SHOWN TO A PERSON is wrong when what the person said does not accept it.
Name only what you are sure of, each with the concrete difference.

Answer with this JSON array alone: [{"n":0,"why":"one line"}], and [] when nothing is wrong.`;
}
