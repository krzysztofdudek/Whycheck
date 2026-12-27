import type { Area } from '../graph/areas.ts';
import type { Term } from '../graph/terms.ts';
import { termsText } from './terms-text.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { areaText } from './graph-text.ts';

const CALL = '{"name":"function","args":[…]}';

export function worldPrompt(area: Area): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nWrite one JavaScript ES module: export function world(random), where random() gives a number from 0 to 1. It returns a list of 1 to 3 calls ${CALL}, valid by the contract, that make a dense and odd situation where several sentences meet: few different values so that they repeat, amounts and times on the limits and just beside them, long and short, empty and full lists, any order. Arguments are plain JSON. No imports, no clock, no Math.random. Answer with the whole module in one code block.`;
}

export function spoilPrompt(area: Area, code: string, names: readonly string[]): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nThis program is right:\n${fence(code)}\n\nFor each of these sentences: ${names.map((name) => `[${name}]`).join(', ')}\ngive one small edit that breaks just this sentence, of the kind that slips through a review: a limit on the other side, a forgotten case, an order turned round. Give also a call whose result the edit changes.\n\nAnswer with this JSON array alone: [{"of":"name of the sentence","find":"text of the program, copied exactly, that stands in it once","replace":"…","name":"function","args":[…]}]`;
}

export function changedPrompt(contract: string, before: string, after: string): string {
  return `${FENCE_RULE}\n\nCONTRACT:\n${fence(contract)}\n\nSomebody changed the code, and you do not know why.\n\nBEFORE:\n${fence(before)}\n\nAFTER:\n${fence(after)}\n\nFind calls, valid by the contract, that give another result after than before. Another way of writing that gives the same result does not count. Give 0 to 8 calls, the surest first, with plain JSON arguments written out in full.\n\nAnswer with this JSON array alone: [${CALL}], and [] when nothing changed.`;
}

export function keptPrompt(path: string, code: string, sentences: readonly string[], terms: readonly Term[]): string {
  return `${FENCE_RULE}\n\n${termsText(terms, sentences)}SENTENCES about how the product works:\n${sentences.map((one, index) => `${index}. ${one}`).join('\n')}\n\nThe file ${path}, which has to keep them, perhaps together with other files:\n${fence(code)}\n\nDoes this code break one of the sentences? Look above all at what a single run does not show: two people or two runs at once, a missing lock, the order of writes, a stop in the middle, a failure on the way, time. A part that another file may do is not broken here. Leave out what ordinary use never meets, such as two starts within the same instant, a full disk or somebody working against themselves, unless a sentence speaks of just that. Name only what you are sure of, each with a concrete situation.\n\nAnswer with this JSON array alone: [{"n":0,"situation":"what happens, one line","line":"one line of the code, copied exactly"}], and [] when nothing is broken.`;
}

export function geniePrompt(area: Area, code: string, angle: string): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nA program that keeps all the sentences:\n${fence(code)}\n\nYou are a malicious genie. Give 6 edits of this program after which EVERY sentence, read word for word, is still kept, and yet in a real and ordinary situation an ordinary person gets something else. ${angle}\n\nAnswer with this JSON array alone: [{"what":"who gets what else, and when","find":"text of the program, copied exactly, that stands in it once","replace":"…","name":"function","args":[…]}]`;
}

export const ANGLES = ['Look where the sentences are silent.', 'Look for sentences that can be understood in two ways.', 'Look where two sentences meet, at ties, at order, and at odd but valid data.'] as const;

export function settledPrompt(area: Area, cases: readonly { what: string; call: string; one: string; other: string }[]): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nTwo programs give different results:\n${cases.map(({ what, call, one, other }, index) => `${index}. ${what}\n   call ${call}\n   X: ${one}\n   Y: ${other}`).join('\n')}\n\nFor each: do the sentences decide which result is right? And could an ordinary person meet this in an ordinary situation, and mind?\n\nAnswer with this JSON array alone: [{"n":0,"decided":true,"ordinary":true}]`;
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
