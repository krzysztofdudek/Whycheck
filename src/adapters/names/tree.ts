import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import type { Node } from 'web-tree-sitter';
import { Language, Parser } from 'web-tree-sitter';

export const GRAMMARS: Readonly<Record<string, string>> = {
  '.ts': 'typescript', '.mts': 'typescript', '.cts': 'typescript', '.tsx': 'tsx', '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'javascript',
  '.py': 'python', '.go': 'go', '.rs': 'rust', '.java': 'java', '.kt': 'kotlin', '.cs': 'c_sharp', '.php': 'php', '.rb': 'ruby', '.swift': 'swift', '.css': 'css', '.scss': 'scss', '.html': 'html',
};

const folder = join(dirname(createRequire(import.meta.url).resolve('@chrisdudek/runes/package.json')), 'grammars', 'built');

export function grammarOf(path: string): string | null {
  return GRAMMARS[extname(path)] ?? null;
}

export function makeParser(): (grammar: string, text: string) => Promise<Node | null> {
  const ready = Parser.init();
  const languages = new Map<string, Promise<Language>>();
  return async (grammar, text) => {
    await ready;
    const language = languages.get(grammar) ?? Language.load(join(folder, `tree-sitter-${grammar}.wasm`));
    languages.set(grammar, language);
    const parser = new Parser();
    parser.setLanguage(await language);
    return parser.parse(text)?.rootNode ?? null;
  };
}
