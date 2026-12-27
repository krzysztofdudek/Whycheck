import { counted } from '../text/words.ts';
import { columns } from './fault.ts';

export interface Topic {
  id: string;
  title: string;
  section: string;
}

export function topicList(topics: readonly Topic[]): string {
  const sections = [...Map.groupBy(topics, ({ section }) => section)].map(([section, own]) => `\n${section}\n${columns(own.map(({ id, title }) => [id, title]))}\n`);
  return `whycheck docs: ${counted(topics.length, 'topic')}; whycheck docs <topic> prints one\n${sections.join('')}`;
}

const CODE_OR_LINK = /(`+)[^`][\s\S]*?\1|\[([^\]]+)\]\(([a-z0-9-]+)\.md(?:#[^)\s]*)?\)/g;

// A terminal follows no link, so a link to another page names the command that prints it. Nothing else of a page is changed.
export function forTerminal(page: string, topics: readonly Topic[]): string {
  const link = (found: string, code: string | undefined, label: string, id: string): string => (code === undefined && topics.some((one) => one.id === id) ? `${label} (whycheck docs ${id})` : found);
  return page.split(/^(```[\s\S]*?^```)$/m).map((part) => (part.startsWith('```') ? part : part.replace(CODE_OR_LINK, link))).join('');
}

// Claude Code hands an agent 30,000 characters of an output, and of a longer one only the beginning.
export const MOST_PRINTED = 30_000;
const WHOLE = 'The older releases are not printed here. The whole changelog is in `docs/changelog.md` of the installed package, and at https://github.com/krzysztofdudek/Whycheck/blob/main/CHANGELOG.md.';

export function fitChangelog(page: string, most = MOST_PRINTED): string {
  const releases = page.split(/\n(?=## )/);
  if (page.length <= most || releases.length < 3) return page;
  const last = /\nNext: .*\n$/.exec(page)?.[0] ?? '';
  const newest = (count: number): string => `${releases.slice(0, count + 1).join('\n').trimEnd()}\n\n${WHOLE}\n${last}`;
  const fits = releases.map((_, count) => count).slice(1, -1).filter((count) => newest(count).length <= most);
  return newest(fits.at(-1) ?? 1);
}
