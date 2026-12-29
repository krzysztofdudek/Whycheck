// Answers a built site the way its vercel.json has the host answer it: the headers, the redirects, the addresses that lead to a file, and 404.html for the rest.
// Run: node site/theme/layout/serve.mjs <built folder> <port>
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, posix, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const PACKINGS = [{ name: 'br', by: brotliCompressSync }, { name: 'gzip', by: gzipSync }];

const packing = (type, accepted) => (/^(?:text\/|application\/|image\/svg)/.test(type) ? PACKINGS.find(({ name }) => new RegExp(`\\b${name}\\b`).test(accepted)) : undefined);

function fileOf(root, path, rewrites) {
  const asked = join(root, path);
  const own = existsSync(asked) && statSync(asked).isDirectory() ? join(asked, 'index.html') : asked;
  if (existsSync(own)) return own;
  const to = rewrites.find(({ source }) => source === path)?.destination;
  return to === undefined ? null : join(root, to);
}

export function serverOf(root) {
  const { headers: rules = [], redirects = [], rewrites = [] } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const headersOf = (path) => Object.fromEntries(rules
    .filter(({ source }) => new RegExp(`^${source}$`).test(path))
    .flatMap(({ headers }) => headers.map(({ key, value }) => [key, value])));
  return createServer((request, response) => {
    const path = posix.normalize(new URL(request.url, 'http://localhost').pathname);
    const away = redirects.find(({ source }) => source === path);
    if (away !== undefined) return response.writeHead(307, { location: away.destination }).end();
    const found = fileOf(root, path, rewrites);
    const file = found ?? join(root, '404.html');
    const type = TYPES[extname(file)] ?? 'text/plain';
    const pack = packing(type, request.headers['accept-encoding'] ?? '');
    const body = pack === undefined ? readFileSync(file) : pack.by(readFileSync(file));
    return response.writeHead(found === null ? 404 : 200, { ...headersOf(path), 'content-type': type, ...(pack && { 'content-encoding': pack.name }) }).end(body);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [folder, port] = process.argv.slice(2);
  serverOf(resolve(folder)).listen(Number(port), '127.0.0.1', () => console.log(`serving ${folder} at http://127.0.0.1:${port}`));
}
