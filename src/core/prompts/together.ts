import type { Area } from '../graph/areas.ts';
import type { Sentence } from '../graph/sentence.ts';
import { fence } from './fence.ts';

// Asked with the whole graph before it.
export function togetherPrompt(changed: readonly Sentence[], areas: readonly Area[]): string {
  const contracts = areas.map(({ name, contract }) => `CONTRACT of the area ${name}, how its functions are called:\n${fence(contract)}`).join('\n\n');
  return `These sentences of the list are new or have changed:\n${changed.map(({ name }, index) => `${index}. [${name}]`).join('\n')}\n${contracts === '' ? '' : `\n${contracts}\n`}
1. exclude: is there an ordinary situation in which one of them cannot be kept together with the others, also with two or three of them at once? A general sentence and a more exact one do not exclude each other, nor do a rule and its named exception.
2. open: ${contracts === '' ? 'leave it empty.' : 'for an ordinary, valid input that one of these sentences is about, which value of a result do the sentences not decide, so that two careful builders could give a person different results? What follows from the sentences together is not open.'}
3. calls: ${contracts === '' ? 'leave it empty.' : 'for each of these sentences that a function of the contract can show, 8 calls that would betray a program that breaks it: just before its limit, at it, just after it, and together with other sentences. Every argument is plain JSON, valid by the contract, written out in full.'}
Name only what you are sure of.

Answer with this JSON alone: {"exclude":[{"n":0,"with":["name"],"situation":"one line"}],"open":[{"n":0,"field":"field or value","case":"the input, one line"}],"calls":[{"n":0,"name":"function","args":[…]}]}`;
}
