export interface Points {
  width: number;
  height: number;
  points: Uint8Array;
}

const VISIBLE = 8;

export interface Compared {
  // The part of the points that differ, from 0 to 1.
  part: number;
  // The smallest frame that holds them all.
  frame: { left: number; top: number; right: number; bottom: number };
}

// A point differs when one of its colours is off by more than an eye would pass over.
export function comparePictures(one: Points, other: Points): Compared {
  const frame = { left: one.width, top: one.height, right: 0, bottom: 0 };
  if (one.width !== other.width || one.height !== other.height) return { part: 1, frame: { left: 0, top: 0, right: one.width, bottom: one.height } };
  let count = 0;
  for (let at = 0; at < one.points.length; at += 4) {
    if (![0, 1, 2].some((colour) => Math.abs((one.points[at + colour] ?? 0) - (other.points[at + colour] ?? 0)) > VISIBLE)) continue;
    count++;
    const [x, y] = [(at / 4) % one.width, Math.floor(at / 4 / one.width)];
    Object.assign(frame, { left: Math.min(frame.left, x), top: Math.min(frame.top, y), right: Math.max(frame.right, x), bottom: Math.max(frame.bottom, y) });
  }
  return { part: count / (one.width * one.height), frame };
}
