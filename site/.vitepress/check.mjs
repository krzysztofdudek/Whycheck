// Run: npm --prefix site run check, after the check of the page. Looks at the documentation in the built folder as a host and a search engine meet it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DOCS, DOCS_HOME, PATH } from '../theme/address.mjs';
import { dataProblems } from '../theme/article.mjs';
import { REPOSITORY } from '../theme/brand.ts';
import { cardProblems, metaOf, twitterProblems } from '../theme/card.mjs';
import { addedOn, changedOn } from '../theme/dates.mjs';
import { COPY, docsFrameProblems } from '../theme/frame-check.mjs';
import { authorProblems, iconLinkProblems, jsonLdOf, personProblems, SOFTWARE_ID } from '../theme/seo.mjs';
import { TOPICS } from '../theme/topics.mjs';
import { visitProblems } from '../theme/visits.mjs';

const SUFFIX = ' | Whycheck docs';
const SITE = `${DOCS_HOME}#website`;

const readIn = (dir, path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : null);
const titleOf = (html) => (metaOf(html, 'property', 'og:title')[0] ?? '').replace(SUFFIX, '');
const canonicalOf = (html) => /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1];

export function articleProblems(html, page) {
  const { nodes, problems: out } = jsonLdOf(html, page);
  if (out.length > 0) return out;
  const website = nodes.find((node) => node['@type'] === 'WebSite');
  const article = nodes.find((node) => node['@type'] === 'TechArticle');
  if (website?.['@id'] !== SITE) out.push(`${page}: the WebSite of the JSON-LD has the @id ${JSON.stringify(website?.['@id'])}, not ${SITE}`);
  if (article === undefined) return [...out, `${page}: the JSON-LD has no TechArticle`];
  const expected = {
    headline: titleOf(html),
    description: metaOf(html, 'name', 'description')[0],
    url: canonicalOf(html),
    inLanguage: /<html lang="([^"]*)"/.exec(html)?.[1],
  };
  for (const [key, value] of Object.entries(expected)) {
    if (!value || article[key] !== value) out.push(`${page}: the TechArticle's ${key} is ${JSON.stringify(article[key])}, not ${JSON.stringify(value)}`);
  }
  if (article.isPartOf?.['@id'] !== SITE) out.push(`${page}: the TechArticle is not part of the WebSite`);
  if (article.about?.['@id'] !== SOFTWARE_ID) out.push(`${page}: the TechArticle is not about ${SOFTWARE_ID}`);
  return [...out, ...personProblems(article.author, `${page}: the TechArticle`)];
}

