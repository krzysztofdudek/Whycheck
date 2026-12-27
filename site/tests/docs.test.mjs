import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { addressProblems, docsProblems, linkProblems } from '../.vitepress/check.mjs';
import { heads, headProblems, llms, SITE_NAME, structured } from '../.vitepress/head.ts';
import { labelOf } from '../.vitepress/labels.ts';
import { site } from '../landing/build.mjs';
import { shownTrail } from '../theme/article.mjs';
import { REPOSITORY } from '../theme/brand.ts';
import { cardHead, twitterHead } from '../theme/card.mjs';
import { serverOf } from '../theme/layout/serve.mjs';
import { depth, finding, isFinding, printed, verdict } from '../theme/printed.mjs';
import { AUTHOR, iconHead, jsonLdOf, jsonLdText } from '../theme/seo.mjs';
import { docsPages, pagesOf } from '../theme/sitemap.mjs';
import { TOPICS } from '../theme/topics.mjs';
import { countVisits } from '../theme/visits.mjs';
import { docsFrame, HOME, ICON_FILES, inTemp, PATH, read, tagsOf, write } from './bench.mjs';

const DOCS = `${PATH}/docs`;
const textOf = (id) => read(`docs/${id}.md`);
const DATES = { published: '2026-12-20', changed: '2026-12-27' };
const dates = { added: new Map(TOPICS.map(({ source }) => [source, DATES.published])), changed: new Map(TOPICS.map(({ source }) => [source, DATES.changed])) };

// A page as VitePress builds it, as far as the check reads it.
function pageOf(id, body = '') {
  const [head, topic] = [heads.find((one) => one.id === id), TOPICS.find((one) => one.id === id)];
  const heading = id === 'index' ? 'Whycheck documentation' : topic.title;
  const steps = id === 'index' ? [] : [['Whycheck', `${HOME}" target="_self`], ['Documentation', DOCS], [heading]];
  const trail = steps.map(([name, href]) => `<li>${href ? `<a href="${href}">${name}</a>` : `<span aria-current="page">${name}</span>`}</li>`).join('');
  const meta = (attribute, name, content) => `<meta ${attribute}="${name}" content="${content}">`;
  return [
    '<html lang="en"><head>',
    tagsOf([...iconHead(PATH), ...cardHead(), ...twitterHead(head.title, head.description)]),
    `<link rel="canonical" href="${head.url}">`,
    meta('name', 'description', head.description), meta('property', 'og:site_name', SITE_NAME), meta('property', 'og:title', head.title), meta('property', 'og:description', head.description), meta('property', 'og:url', head.url),
    `<script>${countVisits}</script><script type="application/ld+json">${jsonLdText(structured(head, DATES, steps.map(([name]) => name)))}</script>`,
    docsFrame.open(id === 'index'),
    steps.length > 0 ? `<nav aria-label="Breadcrumb"><ol>${trail}</ol></nav>` : '',
    `<h1 id="top">${heading}</h1>${body}<p>This page changed on <time datetime="${DATES.changed}">27 December 2026</time>.</p>`,
    `<a href="${AUTHOR.url}" target="_self">${AUTHOR.name}</a>${docsFrame.close}`,
  ].join('\n');
}

const built = (change = {}) => ({
  'vercel.json': site().texts['vercel.json'],
  'toolbox/whycheck/index.html': 'the page',
  ...Object.fromEntries(ICON_FILES.map((name) => [`toolbox/whycheck/${name}`, 'an icon'])),
  '404.html': '<h1>This address has no page.</h1>',
  [`${DOCS.slice(1)}/llms.txt`]: llms(),
  ...Object.fromEntries(TOPICS.map(({ id, file }) => [`${DOCS.slice(1)}/${file}`, pageOf(id)])),
  ...Object.fromEntries(Object.entries(change).map(([name, text]) => [name.includes('.json') ? name : `${DOCS.slice(1)}/${name}`, text])),
});
const checked = (files) => inTemp((dir) => (write(dir, files), docsProblems(dir, dates)));

test('each page of the documentation has a title and a description of its own, in whole sentences, with no number that the page does not say', () => {
  assert.deepEqual(heads.map(({ id }) => id), JSON.parse(read('docs/topics.json')).map(({ id }) => id));
  assert.deepEqual(headProblems(heads, textOf), []);
  const [index, second, ...rest] = heads;
  const faults = (change) => headProblems([index, { ...second, ...change }, ...rest], textOf);
  assert.deepEqual(faults({ title: 'Long title '.repeat(6) }), ['install: the title has 66 characters, over 60']);
  assert.deepEqual(faults({ description: 'Too short.' }), ['install: the description has 10 characters, outside 110 to 155']);
  assert.deepEqual(faults({ description: `${second.description.slice(0, 118)}…` }), ['install: the description is not made of whole sentences without a double quote']);
  assert.deepEqual(faults({ title: 'Install it in 97 steps' }), ['install: the title or the description says 97, and the page does not']);
  assert.deepEqual(faults({ related: ['install', 'gone'] }), ['install: the related page install is not another page of docs/topics.json', 'install: the related page gone is not another page of docs/topics.json']);
  assert.deepEqual(faults({ title: index.title }), [`two pages have the title ${JSON.stringify(index.title)}`]);
  assert.deepEqual(headProblems([index, ...rest], textOf).slice(-1), ['pages.json names install, which is not a page of docs/topics.json']);
});

