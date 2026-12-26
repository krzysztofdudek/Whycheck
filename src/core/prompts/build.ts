import type { Area } from '../graph/areas.ts';
import { jsonIn } from './answer.ts';
import { FENCE_RULE, fence } from './fence.ts';
import { areaText } from './graph-text.ts';

export function buildPrompt(area: Area): string {
  return `${areaText(area)}\n\n${FENCE_RULE}\n\nWrite one JavaScript ES module that exports the functions of the contract and does what the sentences say. Pure functions, no imports, no input or output. Answer with the whole module in one code block.`;
}

// A proven program of the area as it was, to be changed only where the sentences changed.
export function editPrompt(before: Area, after: Area, code: string): string {
  const was = new Map(before.own.map(({ name, text }) => [name, text]));
  const now = new Map(after.own.map(({ name, text }) => [name, text]));
  const changed = [...new Set([...was.keys(), ...now.keys()])].filter((name) => was.get(name) !== now.get(name));
  const list = changed.map((name) => `[${name}]\nwas: ${was.get(name) ?? '(nothing)'}\nis:  ${now.get(name) ?? '(taken away)'}`).join('\n\n');
  return `${areaText(after)}\n\n${FENCE_RULE}\n\nThis program does what the sentences said before a change:\n${fence(code)}\n\nWhat changed:\n${list}\n\nChange the program so that it does what the sentences say now, and touch nothing else. Answer with this JSON array alone: [{"find":"text of the program, copied exactly, that stands in it once","replace":"what comes in its place"}]`;
}

// Null when an edit does not fit the program.
export function applyEdits(code: string, answer: string): string | null {
  const edits = jsonIn(answer, '[');
  if (!Array.isArray(edits)) return null;
  return (edits as { find?: unknown; replace?: unknown }[]).reduce<string | null>((text, { find, replace }) => {
    if (text === null || typeof find !== 'string' || typeof replace !== 'string' || text.split(find).length !== 2) return null;
    return text.split(find).join(replace);
  }, code);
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
}

export function insidePrompt({ path, code, near, others, contracts }: Inside): string {
  return `${FENCE_RULE}\n\nWHAT WAS AGREED, the only truth about what the product does. What stands after "decided:" was agreed too.\n${near.join('\n')}\n${others.length === 0 ? '' : `\nAgreed for other parts of the product:\n${others.join('\n')}\n`}${contracts.map((one) => `\nCONTRACT:\n${fence(one)}\n`).join('')}\nThe file ${path}:\n${fence(code)}

No code may do anything that no sentence asks for, also when no result shows it. Find what this code does beyond the sentences: pieces whose removal would leave every sentence kept. Examples are a cache, a retry, a silent default, a limit or a switch nobody asked for. How the code is divided, its names, its types, its style doing independent work at once, and what any program needs in order to run at all are form: do not name them. A sentence is kept by several files together, so the part of it that this file does is asked for. A call of another part of the program is no finding, its own file is read too. Leave out what you are not sure of.

Answer with this JSON array alone: [{"what":"what the code does beyond the sentences, one line","line":"one line of that piece, copied exactly"}], and [] when there is nothing.`;
}

export function confirmPrompt(asked: string, finding: string): string {
  return `${asked}\n\nAnother reader answered with this finding:\n${fence(finding)}\n\nIs it right: would removing that piece leave every sentence kept, and is it behaviour and not form? Answer with one word, yes or no.`;
}
