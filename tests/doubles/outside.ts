import { openNames } from '../../src/adapters/names/names.ts';
import type { Result } from '../../src/core/examples/example.ts';
import type { Outside } from '../../src/ports/outside.ts';
import type { Question, Waiting } from '../../src/ports/models.ts';

export type Tree = Record<string, string>;
export type Functions = Record<string, (...args: never[]) => unknown>;

export interface World {
  now: Tree;
  before?: Tree;
  // What a function of a file gives: by "file#name" now, by "base/file#name" at the base, and by "build#name" in every build.
  functions?: Functions;
  answer?: (question: Question) => string | null;
  sieve?: (name: string) => number;
  unstaged?: string[];
}

const names = openNames();

export function outside({ now, before, functions = {}, answer = () => null, sieve, unstaged = [] }: World): Outside & { asked: Question[]; tree: Tree } {
  const tree: Tree = { ...now, ...Object.fromEntries(Object.entries(before ?? {}).map(([path, text]) => [`base/${path}`, text])) };
  const asked: Question[] = [];
  const waiting: Waiting[] = [];
  const run = (key: string, args: readonly unknown[]): Result | null => {
    const found = functions[key];
    if (found === undefined) return null;
    try {
      return { gives: found(...(args as never[])) };
    } catch (error) {
      return { throws: String(error) };
    }
  };
  return {
    asked,
    tree,
    files: {
      read: (path) => tree[path] ?? null,
      list: (folder) => Object.keys(tree).filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1)).filter((path) => !path.includes('/')),
      write: (path, text) => { tree[path] = text; },
    },
    git: {
      base: async () => (before === undefined ? null : 'c0'),
      changed: async () => [...new Set([...Object.keys(now), ...Object.keys(before ?? {})])].filter((path) => now[path] !== before?.[path]),
      tracked: async () => Object.keys(now),
      listAt: async () => Object.keys(before ?? {}),
      copyOf: async () => 'base',
      diff: async (base, paths) => new Map(paths.map((path) => [path, (now[path] ?? '').split('\n').map((line) => `${base === null || !(before?.[path] ?? '').split('\n').includes(line) ? '+' : ' '}${line}`).join('\n')])),
      unstaged: async () => unstaged,
      lastTag: async () => null,
      commitHook: async () => ({ path: '.git/hooks/pre-commit', text: tree.hook ?? null }),
      setCommitHook: async (text) => { tree.hook = text; },
    },
    models: {
      ask: async (question) => {
        asked.push(question);
        const said = answer(question);
        if (said === null) waiting.push({ who: question.who, file: `${waiting.length}.md`, wrong: null, later: question.later === true });
        return said;
      },
      waiting: () => waiting,
      waits: () => waiting.some(({ later }) => !later),
    },
    product: {
      run: async (root, calls) => calls.map(({ at, args }) => run(at.file.startsWith('.whycheck/.local/') ? `build#${at.name}` : `${root === '' ? '' : `${root}/`}${at.file}#${at.name}`, args)),
    },
    names,
    sieve: { ask: async (_, __, questions) => (sieve === undefined ? null : Object.fromEntries(Object.keys(questions).map((name) => [name, sieve(name)]))) },
    graphGit: null,
    clock: { today: () => '2026-12-26' },
  };
}

export const SOURCE = 'Who: Director\nWhen: 2026-10-05\nWhere: a letter\n\nThe first hour costs 6 zł.\n';
export const GRAPH = `price:
  text: The first hour costs 6.00 zł.
  from:
    - { source: letter, quote: The first hour costs 6 zł. }
  at: src/fee.js#fee
`;

export function carPark(change: Tree = {}): Tree {
  return {
    '.whycheck/config.yaml': 'covers: ["src/**"]\n',
    '.whycheck/sources/letter.md': SOURCE,
    '.whycheck/graph/parking.yaml': GRAPH,
    'src/fee.js': 'export function fee(hours) {\n  return hours * 6;\n}\n',
    ...change,
  };
}
