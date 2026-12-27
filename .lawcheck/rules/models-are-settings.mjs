const HOME = /^src\/core\/settings\//;
const MODEL = /['"`](?:claude-(?!code)|subq-|gpt-|gemini-(?!cli)|sonnet|haiku|opus)/i;

export function check({ files: [file] }) {
  if (HOME.test(file.path)) return [];
  return file.lines.flatMap((text, index) =>
    MODEL.test(text) ? [{ line: index + 1, message: 'names a model; take it from the settings, src/core/settings/' }] : [],
  );
}
