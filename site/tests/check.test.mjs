import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cacheProblems, linkProblems, pathProblems, phoneProblems, problems, siteProblems } from '../landing/check.mjs';
import { site } from '../landing/build.mjs';
import { facts } from '../landing/facts.ts';
import { plain, typeset } from '../landing/words.mjs';
import { manifest } from '../theme/brand.ts';
import { builtIn, cardTags, HOME, inTemp, PATH, png, read, write } from './bench.mjs';

const PAGE = 'toolbox/whycheck/index.html';
const FONT = 'toolbox/whycheck/assets/0123456789/fonts/a.woff2';
const HOST = read('site/landing/public/vercel.json');
const INDEX = [
  '<title>Whycheck: your AI agent remembers what you decided</title>',
  '<meta name="description" content="Whycheck keeps what people decided beside the code, and tells your coding agent who decided a line before it changes it.">',
  `<link rel="canonical" href="${HOME}">`,
  `<meta property="og:type" content="website"><meta property="og:site_name" content="Chris Dudek"><meta property="og:title" content="Whycheck"><meta property="og:description" content="x"><meta property="og:url" content="${HOME}">`,
  cardTags(),
  '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite"},{"@type":"SoftwareApplication","softwareVersion":"1.2.3"}]}</script>',
  '<meta name="robots" content="index, follow, max-image-preview:large">',
  `<style>@font-face{src:url('/${FONT}')}</style>`,
  '<main id="main" tabindex="-1"><h1>Your AI agent <br><span aria-hidden="true"></span><b>remembers</b> what you&nbsp;decided.</h1>',
  '<input type="radio" name="agent" id="agent-1" checked><label for="agent-1">Codex</label><div class="tab" data-for="Codex">',
  '<div class="copy"><pre><code><span class="l">npm install</span></code></pre><button type="button" data-copy aria-label="Copy">Copy</button></div></div>',
  '<span class="version">1.2.3</span></main>',
].join('\n');
const GOOD = {
  [PAGE]: INDEX,
  [FONT]: 'a font',
  'toolbox/whycheck/og.png': png(1200, 630),
  '404.html': `<h1>This address has no page.</h1><a href="${PATH}">Whycheck home</a>`,
  'vercel.json': HOST,
};

const checked = (files, check = (dir) => problems(dir, '1.2.3')) => inTemp((dir) => (write(dir, files), check(dir)));
const withIndex = (from, to) => checked({ ...GOOD, [PAGE]: INDEX.replace(from, to) });

test('the check passes a page with its head, its data, its 404 page and vercel.json, and names each fault planted in one', () => {
  assert.deepEqual(checked(GOOD), []);
  assert.deepEqual(withIndex('</main>', '<h1>x</h1></main>'), ['index.html has 2 h1 elements, not one']);
  assert.deepEqual(withIndex(`href="${HOME}">`, `href="${HOME}/">`), [`the canonical address is ["${HOME}/"], not ${HOME} once`]);
  assert.deepEqual(withIndex('"softwareVersion":"1.2.3"', '"softwareVersion":"1.2.2","aggregateRating":{}'), ['the JSON-LD names the version 1.2.2, not 1.2.3', 'the JSON-LD holds a rating or a review']);
  assert.deepEqual(withIndex('>1.2.3<', '>1.2<'), ['index.html does not show the version 1.2.3']);
  assert.deepEqual(withIndex('<title>Whycheck: your', '<title>The tool: your').length, 1);
  assert.deepEqual(withIndex(/<meta name="twitter:card"[^>]*>/, ''), [`${PAGE}: twitter:card is [], not summary_large_image once`]);
  assert.deepEqual(checked({ ...GOOD, '404.html': '<h1>x</h1><script type="module" src="/app.js"></script>' }), [`404.html has no link to ${PATH}`, '404.html loads /app.js, and there is no such file']);
  assert.deepEqual(checked({ ...GOOD, 'toolbox/whycheck/og.png': png(1200, 600) }), ['og.png is 1200 by 600, not 1200 by 630']);
  assert.deepEqual(checked({ [PAGE]: INDEX }), ['og.png is missing', '404.html is missing', 'vercel.json is missing or does not parse', `${PAGE} loads /${FONT}, and there is no such file`]);
  assert.deepEqual(checked({}), [`${PAGE} is missing`]);
});

