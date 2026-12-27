// What the tests of the page share: a small page that passes the check, folders that go away after a test, and pictures made of numbers.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { cardHead } from '../theme/card.mjs';
import { GITHUB, REPOSITORY } from '../theme/brand.ts';
import { barColor, docsSiteBar, footer } from '../theme/frame.mjs';
import { build, site } from '../landing/build.mjs';

export const HOME = 'https://chrisdudek.com/toolbox/whycheck';
export const PATH = '/toolbox/whycheck';
export const ICON_FILES = ['favicon.ico', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'];

export const read = (path) => readFileSync(join(REPOSITORY, path), 'utf8');

export function inTemp(use) {
  const dir = mkdtempSync(join(tmpdir(), 'whycheck-page-'));
  try {
    return use(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function write(dir, files) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
}

// CI installs no fonts for the tests, so a stand-in lies where each one would.
export function builtIn(dir) {
  const [modules, out] = [join(dir, 'modules'), join(dir, 'dist')];
  write(modules, Object.fromEntries(site().fonts.map(({ path }) => [path, 'a font'])));
  build(out, modules);
  return out;
}

export function png(width, height, bytes = 1000) {
  const file = Buffer.alloc(bytes);
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(file);
  file.writeUInt32BE(width, 16);
  file.writeUInt32BE(height, 20);
  return file;
}

export const tagsOf = (head) =>
  head.map(([tag, attributes]) => `<${tag} ${Object.entries(attributes).map(([key, value]) => `${key}="${value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join(' ')}>`).join('\n');

export const cardTags = () => tagsOf(cardHead());

// What stands around the text of a page of the documentation: the shared bars, VitePress's bar with the two links, and the footer.
export const docsFrame = {
  open: (isFirst) => `<meta name="theme-color" content="${barColor}"></head><body>${docsSiteBar}<a class="title" href="${HOME}" target="_self">Whycheck</a><a class="VPLink link VPNavBarMenuLink" href="${PATH}/docs" aria-current="${isFirst ? 'page' : 'true'}">Docs</a><a class="VPLink link VPNavBarMenuLink" href="${GITHUB}">GitHub</a><main id="main">`,
  close: `</main>${footer}</body></html>`,
};
