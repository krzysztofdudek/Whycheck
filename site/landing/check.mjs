import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { HOME, PATH } from '../theme/address.mjs';
import { cardProblems, pngProblems, twitterProblems } from '../theme/card.mjs';
import { lostPageProblems } from '../theme/lost.mjs';
import { COPY, copyProblems, lostFrameProblems, pageFrameProblems } from '../theme/frame-check.mjs';
import { AUTHOR, authorProblems, iconFileProblems, iconLinkProblems } from '../theme/seo.mjs';
import { docsPages, sitemapProblems } from '../theme/sitemap.mjs';
import { rewrites as docsRewrites, TOPICS } from '../theme/topics.mjs';
import { visitProblems } from '../theme/visits.mjs';
import { graphProblems, llmsProblems } from './check-data.mjs';
import { dated, dateProblems, plain } from './words.mjs';

const UNDER = PATH.slice(1);
const PAGE = `${UNDER}/index.html`;

const metaOf = (html, attribute, name) => [...html.matchAll(new RegExp(`<meta ${attribute}="${name}" content="([^"]*)"`, 'g'))].map((match) => match[1]);
const count = (html, pattern) => (html.match(pattern) ?? []).length;
const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const EMBEDDED = /<(?:script|img|source|iframe)\b[^>]*\bsrc="([^"]+)"/g;
const LINKED = /<link rel="(?:stylesheet|preload|modulepreload|icon|apple-touch-icon)"[^>]*\bhref="([^"]+)"/g;

const loadedBy = (html) => [EMBEDDED, LINKED].flatMap((pattern) => [...html.matchAll(pattern)].map((match) => match[1]));
const isElsewhere = (address) => /^(?:https?:)?\/\//.test(address);

// What a browser asks for on its own: each address in the page and in its stylesheets lies in the folder, and none is on another host.
export function loadProblems(dir, name) {
  const html = readIn(dir, name);
  if (html === null) return [];
  const out = [];
  for (const address of new Set(loadedBy(html))) {
    if (isElsewhere(address)) out.push(`${name} loads ${address} from another host`);
    else if (!existsSync(join(dir, address))) out.push(`${name} loads ${address}, and there is no such file`);
  }
  if (/\{\{[\w:-]+\}\}/.test(html)) out.push(`${name} has a place that the build did not fill`);
  return out;
}

const fileOf = (dir, path, address) => join(address.startsWith('/') ? dir : dirname(join(dir, path)), address);

