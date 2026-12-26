const SEEDS = [597399067, 2869860233, 951274213, 2716044179] as const;

// Four rounds of 32 bits, after the public-domain cyrb128. It tells texts apart; it does not protect anything.
export function hash(text: string): string {
  let [a, b, c, d] = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ code, SEEDS[0]);
    b = c ^ Math.imul(b ^ code, SEEDS[1]);
    c = d ^ Math.imul(c ^ code, SEEDS[2]);
    d = a ^ Math.imul(d ^ code, SEEDS[3]);
  }
  a = Math.imul(c ^ (a >>> 18), SEEDS[0]);
  b = Math.imul(d ^ (b >>> 22), SEEDS[1]);
  c = Math.imul(a ^ (c >>> 17), SEEDS[2]);
  d = Math.imul(b ^ (d >>> 19), SEEDS[3]);
  return [a ^ b ^ c ^ d, b, c, d].map((part) => (part >>> 0).toString(16).padStart(8, '0')).join('');
}

export function shortHash(text: string): string {
  return hash(text).slice(0, 8);
}
