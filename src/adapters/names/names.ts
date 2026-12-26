import type { Node } from 'web-tree-sitter';
import type { DeclaredName, FileNames, ImportedName } from '../../core/places/names.ts';
import type { Names } from '../../ports/names.ts';
import { grammarOf, makeParser } from './tree.ts';

const DECLARES = /(?:function|class|method|interface|enum|struct|type_alias|type|trait|object|module|protocol|const|record)_(?:declaration|definition|item|spec)$|^(?:class|module|method|singleton_method|generator_function_declaration|abstract_class_declaration)$/;
const WRAPS = /^(?:export_statement|decorated_definition|type_declaration|lexical_declaration|variable_declaration|const_declaration|ambient_declaration|namespace_definition|namespace_declaration|declaration_list|query_statement|media_statement|supports_statement|declaration_block|document|element|html|block)$/;
const NAME = /^(?!property_).*identifier(?:_pattern)?$|^(?:constant|name|class_name|id_name|tag_name)$/;

function kids(node: Node): Node[] {
  return node.namedChildren.filter((child): child is Node => child !== null);
}

function usedIn(node: Node): string[] {
  const used = new Set<string>();
  const stack = [node];
  for (let one = stack.pop(); one !== undefined; one = stack.pop()) {
    if (NAME.test(one.type)) used.add(one.text);
    stack.push(...kids(one).reverse());
  }
  return [...used];
}

function declared(node: Node): { name: string; node: Node }[] {
  if (node.type === 'rule_set') return kids(node).filter(({ type }) => type === 'selectors').flatMap((list) => kids(list).map((one) => ({ name: one.text, node })));
  if (node.type === 'element') return [...idOf(node), ...kids(node).flatMap(declared)];
  const name = node.childForFieldName('name');
  if (name !== null && (DECLARES.test(node.type) || node.type === 'variable_declarator')) {
    return name.type.endsWith('_pattern') ? usedIn(name).map((one) => ({ name: one, node })) : [{ name: name.text, node }];
  }
  if (node.type === 'assignment' || node.type === 'expression_statement') return assigned(node);
  return WRAPS.test(node.type) ? kids(node).flatMap(declared) : [];
}

// Python and Ruby declare a name at the top by giving it a value.
function assigned(node: Node): { name: string; node: Node }[] {
  const inner = node.type === 'assignment' ? node : kids(node).find(({ type }) => type === 'assignment');
  const left = inner?.childForFieldName('left');
  return left && NAME.test(left.type) ? [{ name: left.text, node }] : [];
}

function idOf(element: Node): { name: string; node: Node }[] {
  const attributes = kids(element).filter(({ type }) => type.endsWith('tag')).flatMap(kids).filter(({ type }) => type === 'attribute');
  return attributes.flatMap((one) => {
    const id = /^id\s*=\s*["']?([^"'\s>]+)/.exec(one.text)?.[1];
    return id === undefined ? [] : [{ name: `#${id}`, node: element }];
  });
}

function importsOf(root: Node): ImportedName[] {
  return kids(root).filter((one) => one.childForFieldName('source') !== null).flatMap((one) => {
    const from = one.childForFieldName('source')?.text.slice(1, -1) ?? '';
    const clause = kids(one).find(({ type }) => type === 'import_clause');
    return clause === undefined ? [] : kids(clause).flatMap((part) => {
      if (part.type === 'identifier') return [{ from, name: 'default', as: part.text }];
      if (part.type === 'namespace_import') return [{ from, name: '*', as: kids(part)[0]?.text ?? '' }];
      return kids(part).map((named) => {
        const name = named.childForFieldName('name')?.text ?? named.text;
        return { from, name, as: named.childForFieldName('alias')?.text ?? name };
      });
    });
  });
}

function namesIn(path: string, root: Node): FileNames {
  const names = new Map<string, DeclaredName>();
  for (const { name, node } of kids(root).flatMap(declared)) {
    const before = names.get(name);
    const uses = usedIn(node).filter((one) => one !== name);
    names.set(name, { name, line: before?.line ?? node.startPosition.row + 1, text: `${before?.text ?? ''}${node.text}`, uses: [...(before?.uses ?? []), ...uses] });
  }
  return { path, names: [...names.values()], imports: path.match(/\.[cm]?[jt]sx?$/) ? importsOf(root) : null };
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
