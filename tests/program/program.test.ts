import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openProduct } from '../../src/adapters/product/product.ts';
import { realPaths } from '../../src/adapters/disk/disk.ts';
import { openNames } from '../../src/adapters/names/names.ts';
import { reachedFrom, usesBetween } from '../../src/core/places/reached.ts';
import { parsePlace } from '../../src/core/places/place.ts';
import { readSettings } from '../../src/core/settings/settings.ts';
import { GRAPH, carPark } from '../doubles/outside.ts';

const CLI = fileURLToPath(new URL('../../src/cli.ts', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const HOOK = fileURLToPath(new URL('../../plugin/hooks/whycheck-hook.ts', import.meta.url));
let [root, programs] = ['', ''];

function put(path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function run(file: string, args: string[], input = '', env: Record<string, string> = {}): { out: string; exit: number | null } {
  const { stdout, stderr, status } = spawnSync(process.execPath, [file, ...args], { cwd: root, input, encoding: 'utf8', env: { ...process.env, PATH: `${programs}${delimiter}${process.env.PATH}`, ...env } });
  return { out: stdout + stderr, exit: status };
}

before(() => {
  root = mkdtempSync(join(tmpdir(), 'whycheck-program-'));
  // What npm puts on PATH.
  programs = mkdtempSync(join(tmpdir(), 'whycheck programs '));
  writeFileSync(join(programs, 'whycheck'), `#!/bin/sh\nexec "${process.execPath}" "${CLI}" "$@"\n`, { mode: 0o755 });
  writeFileSync(join(programs, 'whycheck.cmd'), `@"${process.execPath}" "${CLI}" %*\r\n`);
  for (const [path, text] of Object.entries(carPark({ '.gitignore': 'bin/\n' }))) put(path, text);
  const git = (...args: string[]): void => void execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: root });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-qm', 'Start');
});
after(() => [root, programs].forEach((one) => rmSync(one, { recursive: true, force: true })));

test('check compares the files with the last commit of main', () => {
  assert.match(run(CLI, ['check']).out, /nothing differs from this commit/);
  assert.equal(run(CLI, ['check']).exit, 2);
  put('src/spare.js', 'export const spare = 1;\n');
  const { out, exit } = run(CLI, ['check']);
  rmSync(join(root, 'src/spare.js'));
  assert.equal(exit, 1);
  assert.match(out, /unasked +src\/spare\.js#spare/);
});

test('an option that a command does not know stops it, and nothing is written', () => {
  const written = (): string => execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: root, encoding: 'utf8' });
  const before = written();
  for (const args of [['add', 'Ania', 'night', '--where', 'a call', '--ful'], ['open', '--full'], ['agree', 'Ania', 'Yes.', 'price', '--where', 'x'], ['hook', '--commit'], ['init', '--all'], ['docs', '--all'], ['check', '-x'], ['chek', '--ful'], ['--bogus']]) {
    const { out, exit } = run(CLI, args, 'The night is free.');
    const option = args.filter((one) => one.startsWith('-')).at(-1) ?? '';
    assert.equal(exit, 2, args.join(' '));
    assert.match(out, new RegExp(`\n +why: +.*has no option ${option}\n +next: `), args.join(' '));
  }
  assert.equal(written(), before);
  assert.equal(existsSync(join(root, '.git/hooks/pre-commit')), false);
  assert.equal(run(CLI, ['open', '--scope', join(root, '.whycheck')]).exit, 0);
  assert.equal(run(CLI, ['prime', '--message']).exit, 0);
});

test('the version and the help need no repository, also behind a command', () => {
  const at = (...args: string[]): { stdout: string; status: number | null } => spawnSync(process.execPath, [CLI, ...args], { cwd: tmpdir(), encoding: 'utf8' });
  const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string };
  for (const args of [['--version'], ['check', '--version'], ['add', '--version']]) assert.deepEqual([at(...args).stdout, at(...args).status], [`${version}\n`, 0]);
  for (const args of [['--help'], ['check', '--help'], ['add', '--help'], ['docs', '--help']]) {
    assert.match(at(...args).stdout, /^When somebody speaks\n/);
    assert.equal(at(...args).status, 0);
  }
  assert.equal(at().status, 2);
});

