export function matches(path: string, patterns: readonly string[]): boolean {
  const said = patterns.map((pattern) => ({ no: pattern.startsWith('!'), test: expression(pattern.replace(/^!/, '')) }));
  return said.some(({ no, test }) => !no && test.test(path)) && !said.some(({ no, test }) => no && test.test(path));
}

function expression(pattern: string): RegExp {
  return new RegExp(`^${source(pattern)}$`);
}

function source(pattern: string): string {
  const parts = pattern.split(/(\*\*\/|\*\*|\*|\{[^}]*\})/).map((part) => {
    if (part === '**/') return '(?:.*/)?';
    if (part === '**') return '.*';
    if (part === '*') return '[^/]*';
    if (part.startsWith('{')) return `(?:${part.slice(1, -1).split(',').map(source).join('|')})`;
    return literal(part);
  });
  return parts.join('');
}

function literal(text: string): string {
  return text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}
