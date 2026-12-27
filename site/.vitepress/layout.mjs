// Opens the built documentation on every screen of screens.mjs, each page, and its menu, its list of headings and its search: ../landing/README.md, "Look at every screen".
import { join, resolve } from 'node:path';
import { DOCS } from '../theme/address.mjs';
import { TOPICS } from '../theme/topics.mjs';
import { lookAtScreens } from '../theme/layout/screens.mjs';

const SHAPE = {
  unseen: '.cd-skip, .cd-hidden, script',
  boxes: ".cd-row, .cd-foot, .tasks a, .pager a, .related, div[class*='language-'], .custom-block, .opening, .foot, .VPNavBar, .VPLocalNav, .VPSidebar, .aside, .content-container",
  pressed: [
    // The shared navigation gives a finger 44 px up to this width, and a mouse less above it.
    ['.cd-row a, .cd-foot a', 44, '(max-width: 64rem)'],
    ['.cd-row a, .cd-foot a', 24],
    ['button.copy, .VPLocalNav button, .tasks a, .pager a, .related a, .foot .links a', 44],
    ['button, .trail a, .VPSidebarItem .link, .outline-link, .VPNavBarMenuLink', 24],
  ],
  blocks: '.opening h1, .vp-doc h2, .vp-doc h3, .tasks a',
};
async function* still() {
  yield;
}

const running = (page) => page.waitForFunction(() => document.querySelector('#app').__vue_app__ !== undefined);

// A wide screen shows the menu and the list of the page's headings at all times, and then there is nothing to open.
const behind = (button) => async function* (page) {
  await running(page);
  const opens = page.locator(button);
  if (!(await opens.isVisible())) return;
  await opens.click();
  await page.waitForTimeout(400);
  yield;
};

async function* search(page) {
  await running(page);
  await page.locator('.DocSearch-Button').click();
  await page.locator('.VPLocalSearchBox .search-input').waitFor();
  yield;
  await page.locator('.VPLocalSearchBox .search-input').fill('lost ticket');
  await page.locator('.VPLocalSearchBox .result').first().waitFor();
  yield;
}

const root = resolve(process.env.PAGE ?? join(import.meta.dirname, '..', 'dist'));
await lookAtScreens(root, [
  ...TOPICS.map(({ path }) => ({ path, shape: SHAPE, open: still })),
  { name: 'menu', path: `${DOCS}/quick-start`, shape: { ...SHAPE, within: '.VPSidebar' }, open: behind('.VPLocalNav .menu') },
  { name: 'headings', path: `${DOCS}/findings`, shape: { ...SHAPE, within: '.VPLocalNavOutlineDropdown .items', boxes: '.items' }, open: behind('.VPLocalNavOutlineDropdown > button') },
  { name: 'search', path: `${DOCS}/quick-start`, shape: { ...SHAPE, within: '.VPLocalSearchBox' }, open: search },
]);
