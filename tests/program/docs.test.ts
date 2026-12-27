import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { docs } from '../../src/commands/docs.ts';
import type { Topic } from '../../src/core/report/pages.ts';
import { MOST_PRINTED, fitChangelog, forTerminal } from '../../src/core/report/pages.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CLI = join(ROOT, 'src/cli.ts');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const page = (id: string): string => read(`docs/${id}.md`);
const topics = JSON.parse(read('docs/topics.json')) as Topic[];
const ids = topics.map(({ id }) => id);

// The words of a page outside its blocks of code.
const prose = (text: string): string => text.replace(/^(`{3,}).*\n[\s\S]*?^\1$/gm, '');
const anchors = (text: string): string[] => [...prose(text).matchAll(/^#+ (.+)$/gm)].map(([, title = '']) => title.toLowerCase().replace(/[^\p{L}\d _-]/gu, '').replaceAll(' ', '-'));

test('the list of topics and the pages name each other one to one', () => {
  assert.deepEqual([...ids].sort(), readdirSync(join(ROOT, 'docs')).filter((file) => file.endsWith('.md')).map((file) => file.slice(0, -3)).sort());
  assert.equal(new Set(ids).size, ids.length);
  for (const { id, title } of topics) assert.equal(id === 'changelog' || page(id).startsWith(`# ${title}\n`), true, `${id} has another title`);
});

test('every link of a page leads to a page and a title that are there', () => {
  const wrong = ids.flatMap((id) => [...prose(page(id)).matchAll(/\]\((?!https:)([^)]*)\)/g)].map(([, to = '']) => to).filter((to) => {
    const [, other = id, title] = /^(?:([a-z-]+)\.md)?(?:#(.+))?$/.exec(to) ?? ['', 'nothing'];
    return !ids.includes(other) || (title !== undefined && !anchors(page(other)).includes(title));
  }).map((to) => `${id}: ${to}`));
  assert.deepEqual(wrong, []);
});

test('the terminal prints a page as its file is, apart from links to other pages', async () => {
  for (const id of ids) {
    const { text, exit } = await docs((file) => read(`docs/${file}`), id);
    assert.equal(exit, 0);
    assert.doesNotMatch(text, /\]\([a-z-]+\.md/);
    assert.equal(text.replace(/ \(whycheck docs [a-z-]+\)/g, ''), page(id).replace(/\[([^\]]+)\]\([a-z-]+\.md[^)]*\)/g, '$1'), id);
    assert.ok(text.length <= MOST_PRINTED, `${id} has ${text.length} characters, and an agent gets only the beginning of it: divide it`);
  }
  assert.equal(forTerminal('See [CI](ci.md#x), `[CI](ci.md)`.\n```\n[CI](ci.md)\n```\n', topics), 'See CI (whycheck docs ci), `[CI](ci.md)`.\n```\n[CI](ci.md)\n```\n');
});

test('docs lists the topics by section, and names the nearest to a wrong one', async () => {
  const open = (file: string): string => read(`docs/${file}`);
  const { text } = await docs(open, '');
  assert.match(text, /^whycheck docs: \d+ topics; whycheck docs <topic> prints one\n\nStart\n {2}index +Whycheck\n/);
  for (const { id, title, section } of topics) assert.ok(text.includes(`\n${section}\n`) && new RegExp(`^  ${id} +${title}$`, 'm').test(text), id);
  assert.deepEqual(await docs(open, 'instal'), { text: 'whycheck: there is no topic instal; the nearest is install, and whycheck docs lists them all\n', exit: 2 });
});

