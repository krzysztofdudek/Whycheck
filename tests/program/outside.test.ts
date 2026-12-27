import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { openDisk, realPaths } from '../../src/adapters/disk/disk.ts';
import { openGit } from '../../src/adapters/git/git.ts';
import { openScreens } from '../../src/adapters/screens/browser.ts';

let [root, scope] = ['', ''];

before(() => {
  root = mkdtempSync(join(tmpdir(), 'whycheck outside '));
  scope = mkdtempSync(join(tmpdir(), 'whycheck-graph-'));
  mkdirSync(join(root, 'src'));
  mkdirSync(join(root, 'node_modules/one'), { recursive: true });
  writeFileSync(join(root, 'node_modules/one/a.txt'), 'package');
  writeFileSync(join(root, 'src/a.txt'), 'old\n');
  writeFileSync(join(root, '.gitignore'), 'node_modules/\n');
  const git = (...args: string[]): void => void execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: root });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-qm', 'Start');
});
after(() => [root, scope].forEach((folder) => rmSync(folder, { recursive: true, force: true, maxRetries: 5 })));

test('the tree at the base is copied, also when the graph lies elsewhere, and finds its packages', async () => {
  const real = realPaths(root, scope);
  const git = openGit(root, real, '.whycheck/.local/base');
  const base = await git.base(null);
  assert.ok(base !== null);
  writeFileSync(join(root, 'src/a.txt'), 'new\n');
  const [copy, again] = await Promise.all([git.copyOf(base), git.copyOf(base)]);
  assert.equal(copy, again);
  assert.equal(openDisk(real).read(`${copy}/src/a.txt`), 'old\n');
  assert.equal(readFileSync(join(real(copy), 'node_modules/one/a.txt'), 'utf8'), 'package');
  assert.deepEqual(await git.changed(base), ['src/a.txt']);
});

test('a file with the line ends of Windows reads like any other', () => {
  const files = openDisk(realPaths(root, null));
  files.write('src/b.txt', 'one\r\ntwo\r\n');
  assert.equal(files.read('src/b.txt'), 'one\ntwo\n');
});

test('a page is drawn by the browser of this system', async (t) => {
  writeFileSync(join(root, 'page.html'), '<!doctype html><body style="margin:0;background:#ff0000">');
  const picture = await openScreens(realPaths(root, null), process.env).draw('page.html', { width: 600, height: 400 });
  if (picture === null && process.env.CI === undefined) return t.skip('no browser on this machine');
  assert.ok(picture !== null);
  assert.equal(picture.width, 600);
  assert.deepEqual([...picture.points.slice(0, 3)], [255, 0, 0]);
});
