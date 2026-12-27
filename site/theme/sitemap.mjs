// The sitemap of everything below PATH: the page, and each page of the documentation once it is built beside it. The robots.txt of chrisdudek.com names it.
import { HOME } from './address.mjs';

const entry = ({ address, date }) => `  <url><loc>${address}</loc><lastmod>${date}</lastmod></url>\n`;

export const sitemap = (pages) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(entry).join('')}</urlset>\n`;

export const pagesOf = (text) => [...text.matchAll(/<loc>([^<]*)<\/loc>(?:<lastmod>([^<]*)<\/lastmod>)?/g)].map(([, address, date]) => ({ address, date }));

export function sitemapProblems(text, home) {
  if (text === null) return ['sitemap.xml is missing'];
  const pages = pagesOf(text);
  const out = [];
  if (!pages.some(({ address, date }) => address === home.address && date === home.date)) out.push(`sitemap.xml does not list ${home.address} with the day ${home.date}`);
  for (const { address, date } of pages) {
    if (address !== HOME && !address.startsWith(`${HOME}/`)) out.push(`sitemap.xml lists ${address}, outside ${HOME}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) out.push(`sitemap.xml gives no day for ${address}`);
  }
  if (new Set(pages.map(({ address }) => address)).size !== pages.length) out.push('sitemap.xml lists an address twice');
  return out;
}
