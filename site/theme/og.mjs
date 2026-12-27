// The picture that a site shows beside a link to the page: public/og.png.
// Run: node site/theme/og.mjs <archivo.woff2> <mono.woff2>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import tokens from './tokens.json' with { type: 'json' };
import { posterCss } from './css.mjs';

export const WIDTH = 1200;
export const HEIGHT = 630;
export const HEADLINE = 'Your AI agent remembers what you decided.';
export const FINDING = { kind: 'broken', sentence: 'lost ticket', why: 'fee({"hours":1,"lostTicket":true}) gives 86, and the graph says 56' };

const mark = (file) => readFileSync(file, 'utf8').replace('<svg ', '<svg class="mark" ');

export function og({ headFont, monoFont, markFile }) {
  const [agent, remembers, decided] = HEADLINE.split(/ (?=remembers)|(?<=remembers) /);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
@font-face { font-family: "Archivo"; font-weight: 100 900; font-stretch: 62% 125%; src: url("${pathToFileURL(headFont)}") format("woff2"); }
@font-face { font-family: "JetBrains Mono"; font-weight: 100 800; src: url("${pathToFileURL(monoFont)}") format("woff2"); }
${posterCss(tokens)}
* { box-sizing: border-box; margin: 0; }
body { width: ${WIDTH}px; height: ${HEIGHT}px; display: flex; flex-direction: column; background: var(--paper); color: var(--ink); font-family: "Archivo", sans-serif; }
.top { flex: 1; display: flex; flex-direction: column; justify-content: space-between; padding: 36px 56px 22px; }
.name { display: flex; align-items: center; gap: 16px; font-size: 36px; font-weight: 750; line-height: 1; }
.mark { height: 48px; width: auto; }
.head { font-size: 112px; font-weight: 850; line-height: 1.05; letter-spacing: -0.045em; word-spacing: 0.05em; white-space: nowrap; }
.old { position: relative; color: var(--crossed); }
.old::after { content: ""; position: absolute; left: -6px; right: -6px; top: 56%; height: 13px; background: var(--red); transform: rotate(-3deg); }
.new { display: inline-block; padding: 0 0.14em 0.045em 0.1em; line-height: 0.92; background: var(--red); color: var(--white); }
.finding { background: var(--red); padding: 26px 56px 30px; font-family: "JetBrains Mono", monospace; font-size: 25px; font-weight: 550; line-height: 1.5; letter-spacing: -0.02em; white-space: pre; font-variant-ligatures: none; }
</style>
</head>
<body>
<div class="top">
<div class="name">${mark(markFile)}<span>Whycheck</span></div>
<div class="head">${agent}<br><span class="old">forgets</span> <span class="new">${remembers}</span><br>${decided}</div>
</div>
<div class="finding"><b>${FINDING.kind}</b>  ${FINDING.sentence}
${FINDING.why}</div>
</body>
</html>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [headFont, monoFont] = process.argv.slice(2);
  process.stdout.write(og({ headFont, monoFont, markFile: new URL('./icon.svg', import.meta.url) }));
}
