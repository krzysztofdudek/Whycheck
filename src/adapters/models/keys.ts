import type { Env } from '../processes/find-program.ts';
import type { Own } from './provider.ts';

export type Address = { url: string; key: string | null } | { problem: string };

export interface Service {
  name: string;
  // The address of the provider itself, and the variable its key usually stands in. Null when there is none.
  url: string | null;
  variable: string | null;
  keyless: boolean;
}

const SHORTEST = 8;

function addressProblem(name: string, value: string): string | null {
  if (!URL.canParse(value)) return `${name} is no address`;
  const { protocol, username, password } = new URL(value);
  if (protocol !== 'http:' && protocol !== 'https:') return `${name} is no http: or https: address`;
  if (username !== '' || password !== '') return `${name} holds a user or a password; the key has a variable of its own`;
  return /[?#]/.test(value) ? `${name} holds more than the base address` : null;
}

function keyFor(variable: string | null, env: Env, own: Pick<Own, 'key'>): string | null {
  return (variable === null ? null : env[variable]) || env[own.key] || null;
}

// The key a person keeps for a provider goes to that provider alone. An address set by hand gets only the key set for it.
export function addressOf({ name, url, variable, keyless }: Service, env: Env, own: Pick<Own, 'endpoint' | 'key'>): Address {
  const given = env[own.endpoint] || null;
  const wrong = given === null ? null : addressProblem(own.endpoint, given);
  if (wrong !== null) return { problem: wrong };
  const base = given ?? url;
  if (base === null) return { problem: `${name} needs the address of its server in ${own.endpoint}, such as http://localhost:8000/v1` };
  const key = keyFor(given === null ? variable : null, env, own);
  if (key === null && !keyless && given === null) return { problem: `${name} needs a key in ${[variable, own.key].filter((one) => one !== null).join(' or ')}` };
  if (key !== null && /[^!-~]/.test(key)) return { problem: `the key for ${name} holds a character that no key has` };
  return { url: base.replace(/\/+$/, ''), key };
}

// A short key, such as "none" for a server of one's own, is no secret.
export function hide(text: string, keys: readonly string[]): string {
  return keys.filter((key) => key.length >= SHORTEST).reduce((hidden, key) => hidden.replaceAll(key, '[key]'), text);
}
