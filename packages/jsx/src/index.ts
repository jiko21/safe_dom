import type { CollectedElement, Namespace } from "@typesafe-dom/core/codegen";
import { decodeHTMLStrict } from "entities";
import { parseSync } from "oxc-parser";

// ASTは走査に使う項目だけを型にする
type Node = {
  type: string;
  value?: unknown;
  name?: unknown;
  expression?: Node;
  consequent?: Node;
  alternate?: Node;
  openingElement?: { name: Node; attributes: Node[] };
};

/** 式が取り得る値。空配列は属性が出力されないこと、undefined は実行時に決まることを表す */
function expressionValues(node: Node): string[] | undefined {
  switch (node.type) {
    case "TSSatisfiesExpression":
    case "TSAsExpression":
    case "ParenthesizedExpression":
      return expressionValues(node.expression!);
    case "ConditionalExpression": {
      const consequent = expressionValues(node.consequent!);
      const alternate = expressionValues(node.alternate!);
      return consequent && alternate && [...consequent, ...alternate];
    }
    case "Identifier":
      return node.name === "undefined" ? [] : undefined;
    case "Literal":
      return node.value === null ? [] : [String(node.value)];
    default:
      return undefined;
  }
}

function attributeValues(node: Node | null): string[] | undefined {
  // <div data-open> は React では "true" になる
  if (node === null) return ["true"];
  if (node.type === "Literal") return [decodeHTMLStrict(node.value as string)];
  return expressionValues(node.expression!);
}

/**
 * JSX の HTML タグに直接書かれた `id` と `data-*` を集める。
 * コンポーネントに渡した属性と `{...props}` は追わない。
 * 構文エラーがあれば throw する。
 */
export function collect(fileName: string, code: string): CollectedElement[] {
  const { program, errors } = parseSync(fileName, code);
  if (errors.length > 0) throw new Error(`${fileName}: ${errors[0].message}`);

  const elements: CollectedElement[] = [];

  function walk(value: unknown, namespace: Namespace): void {
    if (Array.isArray(value)) {
      for (const child of value) walk(child, namespace);
      return;
    }
    if (typeof value !== "object" || value === null) return;

    const node = value as Node;
    let childNamespace = namespace;
    const opening = node.type === "JSXElement" ? node.openingElement! : undefined;
    // 小文字で始まる名前が HTML などのタグ。大文字始まりと <motion.div> はコンポーネント
    const tagName = opening?.name.type === "JSXIdentifier" ? (opening.name.name as string) : "";

    if (opening && /^[a-z]/.test(tagName)) {
      const own = tagName === "svg" ? "svg" : tagName === "math" ? "mathml" : namespace;
      childNamespace = tagName === "foreignObject" ? "html" : own;

      const attributes = opening.attributes.flatMap((attribute) => {
        if (attribute.type !== "JSXAttribute") return [];
        const { name } = attribute.name as Node;
        if (typeof name !== "string" || !(name === "id" || name.startsWith("data-"))) return [];
        const values = attributeValues(attribute.value as Node | null);
        // HTML の属性名は大文字小文字を区別しない
        return values?.length === 0 ? [] : [{ name: own === "html" ? name.toLowerCase() : name, values }];
      });
      if (attributes.length > 0) elements.push({ tagName, namespace: own, attributes });
    }

    for (const child of Object.values(node)) walk(child, childNamespace);
  }

  walk(program, "html");
  return elements;
}
