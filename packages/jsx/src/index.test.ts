import assert from "node:assert/strict";
import { test } from "node:test";
import { generateSchema } from "@typesafe-dom/core/codegen";
import { collect } from "./index.ts";

const values = (code: string) =>
  collect("a.tsx", code).flatMap(({ attributes }) => attributes.map(({ name, values }) => [name, values]));

test("treats an element written as an attribute value as dynamic", () => {
  assert.deepEqual(values("<div data-a=<i /> />"), [["data-a", undefined]]);
});

test("distinguishes static values from dynamic values", () => {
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

test("ignores omitted attributes, components and spreads", () => {
  const code = `<><div data-a={null} data-b={undefined} {...props} /><Card data-c="x" /><motion.div data-d="x" /></>`;
  assert.deepEqual(values(code), []);
});

test("decodes character references", () => {
  assert.deepEqual(values(`<a data-x="a&amp;b" />`), [["data-x", ["a&b"]]]);
});

test("handles JSX inside expressions and the SVG namespace", () => {
  const code = `const A = () => <ul>{list.map((x) => <li data-row={x} />)}<svg><a id="s"/><foreignObject><a id="h"/></foreignObject></svg></ul>;`;
  assert.deepEqual(
    collect("a.tsx", code).map(({ tagName, namespace }) => [tagName, namespace]),
    [["li", "html"], ["a", "svg"], ["a", "html"]],
  );
});

test("throws on a syntax error", () => {
  assert.throws(() => collect("a.tsx", "<div"), /a\.tsx/);
});

test("accepts any string for a name that has a dynamic value", () => {
  const schema = generateSchema(collect("a.tsx", `<><a data-x="s" /><button data-x={v} /></>`));
  assert.match(schema, /"x": Record<string, \(Tag<"button">.*\| \(Tag<"a">/);
});

test("lists the values of a ternary whose branches are all static", () => {
  const code = `<div data-a={x ? "open" : "closed"} data-b={x ? "on" : undefined} data-c={x ? "a" : y ? "b" : "c"} data-d={x ? "a" : y} />`;
  assert.deepEqual(values(code), [
    ["data-a", ["open", "closed"]],
    ["data-b", ["on"]],
    ["data-c", ["a", "b", "c"]],
    ["data-d", undefined],
  ]);
});