const ADDRESSES = /<(?:a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g;
const addressesOf = (html) => [...new Set([...html.matchAll(ADDRESSES)].map((match) => match[1]))];

// Each address is whole: from the root and under PATH, on another host, or a place on the page. The first page is read without a slash at its end, where a relative address would leave the documentation.
export function addressProblems(html, page) {
  const isUnder = (address) => address === PATH || address.startsWith(`${PATH}/`);
  const isWhole = (address) => /^(?:https:\/\/|#)/.test(address) || isUnder(address);
  const out = addressesOf(html).filter((address) => !isWhole(address)).map((address) => `${page} names ${address}, which is not whole or leaves ${PATH}`);
  for (const address of addressesOf(html)) if (/^\/[^#]*\/(?:#|$)/.test(address)) out.push(`${page} names ${address}, which chrisdudek.com redirects to the address without the slash`);
  return out;
}

// Every link inside chrisdudek.com/toolbox/whycheck leads to a page that is there, and one with a # to a place on it.
export function linkProblems(pages, dir) {
  const files = new Map(pages.map(({ path, html }) => [path, html]));
  return pages.flatMap(({ file, path, html }) =>
    addressesOf(html).flatMap((address) => {
      if (address.startsWith('https:')) return [];
      const [to, place] = address.startsWith('#') ? [path, address.slice(1)] : address.split('#');
      const target = files.get(to);
      if (target === undefined) return to === PATH || existsSync(join(dir, to)) ? [] : [`${file} links to ${address}, which is not there`];
      return place === undefined || target.includes(` id="${decodeURIComponent(place)}"`) ? [] : [`${file} links to ${address}, and that page has no such place`];
    }),
  );
}

// `rewrites` of vercel.json: each address of a page leads to its file, and to nothing else.
export function rewriteProblems(dir) {
  const { rewrites = [] } = JSON.parse(readIn(dir, 'vercel.json') ?? '{}');
  return TOPICS.filter(({ path, file }) => !rewrites.some(({ source, destination }) => source === path && destination === `${DOCS}/${file}`)).map(({ path }) => `vercel.json does not lead ${path} to its page`);
}

export function llmsProblems(text, pages) {
  if (text === null) return ['llms.txt is missing'];
  const lines = text.split('\n');
  return pages.filter(({ address, html }) => !lines.includes(`- [${titleOf(html)}](${address}): ${metaOf(html, 'name', 'description')[0]}`)).map(({ file }) => `llms.txt does not list ${file} with its title, address and description`);
}

function pageProblems({ file, html, address, source, id }, { added, changed }) {
  const out = [...iconLinkProblems(html, file, PATH), ...cardProblems(html, file), ...twitterProblems(html, file), ...visitProblems(html, file)];
  if (canonicalOf(html) !== address) out.push(`${file}: the canonical address is ${canonicalOf(html)}, not ${address}`);
  if (metaOf(html, 'property', 'og:url')[0] !== address) out.push(`${file}: og:url is not ${address}`);
  if (/noindex/i.test(html)) out.push(`${file} says noindex`);
  out.push(...docsFrameProblems(html, file, id === 'index'), ...authorProblems(html, file), ...articleProblems(html, file), ...addressProblems(html, file));
  return [...out, ...dataProblems(html, file, { published: added.get(source), changed: changed.get(source) })];
}

export function docsProblems(dir, dates = { added: addedOn(REPOSITORY, 'docs'), changed: changedOn(REPOSITORY, 'docs') }) {
  const built = join(dir, DOCS);
  const pages = TOPICS.map((topic) => ({ ...topic, html: readIn(built, topic.file) }));
  const out = pages.filter(({ html }) => html === null).map(({ file, id }) => `${file} is missing, and docs/topics.json lists the page ${id}`);
  const there = pages.filter(({ html }) => html !== null);
  const known = TOPICS.map(({ file }) => file);
  const extra = existsSync(built) ? readdirSync(built).filter((name) => name.endsWith('.html') && !known.includes(name)) : [];
  out.push(...extra.map((name) => `${name} is no page of docs/topics.json`));
  out.push(...there.flatMap((page) => pageProblems(page, dates)), ...linkProblems(there, dir));
  return [...out, ...rewriteProblems(dir), ...llmsProblems(readIn(built, 'llms.txt'), there)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = resolve(process.argv[2]);
  const dates = { added: addedOn(REPOSITORY, 'docs'), changed: changedOn(REPOSITORY, 'docs') };
  const found = docsProblems(dir, dates);
  if (found.length > 0) {
    console.log(`docs: FAIL  ${found.length} problems in ${dir}`);
    for (const problem of found) console.log(`  ${problem}`);
    process.exit(1);
  }
  const passed = [
    `${TOPICS.length} pages below ${DOCS}, one for each of docs/topics.json, and vercel.json leads each address to its file`,
    `on each: the bars and the footer of ${COPY}, one footer, "Docs" marked, and target="_self" on every link to chrisdudek.com outside the documentation`,
    'on each: its canonical address, the icons, the card, the X card fields, and the data of its article with the steps the page shows',
    dates.changed.size === 0 ? 'no dates, because this clone does not hold the history of docs/' : 'the day git says the page last changed',
    'every link to a page and to a place on it, whole from the root and without a slash at the end',
    'llms.txt with each page',
  ];
  console.log(`docs: PASS  ${dir} has\n${passed.map((one) => `  ${one}`).join('\n')}`);
}
