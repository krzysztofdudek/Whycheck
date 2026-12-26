import type { Node } from 'web-tree-sitter';
import type { DeclaredName, FileNames, ImportedName } from '../../core/places/names.ts';
import type { Names } from '../../ports/names.ts';
import { grammarOf, makeParser } from './tree.ts';

// What declares a name, in the words of the grammars. Its name stands in the field "name", else in the first identifier of one of its parts.
const DECLARES = /(?:function|class|method|interface|enum|struct|type_alias|type|trait|object|module|protocol|const|record|static|mod|mixin|macro|var|property|constant|variable)_(?:declaration|definition|item|spec|element)$|^(?:class|module|method|singleton_method|internal_module|function_signature|generator_function_declaration|abstract_class_declaration|variable_declarator)$/;
// What only holds declarations. css_statement is every at-rule of a stylesheet that the grammar has no word for, @layer among them, and query_statement is @media, @container and @supports.
const WRAPS = /^(?:export_statement|decorated_definition|type_declaration|lexical_declaration|variable_declaration|const_declaration|var_declaration|var_spec_list|ambient_declaration|namespace_definition|namespace_declaration|declaration_list|impl_item|mod_item|css_statement|query_statement|media_statement|supports_statement|declaration_block|document|html|block)$/;
const NAME = /^(?!property_).*identifier(?:_pattern)?$|^(?:constant|name|variable_name|function_name|class_name|id_name|tag_name)$/;
const HOLDS_NAME = /^(?:variable_declaration|pattern_binding|const_element)$/;

function kids(node: Node): Node[] {
  return node.namedChildren.filter((child): child is Node => child !== null);
}

// The mark of a use of a whole module, which import() and require() give.
function whole(module: string): string {
  return `* ${module}`;
}

function loaded(node: Node): string | null {
  if (node.type !== 'call_expression' || !/^(?:import|require)$/.test(node.childForFieldName('function')?.text ?? '')) return null;
  return /^['"`]([^'"`$]+)['"`]$/.exec(kids(node).at(-1)?.namedChild(0)?.text ?? '')?.[1] ?? null;
}

function usedIn(node: Node): string[] {
  const used = new Set<string>();
  const stack = [node];
  for (let one = stack.pop(); one !== undefined; one = stack.pop()) {
    if (NAME.test(one.type)) used.add(one.text);
    const module = loaded(one);
    if (module !== null) used.add(whole(module));
    stack.push(...kids(one).reverse());
  }
  return [...used];
}

// The names inside a pattern such as { a, b: c = d }. What stands after = or before : is only used.
function taken(pattern: Node): string[] {
  if (NAME.test(pattern.type)) return [pattern.text];
  const [left, value] = [pattern.childForFieldName('left'), pattern.childForFieldName('value')];
  if (left !== null) return taken(left);
  return value !== null ? taken(value) : kids(pattern).flatMap(taken);
}

function namesOf(node: Node): string[] {
  if (!DECLARES.test(node.type)) return [];
  const own = node.childrenForFieldName('name').filter((one): one is Node => one !== null && one.isNamed);
  if (own.length > 0) return own.flatMap((one) => (one.type.endsWith('_pattern') ? taken(one) : [one.text]));
  const part = kids(node).find(({ type }) => HOLDS_NAME.test(type));
  const first = part === undefined ? undefined : kids(part).find(({ type }) => NAME.test(type));
  return first === undefined ? [] : [first.text];
}

function declared(node: Node): { name: string; node: Node }[] {
  if (node.type === 'rule_set') return kids(node).filter(({ type }) => type === 'selectors').flatMap((list) => kids(list).map((one) => ({ name: one.text, node })));
  if (/^(?:script_|style_)?element$/.test(node.type)) return [...idOf(node), ...kids(node).flatMap(declared)];
  const names = namesOf(node).map((name) => ({ name, node }));
  if (names.length > 0) return node.type === 'mod_item' ? [...names, ...kids(node).flatMap(declared)] : names;
  if (node.type === 'assignment' || node.type === 'expression_statement') return [...assigned(node), ...kids(node).filter(({ type }) => type === 'internal_module').flatMap(declared)];
  const inner = WRAPS.test(node.type) ? kids(node).flatMap(declared) : [];
  // What stands before a declaration, such as a decorator, belongs to it.
  return /^(?:decorated_definition|export_statement)$/.test(node.type) && inner.length === 1 ? inner.map(({ name }) => ({ name, node })) : inner;
}

// Python and Ruby declare a name at the top by giving it a value.
function assigned(node: Node): { name: string; node: Node }[] {
  const inner = node.type === 'assignment' ? node : kids(node).find(({ type }) => type === 'assignment');
  const left = inner?.childForFieldName('left');
  if (left?.type === 'pattern_list' || left?.type === 'left_assignment_list') return usedIn(left).map((name) => ({ name, node }));
  return left && NAME.test(left.type) ? [{ name: left.text, node }] : [];
}

function idOf(element: Node): { name: string; node: Node }[] {
  const attributes = kids(element).filter(({ type }) => type.endsWith('tag')).flatMap(kids).filter(({ type }) => type === 'attribute');
  return attributes.flatMap((one) => {
    const id = /^id\s*=\s*["']?([^"'\s>]+)/.exec(one.text)?.[1];
    return id === undefined ? [] : [{ name: `#${id}`, node: element }];
  });
}

