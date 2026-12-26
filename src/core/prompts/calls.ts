import { jsonIn, word } from './answer.ts';

export interface AskedCall {
  of: string;
  name: string;
  args: readonly unknown[];
}

export interface AskedEdit extends AskedCall {
  what: string;
  find: string;
  replace: string;
}

// The prompts write names of sentences in brackets, and an answer may keep them.
function bare(name: string): string {
  return name.replace(/^\[(.*)\]$/, '$1');
}

// Null when the answer is no list. A call without arguments that can be read is left out.
export function callsIn(answer: string | null): AskedCall[] | null {
  const read = jsonIn(answer ?? '', '[');
  if (!Array.isArray(read)) return null;
  return (read as Record<string, unknown>[]).flatMap((one) => (Array.isArray(one?.args) ? [{ of: bare(word(one.of)), name: word(one.name), args: one.args as unknown[] }] : []));
}

export function editsIn(answer: string | null): AskedEdit[] | null {
  const read = jsonIn(answer ?? '', '[');
  if (!Array.isArray(read)) return null;
  return (read as Record<string, unknown>[]).flatMap((one) => (Array.isArray(one?.args) ? [{ of: bare(word(one.of)), name: word(one.name), args: one.args as unknown[], what: word(one.what), find: word(one.find), replace: word(one.replace) }] : []));
}

// The program after an edit, or null when the text to replace does not stand in it exactly once.
export function edited(code: string, { find, replace }: AskedEdit): string | null {
  return find === '' || code.split(find).length !== 2 ? null : code.split(find).join(replace);
}
