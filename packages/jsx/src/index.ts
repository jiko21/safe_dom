import type { CollectedElement, Namespace } from "@typesafe-dom/core/codegen";
import { decodeHTMLStrict } from "entities";
import { type JSXAttributeValue, type JSXExpression, type Node, parseSync } from "oxc-parser";

/** 式が取り得る値。空配列は属性が出力されないこと、undefined は実行時に決まることを表す */
function expressionValues(node: JSXExpression): string[] | undefined {
  switch (node.type) {
    case "TSSatisfiesExpression":
    case "TSAsExpression":
    case "ParenthesizedExpression":
      return expressionValues(node.expression);
    case "ConditionalExpression": {
      const consequent = expressionValues(node.consequent);
      const alternate = expressionValues(node.alternate);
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

function attributeValues(node: JSXAttributeValue | null): string[] | undefined {
  // <div data-open> は React では "true" になる
  if (node === null) return ["true"];
  if (node.type === "Literal") return [decodeHTMLStrict(node.value)];
  // data-x=<i/> のように要素を直接書いた値は、静的には決まらない
  return node.type === "JSXExpressionContainer" ? expressionValues(node.expression) : undefined;
}

const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null && "type" in value;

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
    if (!isNode(value)) return;

    let childNamespace = namespace;
    const opening = value.type === "JSXElement" ? value.openingElement : undefined;
    // 小文字で始まる名前が HTML などのタグ。大文字始まりと <motion.div> はコンポーネント
    const tagName = opening?.name.type === "JSXIdentifier" ? opening.name.name : "";

    if (opening && /^[a-z]/.test(tagName)) {
      const own = tagName === "svg" ? "svg" : tagName === "math" ? "mathml" : namespace;
      childNamespace = tagName === "foreignObject" ? "html" : own;

      const attributes = opening.attributes.flatMap((attribute) => {
        if (attribute.type !== "JSXAttribute" || attribute.name.type !== "JSXIdentifier") return [];
        const { name } = attribute.name;
        if (!(name === "id" || name.startsWith("data-"))) return [];
        const values = attributeValues(attribute.value);
        // HTML の属性名は大文字小文字を区別しない
        return values?.length === 0 ? [] : [{ name: own === "html" ? name.toLowerCase() : name, values }];
      });
      if (attributes.length > 0) elements.push({ tagName, namespace: own, attributes });
    }

    for (const child of Object.values(value)) walk(child, childNamespace);
  }

  walk(program, "html");
  return elements;
}
