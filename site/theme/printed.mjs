// What Whycheck prints, drawn alike in every panel: the kind of a finding in the red of a refusal. `text` is HTML already.
export const printed = (text) => text.replace(/^broken\b/, '<b>$&</b>');

// The first line of any finding. Its kind stands before two spaces, and only the line under it, which says why, tells it from the other lines a command prints.
export const isFinding = (next) => /^ {3}why: /.test(next ?? '');
export const finding = (text) => text.replace(/^((?:<[^>]+>)*)(\S+(?: \S+)*)(?= {2})/, '$1<b>$2</b>');

export const verdict = (text) => text
  .replace(/\b(?:FAIL|STOPPED)\b/, '<b>$&</b>')
  .replace(/\bPASS\b/, '<b class="pass">$&</b>')
  .replace(/\bNOT YET\b/, '<b class="warns">$&</b>');

// A line too long for its panel goes on deeper than its own indent, and the styles know four depths.
export const depth = (row) => Math.min(8, 2 * Math.floor(/^ */.exec(row)[0].length / 2));