function sheetProblems(dir) {
  const out = [];
  for (const { path, text } of sheetsOf(dir)) {
    for (const [, address] of text.matchAll(/(?:url\(\s*|@import\s+(?=['"]))['"]?([^'")\s]+)/g)) {
      if (isElsewhere(address)) out.push(`${path} loads ${address} from another host`);
      else if (!address.startsWith('data:') && !existsSync(fileOf(dir, path, address))) out.push(`${path} loads ${address}, and there is no such file`);
    }
  }
  return out;
}

// A search engine and a screen reader get the sentence of the headline without the crossed-out word, which only the styles write.
const HEADLINE = 'Your AI agent remembers what you decided.';

// Whatever a script does on the page only adds to it: each command stands as text beside its button, and each agent of the choice has its commands.
export function openProblems(index) {
  const out = [];
  const main = /<main id="main"[^>]*>([\s\S]*)<\/main>/.exec(index);
  if (main === null) return ['index.html has no main#main'];
  const headline = plain(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(main[1])?.[1] ?? '');
  if (headline !== HEADLINE) out.push(`the h1 reads "${headline}", not "${HEADLINE}"`);
  if (/<[a-z][^>]*\shidden[\s>=]/.test(index)) out.push('index.html hides a part from a reader without JavaScript');
  const copies = count(index, /<button\b[^>]*\bdata-copy\b/g);
  const beside = count(index, /<pre><code>(?:(?!<\/pre>)[\s\S])+<\/code><\/pre><button type="button" data-copy\b/g);
  if (copies === 0 || copies !== beside) out.push(`${copies - beside} of ${copies} copy buttons have no command beside them`);
  const agents = [...index.matchAll(/<label for="agent-\d+">([^<]+)<\/label>/g)].map((match) => match[1]);
  for (const agent of agents) if (!index.includes(`<div class="tab" data-for="${agent}">`)) out.push(`the choice ${agent} has no commands`);
  return out;
}

const readIn = (dir, name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : null);

function titleProblems(index) {
  const out = [];
  if (count(index, /<h1[\s>]/g) !== 1) out.push(`index.html has ${count(index, /<h1[\s>]/g)} h1 elements, not one`);
  const title = decode(/<title>([^<]*)<\/title>/.exec(index)?.[1] ?? '');
  const named = /^Whycheck\b/.test(title) && /your AI agent remembers what you decided/i.test(title);
  if (!named || title.length > 60) out.push(`the title "${title}" does not start with Whycheck, lacks the category or is over 60 characters`);
  const description = decode(metaOf(index, 'name', 'description')[0] ?? '');
  if (description.length < 70 || description.length > 160) out.push(`the description has ${description.length} characters, outside 70 to 160`);
  return out;
}

function addressProblems(index) {
  const out = [];
  const canonical = [...index.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((match) => match[1]);
  if (canonical.length !== 1 || canonical[0] !== HOME) out.push(`the canonical address is ${JSON.stringify(canonical)}, not ${HOME} once`);
  for (const property of ['og:title', 'og:description', 'og:type', 'og:site_name', 'og:url']) {
    if (metaOf(index, 'property', property).length !== 1) out.push(`${property} is not there once`);
  }
  if (metaOf(index, 'property', 'og:url')[0] !== HOME) out.push(`og:url is not ${HOME}`);
  return out;
}

function cardFileProblems(dir) {
  const card = existsSync(join(dir, UNDER, 'og.png')) ? readFileSync(join(dir, UNDER, 'og.png')) : null;
  return card === null ? ['og.png is missing'] : pngProblems(card);
}

const filesIn = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'));

function sheetsOf(dir) {
  const own = [...(readIn(dir, PAGE) ?? '').matchAll(/<style>([\s\S]*?)<\/style>/g)].map((match) => ({ path: PAGE, text: match[1] }));
  if (!existsSync(join(dir, UNDER, 'assets'))) return own;
  const files = filesIn(join(dir, UNDER, 'assets')).filter((name) => name.endsWith('.css'));
  return [...own, ...files.map((name) => ({ path: `${UNDER}/assets/${name}`, text: readIn(dir, `${UNDER}/assets/${name}`) }))];
}

function structuredProblems(block, version) {
  const out = [];
  try {
    const graph = JSON.parse(block)['@graph'] ?? [];
    const types = graph.map((node) => node['@type']);
    const both = types.includes('WebSite') && types.includes('SoftwareApplication');
    if (!both) out.push(`the JSON-LD has the types ${JSON.stringify(types)}, without WebSite or SoftwareApplication`);
    const application = graph.find((node) => node['@type'] === 'SoftwareApplication') ?? {};
    if (application.softwareVersion !== version) out.push(`the JSON-LD names the version ${application.softwareVersion}, not ${version}`);
    if (/aggregateRating|"review"/.test(block)) out.push('the JSON-LD holds a rating or a review');
  } catch (error) {
    out.push(`the JSON-LD does not parse: ${error.message}`);
  }
  return out;
}

function versionProblems(index, version) {
  const out = [];
  if (!index.includes(`>${version}<`)) out.push(`index.html does not show the version ${version}`);
  const blocks = [...index.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  if (blocks.length !== 1) out.push(`index.html has ${blocks.length} JSON-LD blocks, not one`);
  else out.push(...structuredProblems(blocks[0], version));
  return out;
}

// The host answers the page itself, and only its bare address leads a reader to chrisdudek.com. A slash added here and taken away there would send the reader in a circle.
function hostProblems(dir) {
  try {
    const { redirects = [], rewrites = [], trailingSlash, cleanUrls } = JSON.parse(readIn(dir, 'vercel.json') ?? '');
    const out = [];
    if (!redirects.some(({ source, destination }) => source === '/' && destination === HOME)) out.push(`vercel.json has no redirect from / to ${HOME}`);
    if (redirects.length > 1) out.push('vercel.json redirects another address than /');
    for (const { source, destination } of rewrites) {
      const isDocs = docsRewrites().some((one) => one.source === source && one.destination === destination);
      if (!isDocs && (!source.startsWith(PATH) || !existsSync(join(dir, destination)))) out.push(`vercel.json rewrites ${source} to ${destination}, which is no built file below ${PATH}`);
    }
    if (trailingSlash !== undefined || cleanUrls !== undefined) out.push('vercel.json sets trailingSlash or cleanUrls, which redirect the page');
    return out;
  } catch {
    // Neither a missing file nor one that does not parse gives the host its headers.
    return ['vercel.json is missing or does not parse'];
  }
}

const NEVER = 'public, max-age=0, must-revalidate';

function keptFor(headers, address) {
  const matching = headers.filter(({ source }) => new RegExp(`^${source}$`).test(address)).flatMap((rule) => rule.headers);
  return matching.findLast(({ key }) => key === 'Cache-Control')?.value;
}

// chrisdudek.com may keep what this host sends for as long as it says, so words are asked for every time, and only a file whose folder has a hash for its name is kept for good.
export function cacheProblems(dir) {
  const { headers = [] } = JSON.parse(readIn(dir, 'vercel.json') ?? '{}');
  const out = [];
  for (const address of [PATH, ...['llms.txt', 'sitemap.xml'].map((name) => `${PATH}/${name}`)]) {
    if (keptFor(headers, address) !== NEVER) out.push(`vercel.json lets a cache keep ${address}: ${keptFor(headers, address)}`);
  }
  for (const name of filesIn(join(dir, UNDER)).filter((one) => !one.startsWith('docs/'))) {
    const forever = /immutable/.test(keptFor(headers, `${PATH}/${name}`) ?? '');
    if (forever !== /^assets\/[0-9a-f]{10}\//.test(name)) out.push(`vercel.json keeps ${PATH}/${name} ${forever ? 'for good, and its name has no hash' : 'for a while, and its name has a hash'}`);
  }
  return out;
}

export function problems(dir, version) {
  const index = readIn(dir, PAGE);
  if (index === null) return [`${PAGE} is missing`];
  const out = [...titleProblems(index), ...addressProblems(index), ...cardProblems(index, PAGE), ...cardFileProblems(dir)];
  if (/noindex/i.test(index)) out.push(`${PAGE} says noindex`);
  const robots = metaOf(index, 'name', 'robots');
  if (robots.length !== 1 || !robots[0].includes('max-image-preview:large')) out.push(`robots is ${JSON.stringify(robots)}, not once with a large preview of the picture`);
  out.push(...openProblems(index), ...versionProblems(index, version));
  out.push(...lostPageProblems(readIn(dir, '404.html'), PATH), ...hostProblems(dir));
  if (existsSync(join(dir, 'vercel.json'))) out.push(...cacheProblems(dir));
  out.push(...loadProblems(dir, PAGE), ...loadProblems(dir, '404.html'), ...sheetProblems(dir));
  return out;
}

// The day the words of the page last changed stands in words.json, and the structured data gives that day.
export function dayProblems(index) {
  const { date } = dated();
  const out = dateProblems(index, dated());
  if (!index.includes(`"dateModified":"${date}"`)) out.push(`the JSON-LD does not say that the page changed on ${date}`);
  return out;
}

const ADDRESSED = /(?:\b(?:href|src|srcset|poster)="|url\(\s*['"]?)(\/(?!\/)[^"')\s]*)/g;

const isOutside = (address) => address !== PATH && !address.startsWith(`${PATH}/`) && !address.startsWith(`${PATH}#`);

// chrisdudek.com serves the page at PATH and passes on only what lies under it, so an address of the page that starts elsewhere answers there with a page of that site.
export function pathProblems(dir) {
  return [PAGE, '404.html'].flatMap((name) => {
    const addresses = [...(readIn(dir, name) ?? '').matchAll(ADDRESSED)].map((match) => match[1]);
    return [...new Set(addresses.filter(isOutside))].map((address) => `${name} names ${address}, outside ${PATH}`);
  });
}

// VitePress builds the documentation after the page, and .vitepress/check.mjs looks whether each of its pages is there.
const DOCUMENTED = TOPICS.map(({ path }) => path);

export function linkProblems(dir) {
  const isBuilt = (path) => [path, `${path}/index.html`].some((file) => /\.\w+$/.test(file) && existsSync(join(dir, file)));
  return [PAGE, '404.html'].flatMap((name) => {
    const html = readIn(dir, name) ?? '';
    const links = [...new Set([...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map((match) => match[1]))];
    const lost = links.filter((link) => link.startsWith('/') && !DOCUMENTED.includes(link) && !isBuilt(link));
    const loose = links.filter((link) => link.startsWith('#') && !html.includes(` id="${link.slice(1)}"`));
    return [...lost, ...loose].map((link) => `${name} links to ${link}, which is not there`);
  });
}

export function siteProblems(dir, facts) {
  const index = readIn(dir, PAGE);
  if (index === null) return [`${PAGE} is missing`];
  const lost = readIn(dir, '404.html') ?? '';
  const icons = [...iconLinkProblems(index, PAGE, PATH), ...iconLinkProblems(lost, '404.html', PATH), ...iconFileProblems(join(dir, UNDER))];
  const page = [...twitterProblems(index, PAGE), ...authorProblems(index, PAGE), ...graphProblems(index)];
  const visits = [...visitProblems(index, PAGE), ...visitProblems(lost, '404.html')];
  const frame = [...copyProblems(), ...pageFrameProblems(index, PAGE), ...lostFrameProblems(lost, '404.html')];
  return [...frame, ...icons, ...pathProblems(dir), ...linkProblems(dir), ...page, ...visits, ...dayProblems(index), ...llmsProblems(readIn(dir, `${UNDER}/llms.txt`), facts), ...sitemapProblems(readIn(dir, `${UNDER}/sitemap.xml`), [{ address: HOME, date: dated().date }, ...docsPages()])];
}

export const PHONE_WIDTHS = [320, 360, 390];

function ruleList(css) {
  const rules = [];
  const walk = (text, inside) => {
    let at = 0;
    while (at < text.length) {
      const open = text.indexOf('{', at);
      if (open === -1) break;
      let depth = 1;
      let end = open + 1;
      while (end < text.length && depth > 0) {
        if (text[end] === '{') depth++;
        else if (text[end] === '}') depth--;
        end++;
      }
      const head = text.slice(at, open).trim();
      const body = text.slice(open + 1, end - 1);
      if (head.startsWith('@media')) {
        const max = /max-width\s*:\s*(\d+)px/.exec(head);
        const min = /min-width\s*:\s*(\d+)px/.exec(head);
        walk(body, { max: Math.min(inside.max, max ? Number(max[1]) : Infinity), min: Math.max(inside.min, min ? Number(min[1]) : 0) });
      } else if (!head.startsWith('@')) rules.push({ selectors: head.split(',').map((selector) => selector.trim()), body, ...inside });
      at = end;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), { max: Infinity, min: 0 });
  return rules;
}

function trackCount(value) {
  let tracks = 0;
  let depth = 0;
  let word = false;
  for (const char of value.trim()) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (/\s/.test(char) && depth === 0) word = false;
    else if (!word) {
      word = true;
      tracks++;
    }
  }
  const repeated = /^repeat\(\s*(\d+)\s*,/.exec(value.trim());
  return repeated ? Number(repeated[1]) : tracks;
}

function columnsAt(rules, width) {
  const columns = new Map();
  for (const rule of rules) {
    if (width > rule.max || width < rule.min) continue;
    const value = /(?:^|;)\s*grid-template-columns\s*:\s*([^;]+)/.exec(rule.body)?.[1];
    if (value !== undefined) for (const selector of rule.selectors) columns.set(selector, value.trim());
  }
  return columns;
}

export function phoneProblems(dir) {
  const sheets = sheetsOf(dir);
  if (sheets.length === 0) return ['the page has no styles'];
  const rules = sheets.flatMap(({ text }) => ruleList(text));
  const out = [];
  for (const width of PHONE_WIDTHS) {
    for (const [selector, value] of columnsAt(rules, width)) {
      if (selector === 'tr') continue; // The cells of one row are compared with each other, so they stay side by side.
      const tracks = trackCount(value);
      if (tracks > 1) out.push(`at ${width} px ${selector} keeps ${tracks} columns (${value}), so its blocks stand side by side on a phone`);
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [dir, manifest] = process.argv.slice(2);
  const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
  const { facts } = await import('./facts.ts');
  const found = [...problems(dir, version), ...phoneProblems(dir), ...siteProblems(dir, facts())];
  if (found.length > 0) {
    console.log(`landing: FAIL  ${found.length} problems in ${dir}`);
    for (const problem of found) console.log(`  ${problem}`);
    process.exit(1);
  }
  const passed = [
    `the page at ${PATH}, and every address of the page and of 404.html under it`,
    'its title, description, canonical address, Open Graph, its card and the X card fields',
    'one h1, which leaves the crossed-out word to the styles, and every command as text beside its button',
    `JSON-LD for ${version} with the ids of the site, the page, the tool and ${AUTHOR.name}, and the questions of the page`,
    'the day its words last changed',
    "the icons drawn from site/theme/icon.svg and a link to the author",
    `the bars and the footer of ${COPY}, one footer, and target="_self" on every link to chrisdudek.com outside the documentation`,
    'llms.txt, a 404 page, and sitemap.xml with the page and each page of docs/topics.json, each with the day it last changed',
    'vercel.json, which redirects / alone and keeps only files with a hash for good',
    'every file it loads on its own host',
    `no grid of more than one column at ${PHONE_WIDTHS.join(', ')} px`,
  ];
  console.log(`landing: PASS  ${dir} has\n${passed.map((one) => `  ${one}`).join('\n')}`);
}
