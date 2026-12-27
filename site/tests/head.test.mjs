import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { site } from '../landing/build.mjs';
import { graphProblems, llmsProblems } from '../landing/check-data.mjs';
import { facts } from '../landing/facts.ts';
import { dated, plain } from '../landing/words.mjs';
import { REPOSITORY } from '../theme/brand.ts';
import { CARD, cardHead, cardProblems, pngProblems, twitterHead, twitterProblems } from '../theme/card.mjs';
import { FINDING } from '../theme/og.mjs';
import { AUTHOR, authorProblems, copyIcons, icoOf, iconFileProblems, iconHead, iconLinkProblems, pngOf } from '../theme/seo.mjs';
import { docsPages, sitemap, sitemapProblems } from '../theme/sitemap.mjs';
import { countVisits, visitProblems, VISITS } from '../theme/visits.mjs';
import { cardTags, HOME, inTemp, PATH, png, read, tagsOf } from './bench.mjs';

const INDEX = site().texts['toolbox/whycheck/index.html'];

test('the card is a PNG of 1200 by 630 pixels under 300 KB that the page names by its full address with its text', () => {
  assert.deepEqual(pngProblems(readFileSync(join(REPOSITORY, 'site/landing/public/og.png'))), []);
  assert.equal(CARD.url, `${HOME}/og.png`);
  const tags = cardTags();
  assert.deepEqual(cardProblems(tags, 'p'), []);
  assert.deepEqual(pngProblems(png(1200, 600)), ['og.png is 1200 by 600, not 1200 by 630']);
  assert.deepEqual(pngProblems(png(1200, 630, 300 * 1024)), ['og.png has 307200 bytes, not under 307200']);
  assert.deepEqual(pngProblems(Buffer.from('GIF89a and more')), ['og.png is not a PNG file']);
  assert.deepEqual(cardProblems(tags.replace(`${HOME}/og.png`, '/og.png'), 'p'), [`p: og:image is ["/og.png"], not "${HOME}/og.png" once`]);
  assert.deepEqual(cardProblems(tags.replace(/<meta property="og:image:alt"[^>]*>/, ''), 'p'), [`p: og:image:alt is [], not ${JSON.stringify(CARD.alt)} once`]);
  assert.deepEqual(cardProblems(tags.replace('summary_large_image', 'summary'), 'p'), ['p: twitter:card is ["summary"], not summary_large_image once']);
  assert.equal(cardProblems(tags + tags, 'p').length, 6);
});

test('the X card says what Open Graph says', () => {
  const graph = '<meta property="og:title" content="Whycheck"><meta property="og:description" content="It keeps.">';
  const tags = graph + tagsOf([...cardHead(), ...twitterHead('Whycheck', 'It keeps.')]);
  assert.deepEqual(twitterProblems(tags, 'p'), []);
  assert.deepEqual(twitterProblems(tags.replace(/<meta name="twitter:title"[^>]*>/, ''), 'p'), ['p: twitter:title is [], not once the og:title ["Whycheck"]']);
  assert.deepEqual(twitterProblems(tags.replace('name="twitter:description" content="It keeps."', 'name="twitter:description" content="Other."'), 'p'), ['p: twitter:description is ["Other."], not once the og:description ["It keeps."]']);
  assert.equal(twitterProblems(tags + tags, 'p').length, 4);
});

