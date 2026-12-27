import assert from 'node:assert/strict';
import { test } from 'node:test';
import { site } from '../landing/build.mjs';
import { dateProblems, dated, wordsOf } from '../landing/words.mjs';
import { barColor, docsBar, docsEnd, footer, lostBars, pageBars } from '../theme/frame.mjs';
import { COPY, copyProblems, docsFrameProblems, lostFrameProblems, pageFrameProblems, targetProblems } from '../theme/frame-check.mjs';
import copy from '../theme/navigation/copy.json' with { type: 'json' };
import { BLOCKS, hashOf, taken } from '../theme/navigation/take.mjs';
import { docsFrame, HOME, PATH, read } from './bench.mjs';

const { 'toolbox/whycheck/index.html': PAGE, '404.html': LOST } = site().texts;
const texts = Object.fromEntries(Object.keys(BLOCKS).map((name) => [name, read(`site/theme/navigation/${name}`)]));
const DOCS_PAGE = `${docsFrame.open(false)}<h1>x</h1>${docsEnd}${docsFrame.close}`;

test('the copy of the shared navigation is the version it says, and a change by hand is a fault', () => {
  assert.deepEqual(copyProblems(), []);
  const changed = { ...texts, 'bars.css': texts['bars.css'].replace('48px', '50px') };
  assert.deepEqual(copyProblems(copy, changed), [`site/theme/navigation is not version ${copy.version} of the shared navigation: take the text again with take.mjs, and change nothing there by hand`]);
  assert.equal(copyProblems({ ...copy, sha256: hashOf(changed) }).length, 1);
});

test('the shared text gives its version and its four blocks, and a text without one of them is refused', () => {
  const text = ['Version 1.1, January 2, 2027. Accepted.', ...Object.entries(BLOCKS).map(([name, info]) => `\`\`\`${info}\n${texts[name]}\`\`\``), '```css\n:root { --other: 1; }\n```'].join('\n\n');
  assert.deepEqual(taken(text), { texts, copy: { version: '1.1', date: 'January 2, 2027', sha256: copy.sha256 } });
  assert.throws(() => taken(text.replace('```html footer', '```html end')), /the text has no block "html footer"/);
  assert.throws(() => taken(text.slice(8)), /the text names no version/);
});

test('the page, a page of the documentation and the 404 page have both bars and one footer, and each part that is gone is named', () => {
  assert.deepEqual([...pageFrameProblems(PAGE, 'p'), ...lostFrameProblems(LOST, 'p'), ...docsFrameProblems(DOCS_PAGE, 'p', false)], []);
  const [noBars, noFooter] = [`p: the bars are not those of ${COPY}`, `p: the footer is not that of ${COPY}`];
  assert.deepEqual(pageFrameProblems(PAGE.replace(/<nav class="cd-row cd-tool"[\s\S]*?<\/nav>/, ''), 'p'), [noBars]);
  assert.deepEqual(pageFrameProblems(PAGE.replace(/<header class="cd-site">[\s\S]*?<\/header>/, ''), 'p'), [noBars]);
  assert.deepEqual(pageFrameProblems(PAGE.replace(footer, ''), 'p'), [noFooter, 'p has 0 footers, not one']);
  assert.deepEqual(pageFrameProblems(PAGE.replace(footer, `<footer>x</footer>${footer}`), 'p'), ['p has 2 footers, not one']);
  assert.deepEqual(pageFrameProblems(PAGE.replace(' id="main"', ''), 'p'), ['p: the link that skips the bars leads nowhere']);
  assert.deepEqual(pageFrameProblems(PAGE.replace(`content="${barColor}"`, 'content="#fffdf7"'), 'p'), [`p: theme-color is not ${barColor}, the color of the site bar`]);
  assert.deepEqual(lostFrameProblems(LOST.replace(lostBars, pageBars), 'p'), [noBars]);
  assert.deepEqual(docsFrameProblems(DOCS_PAGE.replace(footer, ''), 'p', false), [noFooter, 'p has 0 footers, not one']);
  assert.deepEqual(docsFrameProblems(DOCS_PAGE.replace('<a class="cd-skip"', '<p>x</p><a class="cd-skip"'), 'p', false), ['p: the link that skips the bars is not the first thing on the page']);
});

test('the bar of the documentation leads to the page of the program and marks Docs with the place of the reader', () => {
  assert.deepEqual(docsFrameProblems(DOCS_PAGE, 'p', true), ['p: the bar does not mark Docs with aria-current="page"']);
  assert.deepEqual(docsFrameProblems(DOCS_PAGE.replace(`<a class="title" href="${HOME}"`, `<a class="title" href="${PATH}/docs"`), 'p', false), [`p: the name in the bar does not lead to ${HOME}`]);
  assert.deepEqual(docsFrameProblems(DOCS_PAGE.replace(/<a class="VPLink link VPNavBarMenuLink" href="https[^>]*>/, ''), 'p', false), ['p: the bar does not hold Docs and GitHub alone']);
  assert.deepEqual(docsBar.nav.map(({ text }) => text.replace(/<.*/, '')), ['Docs', 'GitHub']);
});

test('every link to chrisdudek.com outside the documentation names its own window, so that no router keeps the click', () => {
  const link = (address, rest = '') => `<a class="x" href="${address}"${rest}>y</a>`;
  for (const address of [HOME, 'https://chrisdudek.com', 'https://chrisdudek.com/cv', `${HOME}/docs-old`]) {
    assert.deepEqual(targetProblems(link(address), 'p'), [`p: the link to ${address} has no target="_self"`]);
    assert.deepEqual(targetProblems(link(address, ' target="_self"'), 'p'), []);
  }
  for (const address of [`${HOME}/docs`, `${HOME}/docs/ci`, `${HOME}/docs#a`, 'https://github.com/x']) assert.deepEqual(targetProblems(link(address), 'p'), []);
  assert.deepEqual(targetProblems(docsEnd.replace(' target="_self"', ''), 'p'), [`p: the link to ${HOME} has no target="_self"`]);
});

test('the day the words of the page changed does not move with the year in the footer or with a new bar', () => {
  assert.deepEqual(dateProblems(PAGE.replace(/&copy; \d{4}/, '&copy; 1999').replace('>Work with me<', '>Work<'), dated()), []);
  assert.ok(!wordsOf(PAGE).includes('Work with me') && wordsOf(PAGE).startsWith('Your AI agent'));
});
