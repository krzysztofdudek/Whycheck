import type { Area } from '../graph/areas.ts';
import type { Graph, Sentence } from '../graph/sentence.ts';
import type { Term } from '../graph/terms.ts';
import { flat } from '../text/words.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { termsText } from './terms-text.ts';
import { areaText } from './graph-text.ts';

export function groundsOf({ quotes, parents }: Sentence, graph: Graph): string[] {
  return [...quotes.map(({ quote }) => flat(quote)), ...parents.map((name) => flat(graph.get(name)?.text ?? ''))];
}

export function faithfulPrompt(sentences: readonly Sentence[], graph: Graph, terms: readonly Term[]): string {
  const list = sentences.map((one, index) => `${index}. WHAT IT FOLLOWS FROM:\n${fence(groundsOf(one, graph).map((ground) => `- ${ground}`).join('\n'))}${one.chosen === null ? '' : `\nWHAT WAS DECIDED BESIDES, and agreed: ${flat(one.chosen)}`}\nSENTENCE: ${flat(one.text)}`).join('\n\n');
  return `${FENCE_RULE}\n\n${termsText(terms, sentences.map(({ text }) => text))}${list}\n\nEach sentence was written down from what stands above it. For each one: is there an ordinary situation in which somebody who follows the sentence does something else than somebody who follows what stands above it? Look for a part that nobody said or decided, a rule that was said about this matter and is gone, another number, unit, person or side of a limit, more people or cases than were spoken of, and a date nobody named. When what was decided begins with "The whole sentence", all of the sentence was agreed, also what no ground says: then name only a ground that it contradicts. A sentence need not repeat what its grounds say about other matters. Name only what you are sure of.\n\nAnswer with this JSON array alone: [{"n":0,"situation":"the situation, and how the two differ, in one line"}], and [] when all are right.`;
}

export function wholeSystem(graph: Graph, terms: readonly Term[]): string {
  return `${termsText(terms, [...graph.values()].map(({ text }) => text))}The sentences below are the only truth about how a product works.\n\n${[...graph.values()].map(({ name, text }) => `[${name}] ${flat(text)}`).join('\n')}`;
}

export function wholePrompt(sentences: readonly Sentence[]): string {
  return `These sentences of the list are new or have changed:\n${sentences.map(({ name }, index) => `${index}. [${name}]`).join('\n')}\n\nFirst: for each of them, is there an ordinary situation in which it cannot be kept together with the others, also with two or three of them at once, each of which fits alone? A general sentence and a more exact one that spells it out do not exclude each other, nor do a rule and its named exception.\nSecond: which other sentences have to be thought over because of them, since what they say no longer makes sense or its reason is gone?\nName only what you are sure of.\n\nAnswer with this JSON alone: {"exclude":[{"n":0,"with":["name"],"situation":"one line"}],"think":[{"n":0,"name":"name of the other sentence","why":"one line"}]}`;
}

export function coversPrompt(area: Area): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nTake every field of every result in the contract, and every value it can have. Do the sentences say, for every valid input, which value comes, and how much? Name each place where they leave it open so that two careful builders could give an ordinary user different results. What follows from the sentences together is not open.\n\nAnswer with this JSON array alone: [{"field":"field or value","case":"an ordinary input for which the sentences do not decide, one line"}], and [] when nothing is open.`;
}

export function toldPrompt(fragments: readonly string[]): string {
  return `${FENCE_RULE}\n\nThese pieces of what somebody said about a product were put aside as background:\n${fragments.map((one, index) => `${index}. ${fence(one)}`).join('\n')}\n\nWhich of them could that person later point at and say "but I told you", because they claim or wish something about how things are to work?\n\nAnswer with this JSON array of numbers alone, [] when none.`;
}

export function confirmPrompt(asked: string, situation: string): string {
  return `${asked}\n\nAnother reader answered with this situation:\n${fence(situation)}\n\nThink it through. Is it an ordinary situation, do the two really lead to different things there, and does the difference come from this sentence and not from another matter? The first word of your answer is yes or no.`;
}
