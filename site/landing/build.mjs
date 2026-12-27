// Run: npm --prefix site run build. Empties site/dist, the folder that landing.yml checks and deploys, or the folder it is given, and writes the page into it. VitePress adds the documentation then.
// index.html, 404.html and llms.txt hold the words. Each {{name}} in them is filled here with a fact of the repository, and the build stops at a name that one side does not know.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DOCS, DOCS_HOME, HOME, PATH } from '../theme/address.mjs';
import { posterCss } from '../theme/css.mjs';
import { footer, lostBars, pageBars, sharedStyles } from '../theme/frame.mjs';
import { copyIcons } from '../theme/seo.mjs';
import { docsPages, sitemap } from '../theme/sitemap.mjs';
import tokens from '../theme/tokens.json' with { type: 'json' };
import { rewrites } from '../theme/topics.mjs';
import { facts } from './facts.ts';
import { earlyTags, headTags } from './head.mjs';
import { factParts, markdownOf } from './parts.mjs';
import { dated, questionsOf, typeset } from './words.mjs';

const here = import.meta.dirname;
const read = (path) => readFileSync(join(here, path), 'utf8');
const PAGES = ['index.html', '404.html', 'llms.txt'];
const UNDER = PATH.slice(1);

export function filled(texts, fills) {
  const used = new Set();
  const fill = (text, file) =>
    text.replace(/\{\{([\w:-]+)\}\}/g, (place, name) => {
      if (fills[name] === undefined) throw new Error(`site/landing: ${file} has the place ${place}, and build.mjs has nothing for it`);
      used.add(name);
      return fills[name];
    });
  const out = Object.fromEntries(Object.entries(texts).map(([file, text]) => [file, fill(text, file)]));
  const idle = Object.keys(fills).filter((name) => !used.has(name));
  if (idle.length > 0) throw new Error(`site/landing: no page has a place for ${idle.map((name) => `{{${name}}}`).join(', ')}`);
  return out;
}

// The shared bars and the footer keep their own setting and spaces, so they go in after the text is set.
const FRAME = { 'frame:bars': pageBars, 'frame:lost': lostBars, 'frame:footer': footer };
const keptPlaces = Object.fromEntries(['head', ...Object.keys(FRAME)].map((name) => [name, `{{${name}}}`]));
const framed = (text) => text.replace(/\{\{(frame:\w+)\}\}/g, (_, name) => FRAME[name]);

const FONT = /url\('(@fontsource-variable\/[^']+)'\)/g;

// The styles stand in the page itself, so the first text waits for no second answer of the host.
function styles(base) {
  const sheet = `${posterCss(tokens)}${read('../theme/headline.css')}${read('../theme/fonts.css')}\n${sharedStyles}\n${read('style.css')}${read('../theme/frame-page.css')}${read('screens.css')}`;
  const fonts = [...sheet.matchAll(FONT)].map((match) => match[1]);
  const own = sheet.replace(FONT, (_, path) => `url('${base}fonts/${basename(path)}')`);
  return { fonts, sheet: own.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '\n').replace(/\n+/g, '\n').trim() };
}

// A browser may keep assets/ for a year, so the name of the folder changes with anything in it. The fonts are counted by the lock file they come from.
function assetBase() {
  const parts = ['../theme/headline.css', '../theme/fonts.css', '../package-lock.json'].map(read);
  return `${PATH}/assets/${createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 10)}/`;
}

// Every text of the site by its path. The page lies at PATH, and beside it all it asks for; the host itself needs only 404.html and vercel.json.
export function site() {
  const [shown, base, { date }] = [facts(), assetBase(), dated()];
  const { fonts, sheet } = styles(base);
  const files = fonts.map((path) => ({ path, to: `${base.slice(1)}fonts/${basename(path)}` }));
  const own = {
    script: `<script>${read('page.js').replace(/^\s*\/\/.*\n/gm, '').trim()}</script>`,
    early: earlyTags(files.map(({ to }) => `/${to}`), sheet),
    ...keptPlaces,
    path: PATH,
    home: HOME,
    docs: DOCS,
    'docs:whole': DOCS_HOME,
  };
  const pages = filled(Object.fromEntries(PAGES.map((name) => [name, read(name)])), { ...factParts(shown), ...own });
  const index = framed(typeset(pages['index.html']));
  return {
    texts: {
      [`${UNDER}/index.html`]: index.replace('{{head}}', () => headTags(shown, questionsOf(index), date)),
      [`${UNDER}/llms.txt`]: markdownOf(pages['llms.txt']),
      [`${UNDER}/sitemap.xml`]: sitemap([{ address: HOME, date }, ...docsPages()]),
      '404.html': framed(typeset(pages['404.html'])),
      'vercel.json': `${JSON.stringify({ ...JSON.parse(read('public/vercel.json')), rewrites: rewrites() }, null, 2)}\n`,
    },
    fonts: files,
  };
}

export const index = () => site().texts[`${UNDER}/index.html`];

// `modules` is the folder that holds the packages of the fonts, site/node_modules after npm --prefix site ci.
export function build(folder, modules = join(here, '..', 'node_modules')) {
  const { texts, fonts } = site();
  rmSync(folder, { recursive: true, force: true });
  for (const [path, text] of Object.entries(texts)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  for (const { path, to } of fonts) {
    mkdirSync(dirname(join(folder, to)), { recursive: true });
    cpSync(join(modules, path), join(folder, to));
  }
  cpSync(join(here, 'public', 'og.png'), join(folder, UNDER, 'og.png'));
  copyIcons(join(folder, UNDER));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const folder = resolve(process.argv[2] ?? join(here, '..', 'dist'));
  build(folder);
  console.log(`landing: built ${folder}`);
}