test('the check wants every file on its own host, a headline without the crossed-out word, and every command open to a reader without JavaScript', () => {
  assert.deepEqual(withIndex('<title>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2"><title>'), [`${PAGE} loads https://fonts.googleapis.com/css2 from another host`]);
  assert.deepEqual(withIndex('<title>', '<img src="/film/x.jpg"><title>'), [`${PAGE} loads /film/x.jpg, and there is no such file`]);
  assert.deepEqual(withIndex('</span></main>', '</span>{{price}}</main>'), [`${PAGE} has a place that the build did not fill`]);
  assert.deepEqual(withIndex(`url('/${FONT}')`, "url('https://fonts.googleapis.com/a')"), [`${PAGE} loads https://fonts.googleapis.com/a from another host`]);
  assert.deepEqual(withIndex('<b>remembers</b>', 'forgets <b>remembers</b>'), ['the h1 reads "Your AI agent forgets remembers what you decided.", not "Your AI agent remembers what you decided."']);
  assert.deepEqual(withIndex('<div class="tab"', '<div hidden class="tab"'), ['index.html hides a part from a reader without JavaScript', 'the choice Codex has no commands']);
  assert.deepEqual(withIndex('data-for="Codex"', 'data-for="Other"'), ['the choice Codex has no commands']);
  assert.deepEqual(withIndex('<pre><code><span class="l">npm install</span></code></pre>', ''), ['1 of 1 copy buttons have no command beside them']);
  assert.deepEqual(withIndex('<main id="main"', '<main id="other"'), ['index.html has no main#main']);
  assert.deepEqual(withIndex('max-image-preview:large', 'max-image-preview:none'), ['robots is ["index, follow, max-image-preview:none"], not once with a large preview of the picture']);
  assert.deepEqual(withIndex('content="index, follow', 'content="noindex, follow'), [`${PAGE} says noindex`]);
});

const hosted = (change) => {
  const config = JSON.parse(HOST);
  change(config);
  return checked({ ...GOOD, 'vercel.json': JSON.stringify(config) });
};
const keepOf = (config, source) => config.headers.find((rule) => rule.source === source).headers[0];

test('the host redirects / alone, adds and takes no slash, and rewrites only to a built file', () => {
  assert.deepEqual(hosted((config) => (config.redirects[0].source = '/x')), [`vercel.json has no redirect from / to ${HOME}`]);
  assert.deepEqual(hosted((config) => config.redirects.push({ source: PATH, destination: HOME })), ['vercel.json redirects another address than /']);
  for (const key of ['trailingSlash', 'cleanUrls']) assert.deepEqual(hosted((config) => (config[key] = false)), ['vercel.json sets trailingSlash or cleanUrls, which redirect the page']);
  assert.deepEqual(hosted((config) => (config.rewrites = [{ source: PATH, destination: `/${PAGE}` }])), []);
  assert.deepEqual(hosted((config) => (config.rewrites = [{ source: `${PATH}/docs/nothing`, destination: `${PATH}/docs/nothing.html` }])), [`vercel.json rewrites ${PATH}/docs/nothing to ${PATH}/docs/nothing.html, which is no built file below ${PATH}`]);
  assert.deepEqual(JSON.parse(HOST).redirects, [{ source: '/', destination: HOME, permanent: false }]);
});

