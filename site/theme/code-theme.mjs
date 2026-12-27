// The colors of the code in the documentation, which are those of the panels on the page.
const SCOPES = {
  keyword: ['keyword', 'storage', 'constant.language', 'support.type.primitive'],
  name: ['entity.name', 'support', 'variable.other.property', 'meta.object-literal.key', 'entity.other.attribute-name'],
  string: ['string', 'constant.other.symbol', 'markup.inline.raw'],
  comment: ['comment', 'punctuation.definition.comment'],
  punctuation: ['punctuation', 'meta.brace', 'keyword.operator', 'meta.delimiter'],
};

export function codeTheme({ colors, syntax }) {
  const color = (role) => colors[syntax[role]];
  return {
    name: 'whycheck',
    type: 'dark',
    fg: colors.white,
    bg: colors.file,
    colors: {
      'editor.foreground': colors.white,
      'editor.background': colors.file,
      'editorLineNumber.foreground': colors.number,
    },
    tokenColors: [
      { settings: { foreground: color('default'), background: colors.file } },
      ...Object.entries(SCOPES).map(([role, scope]) => ({ scope, settings: { foreground: color(role) } })),
    ],
  };
}
