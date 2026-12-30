import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { transformSync } from "oxc-transform";
import { type DefaultTreeAdapterTypes, parseFragment } from "parse5";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { collect } from "./index.ts";

// React が出力した属性は、すべて収集結果に含まれることを確かめる。
// {...props} とコンポーネントに渡した属性は対象外 (README の制限)

const text = fc.string({ unit: fc.constantFrom(...Array.from("ab -_&<>'\n;#é😀"), "&amp;", "&nbsp;", "&#65;", "&amp", "\\n") });

/** 属性に書く式。`c0`〜`c2` は条件、`v` は実行時に決まる値 */
const { expression } = fc.letrec<{ expression: string }>((tie) => ({
  expression: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    text.map((s) => JSON.stringify(s)),
    fc.oneof(fc.integer(), fc.double()).map((n) => `${n}`),
    fc.constantFrom("true", "false", "null", "undefined", "v", "`t`", "`t${v}`", "c0 && 'a'", "v ?? 'b'"),
    fc
      .tuple(fc.nat(2), tie("expression"), tie("expression"))
      .map(([c, a, b]) => `c${c} ? (${a}) : (${b})`),
    tie("expression").map((e) => `((${e}) as unknown)`),
    tie("expression").map((e) => `((${e}) satisfies unknown)`),
  ),
}));

const attribute = fc
  .record({
    name: fc.constantFrom("id", "data-a", "data-b-c", "data-userName"),
    value: fc.oneof(
      fc.constant(""), // 値を省略した属性
      text.filter((s) => !s.includes('"')).map((s) => `="${s}"`),
      expression.map((e) => `={${e}}`),
    ),
  })
  // id を省略記法で書くと boolean になり、React が出力しないので除く
  .filter(({ name, value }) => name !== "id" || value !== "")
  .map(({ name, value }) => ({ name, source: `${name}${value}` }));

const { element } = fc.letrec<{ element: string }>((tie) => ({
  element: fc
    .record({
      tag: fc.constantFrom("div", "span", "button"),
      attributes: fc.uniqueArray(attribute, { selector: ({ name }) => name, maxLength: 4 }),
      children: fc.array(tie("element"), { maxLength: 2 }),
      wrap: fc.constantFrom("none", "condition", "map"),
    })
    .map(({ tag, attributes, children, wrap }) => {
      const jsx = `<${tag} ${attributes.map(({ source }) => source).join(" ")}>${children.map((c) => `{${c}}`).join("")}</${tag}>`;
      if (wrap === "condition") return `(c0 && ${jsx})`;
      if (wrap === "map") return `[1].map((key) => <React.Fragment key={key}>${jsx}</React.Fragment>)`;
      return jsx;
    }),
}));

function render(source: string, conditions: boolean[], value: unknown): string {
  const { code, errors } = transformSync("a.tsx", source, { jsx: { runtime: "classic" } });
  assert.deepEqual(errors, []);
  // 生成した JSX を実行して、React の実際の出力と比べる
  // oxlint-disable-next-line typescript/no-implied-eval
  const component = new Function("React", "c0", "c1", "c2", "v", `${code}\nreturn root;`);
  // oxlint-disable-next-line typescript/no-unsafe-argument, typescript/no-unsafe-call
  return renderToStaticMarkup(component(React, ...conditions, value));
}

function* attributesOf(node: DefaultTreeAdapterTypes.Node): Generator<{ name: string; value: string }> {
  if ("attrs" in node) yield* node.attrs;
  if ("childNodes" in node) for (const child of node.childNodes) yield* attributesOf(child);
}

test("every value of an id or data-* attribute rendered by React is among the collected values", async (t) => {
  // 大文字を含む data-* や真偽値の id は、React が警告するが出力の確認には関係ない
  t.mock.method(console, "error", () => {});
  await fc.assert(
    fc.property(
      element,
      fc.tuple(fc.boolean(), fc.boolean(), fc.boolean()),
      fc.oneof(text, fc.integer(), fc.constant(undefined)),
      (jsx, conditions, value) => {
        const source = `const root = <>{${jsx}}</>;`;
        const collected = collect("a.tsx", source).flatMap((found) => found.attributes);

        for (const rendered of attributesOf(parseFragment(render(source, conditions, value)))) {
          if (rendered.name !== "id" && !rendered.name.startsWith("data-")) continue;
          const covered = collected.some(
            ({ name, values }) =>
              name === rendered.name && (values === undefined || values.includes(rendered.value)),
          );
          assert.ok(covered, `${rendered.name}="${rendered.value}" was not collected: ${source}`);
        }
      },
    ),
    { numRuns: 3000 },
  );
});
