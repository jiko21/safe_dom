import assert from "node:assert/strict";
import { test } from "node:test";
import { generateSchema } from "@typesafe-dom/core/codegen";
import { collect } from "../src/index.ts";

const values = (code: string) =>
  collect("a.tsx", code).flatMap(({ attributes }) => attributes.map(({ name, values }) => [name, values]));

test("静的な値と動的な値を区別する", () => {
  const code = `<div data-a="x" data-b={"y" satisfies T} data-c={1} data-d data-e={item.id} data-f={\`z\`} />`;
  assert.deepEqual(values(code), [
    ["data-a", ["x"]],
    ["data-b", ["y"]],
    ["data-c", ["1"]],
    ["data-d", ["true"]],
    ["data-e", undefined],
    ["data-f", undefined],
  ]);
});

test("出力されない属性、コンポーネント、spread は拾わない", () => {
  const code = `<><div data-a={null} data-b={undefined} {...props} /><Card data-c="x" /><motion.div data-d="x" /></>`;
  assert.deepEqual(values(code), []);
});

test("文字参照を復元する", () => {
  assert.deepEqual(values(`<a data-x="a&amp;b" />`), [["data-x", ["a&b"]]]);
});

test("式の中の JSX と SVG の名前空間を扱う", () => {
  const code = `const A = () => <ul>{list.map((x) => <li data-row={x} />)}<svg><a id="s"/><foreignObject><a id="h"/></foreignObject></svg></ul>;`;
  assert.deepEqual(
    collect("a.tsx", code).map(({ tagName, namespace }) => [tagName, namespace]),
    [["li", "html"], ["a", "svg"], ["a", "html"]],
  );
});

test("構文エラーは throw する", () => {
  assert.throws(() => collect("a.tsx", "<div"), /a\.tsx/);
});

test("動的な値がある名前は任意の文字列を受ける", () => {
  const schema = generateSchema(collect("a.tsx", `<><a data-x="s" /><button data-x={v} /></>`));
  assert.match(schema, /"x": Record<string, \(Tag<"button">.*\| \(Tag<"a">/);
});

test("分岐がすべて静的な三項演算子は、値を列挙する", () => {
  const code = `<div data-a={x ? "open" : "closed"} data-b={x ? "on" : undefined} data-c={x ? "a" : y ? "b" : "c"} data-d={x ? "a" : y} />`;
  assert.deepEqual(values(code), [
    ["data-a", ["open", "closed"]],
    ["data-b", ["on"]],
    ["data-c", ["a", "b", "c"]],
    ["data-d", undefined],
  ]);
});
