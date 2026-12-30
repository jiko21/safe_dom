import type { CollectedElement, Namespace } from "@typesafe-dom/core/codegen";
import { decodeHTMLStrict } from "entities";
import { type JSXAttributeValue, type JSXExpression, type Node, parseSync } from "oxc-parser";

type Values = {
  /** 取り得る値。空配列は属性が出力されないこと、undefined は実行時に決まることを表す */
  values: string[] | undefined;
  /** 属性が出力されない場合がある */
  optional: boolean;
};

const omitted: Values = { values: [], optional: true };
const dynamic: Values = { values: undefined, optional: false };
const literal = (value: string): Values => ({ values: [value], optional: false });

/** 式が取り得る値。React は id に渡した真偽値を出力しないので、name で扱いを変える */
function expressionValues(node: JSXExpression, name: string): Values {
  switch (node.type) {
    case "TSSatisfiesExpression":
    case "TSAsExpression":
    case "ParenthesizedExpression":
      return expressionValues(node.expression, name);
    case "ConditionalExpression": {
      const consequent = expressionValues(node.consequent, name);
      const alternate = expressionValues(node.alternate, name);
      return {
        values: consequent.values && alternate.values && [...consequent.values, ...alternate.values],
        optional: consequent.optional || alternate.optional,
      };
    }
    case "Identifier":
      return node.name === "undefined" ? omitted : dynamic;
    case "Literal":
      if (node.value === null || (name === "id" && typeof node.value === "boolean")) return omitted;
      return literal(String(node.value));
    default:
      return dynamic;
  }
}

function attributeValues(node: JSXAttributeValue | null, name: string): Values {
  // <div data-open> は React では "true" になる
  if (node === null) return name === "id" ? omitted : literal("true");
  if (node.type === "Literal") return literal(decodeHTMLStrict(node.value));
  // data-x=<i/> のように要素を直接書いた値は、静的には決まらない
  return node.type === "JSXExpressionContainer" ? expressionValues(node.expression, name) : dynamic;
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
        // HTML の属性名は大文字小文字を区別しない
        const normalized = own === "html" ? name.toLowerCase() : name;
        const { values, optional } = attributeValues(attribute.value, normalized);
        if (values?.length === 0) return [];
        return [{ name: normalized, values, ...(optional && { optional }) }];
      });
      if (attributes.length > 0) elements.push({ tagName, namespace: own, attributes });
    }

    for (const child of Object.values(value)) walk(child, childNamespace);
  }

  walk(program, "html");
  return elements;
}
