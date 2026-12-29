import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Tree } from '../doubles/outside.ts';
import { carPark } from '../doubles/outside.ts';

const CLI = fileURLToPath(new URL('../../src/cli.ts', import.meta.url));
const made: string[] = [];
let [top, product, graph] = ['', '', ''];

const folder = (name: string): string => {
  made.push(mkdtempSync(join(tmpdir(), name)));
  return made.at(-1) ?? '';
};

function run(program: string, args: string[], cwd = product): { out: string; exit: number | null } {
  // Each commit stands alone: no settings of this machine, and no graph named by the environment.
  // Windows calls the variable Path, and a second one spelled PATH would hide it.
  const { WHYCHECK_SCOPE: _, PATH, Path, ...env } = process.env;
  const { stdout, stderr, status } = spawnSync(program, args, { cwd, encoding: 'utf8', env: { ...env, PATH: `${top}${delimiter}${PATH ?? Path}`, GIT_CONFIG_GLOBAL: join(top, 'none'), GIT_CONFIG_NOSYSTEM: '1' } });
  return { out: stdout + stderr, exit: status };
}

const git = (cwd: string, ...args: string[]): { out: string; exit: number | null } => run('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], cwd);
const whycheck = (...args: string[]): { out: string; exit: number | null } => run(process.execPath, [CLI, ...args]);

function repository(root: string, files: Tree): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  assert.equal(git(root, 'commit', '-qm', 'Start').exit, 0);
}

beforeEach(() => {
  top = folder('whycheck gate ');
  writeFileSync(join(top, 'whycheck'), `#!/bin/sh\nexec "${process.execPath}" "${CLI}" "$@"\n`, { mode: 0o755 });
  product = join(top, 'product');
  graph = join(top, "Ania's graphs", 'car park');
});
after(() => made.forEach((one) => rmSync(one, { recursive: true, force: true })));

test('a commit is checked against the graph in the folder that the hook was set with', () => {
  const files = Object.entries(carPark());
  repository(graph, Object.fromEntries(files.filter(([path]) => path.startsWith('.whycheck/')).map(([path, text]) => [path.slice('.whycheck/'.length), text])));
  repository(product, Object.fromEntries(files.filter(([path]) => !path.startsWith('.whycheck/'))));
  assert.equal(whycheck('--scope', graph, 'hook').exit, 0);
  writeFileSync(join(product, 'notes.txt'), 'A note.\n');
  git(product, 'add', '-A');
  const passed = git(product, 'commit', '-m', 'A note');
  assert.equal(passed.exit, 0, passed.out);
  assert.match(passed.out, /whycheck: PASS/);
  writeFileSync(join(product, 'src/spare.js'), 'export const spare = 1;\n');
  git(product, 'add', '-A');
  const refused = git(product, 'commit', '-m', 'Spare');
  assert.equal(refused.exit, 1, refused.out);
  assert.match(refused.out, /unasked +src\/spare\.js#spare/);
});

test('a commit that changes nothing goes through, and one whose staged change is not on the disk does not', () => {
  repository(product, carPark());
  assert.equal(whycheck('hook').exit, 0);
  assert.equal(git(product, 'commit', '--amend', '-m', 'Better words').exit, 0);
  const empty = git(product, 'commit', '--allow-empty', '-m', 'Empty');
  assert.equal(empty.exit, 0, empty.out);
  assert.match(empty.out, /nothing differs from \w{8}, so there is nothing to check/);
  assert.equal(whycheck('check').exit, 2);
  const file = join(product, 'src/fee.js');
  writeFileSync(file, 'export function fee(hours) {\n  return hours * 7;\n}\n');
  git(product, 'add', '-A');
  writeFileSync(file, carPark()['src/fee.js'] ?? '');
  const hidden = git(product, 'commit', '-m', 'Seven');
  assert.equal(hidden.exit, 1, hidden.out);
  assert.match(hidden.out, /would leave out 1 changed file/);
});
