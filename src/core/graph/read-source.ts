import { Stopped } from '../report/fault.ts';
import type { Source } from './sentence.ts';

export function readSource(name: string, text: string): Source {
  const end = text.indexOf('\n\n');
  const head = end === -1 ? '' : text.slice(0, end);
  const read = (key: string): string | undefined => new RegExp(`^${key}:\\s*(\\S.*)$`, 'm').exec(head)?.[1];
  const field = (key: string): string => {
    const found = read(key);
    if (found === undefined) throw new Stopped({ kind: 'source', where: `${name}.md`, why: `it does not begin with ${key}:`, next: 'write Who:, When: and Where:, an empty line, and then the words' });
    return found;
  };
  return { name, who: field('Who'), when: field('When'), where: field('Where'), answers: read('Answers') ?? null, words: text.slice(end + 2).trim() };
}

export function sourceText({ who, when, where, answers, words }: Omit<Source, 'name'>): string {
  return `Who: ${who}\nWhen: ${when}\nWhere: ${where}\n${answers === null ? '' : `Answers: ${answers}\n`}\n${words.trim()}\n`;
}
