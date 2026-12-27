import type { Asked } from './provider.ts';

export type Posted = { body: unknown } | Extract<Asked, { failure: string }>;

function said(text: string): string {
  try {
    const { error } = JSON.parse(text) as { error?: { message?: unknown } | string };
    const message = typeof error === 'string' ? error : error?.message;
    return typeof message === 'string' ? `: ${message.replace(/\s+/g, ' ')}` : '';
  } catch {
    // The status says enough when the reply is no JSON.
    return '';
  }
}

function why(error: unknown): string {
  const { name, message, cause } = error as { name?: string; message?: string; cause?: { code?: string } };
  return name === 'TimeoutError' ? 'no answer in time' : (cause?.code ?? message ?? 'an unknown error');
}

// A redirect is not followed, because the key would go to an address nobody named.
export async function post(url: string, headers: Readonly<Record<string, string>>, body: unknown, limit: number): Promise<Posted> {
  try {
    const reply = await fetch(url, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(limit) });
    const text = await reply.text();
    if (reply.ok) return { body: JSON.parse(text) as unknown };
    const failure = `${new URL(url).origin} answered HTTP ${reply.status}${said(text)}`;
    if (reply.status === 429) return { failure, then: 'rate' };
    return reply.status < 500 ? { failure, then: 'final' } : { failure };
  } catch (error) {
    return { failure: `${new URL(url).origin}: ${why(error)}` };
  }
}
