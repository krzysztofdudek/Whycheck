export function jsonIn(text: string, open: '{' | '['): unknown {
  const close = open === '{' ? '}' : ']';
  try {
    return JSON.parse(text.slice(text.indexOf(open), text.lastIndexOf(close) + 1));
  } catch {
    // An answer that is not JSON counts as no answer, and the caller asks again.
    return undefined;
  }
}

export function listIn(value: unknown, key: string): Record<string, unknown>[] {
  const found = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  return Array.isArray(found) ? found.filter((one): one is Record<string, unknown> => typeof one === 'object' && one !== null && !Array.isArray(one)) : [];
}

export function textsIn(value: unknown, key: string): string[] {
  const found = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  return Array.isArray(found) ? found.filter((one) => typeof one === 'string') : [];
}

export function word(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function codeIn(text: string): string {
  const block = /```[\w-]*\n([\s\S]*?)```/.exec(text);
  return `${(block?.[1] ?? text).trim()}\n`;
}
