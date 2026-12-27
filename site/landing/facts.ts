import { GITHUB, manifest, NPM, REPOSITORY } from '../theme/brand.ts';
import { TOPICS } from '../theme/topics.mjs';
import { Fragments, inline, isAhead, sentencesOf } from './fragments.ts';

export const fragments = new Fragments(REPOSITORY);

export function releaseDate(version: string): string {
  const line = fragments.read('CHANGELOG.md').split('\n').find((row) => row.startsWith(`## ${version} (`));
  if (!line) throw new Error(`site/landing: CHANGELOG.md has no heading for ${version}`);
  return line.slice(line.indexOf('(') + 1, -1);
}

// The pages of the documentation behind its front page, each with what a reader does there.
function topicsOf(): { title: string; address: string; description: string }[] {
  const words = JSON.parse(fragments.read('site/.vitepress/pages.json'));
  return TOPICS.filter(({ id }: { id: string }) => id !== 'index').map(({ id, title, address }: { id: string; title: string; address: string }) => ({ title, address, description: words[id].description }));
}

const START = 'Start in four steps';

export function needsOf(paragraph: string) {
  const found = / needs (Node \S+ or later), (git \S+ or later) and (tar)\. It runs on ([^.]+)\.$/.exec(paragraph);
  if (!found) throw new Error(`site/landing: README.md no longer says "needs Node …, git … and tar. It runs on …": ${paragraph}`);
  return { node: found[1]!, git: found[2]!, tar: found[3]!, systems: found[4]! };
}

const needs = (): string => fragments.paragraph('README.md', START, 'Whycheck needs');

const wordsOf = (html: string, what: string, pattern: RegExp): string => {
  const found = pattern.exec(html)?.[1];
  if (!found) throw new Error(`site/landing: index.html has no ${what}`);
  return found;
};

export function head() {
  const html = fragments.read('site/landing/index.html');
  return {
    title: wordsOf(html, 'title', /<title>([^<]+)<\/title>/),
    description: wordsOf(html, 'description', /<meta name="description" content="([^"]+)">/),
    definition: wordsOf(html, 'sentence that says what Whycheck is', /<p class="is">([^<]+)<\/p>/),
    version: manifest.version,
    date: releaseDate(manifest.version),
    ahead: isAhead(fragments.read('CHANGELOG.md')),
    ...needsOf(needs()),
  };
}

const STORY = 'The same story, file by file';

const spoken = (day: string): string => new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

// The first screen shows the example of README.md in three fields: the price somebody chose, the line that undoes it and the refusal.
export function exampleOf(blocks: { code: string; graph: string; without: string; output: string }) {
  const lines = blocks.code.split('\n');
  const at = lines.findIndex((row) => /^const \w+TICKET = /.test(row));
  const [, name, now] = /^const (\w+) = (\d+);$/.exec(lines[at] ?? '') ?? [];
  if (!name || !now) throw new Error('site/landing: the code in README.md has no line that sets the price of a lost ticket');
  const [, day] = /source: "(\S+) Ania, [^"]*", quote: "[^"]*\b(?:\d+)\b/.exec(blocks.graph) ?? [];
  if (!day) throw new Error('site/landing: the sentence in README.md quotes no words of Ania with a price');
  const [, from, old] = / changed (\d+) to (\d+)\.$/.exec(blocks.without) ?? [];
  if (from !== now || !old) throw new Error(`site/landing: the code in README.md says ${now}, and the run without Whycheck reads: ${blocks.without}`);
  const file = /next: mend (\S+)#/.exec(blocks.output)?.[1];
  if (!file) throw new Error('site/landing: the output in README.md no longer names the file to mend');
  return { ...blocks, file, line: String(at + 1), undone: `${name} = ${old}`, price: now, old, day: spoken(day) };
}

const block = (start: string): string => fragments.code('README.md', STORY, start).code;
const readme = (heading: string, start: string): string => inline(fragments.paragraph('README.md', heading, start));
const sentence = (heading: string, start: string): string => inline(fragments.sentence('README.md', heading, start));

