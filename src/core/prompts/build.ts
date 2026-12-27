import type { Area } from '../graph/areas.ts';
import type { Term } from '../graph/terms.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { termsText } from './terms-text.ts';
import { areaText } from './graph-text.ts';

export function buildPrompt(area: Area): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nWrite one JavaScript ES module that exports the functions of the contract and does what the sentences say. Pure functions, no imports, no input or output. Answer with the whole module in one code block.`;
}

export function inputsPrompt(area: Area, names: readonly string[]): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nFor each of these sentences: ${names.map((name) => `[${name}]`).join(', ')}\ngive 8 calls that would betray a program that breaks it: just before its limit, at it, just after it, and together with other sentences. Every argument is plain JSON, valid by the contract, written out in full.\n\nAnswer with this JSON array alone: [{"of":"name of the sentence","name":"function","args":[…]}]`;
}

export interface Inside {
  path: string;
  code: string;
  near: readonly string[];
  others: readonly string[];
  contracts: readonly string[];
  terms: readonly Term[];
}

export function insidePrompt({ path, code, near, others, contracts, terms }: Inside): string {
  return `${FENCE_RULE}\n\n${termsText(terms, near)}WHAT WAS AGREED, the only truth about what the product does. What stands after "decided:" was agreed too.\n${near.join('\n')}\n${others.length === 0 ? '' : `\nAgreed for other parts of the product:\n${others.join('\n')}\n`}${contracts.map((one) => `\nCONTRACT:\n${fence(one)}\n`).join('')}\nThe file ${path}:\n${fence(code)}

No code may do anything that no sentence asks for, also when no result shows it. Find what this code does beyond the sentences: pieces whose removal would leave every sentence kept. Examples are a cache, a retry, a silent default, a limit or a switch nobody asked for. How the code is divided, its names, its types, its style doing independent work at once, and what any program needs in order to run at all are form: do not name them. A sentence is kept by several files together, so the part of it that this file does is asked for. A call of another part of the program is no finding, its own file is read too. Leave out what you are not sure of.

Answer with this JSON array alone: [{"what":"what the code does beyond the sentences, one line","line":"one line of that piece, copied exactly"}], and [] when there is nothing.`;
}

export function confirmPrompt(asked: string, finding: string): string {
  return `${asked}\n\nAnother reader answered with this finding:\n${fence(finding)}\n\nIs it right: would removing that piece leave every sentence kept, and is it behaviour and not form? Answer with one word, yes or no.`;
}
