import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { build, filled, site } from '../landing/build.mjs';
import { dayProblems } from '../landing/check.mjs';
import { agentsOf, exampleOf, facts, limitsOf, needsOf } from '../landing/facts.ts';
import { Fragments, isAhead } from '../landing/fragments.ts';
import { copied } from '../landing/parts.mjs';
import { dated, dateProblems, hashOf, questionsOf, typeset, wordsOf } from '../landing/words.mjs';
import { manifest, REPOSITORY } from '../theme/brand.ts';
import { HEADLINE, og } from '../theme/og.mjs';
import { story } from '../theme/story.mjs';
import { inTemp, read, write } from './bench.mjs';

const INDEX = site().texts['toolbox/whycheck/index.html'];
const README = 'site/landing: README.md';

test('the build stops at a place with no fact, at a fact with no place, and at a folder without the fonts', () => {
  assert.deepEqual(filled({ 'a.html': '<p>{{version}}</p>' }, { version: '1.2.3' }), { 'a.html': '<p>1.2.3</p>' });
  assert.throws(() => filled({ 'a.html': '{{version}} {{price}}' }, { version: '1.2.3' }), { message: 'site/landing: a.html has the place {{price}}, and build.mjs has nothing for it' });
  assert.throws(() => filled({ 'a.html': '{{version}}' }, { version: '1.2.3', price: 'x' }), { message: 'site/landing: no page has a place for {{price}}' });
  inTemp((dir) => assert.throws(() => build(join(dir, 'dist'), join(dir, 'modules')), { code: 'ENOENT' }));
});

test('a paragraph, a sentence, an item and a code block of README.md are found by their opening words, and one that is gone or starts like another stops the build', () => {
  const page = ['# Tool', '', 'It checks files. It needs Node 24.', '', 'The law is a file.', '', '```text', '$ tool check', '```', '', '> Hi there.', '>', '> Bye.', '', '- Uses. It reads imports', '  and calls.', '- Debt. It lists old findings.', ''].join('\n');
  inTemp((dir) => {
    write(dir, { 'a.md': page, 'b.md': page.replace('It needs Node 24.', 'It checks git.').replace('$ tool check', 'tool help').replace('The law is a file.\n', '') });
    const fragments = new Fragments(dir);
    assert.equal(fragments.sentence('a.md', 'Tool', 'It needs'), 'It needs Node 24.');
    assert.equal(fragments.paragraph('a.md', 'Tool', 'The law'), 'The law is a file.');
    assert.equal(fragments.code('a.md', 'Tool', '$ tool').code, '$ tool check');
    assert.equal(fragments.item('a.md', 'Tool', 'Uses.'), 'Uses. It reads imports and calls.');
    assert.deepEqual(fragments.quote('a.md', 'Tool', 'Hi'), ['Hi there.', 'Bye.']);
    const none = (kind, start, count = 0) => ({ message: `site/landing: b.md has ${count} ${kind}s under "Tool" that start with "${start}", and the landing page pulls exactly one` });
    assert.throws(() => fragments.sentence('b.md', 'Tool', 'It checks'), none('sentence', 'It checks', 2));
    assert.throws(() => fragments.paragraph('b.md', 'Tool', 'The law'), none('paragraph', 'The law'));
    assert.throws(() => fragments.code('b.md', 'Tool', '$ tool'), none('code block', '$ tool'));
    assert.throws(() => fragments.item('b.md', 'Tool', 'Waivers.'), none('item', 'Waivers.'));
    assert.throws(() => fragments.quote('b.md', 'Tool', 'Hello'), none('quote', 'Hello'));
    assert.throws(() => fragments.table('a.md', 'Tool'), { message: 'site/landing: a.md has 0 tables under "Tool", and the landing page pulls exactly one' });
    assert.throws(() => fragments.paragraph('a.md', 'Limits', 'The law'), { message: 'site/landing: a.md has 0 headings "Limits", and the landing page pulls from exactly one' });
  });
});

const EXAMPLE = facts().example;
const DAY = EXAMPLE.day;

