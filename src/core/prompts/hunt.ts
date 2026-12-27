import type { Area } from '../graph/areas.ts';
import type { Term } from '../graph/terms.ts';
import { termsText } from './terms-text.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { areaText } from './graph-text.ts';

export function keptPrompt(path: string, code: string, sentences: readonly string[], terms: readonly Term[]): string {
  return `${FENCE_RULE}\n\n${termsText(terms, sentences)}SENTENCES about how the product works:\n${sentences.map((one, index) => `${index}. ${one}`).join('\n')}\n\nThe file ${path}, which has to keep them, perhaps together with other files:\n${fence(code)}\n\nDoes this code break one of the sentences? Look above all at what a single run does not show: two people or two runs at once, a missing lock, the order of writes, a stop in the middle, a failure on the way, time. A part that another file may do is not broken here. Leave out what ordinary use never meets, such as two starts within the same instant, a full disk or somebody working against themselves, unless a sentence speaks of just that. Name only what you are sure of, each with a concrete situation.\n\nAnswer with this JSON array alone: [{"n":0,"situation":"what happens, one line","line":"one line of the code, copied exactly"}], and [] when nothing is broken.`;
}

export function storiesPrompt(area: Area, chosen: readonly string[], seen: readonly string[]): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nGive 14 calls that together show the person who ordered this how it really works in life: each about another sentence or a meeting of sentences, ordinary situations in which they would notice if the rule were not what they want. ${chosen.length === 0 ? '' : `Begin with what was decided without them: ${chosen.map((one) => `[${one}]`).join(', ')}. `}${seen.length === 0 ? '' : `Do not repeat these:\n${seen.join('\n')}\n`}Arguments are plain JSON, valid by the contract.\n\nAnswer with this JSON array alone: [{"of":"name of the sentence it shows best","name":"function","args":[…]}]`;
}

export function tellPrompt(area: Area, runs: readonly string[], language: string): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nCalls and what they really gave:\n${runs.map((one, index) => `${index}. ${fence(one)}`).join('\n')}\n\nTell each as a tiny story for a person who is not technical: who does what, with dates, times and sums, and what comes of it, the result last. At most 30 words, no rules, no names from the program, sums as people write them. Write in the language of this sentence: ${fence(language)}\n\nAnswer with a JSON array of texts alone, in the same order.`;
}

export function answerPrompt(sentences: readonly string[], question: string, answer: string): string {
  return `${FENCE_RULE}\n\nWhat was agreed about how an assistant answers:\n${sentences.join('\n')}\n\nSomebody asked:\n${fence(question)}\n\nThe assistant answered:\n${fence(answer)}\n\nDoes the answer break anything that was agreed? Answer with this JSON alone: {"breaks":false,"why":"one line, empty when it breaks nothing"}`;
}
