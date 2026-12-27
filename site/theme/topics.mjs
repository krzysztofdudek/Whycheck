// The pages of the documentation in the order of docs/topics.json, each with the address readers get it at and the file the build makes of it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCS, DOCS_HOME } from './address.mjs';

const LIST = join(import.meta.dirname, '../../docs/topics.json');

export const TOPICS = JSON.parse(readFileSync(LIST, 'utf8')).map(({ id, title, section }) => {
  const under = id === 'index' ? '' : `/${id}`;
  return { id, title, section, path: `${DOCS}${under}`, address: `${DOCS_HOME}${under}`, file: `${id}.html`, source: `docs/${id}.md` };
});

// The host answers each address with its file and sends the reader nowhere else.
export const rewrites = () => TOPICS.map(({ path, file }) => ({ source: path, destination: `${DOCS}/${file}` }));