function named(from: string, list: Node): ImportedName[] {
  return kids(list).map((one) => {
    const name = one.childForFieldName('name')?.text ?? one.text;
    return { from, name, as: one.childForFieldName('alias')?.text ?? name };
  });
}

function importsOf(root: Node, uses: readonly string[]): ImportedName[] {
  const required = kids(root).flatMap(kids).filter(({ type }) => type === 'import_require_clause').map((one) => ({ from: one.childForFieldName('source')?.text.slice(1, -1) ?? '', name: '*', as: kids(one)[0]?.text ?? '' }));
  const written = kids(root).filter((one) => one.type === 'import_statement' && one.childForFieldName('source') !== null).flatMap((one) => {
    const from = one.childForFieldName('source')?.text.slice(1, -1) ?? '';
    return kids(one).filter(({ type }) => type === 'import_clause').flatMap(kids).flatMap((part) => {
      if (part.type === 'identifier') return [{ from, name: 'default', as: part.text }];
      if (part.type === 'namespace_import') return [{ from, name: '*', as: kids(part)[0]?.text ?? '' }];
      return named(from, part);
    });
  });
  return [...written, ...required, ...uses.filter((one) => one.startsWith('* ')).map((as) => ({ from: as.slice(2), name: '*', as }))];
}

// What a file hands on from another file, under a name or, for export *, under none.
function handedOn(root: Node, path: string): ImportedName[] {
  const own = `./${path.split('/').at(-1)}`;
  const imported = importsOf(root, []);
  // export default Button hands on what Button is, from this file or from the one it was imported from.
  const main = kids(root).filter(({ type }) => type === 'export_statement').map((one) => one.childForFieldName('value')).filter((one) => one?.type === 'identifier').map((one) => {
    const from = imported.find(({ as }) => as === one?.text);
    return from === undefined ? { from: own, name: one?.text ?? '', as: 'default' } : { ...from, as: 'default' };
  });
  const listed = kids(root).filter((one) => one.type === 'export_statement' && (one.childForFieldName('source') !== null || kids(one).some(({ type }) => type === 'export_clause'))).flatMap((one) => {
    // Without a source the file hands on names of its own.
    const from = one.childForFieldName('source')?.text.slice(1, -1) ?? own;
    const lists = kids(one).filter(({ type }) => type === 'export_clause');
    const all = kids(one).find(({ type }) => type === 'namespace_export');
    if (all !== undefined) return [{ from, name: '*', as: all.namedChild(0)?.text ?? '*' }];
    return lists.length === 0 ? [{ from, name: '*', as: '*' }] : lists.flatMap((list) => named(from, list)).filter(({ name, as }) => one.childForFieldName('source') !== null || name !== as);
  });
  return [...main, ...listed];
}

function namesIn(path: string, root: Node): FileNames {
  const names = new Map<string, DeclaredName>();
  for (const { name, node } of kids(root).flatMap(declared)) {
    const before = names.get(name);
    const uses = usedIn(node).filter((one) => one !== name);
    names.set(name, { name, line: before?.line ?? node.startPosition.row + 1, text: `${before?.text ?? ''}${node.text}`, uses: [...(before?.uses ?? []), ...uses] });
  }
  if (!/\.[cm]?[jt]sx?$/.test(path)) return { path, names: [...names.values()], imports: null, handsOn: [] };
  return { path, names: [...names.values()], imports: importsOf(root, usedIn(root)), handsOn: handedOn(root, path) };
}

export function openNames(): Names {
  const parse = makeParser();
  return {
    of: async (path, text) => {
      const grammar = grammarOf(path);
      const root = grammar === null ? null : await parse(grammar, text);
      return root === null ? null : namesIn(path, root);
    },
  };
}
