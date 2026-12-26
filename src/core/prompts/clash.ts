import type { Area } from '../graph/areas.ts';
import type { Graph, Source } from '../graph/sentence.ts';
import { jsonIn, listIn, textsIn, word } from './answer.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { graphText } from './graph-text.ts';

export interface Effect {
  area: string;
  name: string;
  // null when the model gave none that can be read.
  args: readonly unknown[] | null;
}

export interface Reading {
  already: string[];
  changes: { sentence: string | null; area: string; text: string }[];
  against: { sentence: string; why: string }[];
  effects: Effect[];
  abuse: string[];
  missing: { what: string; propose: string }[];
}

export function clashSystem(graph: Graph, sources: ReadonlyMap<string, Source>, areas: readonly Area[]): string {
  const contracts = areas.map(({ name, contract }) => `Area ${name}:\n${fence(contract)}`).join('\n\n');
  return `The graph below is the only truth about how a product works. Each line is one agreed sentence, with who said it last.\n\nGRAPH\n${graphText(graph, sources)}\n\n${contracts === '' ? 'No function of the product can be called.' : `CONTRACTS of the functions that can be called\n${contracts}`}\n\n${FENCE_RULE}`;
}

export function clashPrompt(words: string, talk: string): string {
  return `${talk === '' ? '' : `The talk so far:\n${fence(talk)}\n\n`}Somebody says:\n${fence(words)}

Hold these words against the whole graph. The person is not technical and does not see what the words cause. Look also where the change meets another sentence: at limits, with very long or very small values, for every kind of user, and where somebody clever could use it.

Answer with this JSON alone, texts in the language of the person:
{"already":["names of sentences that already give what is asked"],
"changes":[{"sentence":"name, or null for a new one","area":"its area","text":"the whole new text of the sentence, empty when it goes"}],
"against":[{"sentence":"name","why":"what it clashes with and why it was agreed so, one line"}],
"effects":[{"area":"area with a contract","name":"function","args":[the exact arguments]}],
"abuse":["how somebody could use it, with an example; the worst first"],
"missing":[{"what":"what was not said and decides the result","propose":"a value"}]}

effects are calls whose results the change alters: an ordinary case first, then the worst one. Give no results, a program will count them. When nothing would change, leave changes, effects and abuse empty.`;
}

export function readClash(answer: string): Reading | null {
  const read = jsonIn(answer, '{');
  if (typeof read !== 'object' || read === null) return null;
  return {
    already: textsIn(read, 'already'),
    changes: listIn(read, 'changes').map((one) => ({ sentence: word(one.sentence) || null, area: word(one.area), text: word(one.text) })),
    against: listIn(read, 'against').map((one) => ({ sentence: word(one.sentence), why: word(one.why) })),
    effects: listIn(read, 'effects').map((one) => ({ area: word(one.area), name: word(one.name), args: Array.isArray(one.args) ? (one.args as unknown[]) : null })),
    abuse: textsIn(read, 'abuse'),
    missing: listIn(read, 'missing').map((one) => ({ what: word(one.what), propose: word(one.propose) })),
  };
}

export function worthPrompt(words: string, talk: string): string {
  return `${FENCE_RULE}\n\n${talk === '' ? '' : `The talk so far:\n${fence(talk)}\n\n`}The person now writes to an agent that builds a product for them:\n${fence(words)}\n\nCould this message say, ask or decide anything about how the product works or should work, looks, or treats its users? A yes to such a proposal counts. Thanks, greetings, and orders about files, git or the talk itself do not. When unsure, say yes. Answer with one word, yes or no.`;
}