function pngFile(width, height, pixels) {
  const chunk = (name, body) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    return Buffer.concat([length, Buffer.from(name, 'latin1'), body, Buffer.alloc(4)]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Array.from({ length: height }, (_, y) => Buffer.concat([Buffer.from([0]), pixels.subarray(y * width * 4, (y + 1) * width * 4)]));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

const iconsWith = (change) =>
  inTemp((dir) => {
    copyIcons(dir);
    change((name, bytes) => writeFileSync(join(dir, name), bytes), dir);
    return iconFileProblems(dir);
  });
const filled = (color) => pngFile(192, 192, Buffer.from(Array.from({ length: 192 * 192 }, (_, at) => (at === 0 ? [0, 0, 0, 0] : color)).flat()));

test('the icons are drawn from icon.svg in every size a browser asks for, and each fault planted in one is named', () => {
  assert.deepEqual(iconsWith(() => {}), []);
  const icon = (name) => readFileSync(join(REPOSITORY, 'site/theme/icons', name));
  assert.deepEqual(icoOf(icon('favicon.ico')).map(({ width }) => width), [16, 32, 48]);
  const holed = Buffer.from(pngOf(icon('apple-touch-icon.png')).pixels);
  holed[3] = 0;
  assert.deepEqual(iconsWith((put) => put('apple-touch-icon.png', pngFile(180, 180, holed))), ['apple-touch-icon.png has 1 pixels that are not opaque']);
  assert.ok(iconsWith((put) => put('icon-192.png', filled([220, 30, 30, 255]))).includes(`icon-192.png has ${192 * 192 - 1} pixels in colors that site/theme/icon.svg does not draw`));
  assert.deepEqual(iconsWith((put) => put('icon-192.png', filled([255, 216, 77, 255]))), ['icon-192.png is 0% mark, not 16 to 20% as site/theme/icon.svg draws it']);
  assert.deepEqual(iconsWith((put) => put('apple-touch-icon.png', icon('icon-192.png'))), ['apple-touch-icon.png is 192 by 192, not 180 by 180']);
  assert.deepEqual(iconsWith((put) => put('favicon.ico', icon('icon-192.png'))), ['favicon.ico is not an icon file']);
  assert.deepEqual(iconsWith((put) => put('icon.svg', '<svg/>')), ['icon.svg is not site/theme/icon.svg']);
  assert.deepEqual(iconsWith((_, dir) => rmSync(join(dir, 'icon-192.png'))), ['icon-192.png is missing']);
});

test('the page and 404.html link the four icons once each, under the path', () => {
  const { texts } = site();
  for (const name of ['toolbox/whycheck/index.html', '404.html']) assert.deepEqual(iconLinkProblems(texts[name], name, PATH), []);
  const head = tagsOf(iconHead(PATH));
  assert.deepEqual(iconLinkProblems(head.replace(/<link rel="apple-touch-icon"[^>]*>/, ''), 'p', PATH), [`p: the icon ${PATH}/apple-touch-icon.png is not linked once as {"rel":"apple-touch-icon","sizes":"180x180","href":"${PATH}/apple-touch-icon.png"}`]);
  assert.equal(iconLinkProblems(head + head, 'p', PATH).length, 4);
});

test('llms.txt says what Whycheck is, how to install it and which agents it works with, in the words the page shows', () => {
  const shown = facts();
  const text = site().texts['toolbox/whycheck/llms.txt'];
  assert.deepEqual(llmsProblems(text, shown), []);
  assert.ok(text.startsWith(`# Whycheck\n\n> ${shown.head.definition}\n`));
  assert.equal(shown.head.definition, 'Whycheck is an open-source command-line tool and a plugin for coding agents. It keeps what people decided about your product beside the code, with their words, and holds requests and commits against it.');
  assert.equal(plain(/<p class="is">([\s\S]*?)<\/p>/.exec(INDEX)[1]), shown.head.definition);
  assert.deepEqual(Object.keys(shown.agents), ['Claude Code', 'Codex', 'Copilot CLI', 'Antigravity']);
  const faults = [
    [/\n- \[npm\][^\n]*/, '', 'llms.txt does not link npm at https://www.npmjs.com/package/whycheck'],
    [/\n- \[The documentation\][^\n]*/, '', `llms.txt does not link The documentation at ${HOME}/docs`],
    ['### Codex\n', '', 'llms.txt does not name the agent Codex with its commands'],
    ['npm install --global whycheck', 'npm i whycheck', 'llms.txt does not give the install command npm install --global whycheck'],
    ['whycheck init\nwhycheck hook', 'whycheck init', 'llms.txt does not give the commands of the check before a commit'],
    [`> ${shown.head.definition}`, '> A tool.', 'llms.txt does not say what Whycheck is in the sentence of the page'],
  ];
  for (const [from, to, problem] of faults) assert.deepEqual(llmsProblems(text.replace(from, to), shown), [problem]);
  assert.deepEqual(llmsProblems(null, shown), ['llms.txt is missing']);
});

const ref = (name) => ({ '@id': `${HOME}#${name}` });
const SITE = { '@id': 'https://chrisdudek.com/#website' };
const BY = { '@id': 'https://chrisdudek.com/#person' };
const ASKED = '<div class="asked"><details><summary><h3>Does it call a model?</h3></summary><p>No, it <b>reads</b> code.</p></details></div>';
const NODES = {
  website: { '@type': 'WebSite', ...SITE },
  webPage: { '@type': 'WebPage', ...ref('page'), isPartOf: SITE, mainEntity: ref('software'), author: BY },
  application: { '@type': 'SoftwareApplication', ...ref('software'), isPartOf: SITE, image: `${HOME}/og.png`, author: BY },
  source: { '@type': 'SoftwareSourceCode', author: BY },
  person: AUTHOR,
  faq: { '@type': 'FAQPage', ...ref('questions'), isPartOf: ref('page'), mainEntity: [{ '@type': 'Question', name: 'Does it call a model?', acceptedAnswer: { '@type': 'Answer', text: 'No, it reads code.' } }] },
};
const graphOf = (changed, body = ASKED) => {
  const graph = Object.entries(NODES).map(([name, node]) => ({ ...node, ...changed[name] }));
  return graphProblems(`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>${body}`);
};

test('the data ties the page to the site and the person of chrisdudek.com, and holds the questions in the words of the page', () => {
  assert.deepEqual(graphProblems(INDEX), []);
  assert.deepEqual([AUTHOR['@id'], AUTHOR.url, AUTHOR.name], [BY['@id'], 'https://chrisdudek.com', 'Krzysztof Dudek']);
  assert.deepEqual(graphOf({}), []);
  assert.deepEqual(graphOf({ website: ref('website'), application: { isPartOf: undefined } }), [`the WebSite of the JSON-LD has the @id "${HOME}#website", not ${SITE['@id']}`, 'the SoftwareApplication of the JSON-LD does not name the WebSite as its isPartOf']);
  assert.deepEqual(graphOf({ webPage: { mainEntity: undefined, author: undefined } }), ['the WebPage of the JSON-LD does not name the SoftwareApplication as its mainEntity', `the WebPage of the JSON-LD does not name ${BY['@id']} as its author`]);
  assert.deepEqual(graphOf({ application: { image: undefined } }), ['the SoftwareApplication of the JSON-LD has no image']);
  assert.equal(graphOf({ person: { sameAs: [] } }).length, AUTHOR.sameAs.length);
  const lacking = (count) => [`the FAQPage of the JSON-LD holds ${count} questions and the page 1, and it lacks "Does it call a model?" with the answer the page gives`];
  assert.deepEqual(graphOf({ faq: { mainEntity: [] } }), lacking(0));
  assert.deepEqual(graphOf({}, ASKED.replace('reads', 'runs')), lacking(1));
  assert.deepEqual(graphOf({}, ''), ['index.html shows no questions']);
  assert.equal(graphProblems('<script type="application/ld+json">{</script>').length, 1);
  assert.deepEqual(graphProblems(''), ['index.html has 0 JSON-LD blocks, not one']);
});

test('the footer links the name of the author to chrisdudek.com', () => {
  assert.deepEqual(authorProblems(INDEX, 'p'), []);
  assert.deepEqual(authorProblems('<footer><p>Made by Krzysztof Dudek</p></footer>', 'p'), ['p: the name Krzysztof Dudek in the footer is not a link to https://chrisdudek.com']);
  assert.deepEqual(authorProblems('<p>Made by <a href="https://chrisdudek.com">Krzysztof Dudek</a></p>', 'p'), ['p: the page has no footer']);
});

test('the sitemap lists each page with the day it last changed, and nothing outside the address of the page', () => {
  const [home, docs] = [{ address: HOME, date: '2026-01-02' }, { address: `${HOME}/docs`, date: '2026-01-03' }];
  assert.deepEqual(sitemapProblems(site().texts['toolbox/whycheck/sitemap.xml'], [{ address: HOME, date: dated().date }, ...docsPages()]), []);
  assert.deepEqual(sitemapProblems(sitemap([home, docs]), [home, docs]), []);
  assert.deepEqual(sitemapProblems(sitemap([home]), [home, docs]), [`sitemap.xml does not list ${HOME}/docs`]);
  assert.deepEqual(sitemapProblems(sitemap([home]), [{ ...home, date: '2026-01-03' }]), [`sitemap.xml gives the day 2026-01-02 for ${HOME}, not the day 2026-01-03`]);
  assert.deepEqual(sitemapProblems(sitemap([home, { ...docs, date: undefined }]), [home, docs]), [`sitemap.xml gives no day for ${HOME}/docs, not the day 2026-01-03`]);
  assert.deepEqual(sitemapProblems(sitemap([home, { address: 'https://chrisdudek.com/work', date: '2026-01-02' }]), [home]), [`sitemap.xml lists https://chrisdudek.com/work, outside ${HOME}`]);
  assert.deepEqual(sitemapProblems(sitemap([home, docs, home]), [home]), [`sitemap.xml lists ${HOME}/docs, which is no page`, 'sitemap.xml lists an address twice']);
  assert.deepEqual(sitemapProblems(null, [home]), ['sitemap.xml is missing']);
});

test('a visit counts on chrisdudek.com and on a preview, and on any other host the page asks for nothing', () => {
  assert.deepEqual(visitProblems(`<script>${countVisits}</script>`, 'p'), []);
  assert.deepEqual(visitProblems(`<script src="${VISITS}"></script>`, 'p'), [`p asks for ${VISITS} on every host`]);
  assert.deepEqual(visitProblems('<p>x</p>', 'p'), ['p has 0 scripts that count a visit, not one']);
  assert.ok(visitProblems(`<script>${countVisits.replace('chrisdudek\\.com|', '')}</script>`, 'p').includes('p counts no visit on chrisdudek.com'));
});

test('the finding on the card stands in README.md', () => {
  const output = facts().example.output;
  assert.ok(output.split('\n').includes(`${FINDING.kind.padEnd(12)}${FINDING.sentence}`), output);
  assert.ok(output.split('\n').includes(`   why:  ${FINDING.why}`), output);
  assert.ok(CARD.alt.includes(`${FINDING.kind} ${FINDING.sentence}, ${FINDING.why}.`), CARD.alt);
  assert.ok(read('README.md').includes(output));
});
