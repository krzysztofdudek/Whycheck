// What Whycheck prints, drawn alike in every panel: the kind of a finding in the red of a refusal. `text` is HTML already.
export const printed = (text) => text.replace(/^broken\b/, '<b>$&</b>');

// A line too long for its panel goes on deeper than its own indent, and the styles know four depths.
export const depth = (row) => Math.min(8, 2 * Math.floor(/^ */.exec(row)[0].length / 2));
