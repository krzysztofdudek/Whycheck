// The bars at the top and the footer of the page, of the documentation and of the 404 page. chrisdudek.com and its other tools have the same ones, and navigation/ holds a copy of their markup and styles.
import { readFileSync } from 'node:fs';
import { DOCS, HOME } from './address.mjs';
import { GITHUB, manifest, NPM } from './brand.ts';
import { AUTHOR } from './seo.mjs';

const shared = (name) => readFileSync(new URL(`./navigation/${name}`, import.meta.url), 'utf8').trim();

export const sharedStyles = shared('bars.css');

// The bar of a phone's browser takes the color of the site bar.
export const barColor = /--cd-ground: (#\w+);/.exec(sharedStyles)[1];

const siteBar = shared('site-bar.html');

// `current` is "page" on the page a link leads to, and "true" on a page below that place.
function toolBar(current) {
  const bar = shared('tool-bar.html').replaceAll('Lawcheck', 'Whycheck').replaceAll('lawcheck', 'whycheck');
  return bar.replace('aria-current="page"', `aria-current="${current}"`);
}

export const pageBars = `${siteBar}\n${toolBar('page')}`;
export const lostBars = `${siteBar}\n${toolBar('true')}`;
// The router of VitePress keeps a click on a link without a target, and the focus would stay behind.
export const docsSiteBar = siteBar.replace('href="#main"', 'href="#main" target="_self"');

export const footer = shared('footer.html').replace(/(&copy; )\d{4}/, `$1${new Date().getFullYear()}`);

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' };

export const docsBar = {
  logoLink: { link: HOME, target: '_self' },
  nav: [
    { text: 'Docs', link: '/' },
    { text: 'GitHub<span class="cd-hidden"> (opens in a new tab)</span>', link: GITHUB, noIcon: true, ...NEW_TAB },
  ],
};

const END_LINKS = [
  `<a href="${HOME}" target="_self">About Whycheck</a>`,
  `<a href="${GITHUB}">GitHub</a>`,
  `<a href="${GITHUB}/issues">Report a problem</a>`,
  `<a href="${NPM}">npm</a>`,
  `<a href="${DOCS}/changelog">Changelog</a>`,
];

// The documentation's own end, above the footer.
export const docsEnd = [
  `<p class="links">${END_LINKS.join('')}</p>`,
  `<p>Made by <a href="${AUTHOR.url}" target="_self">${AUTHOR.name}</a>. These pages describe <span class="version">whycheck ${manifest.version}</span>, free and open source under the MIT license.</p>`,
].join('');
