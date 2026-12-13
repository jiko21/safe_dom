import { type DefaultTreeAdapterTypes, html, parse } from "parse5";

type Element = DefaultTreeAdapterTypes.Element;
type Node = DefaultTreeAdapterTypes.Node;

export const SpanMapKind = { Verbatim: 0, Atom: 1 } as const;

export type Mapping = [
  virtualStart: number,
  virtualLength: number,
  originalStart: number,
  originalLength: number,
  kind: (typeof SpanMapKind)[keyof typeof SpanMapKind],
];

export type Diagnostic = { messageText: string; start: number; length: number; code: number };

export type TransformOptions = { bunHtmlBundle?: boolean };

export const DUPLICATE_ID = 1001;

const PREAMBLE = `type Tag<K> = K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement;
type Svg<K> = K extends keyof SVGElementTagNameMap ? SVGElementTagNameMap[K] : SVGElement;
type MathMl<K> = K extends keyof MathMLElementTagNameMap ? MathMLElementTagNameMap[K] : MathMLElement;
`;

/** 文書順に要素を返す。template の中身は childNodes にないので含まれない */
function* elements(root: Node): Generator<Element> {
  const stack: Node[] = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if ("tagName" in node) yield node;
    if ("childNodes" in node) stack.push(...node.childNodes.toReversed());
  }
}

/** data-user-id → userId (HTML 仕様の dataset の変換規則) */
const datasetKey = (attribute: string): string =>
  attribute.slice("data-".length).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function elementType(element: Element, keys: string[]): string {
  const helper =
    element.namespaceURI === html.NS.SVG ? "Svg" : element.namespaceURI === html.NS.MATHML ? "MathMl" : "Tag";
  const base = `${helper}<${JSON.stringify(element.tagName)}>`;
  if (keys.length === 0) return base;
  return `${base} & { dataset: { ${keys.map((key) => `${JSON.stringify(key)}: string`).join("; ")} } }`;
}

/** 属性値 (引用符を含む) の範囲を返す */
function valueRange(content: string, element: Element, name: string) {
  const location = element.sourceCodeLocation?.attrs?.[name];
  if (!location) return undefined;
  const source = content.slice(location.startOffset, location.endOffset);
  // HTML が空白とみなすのは ASCII の空白だけ。\s だと値の先頭の NBSP なども削れる
  const prefix = /^[^=]*=[\t\n\f\r ]*/.exec(source);
  if (!prefix) return undefined;
  const start = location.startOffset + prefix[0].length;
  return { start, length: location.endOffset - start };
}

export function transform(content: string, options: TransformOptions = {}) {
  const ids = new Map<string, { type: string; range: ReturnType<typeof valueRange> }>();
  const data = new Map<string, Map<string, Set<string>>>();
  const diagnostics: Diagnostic[] = [];

  for (const element of elements(parse(content, { sourceCodeLocationInfo: true }))) {
    const dataAttrs = element.attrs.filter(({ name }) => name.startsWith("data-"));
    const type = elementType(element, dataAttrs.map(({ name }) => datasetKey(name)));

    for (const { name, value } of dataAttrs) {
      const key = datasetKey(name);
      const values = data.get(key) ?? new Map<string, Set<string>>();
      data.set(key, values);
      values.set(value, (values.get(value) ?? new Set()).add(type));
    }

    const id = element.attrs.find(({ name }) => name === "id")?.value;
    if (!id) continue;
    const range = valueRange(content, element, "id");
    const first = ids.get(id);
    if (!first) {
      ids.set(id, { type, range });
    } else if (range && range.start !== first.range?.start) {
      // 開始位置が同じものは、パーサーが整形要素を複製した結果なので報告しない
      diagnostics.push({ ...range, messageText: `id "${id}" が重複しています`, code: DUPLICATE_ID });
    }
  }

  const mappings: Mapping[] = [];
  let text = `${PREAMBLE}export type Schema = {\n  ids: {\n`;

  for (const [id, { type, range }] of ids) {
    const key = JSON.stringify(id);
    text += "    ";
    if (range) {
      const same = content.slice(range.start, range.start + range.length) === key;
      const kind = same ? SpanMapKind.Verbatim : SpanMapKind.Atom;
      mappings.push([text.length, key.length, range.start, range.length, kind]);
    }
    text += `${key}: ${type};\n`;
  }

  text += "  };\n  data: {\n";
  for (const [key, values] of data) {
    text += `    ${JSON.stringify(key)}: {\n`;
    for (const [value, types] of values) {
      const union = [...types].map((type) => `(${type})`).join(" | ");
      text += `      ${JSON.stringify(value)}: ${union};\n`;
    }
    text += "    };\n";
  }
  text += "  };\n};\n";

  if (options.bunHtmlBundle) {
    text += `declare const bundle: import("bun").HTMLBundle;\nexport default bundle;\n`;
  }

  return { text, extension: ".ts" as const, mappings, diagnostics };
}