test('the web shows the pages of docs/ and no other, and the check names a page that is missing, one too many, and an address that vercel.json leads nowhere', () => {
  assert.deepEqual(checked(built()), []);
  assert.match(read('site/.vitepress/config.ts'), /srcDir: '\.\.\/docs',/);
  assert.deepEqual(readdirSync(join(REPOSITORY, 'site/.vitepress'), { recursive: true }).filter((name) => String(name).endsWith('.md')), []);
  const { [`${DOCS.slice(1)}/ci.html`]: gone, ...rest } = built();
  assert.ok(gone);
  assert.deepEqual(checked(rest), ['ci.html is missing, and docs/topics.json lists the page ci']);
  assert.deepEqual(checked(built({ 'only-here.html': 'x' })), ['only-here.html is no page of docs/topics.json']);
  const host = JSON.parse(site().texts['vercel.json']);
  assert.deepEqual(checked(built({ 'vercel.json': JSON.stringify({ ...host, rewrites: host.rewrites.slice(1) }) })), [`vercel.json does not lead ${DOCS} to its page`]);
  assert.deepEqual(checked(built({ 'llms.txt': llms().replace(/\n- \[Install Whycheck[^\n]*/, '') })), ['llms.txt does not list install.html with its title, address and description']);
});

test('the check names a wrong address, a wrong day, a missing icon, a hidden page and a trail that the data does not repeat', () => {
  const withInstall = (from, to) => checked(built({ 'install.html': pageOf('install').replace(from, to) }));
  assert.deepEqual(withInstall(`<link rel="canonical" href="${HOME}/docs/install">`, `<link rel="canonical" href="${HOME}/docs/install.html">`).slice(0, 1), [`install.html: the canonical address is ${HOME}/docs/install.html, not ${HOME}/docs/install`]);
  assert.deepEqual(withInstall('datetime="2026-12-27"', 'datetime="2026-12-26"'), ['install.html: the page says it changed on "2026-12-26", and git says "2026-12-27"']);
  assert.deepEqual(withInstall('"datePublished":"2026-12-20"', '"datePublished":"2026-12-21"'), ['install.html: the TechArticle\'s datePublished is "2026-12-21", not "2026-12-20"']);
  assert.deepEqual(withInstall('</head>', '<meta name="robots" content="noindex"></head>'), ['install.html says noindex']);
  assert.deepEqual(withInstall('sizes="192x192"', 'sizes="64x64"').length, 1);
  assert.deepEqual(withInstall(`<li><a href="${HOME}" target="_self">Whycheck</a></li>`, '').map((one) => one.split(' says ')[0]), ['install.html: the BreadcrumbList', `install.html: the first step above the title does not lead to ${HOME}`]);
  assert.deepEqual(shownTrail(pageOf('install')).map(({ name }) => name), ['Whycheck', 'Documentation', 'Install']);
});

test('every address on a page is whole and has no slash at its end, and every link leads to a page and to a place on it', () => {
  const link = (address) => `<a class="x" href="${address}">y</a>`;
  for (const address of [PATH, DOCS, `${DOCS}/ci#a`, '#top', 'https://example.com/']) assert.deepEqual(addressProblems(link(address), 'a.html'), [], address);
  for (const address of ['./ci', 'ci', '/ci', `${PATH}-old`, '//example.org/x']) assert.deepEqual(addressProblems(link(address), 'a.html'), [`a.html names ${address}, which is not whole or leaves ${PATH}`], address);
  for (const address of [`${DOCS}/`, `${DOCS}/#a`]) assert.deepEqual(addressProblems(link(address), 'a.html'), [`a.html names ${address}, which chrisdudek.com redirects to the address without the slash`]);
  const linked = (address) => inTemp((dir) => linkProblems([{ file: 'a.html', path: `${DOCS}/a`, html: `<h2 id="here">x</h2>${link(address)}` }], dir));
  for (const address of [PATH, '#here', `${DOCS}/a#here`, 'https://example.com/']) assert.deepEqual(linked(address), [], address);
  assert.deepEqual(linked(`${DOCS}/b`), [`a.html links to ${DOCS}/b, which is not there`]);
  for (const address of ['#there', `${DOCS}/a#there`]) assert.deepEqual(linked(address), [`a.html links to ${address}, and that page has no such place`]);
});

test('the host answers each address of the documentation with its page and no redirect, and a missing one with the 404 page', async () => {
  await inTempServed(built(), async (get) => {
    for (const { id, path } of TOPICS) {
      const answer = await get(path);
      assert.equal(answer.status, 200, path);
      assert.match(answer.headers.get('cache-control'), /max-age=0, must-revalidate/);
      assert.ok((await answer.text()).includes(`<link rel="canonical" href="${heads.find((head) => head.id === id).url}">`), path);
    }
    const missing = await get(`${DOCS}/nothing`);
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /This address has no page/);
    assert.equal((await get('/')).headers.get('location'), HOME);
  });
});

