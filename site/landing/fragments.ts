import { readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { GITHUB } from '../theme/brand.ts';

type Block =
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'quote'; paragraphs: string[] }
  | { kind: 'table'; rows: string[][] }
  | { kind: 'code'; lang: string; code: string };

interface Section {
  heading: string;
  blocks: Block[];
}

const ITEM = /^(?:[-*]|\d+\.) /;

function itemsOf(chunk: string[]): string[] {
  const items: string[] = [];
  for (const row of chunk) {
    const mark = ITEM.exec(row)?.[0];
    if (mark) items.push(row.slice(mark.length).trim());
    else items[items.length - 1] += ` ${row.trim()}`;
  }
  return items;
}

const cellsOf = (row: string): string[] => row.split('|').slice(1, -1).map((cell) => cell.trim());

const paragraphsOf = (chunk: string[]): string[] => chunk.map((row) => row.replace(/^> ?/, '')).join('\n').split(/\n{2,}/).map((text) => text.replace(/\n/g, ' '));

function textBlock(chunk: string[]): Block {
  if (chunk[0]!.startsWith('|')) return { kind: 'table', rows: chunk.filter((row) => !/^[|\s:-]+$/.test(row)).map(cellsOf) };
  if (chunk[0]!.startsWith('>')) return { kind: 'quote', paragraphs: paragraphsOf(chunk) };
  if (ITEM.test(chunk[0]!)) return { kind: 'list', items: itemsOf(chunk) };
  return { kind: 'paragraph', text: chunk.map((row) => row.trim()).join(' ') };
}

function chunkEnd(lines: string[], start: number): number {
  let end = start;
  while (end + 1 < lines.length && lines[end + 1]!.trim() !== '' && !/^(#|```|~~~)/.test(lines[end + 1]!)) end++;
  return end;
}

export function sectionsOf(markdown: string): Section[] {
  const sections: Section[] = [{ heading: '', blocks: [] }];
  const lines = markdown.split('\n');
  const add = (block: Block): void => {
    sections.at(-1)!.blocks.push(block);
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = /^(```|~~~)(\S*)/.exec(line);
    if (fence) {
      const end = lines.findIndex((other, at) => at > i && other.startsWith(fence[1]!));
      add({ kind: 'code', lang: fence[2] || 'text', code: lines.slice(i + 1, end).join('\n') });
      i = end;
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      sections.push({ heading: heading[1]!.trim(), blocks: [] });
      continue;
    }
    if (line.trim() === '') continue;
    const end = chunkEnd(lines, i);
    add(textBlock(lines.slice(i, end + 1)));
    i = end;
  }
  return sections;
}

export const sentencesOf = (paragraph: string): string[] => paragraph.split(/(?<=[.!?]["*]{0,2})\s+(?=[A-Za-z`"'(])/);

interface Wanted {
  file: string;
  heading: string;
  kind: string;
  start: string;
}

export class Fragments {
  readonly root: string;
  private readonly cache = new Map<string, Section[]>();

  constructor(root: string) {
    this.root = root;
  }

  read(file: string): string {
    return readFileSync(join(this.root, file), 'utf8');
  }

  private section(file: string, heading: string): Section {
    if (!this.cache.has(file)) this.cache.set(file, sectionsOf(this.read(file)));
    const found = this.cache.get(file)!.filter((section) => section.heading === heading);
    if (found.length !== 1) throw new Error(`site/landing: ${file} has ${found.length} headings "${heading}", and the landing page pulls from exactly one`);
    return found[0]!;
  }

  // A number would pull the next paragraph, sentence, item or block when one is removed, so these are found by their opening words.
  private one({ file, heading, kind, start }: Wanted, texts: string[]): string {
    const found = texts.filter((text) => text.startsWith(start));
    if (found.length !== 1) throw new Error(`site/landing: ${file} has ${found.length} ${kind}s under "${heading}" that start with "${start}", and the landing page pulls exactly one`);
    return found[0]!;
  }

  paragraph(file: string, heading: string, start: string): string {
    const texts = this.section(file, heading).blocks.flatMap((block) => (block.kind === 'paragraph' ? [block.text] : []));
    return this.one({ file, heading, kind: 'paragraph', start }, texts);
  }

  sentence(file: string, heading: string, start: string): string {
    const texts = this.section(file, heading).blocks.flatMap((block) => (block.kind === 'paragraph' ? sentencesOf(block.text) : []));
    return this.one({ file, heading, kind: 'sentence', start }, texts);
  }

  code(file: string, heading: string, start: string): { lang: string; code: string } {
    const blocks = this.section(file, heading).blocks.flatMap((block) => (block.kind === 'code' ? [block] : []));
    const texts = blocks.map((block) => block.code);
    const code = this.one({ file, heading, kind: 'code block', start }, texts);
    return { lang: blocks.find((block) => block.code === code)!.lang, code };
  }

  items(file: string, heading: string): string[] {
    return this.section(file, heading).blocks.flatMap((block) => (block.kind === 'list' ? block.items : []));
  }

  item(file: string, heading: string, start: string): string {
    return this.one({ file, heading, kind: 'item', start }, this.items(file, heading));
  }

  quote(file: string, heading: string, start: string): string[] {
    const quotes = this.section(file, heading).blocks.flatMap((block) => (block.kind === 'quote' ? [block.paragraphs] : []));
    const first = this.one({ file, heading, kind: 'quote', start }, quotes.map((paragraphs) => paragraphs[0]!));
    return quotes.find((paragraphs) => paragraphs[0] === first)!;
  }

  table(file: string, heading: string): string[][] {
    const tables = this.section(file, heading).blocks.flatMap((block) => (block.kind === 'table' ? [block.rows] : []));
    if (tables.length !== 1) throw new Error(`site/landing: ${file} has ${tables.length} tables under "${heading}", and the landing page pulls exactly one`);
    return tables[0]!;
  }
}

export function isAhead(changelog: string): boolean {
  const start = changelog.indexOf('## Unreleased');
  if (start === -1) return false;
  const rest = changelog.slice(start + '## Unreleased'.length);
  const next = rest.search(/^## /m);
  return (next === -1 ? rest : rest.slice(0, next)).trim() !== '';
}

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function hrefOf(href: string, from: string): string {
  if (/^[a-z]+:/.test(href)) return href;
  const [path, anchor] = href.split('#') as [string, string | undefined];
  const hash = anchor === undefined ? '' : `#${anchor}`;
  const target = path === '' ? from : posix.normalize(posix.join(dirname(from), path));
  return `${GITHUB}/blob/main/${target}${hash}`;
}

export function inline(markdown: string, from = 'README.md'): string {
  return markdown
    .split(/(`[^`]+`)/)
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 1) return `<code>${escape(part.slice(1, -1))}</code>`;
      let out = '';
      let at = 0;
      for (const match of part.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
        out += escape(part.slice(at, match.index));
        out += `<a href="${escape(hrefOf(match[2]!, from))}">${inline(match[1]!, from)}</a>`;
        at = match.index! + match[0].length;
      }
      return out + escape(part.slice(at));
    })
    .join('');
}
