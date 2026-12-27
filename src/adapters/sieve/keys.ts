export type Env = Readonly<Record<string, string | undefined>>;

// The variables that Whycheck takes an address and a key from.
export interface Own {
  endpoint: string;
  key: string;
}

export type Address = { url: string; key: string | null } | { problem: string };

export interface Service {
  name: string;
  // The address of the provider itself, and the variable its key usually stands in.
  url: string;
  variable: string;
}

function addressProblem(name: string, value: string): string | null {
  if (!URL.canParse(value)) return `${name} is no address`;
  const { protocol, username, password } = new URL(value);
  if (protocol !== 'http:' && protocol !== 'https:') return `${name} is no http: or https: address`;
  if (username !== '' || password !== '') return `${name} holds a user or a password; the key has a variable of its own`;
  return /[?#]/.test(value) ? `${name} holds more than the base address` : null;
}

// The key a person keeps for a provider goes to that provider alone. An address set by hand gets only the key set for it.
export function addressOf({ name, url, variable }: Service, env: Env, own: Own): Address {
  const given = env[own.endpoint] || null;
  const wrong = given === null ? null : addressProblem(own.endpoint, given);
  if (wrong !== null) return { problem: wrong };
  const key = (given === null ? env[variable] : null) || env[own.key] || null;
  if (key === null && given === null) return { problem: `${name} needs a key in ${variable} or ${own.key}` };
  if (key !== null && /[^!-~]/.test(key)) return { problem: `the key for ${name} holds a character that no key has` };
  return { url: (given ?? url).replace(/\/+$/, ''), key };
}
