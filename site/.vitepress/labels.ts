// The name in the bar of a block of code: the file the text before it names, else the terminal, else the language.
export interface Block {
  language: string;
  content: string;
  before: string;
}

export const TERMINAL = 'Terminal';

const LANGUAGES: Record<string, string> = { js: 'JavaScript', yaml: 'YAML', json: 'JSON', markdown: 'Markdown', python: 'Python', text: 'Text' };
const ENDINGS: Record<string, RegExp> = {
  js: /[\w>-]\.[cm]?js$/,
  yaml: /[\w-]\.ya?ml$/,
  json: /\.jsonl?$/,
  markdown: /\.md$/,
  python: /\.py$/,
  text: /\.\w+$/,
};
const CONFIG = '.whycheck/config.yaml';
const GRAPH = '.whycheck/graph/parking.yaml';

// The last sentence that names a file of the language is the nearest one; within it the first name is the file the sentence is about.
function named({ language, before }: Block): string | undefined {
  const ending = ENDINGS[language];
  if (ending === undefined) return undefined;
  for (const sentence of before.split(/(?<=[.:])\s+/).reverse()) {
    const names = [...sentence.matchAll(/`([^`*<]+)`/g)].map((match) => match[1]!);
    const found = names.find((name) => ending.test(name) && !name.startsWith('whycheck '));
    if (found !== undefined) return found;
  }
  return undefined;
}

export function labelOf(block: Block): string {
  const { language, content } = block;
  if (language === 'output' || (language === 'text' && content.startsWith('$ '))) return TERMINAL;
  const name = named(block);
  if (name !== undefined) return name;
  if (language === 'yaml' && /^(covers|run|private|prose):/.test(content)) return CONFIG;
  if (language === 'yaml' && /^[\w ]+:\n {2}text: /.test(content)) return GRAPH;
  return LANGUAGES[language] ?? language;
}
