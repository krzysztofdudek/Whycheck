// Whether a built page still has the shared bars and the footer, and leads out of itself with links that no router keeps.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCS_HOME, HOME } from './address.mjs';
import { GITHUB } from './brand.ts';
import { barColor, docsSiteBar, footer, lostBars, pageBars } from './frame.mjs';
import copy from './navigation/copy.json' with { type: 'json' };
import { BLOCKS, hashOf } from './navigation/take.mjs';

export const COPY = `the shared navigation ${copy.version} of ${copy.date}`;

const FOLDER = join(import.meta.dirname, 'navigation');
const textsIn = (folder) => Object.fromEntries(Object.keys(BLOCKS).map((name) => [name, readFileSync(join(folder, name), 'utf8')]));

export function copyProblems({ version, sha256 } = copy, texts = textsIn(FOLDER)) {
  if (hashOf(texts) === sha256) return [];
  return [`site/theme/navigation is not version ${version} of the shared navigation: take the text again with take.mjs, and change nothing there by hand`];
}

const count = (html, part) => html.split(part).length - 1;

// The site has one year in it, and a build of last year is not a fault.
const yearless = (html) => html.replace(/(&copy; )\d{4}/g, '$1');

export function targetProblems(html, page) {
  const links = [...html.matchAll(/<a\b[^>]*\bhref="(https:\/\/chrisdudek\.com[^"]*)"[^>]*>/g)];
  const isInDocs = (address) => new RegExp(`^${DOCS_HOME}(?:[/#]|$)`).test(address);
  return links.filter(([tag, address]) => !isInDocs(address) && !tag.includes(' target="_self"')).map(([, address]) => `${page}: the link to ${address} has no target="_self"`);
}

function sharedProblems(html, page, bars) {
  const out = [];
  if (!new RegExp('<body>\\s*<a class="cd-skip"').test(html)) out.push(`${page}: the link that skips the bars is not the first thing on the page`);
  if (count(html, bars) !== 1) out.push(`${page}: the bars are not those of ${COPY}`);
  if (count(yearless(html), yearless(footer)) !== 1) out.push(`${page}: the footer is not that of ${COPY}`);
  if (count(html, '<footer') !== 1) out.push(`${page} has ${count(html, '<footer')} footers, not one`);
  if (!/<main\b[^>]*\bid="main"/.test(html)) out.push(`${page}: the link that skips the bars leads nowhere`);
  if (!html.includes(`<meta name="theme-color" content="${barColor}">`)) out.push(`${page}: theme-color is not ${barColor}, the color of the site bar`);
  return [...out, ...targetProblems(html, page)];
}

export const pageFrameProblems = (html, page) => sharedProblems(html, page, pageBars);
export const lostFrameProblems = (html, page) => sharedProblems(html, page, lostBars);

const attributesOf = (html, pattern) => pattern.exec(html)?.[0] ?? '';
const holds = (tag, ...parts) => parts.every((part) => tag.includes(part));

// The bar of the tool is VitePress's own in the documentation, because it holds the search and the switch too.
export function docsFrameProblems(html, page, isFirst) {
  const out = sharedProblems(html, page, docsSiteBar);
  const name = attributesOf(html, /<a class="title"[^>]*>/);
  const links = [...html.matchAll(/<a class="[^"]*\bVPNavBarMenuLink\b[^>]*>/g)].map(([tag]) => tag);
  if (!holds(name, `href="${HOME}"`, 'target="_self"')) out.push(`${page}: the name in the bar does not lead to ${HOME}`);
  if (links.length !== 2 || !holds(links[1], `href="${GITHUB}"`)) out.push(`${page}: the bar does not hold Docs and GitHub alone`);
  const current = isFirst ? 'page' : 'true';
  if (!holds(links[0] ?? '', `aria-current="${current}"`)) out.push(`${page}: the bar does not mark Docs with aria-current="${current}"`);
  return out;
}