async function inTempServed(files, use) {
  const dir = mkdtempSync(join(tmpdir(), 'whycheck-docs-'));
  write(dir, files);
  const server = serverOf(dir).listen(0, '127.0.0.1');
  try {
    await new Promise((done) => { server.once('listening', done); });
    await use((path) => fetch(`http://127.0.0.1:${server.address().port}${path}`, { redirect: 'manual' }));
  } finally {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the one sitemap lists the page and every page of the documentation, and llms.txt of the page says what each is for', () => {
  const listed = pagesOf(site().texts['toolbox/whycheck/sitemap.xml']);
  assert.deepEqual(listed.map(({ address }) => address), [HOME, ...TOPICS.map(({ address }) => address)]);
  assert.deepEqual(listed.slice(1), docsPages());
  const lines = site().texts['toolbox/whycheck/llms.txt'].split('\n');
  for (const { name, id, description, url } of heads.slice(1)) assert.ok(lines.includes(`- [Documentation: ${TOPICS.find((topic) => topic.id === id).title}](${url}): ${description}`), name);
  // Only a clone with the whole history knows the day of each page.
  assert.match(read('.github/workflows/landing.yml'), /fetch-depth: 0/);
});

test('the page names the site of the documentation as that site names itself', () => {
  const nodeOf = (html, type) => jsonLdOf(html, 'p').nodes.find((node) => node['@type'] === type);
  const website = nodeOf(pageOf('install'), 'WebSite');
  const help = nodeOf(site().texts['toolbox/whycheck/index.html'], 'SoftwareApplication').softwareHelp;
  assert.deepEqual(help, Object.fromEntries(Object.keys(help).map((key) => [key, website[key]])));
  assert.equal(help['@id'], `${HOME}/docs#website`);
});

test('the bar of a block of code names the file that the text before it names, else the terminal, a file of .whycheck or the language', () => {
  const label = (language, content, before = '') => labelOf({ language, content, before });
  assert.equal(label('text', '$ whycheck check\n'), 'Terminal');
  assert.equal(label('output', 'whycheck: PASS   2 sentences\n'), 'Terminal');
  assert.equal(label('text', 'Who: Ania\n', '`.whycheck/sources/2026-12-27 Ania, prices.md`:'), '.whycheck/sources/2026-12-27 Ania, prices.md');
  assert.equal(label('yaml', 'at: x\n', 'It holds `at`. `.whycheck/questions/<area>.yaml` holds questions for it:'), '.whycheck/questions/<area>.yaml');
  assert.equal(label('yaml', 'lost ticket:\n  text: A lost ticket costs 50 dollars.\n'), '.whycheck/graph/parking.yaml');
  assert.equal(label('yaml', 'run: { "**/*.py": "python3 x.py" }\n'), '.whycheck/config.yaml');
  assert.equal(label('js', 'const HOUR = 6;\n', 'Write `src/fee.mjs`:'), 'src/fee.mjs');
  assert.equal(label('js', 'const HOUR = 6;\n'), 'JavaScript');
});

test('the kind of a finding is red only over the line that says why, and how a check ended has its color', () => {
  assert.equal(printed('broken      lost ticket'), '<b>broken</b>      lost ticket');
  assert.ok(isFinding('   why:  nobody approved it') && !isFinding('unread    An hour costs 6 dollars.') && !isFinding(undefined));
  assert.equal(finding('<span>no yes      most for a stay</span>'), '<span><b>no yes</b>      most for a stay</span>');
  assert.equal(verdict('whycheck: PASS   2 sentences'), 'whycheck: <b class="pass">PASS</b>   2 sentences');
  assert.equal(verdict('whycheck: FAIL'), 'whycheck: <b>FAIL</b>');
  assert.equal(verdict('whycheck: NOT YET, questions wait'), 'whycheck: <b class="warns">NOT YET</b>, questions wait');
  assert.deepEqual(['a', '  a', '   a', '    a', `${' '.repeat(20)}a`].map(depth), [0, 2, 2, 4, 8]);
});
