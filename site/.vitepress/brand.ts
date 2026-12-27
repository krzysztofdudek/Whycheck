// What VitePress needs of the look of the page: its colors as a stylesheet, the colors of code, and the fonts ahead of the text.
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { HeadConfig } from 'vitepress';
import { tokens } from '../theme/brand.ts';
import { codeTheme } from '../theme/code-theme.mjs';
import { posterCss } from '../theme/css.mjs';

export const codeThemeOfBrand = codeTheme(tokens);

const ID = 'virtual:whycheck-brand.css';

export function brandStyles(): Plugin {
  return {
    name: 'whycheck-brand',
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load: (id) => (id === `\0${ID}` ? posterCss(tokens) : undefined),
  };
}

// A font that arrives after the first paint moves the text set in it; VitePress preloads only its own Inter, and only in its default theme.
export const fontPreloads = (assets: string[], names: RegExp): HeadConfig[] =>
  assets.filter((file) => names.test(file)).map((href) => ['link', { rel: 'preload', href, as: 'font', type: 'font/woff2', crossorigin: '' }]);

// VitePress links vp-icons.css from every page, also when no icon is configured and the file is empty; the empty stylesheet still blocks the first paint.
export function dropEmptyIcons(outDir: string): void {
  const icons = join(outDir, 'vp-icons.css');
  if (statSync(icons, { throwIfNoEntry: false })?.size !== 0) return;
  for (const name of readdirSync(outDir, { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.html'))) {
    const page = join(outDir, name);
    writeFileSync(page, readFileSync(page, 'utf8').replace(/\s*<link rel="preload stylesheet" href="[^"]*\/vp-icons\.css" as="style">/, ''));
  }
  rmSync(icons);
}