test('the first screen and the pictures of README.md name the price, the file, the line and the day of the run in README.md', () => {
  assert.deepEqual([EXAMPLE.price, EXAMPLE.old, EXAMPLE.file, EXAMPLE.line, EXAMPLE.undone, DAY], ['50', '80', 'src/parking.mjs', '2', 'LOST_TICKET = 80', '26 December']);
  const texts = { decide: ['You decide.', DAY, 'A lost parking ticket costs 50 dollars now, not 80.'], undo: ['Your agent undoes it.', 'src/parking.mjs', '2', 'LOST_TICKET = 80', '“Done! I fixed the bug.”'], stop: ['Whycheck stops it.', 'git commit', 'Commit refused', `50 was decided on ${DAY}. 80 needs a new yes.`] };
  const first = wordsOf(`<body>${/<div class="story">[\s\S]*?(?=<div class="what")/.exec(INDEX)[0]}</body>`);
  const picture = wordsOf(story('wide', EXAMPLE, { headFont: '/a.woff2', textFont: '/b.woff2', monoFont: '/c.woff2' }).replace(/<style>[\s\S]*<\/style>/, ''));
  const alt = /story\.png" alt="([^"]*)"/.exec(read('README.md'))[1];
  for (const text of Object.values(texts).flat()) for (const said of [first, picture, alt]) assert.ok(said.includes(text.replace(/\.$/, '')), `${text} is not in: ${said}`);
});

test('a price, a day or a file that README.md no longer gives stops the build', () => {
  const { code, graph, without, output } = EXAMPLE;
  const all = { code, graph, without, output };
  assert.throws(() => exampleOf({ ...all, code: 'const HOUR = 6;' }), { message: 'site/landing: the code in README.md has no line that sets the price of a lost ticket' });
  assert.throws(() => exampleOf({ ...all, graph: graph.replace(' Ania, ', ' Ewa, ') }), { message: `site/landing: the sentence in README.md quotes no words of Ania with a price` });
  assert.throws(() => exampleOf({ ...all, code: code.replace('= 50', '= 60') }), { message: `site/landing: the code in README.md says 60, and the run without Whycheck reads: ${without}` });
  assert.throws(() => exampleOf({ ...all, output: '' }), { message: 'site/landing: the output in README.md no longer names the file to mend' });
  assert.deepEqual(needsOf('Whycheck needs Node 24 or later, git 2.31 or later and tar. It runs on Linux and macOS.'), { node: 'Node 24 or later', git: 'git 2.31 or later', tar: 'tar', systems: 'Linux and macOS' });
  assert.throws(() => needsOf('Whycheck runs.'), { message: `${README} no longer says "needs Node …, git … and tar. It runs on …": Whycheck runs.` });
  assert.throws(() => agentsOf('- Codex: `codex x`'), { message: `${README} gives the commands of 1 agents, not of three` });
  assert.throws(() => limitsOf(['It cannot fly.']), { message: `${README} has a limit that the page does not show: It cannot fly.` });
  assert.throws(() => limitsOf([]), { message: `${README} has no limit that starts with "It was tried on small products"` });
});

test('README.md, the page, its data, the card and the pictures open with one sentence', () => {
  assert.equal(HEADLINE, 'Your AI agent remembers what you decided.');
  assert.ok(read('README.md').startsWith(`# Whycheck\n\n## ${HEADLINE}\n\n<picture>`));
  assert.ok(read('README.md').includes(`\n\n${facts().head.definition}\n\n`), 'README.md says what Whycheck is in the sentence of the page');
  const card = og({ headFont: '/a.woff2', monoFont: '/b.woff2', markFile: join(REPOSITORY, 'site/theme/icon.svg') });
  assert.equal(wordsOf(`<body>${/<div class="head">([\s\S]*?)<\/div>/.exec(card)[1].replace('<span class="old">forgets</span>', '')}</body>`), HEADLINE);
  const size = (name) => {
    const file = readFileSync(join(REPOSITORY, 'design/pictures', name));
    assert.ok(file.length < 250 * 1024, `${name} is under 250 KB`);
    return [file.readUInt32BE(16), file.readUInt32BE(20)];
  };
  assert.deepEqual(size('story.png'), [2560, 960]);
  assert.equal(size('story-tall.png')[0], 1600);
  assert.ok(!INDEX.replace(/<style>[\s\S]*?<\/style>/g, '').includes('forgets'), 'only the styles write the crossed-out word');
});

test('the page points at what its release does not have while CHANGELOG.md holds text under Unreleased', () => {
  const changelog = (text) => ['# Changelog', '', '## Unreleased', '', text, '', '## 1.2.3 (2026-01-01)', '', 'Old text.'].join('\n');
  assert.equal(isAhead(changelog('A new flag.')), true);
  assert.equal(isAhead(changelog('')), false);
  assert.equal(isAhead('# Changelog\n\n## 1.2.3 (2026-01-01)\n\nOld text.'), false);
});

test('the page gives the day its words last changed, and a changed word makes the check ask for a new one', () => {
  const { date } = dated();
  assert.ok(INDEX.includes(`"dateModified":"${date}"`));
  const said = (body) => wordsOf(`<html><body>${body}</body></html>`);
  assert.equal(said('<h1>Your <b>words</b>.</h1><p>One</p><style>a{}</style><script>b()</script>'), 'Your words. One');
  const page = '<p>Made by me. Whycheck <span class="version">1.2.3</span>, MIT.</p>';
  assert.equal(said(page), said(`${page.replace('1.2.3', '1.3.0')}<p class="ahead">This page already describes the next release.</p>`));
  const at = { words: hashOf(said(page)), date: '2026-01-02' };
  assert.deepEqual(dateProblems(`<body>${page}</body>`, at), []);
  const stale = ['the words of the page changed since site/landing/words.json was written: run node site/landing/date.mjs, which writes the date of today'];
  assert.deepEqual(dateProblems(`<body>${page.replace('Made', 'Built')}</body>`, at), stale);
  assert.deepEqual(dayProblems(INDEX), []);
  assert.deepEqual(dayProblems(INDEX.replaceAll(`"dateModified":"${date}"`, '"dateModified":"2020-01-01"')), [`the JSON-LD does not say that the page changed on ${date}`]);
});

test('the text is set with curly apostrophes, short commands that stay whole, and no lone short word at its end', () => {
  assert.equal(typeset("<p>It's a rule for <code>a 'b' --full</code></p>"), `<p>It’s a rule for&nbsp;<code class="short">a 'b' --full</code></p>`);
  assert.equal(typeset('<p>Run <code>whycheck check --base origin/main</code></p>'), '<p>Run <code>whycheck check <span>--base</span> origin/main</code></p>');
  assert.match(copied(['git commit --no-verify'], 'it'), /<span class="l">git commit <i>--no-verify<\/i><\/span>/);
  assert.equal(typeset('<p>The two last words are extraordinarily incomprehensible.</p>'), '<p>The two last words are extraordinarily incomprehensible.</p>');
  const list = '<div class="asked"><details><summary><h3>Is it <code>a&lt;b</code>?</h3></summary><p>Yes,\n it&nbsp;is.</p></details></div>';
  assert.deepEqual(questionsOf(list), [{ question: 'Is it a<b?', answer: 'Yes, it is.' }]);
  assert.deepEqual(questionsOf('<p>x</p>'), []);
});

// Names a reader may meet here: products, people of the example, and what the program calls its own things.
const NAMES = new Set('Whycheck Lawcheck Claude Code Codex Copilot CLI Antigravity Haiku Sonnet GitHub Google Krzysztof Dudek Ania Mark Node Linux Windows JavaScript TypeScript Python Go Rust Java Kotlin C PHP Ruby Swift AI ADR API CI MIT HTML October December I Terminal Unreleased SubQ'.split(' '));
const TAKEN = /\b(governance|trust|control|confidence|AI-native|guardrails)\b/i;
const BRITISH = /\b(behaviour|colour|licence|organis\w+|judgement|catalogue|centre)\b/i;

function copyProblems(text) {
  // Codex itself calls it trust when a person lets hooks run.
  const out = [TAKEN, BRITISH].map((pattern) => pattern.exec(text.replace(/trust the hooks/g, ''))?.[0]).filter(Boolean).map((word) => `the word ${word}`);
  if (/[–—]/.test(text)) out.push('a dash as punctuation');
  const inside = text.replace(/`[^`]*`/g, 'x').matchAll(/(?<=[a-z,;] )[A-Z][A-Za-z]*/g);
  return [...out, ...[...inside].map(([name]) => name).filter((name) => !NAMES.has(name)).map((name) => `the name ${name}`)];
}

test('the words of the page hold no taken word, no British spelling, no dash as punctuation and no name it does not know', () => {
  const prose = (html) => html.replace(/<(pre|script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<code[^>]*>([\s\S]*?)<\/code>/g, '`$1`').split(/<\/?(?:p|h\d|li|dt|dd|div|a|td|th|figcaption|label|button|span|title)\b[^>]*>/);
  const { texts } = site();
  for (const [name, text] of Object.entries(texts).filter(([path]) => /\.html$/.test(path))) for (const part of prose(text)) assert.deepEqual(copyProblems(part.replace(/<[^>]+>/g, '')), [], `${name}: ${part}`);
  assert.deepEqual(copyProblems(texts['toolbox/whycheck/llms.txt'].replace(/```[\s\S]*?```/g, '').replace(/^.*\]\(.*$/gm, '')), []);
  assert.deepEqual(copyProblems('It gives you control – and Acme behaviour.'), ['the word control', 'the word behaviour', 'a dash as punctuation', 'the name Acme']);
});

test('the commands of the page put a check before every commit, which refuses a change of covered code that nobody has judged and passes a change that touches none', { skip: process.platform === 'win32' && 'the stand-in for the installed program is a shell script' }, () => {
  inTemp((dir) => {
    const repo = join(dir, 'repo');
    write(dir, { 'bin/whycheck': `#!/bin/sh\nexec "${process.execPath}" "${join(REPOSITORY, 'src/cli.ts')}" "$@"\n` });
    chmodSync(join(dir, 'bin/whycheck'), 0o755);
    write(repo, { 'src/parking.mjs': `${EXAMPLE.code}\n` });
    const env = { ...process.env, PATH: [join(dir, 'bin'), process.env.PATH].join(delimiter), GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.com', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.com' };
    const run = (command) => spawnSync('sh', ['-c', command], { cwd: repo, env, encoding: 'utf8' });
    const right = (command) => {
      const { status, stdout, stderr } = run(command);
      assert.equal(status, 0, `${command}\n${stdout}${stderr}`);
      return stdout.trim();
    };
    right('git init -q -b main && git add -A && git commit -qm "The car park"');
    for (const command of facts().gate) right(command);
    assert.ok(existsSync(join(repo, '.git/hooks/pre-commit')));
    const said = 'Yes, make it 50 dollars.';
    write(repo, {
      '.whycheck/config.yaml': 'covers: ["src/**"]\n',
      '.whycheck/sources/2026-12-26 Ania, lost ticket.md': `Who: Ania\nWhen: 2026-12-26\nWhere: chat\n\n${said}\n`,
      '.whycheck/graph/parking.yaml': `lost ticket:\n  text: A lost ticket costs 50 dollars on top of the stay.\n  from:\n    - { source: "2026-12-26 Ania, lost ticket", quote: "${said}" }\n  at: src/parking.mjs#fee\n`,
    });
    right('git add -A && git commit -qm "The decision" --no-verify');
    write(repo, { 'src/parking.mjs': `${EXAMPLE.code.replace('= 50', '= 80')}\n` });
    const refused = run('git commit -qam "Put the 80 back"');
    assert.notEqual(refused.status, 0, `${refused.stdout}${refused.stderr}`);
    assert.match(`${refused.stdout}${refused.stderr}`, /whycheck: NOT YET, questions wait/);
    assert.equal(right('git log --format=%s -1'), 'The decision');
    right('git checkout -q HEAD -- . && echo x > notes.txt && git add -A && git commit -qm "A note"');
  });
});

