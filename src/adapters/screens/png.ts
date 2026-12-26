import { inflateSync } from 'node:zlib';
import type { Picture } from '../../ports/screens.ts';

function paeth(left: number, up: number, corner: number): number {
  const guess = left + up - corner;
  const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

function guessed(kind: number, left: number, up: number, corner: number): number {
  return [0, left, up, (left + up) >> 1, paeth(left, up, corner)][kind] ?? 0;
}

// Each point is written as its difference from what the points before it let one guess.
function unfiltered(raw: Buffer, row: number, height: number, size: number): Uint8Array {
  const plain = new Uint8Array(row * height);
  const at = (x: number, y: number): number => (x < 0 || y < 0 ? 0 : (plain[y * row + x] ?? 0));
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)] ?? 0;
    for (let x = 0; x < row; x++) plain[y * row + x] = (raw[y * (row + 1) + 1 + x] ?? 0) + guessed(filter, at(x - size, y), at(x, y - 1), at(x - size, y - 1));
  }
  return plain;
}

// Reads what a browser writes: eight bits for each colour, with or without opacity, not interlaced.
export function readPng(file: Buffer): Picture {
  const [width, height, kind] = [file.readUInt32BE(16), file.readUInt32BE(20), file[25]];
  const size = kind === 6 ? 4 : 3;
  const parts: Buffer[] = [];
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const plain = unfiltered(inflateSync(Buffer.concat(parts)), width * size, height, size);
  const points = new Uint8Array(width * height * 4).fill(255);
  for (let at = 0; at < width * height; at++) points.set(plain.subarray(at * size, at * size + 3), at * 4);
  return { width, height, points };
}