test('of a changelog that is too long the newest releases are printed, and where the whole of it is', () => {
  const long = `# Changelog\n\n${['3', '2', '1'].map((one) => `## ${one}\n\n- ${one.repeat(500)}\n`).join('\n')}\nNext: [Whycheck](index.md)\n`;
  assert.equal(fitChangelog(long, long.length), long);
  assert.match(fitChangelog(long, 1400), /## 3\n[\s\S]*## 2\n\n- 2+\n\nThe older releases are not printed here\. .*\n\nNext: \[Whycheck\]\(index\.md\)\n$/);
  assert.doesNotMatch(fitChangelog(long, 1000), /## 2/);
});

test('the pages hold the changelog, the workflow and every kind of finding as they are', () => {
  assert.equal(page('changelog'), `${read('CHANGELOG.md')}\nNext: [Whycheck](index.md)\n`);
  assert.ok(page('ci').includes(`\`\`\`yaml\n${read('design/ci.yml')}\`\`\`\n`));
  const code = ['src/core', 'src/steps'].flatMap((folder) => readdirSync(join(ROOT, folder), { recursive: true }).map((file) => join(folder, String(file)))).filter((file) => file.endsWith('.ts')).map(read).join('\n');
  const kinds = new Set([...code.matchAll(/kind: '([^']+)'/g)].map(([, kind = '']) => kind));
  assert.deepEqual([...kinds].filter((kind) => !page('findings').includes(`\`${kind}\``)), []);
});

test('every command and option that a page names is there, and every command has its part', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'whycheck-docs-'));
  const run = (args: string[]): Promise<string> => new Promise((done) => {
    const child = spawn(process.execPath, [CLI, ...args], { cwd: folder, stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (said += String(text)));
    child.on('close', () => done(said));
  });
  try {
    const named = ids.filter((id) => id !== 'changelog').flatMap((id) => [...page(id).matchAll(/(?:`|\$ |\| |&& )whycheck((?: --scope \S+)? [a-z]+\b[^`\n|]*)/g)].map(([, rest = '']) => rest));
    // One run of each command, with all the options the pages give it.
    const options = Map.groupBy(named.filter((rest) => !rest.startsWith(' is not on PATH')), (rest) => / ([a-z]+)\b/.exec(rest.replace(/ --scope \S+/, ''))?.[1] ?? '');
    const said = await Promise.all([...options].map(async ([name, all]) => ({ name, text: await run([name, ...new Set(all.flatMap((rest) => rest.match(/--[a-z]+/g) ?? []))].map((one) => one.replace(/^--(?:base|where|answers|except|scope)$/, '$&=x'))) })));
    assert.ok(said.length > 15);
    assert.deepEqual(said.filter(({ text }) => /there is no command|Unknown option/.test(text)), []);
    const commands = new Set([...(await run([])).matchAll(/whycheck ([a-z]+)/g)].map(([, name]) => name));
    assert.deepEqual([...commands].filter((name) => !page('commands').includes(`\n## whycheck ${name}\n`)), []);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

interface Block {
  kind: string;
  before: string;
  text: string;
}

function blocksOf(text: string): Block[] {
  return [...text.matchAll(/(.*)\n\n(`{3,})(\w+)\n([\s\S]*?)^\2$/gm)].map(([, before = '', , kind = '', inside = '']) => ({ kind, before, text: inside }));
}

// The commands of the page are written for a shell such as bash, which Windows has not by itself.
test('the quick start prints what the page shows, from the first command to the last', { skip: process.platform === 'win32' }, () => {
  const [folder, programs] = [mkdtempSync(join(tmpdir(), 'whycheck-start-')), mkdtempSync(join(tmpdir(), 'whycheck-path-'))];
  writeFileSync(join(programs, 'whycheck'), `#!/bin/sh\nexec "${process.execPath}" "${CLI}" "$@"\n`, { mode: 0o755 });
  const you = { NAME: 'You', EMAIL: 'you@example.invalid' };
  const env = { ...process.env, PATH: `${programs}${delimiter}${process.env.PATH}`, GIT_CONFIG_GLOBAL: '/dev/null', ...Object.fromEntries(Object.entries(you).flatMap(([key, value]) => [[`GIT_AUTHOR_${key}`, value], [`GIT_COMMITTER_${key}`, value]])) };
  const today = new Date().toISOString().slice(0, 10);
  const dated = page('quick-start').replaceAll('2026-12-27', today);
  const alike = (text: string): string => text.replace(/(?<= at )[0-9a-f]{8}$/gm, 'a commit').trimEnd();
  let [cwd, said, shown] = [folder, '', 0];
  try {
    for (const { kind, before, text } of blocksOf(dated)) {
      const path = /^Write `([^`]+)`:$/.exec(before)?.[1];
      if (kind === 'output') {
        assert.equal(alike(said), alike(text));
        [said, shown] = ['', shown + 1];
      } else if (path !== undefined) {
        mkdirSync(dirname(join(cwd, path)), { recursive: true });
        writeFileSync(join(cwd, path), text);
      } else {
        assert.equal(said, '', 'the page leaves out what a command printed');
        for (const command of text.trimEnd().split('\n').map((line) => line.replace(/^\$ /, '')).filter((line) => !line.startsWith('npm '))) {
          const { stdout, stderr } = spawnSync('sh', ['-c', command], { cwd, env, encoding: 'utf8' });
          said += stdout + stderr;
          if (command.startsWith('cd ')) cwd = join(cwd, command.slice(3));
        }
      }
    }
    assert.ok(shown > 8);
  } finally {
    for (const one of [folder, programs]) rmSync(one, { recursive: true, force: true });
  }
});