// Each plugin stands under the second step of README.md as "- <agent>: `<command>`, then `<command>`".
export function agentsOf(step: string): Record<string, string[]> {
  const found = [...step.matchAll(/- (Claude Code|Codex|Copilot CLI): ((?:`[^`]+`(?:, then )?)+)/g)];
  if (found.length !== 3) throw new Error(`site/landing: README.md gives the commands of ${found.length} agents, not of three`);
  if (!step.includes('- Antigravity: clone this repository, then `agy plugin install <clone>/plugin`')) throw new Error('site/landing: README.md no longer says how to add the plugin to Antigravity');
  const plugins = found.map(([, agent, commands]) => [agent!, [...commands!.matchAll(/`([^`]+)`/g)].map(([, command]) => command!)]);
  return { ...Object.fromEntries(plugins), Antigravity: [`git clone ${GITHUB}`, 'agy plugin install Whycheck/plugin'] };
}

const LIMITS = 'What it does not do';

// What stands under the commands of an agent: the step that Codex asks of a person, and which agents no live session has tried.
export function notesOf(step: string, tried: string): Record<string, string> {
  const trust = /- Codex: .*?`\. (In the new session .+?\.)(?=\s*(?:\n|- |$))/.exec(step)?.[1];
  const untried = sentencesOf(tried).find((one) => one.endsWith('have had no live session yet.'));
  if (!trust || !untried) throw new Error('site/landing: README.md no longer says how to trust the hooks in Codex, or which agents have had no live session');
  return { Codex: inline(trust), ...Object.fromEntries(['Copilot CLI', 'Antigravity'].filter((agent) => untried.includes(agent)).map((agent) => [agent, `The plugin has had no live session in ${agent} yet.`])) };
}

// A short heading for each limit of README.md, by its opening words. The build stops when README.md gains a limit that the page does not show.
const LIMIT_NAMES: Record<string, string> = {
  'It was tried on small products': 'It is new.',
  'It is sure to see a broken decision': 'It can miss something.',
  'I have not measured': 'It may stop a good change.',
  'A hook can be skipped': 'A commit can go around it.',
  'It was tried live in Claude Code': 'It is tried in one agent.',
  'It is no cure for code': 'Some bugs need tests.',
  'Speed under load': 'Load is not tried.',
  'It does not look at screens': 'It sees no screens.',
};
const COST = 'It costs time and tokens';

export function limitsOf(items: string[]) {
  const starts = [...Object.keys(LIMIT_NAMES), COST];
  const extra = items.find((item) => !starts.some((start) => item.startsWith(start)));
  if (extra) throw new Error(`site/landing: README.md has a limit that the page does not show: ${extra}`);
  return Object.entries(LIMIT_NAMES).map(([start, name]) => {
    const item = items.find((one) => one.startsWith(start));
    if (!item) throw new Error(`site/landing: README.md has no limit that starts with "${start}"`);
    return { name, text: inline(item) };
  });
}

function costOf(items: string[]) {
  const [, check, review] = sentencesOf(items.find((item) => item.startsWith(COST)) ?? '');
  if (!check?.includes('one small change') || !review?.includes('whole review')) throw new Error('site/landing: README.md no longer says what a check and a review cost');
  const [, most] = / (up to \d+ dollars) at list prices/.exec(check) ?? [];
  const [, sum] = / (\d+ dollars)\.$/.exec(review) ?? [];
  if (!most || !sum) throw new Error('site/landing: README.md no longer gives the price of a check and of a review in dollars');
  return { check: inline(check), review: inline(review), most: most.replace('up', 'Up'), sum };
}

function checksOf(items: string[]) {
  return items.map((item) => {
    const [, name, text] = /^\*\*(.+?)\*\* (.+)$/.exec(item) ?? [];
    if (!name || !text) throw new Error(`site/landing: a check in README.md has no bold name: ${item}`);
    return { name, text: inline(text) };
  });
}

const step = (start: string): string[] => sentencesOf(fragments.item('README.md', START, start));
const HAND = 'When you commit by hand, and in CI';
const LIST = 'Why not a list of decisions in a file?';

export function facts() {
  const limits = fragments.items('README.md', LIMITS);
  const without = fragments.sentence('README.md', STORY, 'Claude Code without Whycheck');
  return {
    head: head(),
    links: { github: GITHUB, npm: NPM },
    topics: topicsOf(),
    license: `${manifest.license} license`,
    install: ['npm install --global whycheck'].filter((command) => step('Install the tool').join(' ').includes(`\`${command}\``)),
    agents: agentsOf(fragments.item('README.md', START, 'Add the plugin')),
    notes: notesOf(fragments.item('README.md', START, 'Add the plugin'), fragments.item('README.md', LIMITS, 'It was tried live')),
    gate: ['whycheck init', 'whycheck hook'],
    example: exampleOf({ code: block('const HOUR'), graph: block('lost ticket:'), without, output: block('$ whycheck check') }),
    explained: block('$ whycheck explain'),
    asked: fragments.quote('README.md', STORY, 'Hi, Mark'),
    answered: fragments.quote('README.md', STORY, 'Nothing is broken'),
    checks: checksOf(fragments.items('README.md', 'What it checks')),
    limits: limitsOf(limits),
    cost: costOf(limits),
    table: fragments.table('README.md', LIST),
    said: {
      needs: inline(needs()),
      story: readme(STORY, 'This is an example'),
      code: sentence(STORY, 'The code has one place').replace(/:$/, '.'),
      graph: `${sentence(STORY, 'Beside the code lies')} ${sentence(STORY, 'It quotes the people')}`,
      without: inline(without),
      refused: sentence(STORY, 'And when the code').replace(/^And when/, 'When'),
      first: sentence(STORY, 'This is the first of').replace(/:$/, '.'),
      sums: readme(STORY, 'An hour costs'),
      gate: inline(step('In your repository run').slice(1).join(' ')),
      tell: inline(step('Tell your agent').slice(1).join(' ')),
      debt: `${sentence(START, 'You do not have to')} ${sentence(START, 'What was there before')}`,
      tried: sentence(START, 'I tried that on').replace(/(\d+) minutes( later)?/g, (span: string) => span.replaceAll(' ', '&nbsp;')),
      when: readme('What it checks', '`whycheck check` does'),
      runs: `${sentence('What it checks', 'A program runs')} ${sentence('What it checks', 'The contract it needs')}`,
      helpers: sentence('What it checks', 'Whether words'),
      pay: sentence('What it checks', 'Whycheck itself needs'),
      verdicts: `${sentence(HAND, 'What the helpers')} ${sentence(HAND, 'CI and a commit')}`,
      waits: `${sentence(HAND, 'A change outside')} ${sentence(HAND, 'New lines that nobody')}`,
      'claude-md': readme('Why not `CLAUDE.md`?', 'Your agent reads it'),
      tests: readme('Why not tests?', 'Keep your tests'),
      trial: sentence(LIST, 'I gave seven requests'),
      talk: `${sentence(LIST, 'The 3 came from')} ${sentence(LIST, 'So Whycheck asks')}`,
      refusal: sentence(LIST, 'What it adds'),
    },
  };
}

export type Facts = ReturnType<typeof facts>;
