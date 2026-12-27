// Opens the built landing page on every screen of screens.mjs: README.md, "Look at every screen".
import { join, resolve } from 'node:path';
import { PATH } from '../../theme/address.mjs';
import { lookAtScreens } from '../../theme/layout/screens.mjs';

const SHAPE = {
  unseen: '.cd-skip, .cd-hidden, script',
  boxes: '.thing, .paper, .copy, .field, .what, .open, .cd-row, .cd-foot, h1',
  pressed: [
    // The shared navigation gives a finger 44 px up to this width, and a mouse less above it.
    ['.cd-row a, .cd-foot a', 44, '(max-width: 64rem)'],
    ['.cd-row a, .cd-foot a', 24],
    ['button, summary, label, .links a, .tasks a, .copy button', 44],
  ],
  blocks: 'h1, h2, h3, p, dt, dd, summary, .tasks a',
  fields: '.field',
  things: '.thing, .paper, .copy, .tabs, table',
  // A phone, upright or on its side, may show the line about Whycheck and the install command below the first screen.
  first: ['.story', '.view'],
};

async function* open(page) {
  yield;
  await page.evaluate(() => document.querySelectorAll('details').forEach((one) => { one.open = true; }));
  for (const tab of await page.locator('.tabs label').all()) {
    await tab.click();
    yield;
  }
}

const root = resolve(process.env.PAGE ?? join(import.meta.dirname, '..', '..', 'dist'));
await lookAtScreens(root, [PATH, '/404.html'].map((path) => ({ path, shape: SHAPE, open })));
