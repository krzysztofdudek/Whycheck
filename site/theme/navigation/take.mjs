// Run: node site/theme/navigation/take.mjs <the text of the shared navigation, a Markdown file>
// Takes the bars, the footer and their styles out of that text into this folder, with its version. The files are never changed by hand: chrisdudek.com and its other tools draw the same bars from the same text.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BLOCKS = { 'site-bar.html': 'html site-bar', 'tool-bar.html': 'html tool-bar', 'footer.html': 'html footer', 'bars.css': 'css' };

export const hashOf = (texts) => createHash('sha256').update(Object.keys(BLOCKS).map((name) => texts[name]).join('\n')).digest('hex');

export function taken(text) {
  const version = /^Version ([\d.]+), (.+?)\./m.exec(text);
  if (version === null) throw new Error('the text names no version');
  const texts = Object.fromEntries(Object.entries(BLOCKS).map(([name, info]) => {
    const block = new RegExp(`^\`\`\`${info}\\n([\\s\\S]*?)^\`\`\`$`, 'm').exec(text);
    if (block === null) throw new Error(`the text has no block "${info}"`);
    return [name, block[1]];
  }));
  return { texts, copy: { version: version[1], date: version[2], sha256: hashOf(texts) } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { texts, copy } = taken(readFileSync(process.argv[2], 'utf8'));
  for (const [name, text] of Object.entries(texts)) writeFileSync(join(import.meta.dirname, name), text);
  writeFileSync(join(import.meta.dirname, 'copy.json'), `${JSON.stringify(copy, null, 2)}\n`);
  console.log(`the shared navigation, version ${copy.version} of ${copy.date}`);
}