test('the workflow holds the token in one job that runs no code of the repository, and deploys to production only after a release or on the production input', () => {
  const [build, deploy] = read('.github/workflows/landing.yml').split(/\n  deploy:\n/);
  assert.ok(!/VERCEL_|secrets\./.test(build.slice(build.indexOf('\njobs:'))), 'the build job holds no secret');
  assert.match(build, /\non:\n  release:\n    types: \[published\]\n  workflow_dispatch:\n    inputs:\n      production:/);
  assert.match(build, /\npermissions:\n  contents: read\n/);
  assert.match(deploy, /    needs: build\n    runs-on: ubuntu-latest\n    environment: vercel\n/);
  assert.deepEqual([...deploy.matchAll(/(?:- uses|  run): (.*)/g)].map(([, step]) => step), ['actions/download-artifact@v8', 'actions/setup-node@v7', 'npx --yes vercel@66.6.0 deploy landing --prod --yes', 'npx --yes vercel@66.6.0 deploy landing --yes']);
  assert.deepEqual([...deploy.matchAll(/  if: (.*)/g)].map(([, when]) => when), ["github.event_name == 'release' || inputs.production", "github.event_name == 'workflow_dispatch' && !inputs.production"]);
});

test('the package on npm holds nothing of the page', () => {
  assert.deepEqual(JSON.parse(read('package.json')).files, ['dist', 'docs', 'CHANGELOG.md']);
  assert.ok(manifest.name === 'whycheck' && !read('tsconfig.build.json').includes('site'));
});