test('a cache keeps for good only what has a hash for its folder, and asks for the page, llms.txt and the sitemap every time', () => {
  assert.deepEqual(hosted((config) => (keepOf(config, PATH).value = 'public, max-age=600')), [`vercel.json lets a cache keep ${PATH}: public, max-age=600`]);
  assert.deepEqual(hosted((config) => (config.headers = config.headers.filter((rule) => rule.source !== `${PATH}/(llms.txt|sitemap.xml)`))), ['llms.txt', 'sitemap.xml'].map((name) => `vercel.json lets a cache keep ${PATH}/${name}: undefined`));
  assert.deepEqual(hosted((config) => (keepOf(config, `${PATH}/assets/(.*)`).value = 'public, max-age=60')), [`vercel.json keeps /${FONT} for a while, and its name has a hash`]);
  assert.deepEqual(checked({ ...GOOD, 'toolbox/whycheck/assets/a.css': '' }, cacheProblems), [`vercel.json keeps ${PATH}/assets/a.css for good, and its name has no hash`]);
});

test('every address of the page and of 404.html lies under its path', () => {
  assert.deepEqual(checked(GOOD, pathProblems), []);
  const outside = { ...GOOD, [PAGE]: `${INDEX}<a href="/">x</a><style>a{background:url('/assets/x.png')}</style>`, '404.html': `<img src="${PATH}-old/x.png"><a href="https://example.com/">x</a>` };
  assert.deepEqual(checked(outside, pathProblems), [`${PAGE} names /, outside ${PATH}`, `${PAGE} names /assets/x.png, outside ${PATH}`, `404.html names ${PATH}-old/x.png, outside ${PATH}`]);
});

test('every link inside the page leads to a part or a file that is there, and only the documentation may be missing, by the names of its topics', () => {
  const linked = (links, more = {}) => checked({ [PAGE]: links.map((link) => `<a class="x" href="${link}">x</a>`).join(''), ...more }, linkProblems);
  assert.deepEqual(linked([PATH, `${PATH}/docs`, 'https://example.com/']), []);
  assert.deepEqual(linked(['#start', `${PATH}/docs/nothing`, '/toolbox/lawcheck']), [`${PAGE} links to ${PATH}/docs/nothing, which is not there`, `${PAGE} links to /toolbox/lawcheck, which is not there`, `${PAGE} links to #start, which is not there`]);
  assert.deepEqual(linked([`${PATH}/docs/nothing`], { 'toolbox/whycheck/docs/nothing/index.html': 'x' }), []);
});

const SHEET = '.pair{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr)}@media(max-width:860px){.pair{grid-template-columns:minmax(0,1fr)}}@media(max-width:400px){.bar{gap:8px}}';
const styled = (css) => checked({ [PAGE]: css === null ? '' : `<style>${css}</style>` }, phoneProblems);

test('the check names a grid that keeps two columns on a phone', () => {
  assert.deepEqual(styled(SHEET), []);
  const kept = [320, 360, 390].map((width) => `at ${width} px .pair keeps 2 columns (minmax(0,5fr) minmax(0,7fr)), so its blocks stand side by side on a phone`);
  assert.deepEqual(styled(SHEET.replace('max-width:860px', 'max-width:300px')), kept);
  assert.deepEqual(styled(SHEET.replace('max-width:860px', 'min-width:861px')), kept);
  assert.deepEqual(styled(null), ['the page has no styles']);
});

test('the built page passes its whole check, and shows without JavaScript the facts of the repository', () => {
  inTemp((dir) => {
    const out = builtIn(dir);
    assert.deepEqual([...problems(out, manifest.version), ...phoneProblems(out), ...siteProblems(out, facts())], []);
  });
  const shown = facts();
  const page = plain(/<body>[\s\S]*<\/body>/.exec(site().texts[PAGE])[0]);
  const said = [...Object.values(shown.said), ...shown.limits.map(({ text }) => text), ...shown.checks.map(({ text }) => text), shown.cost.check, shown.cost.review];
  for (const text of said) assert.ok(page.includes(plain(typeset(text))), text);
  for (const text of [...shown.install, ...shown.gate, ...Object.values(shown.agents).flat(), `Whycheck ${manifest.version}, ${shown.license}.`]) assert.ok(page.includes(text), text);
});
