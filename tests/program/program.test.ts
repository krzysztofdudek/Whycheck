import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openProduct } from '../../src/adapters/product/product.ts';
import { realPaths } from '../../src/adapters/disk/disk.ts';
import { openNames } from '../../src/adapters/names/names.ts';
import { parsePlace } from '../../src/core/places/place.ts';
import { readSettings } from '../../src/core/settings/settings.ts';
import { carPark } from '../doubles/outside.ts';

const CLI = fileURLToPath(new URL('../../src/cli.ts', import.meta.url));
const HOOK = fileURLToPath(new URL('../../plugin/hooks/whycheck-hook.ts', import.meta.url));
let root = '';

function put(path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

// A program named claude, which gives a fixed answer in place of the real one.
function run(file: string, args: string[], input = '', env: Record<string, string> = {}): { out: string; exit: number | null } {
  const path = `${join(root, 'bin')}${delimiter}${process.env.PATH}`;
  const { stdout, stderr, status } = spawnSync(process.execPath, [file, ...args], { cwd: root, input, encoding: 'utf8', env: { ...process.env, PATH: path, ...env } });
  return { out: stdout + stderr, exit: status };
}

before(() => {
  root = mkdtempSync(join(tmpdir(), 'whycheck-program-'));
  for (const [path, text] of Object.entries(carPark({ '.gitignore': 'bin/\n' }))) put(path, text);
  put('bin/claude', '#!/bin/sh\ncat > /dev/null\necho \'{"result":"[]","is_error":false}\'\n');
  chmodSync(join(root, 'bin/claude'), 0o755);
  const git = (...args: string[]): void => void execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: root });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-qm', 'Start');
});
after(() => rmSync(root, { recursive: true, force: true }));

test('check compares the files with the last commit of main', () => {
  assert.match(run(CLI, ['check']).out, /PASS +0 sentences/);
  put('src/spare.js', 'export const spare = 1;\n');
  const { out, exit } = run(CLI, ['check']);
  rmSync(join(root, 'src/spare.js'));
  assert.equal(exit, 1);
  assert.match(out, /unasked +src\/spare\.js#spare/);
});

test('a wrong command, a wrong option and a wrong base exit with 2', () => {
  assert.equal(run(CLI, ['chek']).exit, 2);
  assert.equal(run(CLI, ['check', '--ful']).exit, 2);
  assert.equal(run(CLI, ['check', '--base', 'nothing']).exit, 2);
});

test('the hook primes a session, and is silent inside a question of Whycheck', () => {
  assert.match(run(HOOK, ['start'], JSON.stringify({ cwd: root })).out, /^Whycheck holds this product/);
  assert.equal(run(HOOK, ['message'], JSON.stringify({ cwd: root, prompt: 'cheaper' }), { WHYCHECK_INSIDE: '1' }).out, '');
  assert.equal(run(HOOK, ['message'], JSON.stringify({ cwd: tmpdir(), prompt: 'cheaper' })).out, '');
  assert.match(run(HOOK, ['message'], JSON.stringify({ cwd: root, prompt: 'cheaper' })).out, /^Whycheck held these words against the graph:/);
});

test('a run gives results, takes a throw, and cannot write or start anything', async () => {
  put('src/run.mjs', `import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
export const add = async (a, b) => { console.log('noise'); return a + b; };
export const fail = () => { throw new Error('no'); };
export const write = () => writeFileSync('x', 'x');
export const start = () => String(execFileSync('ls'));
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
  assert.equal(await of('a.txt', 'x'), undefined);
});
