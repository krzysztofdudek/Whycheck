const count = (html, pattern) => (html.match(pattern) ?? []).length;

export function lostPageProblems(missing, home) {
  if (missing === null) return ['404.html is missing'];
  const out = [];
  if (count(missing, /<h1[\s>]/g) !== 1) out.push('404.html has no single h1');
  if (!missing.includes(`href="${home}"`)) out.push(`404.html has no link to ${home}`);
  return out;
}
