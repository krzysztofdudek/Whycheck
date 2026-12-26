import { Stopped } from '../report/fault.ts';
import type { Source } from './sentence.ts';

export function readSource(name: string, text: string): Source {
  const end = text.indexOf('\n\n');
  const head = end === -1 ? '' : text.slice(0, end);
  const field = (key: string): string => {
    const found = new RegExp(`^${key}:\\s*(\\S.*)$`, 'm').exec(head)?.[1];
    if (found === undefined) throw new Stopped({ kind: 'source', where: `${name}.md`, why: `it does not begin with ${key}:`, next: 'write Who:, When: and Where:, an empty line, and then the words' });
    return found;
  };
  return { name, who: field('Who'), when: field('When'), where: field('Where'), words: text.slice(end + 2).trim() };
}

export function sourceText(who: string, when: string, where: string, words: string): string {
  return `Who: ${who}\nWhen: ${when}\nWhere: ${where}\n\n${words.trim()}\n`;
}
