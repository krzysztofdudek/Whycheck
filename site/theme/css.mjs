// The palette `poster` of brand/tokens.json in Lawcheck, as the variables of the stylesheet.
const alphaHex = (percent) => Math.round((percent * 255) / 100).toString(16).padStart(2, '0');

export function posterCss({ colors, tints }) {
  const whole = Object.entries(colors).map(([role, value]) => `--${role}: ${value};`);
  const shares = Object.entries(tints).flatMap(([role, percents]) => percents.map((percent) => `--${role}-${percent}: ${colors[role]}${alphaHex(percent)};`));
  return `:root {\n${[...whole, ...shares].map((line) => `  ${line}`).join('\n')}\n}\n`;
}