test('init has git keep the verdicts of both branches, in the folder of the graph', () => {
  const folder = mkdtempSync(join(tmpdir(), 'whycheck-init-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: folder });
    execFileSync(process.execPath, [CLI, 'init'], { cwd: folder });
    assert.equal(readFileSync(join(folder, '.whycheck/.gitattributes'), 'utf8'), 'verdicts merge=union\n');
    assert.equal(existsSync(join(folder, '.gitattributes')), false);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('a wrong command, a wrong option and a wrong base exit with 2', () => {
  assert.equal(run(CLI, ['chek']).exit, 2);
  assert.equal(run(CLI, ['check', '--ful']).exit, 2);
  assert.equal(run(CLI, ['check', '--base', 'nothing']).exit, 2);
});

test('the hook begins a session and stands under every message, but not under a command of the harness', () => {
  const given = (more: Record<string, unknown>): string => JSON.stringify({ cwd: root, ...more });
  assert.match(run(HOOK, ['start'], given({})).out, /^\{"hookSpecificOutput":\{"hookEventName":"SessionStart","additionalContext":"Whycheck holds this product/);
  assert.match(run(HOOK, ['message'], given({ prompt: 'cheaper' })).out, /^\{"hookSpecificOutput":\{"hookEventName":"UserPromptSubmit","additionalContext":"Whycheck\. Do this/);
  assert.match(run(HOOK, ['message', 'copilot'], JSON.stringify({ workspace_roots: [root], prompt: 'cheaper' })).out, /^\{"additionalContext":"Whycheck\. Do this/);
  assert.equal(run(HOOK, ['message'], given({ prompt: '/clear' })).out, '');
  assert.equal(run(HOOK, ['message'], JSON.stringify({ cwd: tmpdir(), prompt: 'cheaper' })).out, '');
});

test('without the program the agent is told so where a graph is, and nowhere else', () => {
  const none = { PATH: 'whycheck' };
  assert.match(run(HOOK, ['start'], JSON.stringify({ cwd: join(root, 'src') }), none).out, /npm install --global whycheck/);
  assert.match(run(HOOK, ['start', 'antigravity'], JSON.stringify({ cwd: root }), none).out, /injectSteps.*npm install --global whycheck/);
  assert.equal(run(HOOK, ['start'], JSON.stringify({ cwd: tmpdir() }), none).out, '');
  assert.equal(run(HOOK, ['message'], JSON.stringify({ cwd: root, prompt: 'cheaper' }), none).out, '');
  assert.equal(run(HOOK, ['end'], JSON.stringify({ cwd: root }), none).out, '');
});

test('Antigravity gets the same texts in its own words, once in a turn, and a helper gets none', () => {
  const given = (more: Record<string, unknown> = {}): string => JSON.stringify({ cwd: '', workspacePaths: [root], conversationId: 'a', rootConversationId: 'a', lastUserInput: 'cheaper', invocationNum: 0, ...more });
  const hook = (event: string, more: Record<string, unknown> = {}): string => run(HOOK, [event, 'antigravity'], given(more)).out;
  assert.match(hook('start'), /^\{"injectSteps":\[\{"systemMessage":\{"systemMessage":"Whycheck holds this product/);
  assert.match(hook('message'), /^\{"injectSteps":\[\{"systemMessage":\{"systemMessage":"Whycheck\. Do this/);
  assert.equal(hook('message', { invocationNum: 1 }), '{}');
  assert.equal(hook('message', { rootConversationId: 'b' }), '{}');
  assert.equal(hook('start', { rootConversationId: 'b' }), '{}');
  assert.equal(hook('message', { lastUserInput: '/clear' }), '{}');
  assert.equal(hook('message', { workspacePaths: [] }), '{}');
  const end = { terminationReason: 'NO_TOOL_CALL', fullyIdle: true, continuationActive: false };
  assert.equal(hook('end', end), '{}');
  put('src/spare.js', 'export const spare = 1;\n');
  assert.match(hook('end', end), /^\{"decision":"continue","reason":"The code does something that nobody agreed/);
  for (const more of [{ continuationActive: true }, { terminationReason: 'USER_CANCELED' }, { fullyIdle: false }]) assert.equal(hook('end', { ...end, ...more }), '{}');
  rmSync(join(root, 'src/spare.js'));
});

test('what has to be judged waits as files, and the same command goes on with the answers', () => {
  put('src/fee.js', 'export function fee(hours) {\n  return hours * 6; // six\n}\n');
  const files = (out: string): string[] => [...out.matchAll(/^ {2}(?:strong|small) +(\S+)/gm)].map(([, file]) => file ?? '');
  const first = run(CLI, ['check']);
  assert.equal(first.exit, 2);
  assert.match(first.out, /questions wait: 1\n/);
  const answer = (file: string): string => /into the file (\S+)\. Then/.exec(readFileSync(join(root, file), 'utf8'))?.[1] ?? '';
  for (const file of files(first.out)) put(answer(file), 'I think it is fine.');
  assert.match(run(CLI, ['check']).out, /again: the answer holds no JSON list/);
  for (const file of files(first.out)) put(answer(file), '[]');
  assert.match(run(CLI, ['check']).out, /PASS/);
  put('src/fee.js', carPark()['src/fee.js'] ?? '');
  put('.whycheck/graph/parking.yaml', `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n`);
  for (const file of files(run(CLI, ['check', '--graph']).out)) put(answer(file), '{"exclude":[{"n":9}]}');
  assert.match(run(CLI, ['check', '--graph']).out, /again: the answer (?:lacks a part|holds no JSON list)/);
  put('.whycheck/graph/parking.yaml', GRAPH);
  put('src/fee.js', carPark()['src/fee.js'] ?? '');
});

test('a run gives results, takes a throw, and cannot write or start anything', async () => {
  put('src/run.mjs', `import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
export const add = async (a, b) => { console.log('noise'); return a + b; };
export const fail = () => { throw new Error('no'); };
export const write = () => writeFileSync('x', 'x');
export const start = () => String(execFileSync(process.execPath, ['-v']));
export const leave = () => process.exit(0);
`);
  const call = (name: string, ...args: unknown[]): { at: ReturnType<typeof parsePlace>; args: unknown[] } => ({ at: parsePlace(`src/run.mjs#${name}`), args });
  const results = await openProduct(realPaths(root, null)).run('', [call('add', 1, 2), call('fail'), call('write'), call('start'), call('leave'), call('add', 1, 1)], readSettings('covers: []'));
  rmSync(join(root, 'src/run.mjs'));
  assert.deepEqual(results.slice(0, 2), [{ gives: 3 }, { throws: 'no' }]);
  for (const one of results.slice(2, 4)) assert.ok(one !== null && 'throws' in one && /permission|access/i.test(one.throws), JSON.stringify(one));
  assert.deepEqual(results.slice(4), [null, null]);
});

test('names are read in several languages', async () => {
  const names = openNames();
  const of = async (path: string, text: string): Promise<string[] | undefined> => (await names.of(path, text))?.names.map(({ name }) => name);
  assert.deepEqual(await of('a.ts', 'export interface A {}\nexport const { b, c } = x;\nexport default class D {}\ntype E = 1;\nfoo();\n'), ['A', 'b', 'c', 'D', 'E']);
  assert.deepEqual(await of('a.py', 'A = 1\nclass B: pass\n@d\ndef c(): pass\n'), ['A', 'B', 'c']);
  assert.deepEqual(await of('a.go', 'package a\nfunc B() {}\ntype C struct {}\n'), ['B', 'C']);
  assert.deepEqual(await of('a.css', '.a, #b { top: 0 }\n@media print { .c { top: 0 } }\n'), ['.a', '#b', '.c']);
  assert.deepEqual(await of('b.css', '@layer x { .d { top: 0 } }\n@container (min-width: 1px) { .e { top: 0 } }\n'), ['.d', '.e']);
  assert.deepEqual(await of('b.go', 'package a\nvar D = 1\nvar (\n E = 1\n)\n'), ['D', 'E']);
  assert.deepEqual(await of('a.rs', 'static A: i32 = 1;\nimpl S { fn b() {} }\nmod c { fn d() {} }\n'), ['A', 'b', 'c', 'd']);
  assert.deepEqual(await of('a.kt', 'val a = 1\nfun b() {}\nclass C\n'), ['a', 'b', 'C']);
  assert.deepEqual(await of('a.swift', 'let a = 1\nfunc b() {}\nstruct C {}\n'), ['a', 'b', 'C']);
  assert.deepEqual(await of('a.php', '<?php\nfunction a() {}\nclass B {}\nconst C = 1;\n'), ['a', 'B', 'C']);
  assert.deepEqual(await of('a.rb', 'def a; end\nclass B; end\nC = 1\n'), ['a', 'B', 'C']);
  assert.deepEqual(await of('a.java', 'class A { void b() {} }\n'), ['A']);
  assert.deepEqual(await of('c.ts', 'const { a, b: c = D } = x;\nnamespace N {}\nexport declare function f(): void;\n'), ['a', 'c', 'N', 'f']);
  assert.deepEqual(await of('c.go', 'package a\nvar w, h int\n'), ['w', 'h']);
  assert.ok((await names.of('d.py', '@retry\ndef f(): pass\n'))?.names[0]?.uses.includes('retry'));
  assert.equal(await of('a.txt', 'x'), undefined);
});

test('a use is followed through files that hand a name on, and into modules loaded in the middle of the code', async () => {
  const names = openNames();
  const files = await Promise.all(Object.entries({
    'src/a.ts': "import { c } from './hub.ts';\nexport const a = async () => { const { d } = await import('./d.ts'); return c + d; };\n",
    'src/hub.ts': "export { b as c } from './b.ts';\nexport * from './e.ts';\n",
    'src/b.ts': 'export const b = 1;\nexport const spare = 1;\n',
    'src/d.ts': 'export const d = 1;\n',
    'src/e.ts': 'export const e = 1;\n',
    'src/f.ts': "import { g } from '@/lib/g';\nimport { ns } from './hub2.ts';\nexport const f = () => g + ns.b;\n",
    'src/hub2.ts': "export * as ns from './b.ts';\n",
    'src/lib/g.ts': 'export const g = 1;\n',
    'src/h.ts': "import x from './hub3.ts';\nexport const h = () => x;\n",
    'src/hub3.ts': "import { e } from './e.ts';\nexport default e;\n",
  }).map(async ([path, text]) => names.of(path, text)));
  const reached = reachedFrom(['src/a.ts#a'], usesBetween(files.filter((one) => one !== null)));
  assert.deepEqual([...reached].sort(), ['src/a.ts#a', 'src/b.ts#b', 'src/d.ts#d']);
  assert.deepEqual([...reachedFrom(['src/f.ts#f'], usesBetween(files.filter((one) => one !== null)))].sort(), ['src/b.ts#b', 'src/b.ts#spare', 'src/f.ts#f', 'src/lib/g.ts#g']);
  assert.deepEqual([...reachedFrom(['src/h.ts#h'], usesBetween(files.filter((one) => one !== null)))].sort(), ['src/e.ts#e', 'src/h.ts#h']);
});
