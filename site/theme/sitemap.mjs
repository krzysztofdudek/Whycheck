// The sitemap of everything below PATH: the page, and each page of the documentation beside it. The robots.txt of chrisdudek.com names it.
import { HOME } from './address.mjs';
import { REPOSITORY } from './brand.ts';
import { changedOn } from './dates.mjs';
import { TOPICS } from './topics.mjs';

const entry = ({ address, date }) => `  <url><loc>${address}</loc>${date === undefined ? '' : `<lastmod>${date}</lastmod>`}</url>\n`;

export const sitemap = (pages) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(entry).join('')}</urlset>\n`;

// A clone without the history has no days for the documentation, and then the sitemap gives none.
export function docsPages() {
  const days = changedOn(REPOSITORY, 'docs');
  return TOPICS.map(({ address, source }) => ({ address, date: days.get(source) }));
}

export const pagesOf = (text) => [...text.matchAll(/<loc>([^<]*)<\/loc>(?:<lastmod>([^<]*)<\/lastmod>)?/g)].map(([, address, date]) => ({ address, date }));

const said = (date) => (date === undefined ? 'no day' : `the day ${date}`);

export function sitemapProblems(text, expected) {
  if (text === null) return ['sitemap.xml is missing'];
  const pages = pagesOf(text);
  const out = [];
  for (const { address, date } of expected) {
    const listed = pages.find((page) => page.address === address);
    if (listed === undefined) out.push(`sitemap.xml does not list ${address}`);
    else if (listed.date !== date) out.push(`sitemap.xml gives ${said(listed.date)} for ${address}, not ${said(date)}`);
  }
  for (const { address } of pages) {
    if (address !== HOME && !address.startsWith(`${HOME}/`)) out.push(`sitemap.xml lists ${address}, outside ${HOME}`);
    else if (!expected.some((page) => page.address === address)) out.push(`sitemap.xml lists ${address}, which is no page`);
  }
  if (new Set(pages.map(({ address }) => address)).size !== pages.length) out.push('sitemap.xml lists an address twice');
  return out;
}
