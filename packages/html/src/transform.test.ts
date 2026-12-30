import assert from "node:assert/strict";
import { test } from "node:test";
import { SpanMapKind, transform } from "./transform.ts";

const idLines = (html: string) => {
  const { text } = transform(html);
  return text.slice(text.indexOf("ids: {"), text.indexOf("data: {"));
};

test("builds types from the tags of elements with an id", () => {
  assert.match(idLines(`<button id="save">x</button>`), /"save": Tag<"button">;/);
});

test("uses separate tag maps for SVG and MathML", () => {
  const ids = idLines(`<svg id="s"><linearGradient id="g"/></svg><math id="m"></math>`);
  assert.match(ids, /"s": Svg<"svg">;/);
  assert.match(ids, /"g": Svg<"linearGradient">;/);
  assert.match(ids, /"m": MathMl<"math">;/);
});

test("passes custom element tag names through unchanged", () => {
  assert.match(idLines(`<my-el id="c"></my-el>`), /"c": Tag<"my-el">;/);
});

test("excludes the contents of template elements", () => {
  const { text } = transform(`<template id="t"><p id="inner" data-a="1"></p></template>`);
  assert.match(text, /"t": Tag<"template">/);
  assert.doesNotMatch(text, /inner|"a"/);
});

test("converts data attribute names to dataset keys", () => {
  const { text } = transform(`<a id="x" data-user-id="1" data-a-1="2"></a>`);
  assert.match(text, /"x": Tag<"a"> & \{ dataset: \{ "userId": string; "a-1": string \} \};/);
});

test("builds a union of element types for each data value", () => {
  const { text } = transform(`<a data-k="v"></a><p data-k="v"></p><p data-k="w"></p>`);
  assert.match(text, /"v": \(Tag<"a"> & [^|]+\) \| \(Tag<"p"> & [^|]+\);/);
  assert.match(text, /"w": \(Tag<"p"> & [^|]+\);/);
});

test("reports a duplicate id at the second occurrence and uses the first element's type", () => {
  const html = `<a id="x"></a>\r\n<p id="x"></p>`;
  const { text, diagnostics } = transform(html);
  assert.equal(diagnostics.length, 1);
  const [{ start, length }] = diagnostics;
  assert.equal(html.slice(start, start + length), `"x"`);
  assert.equal(start, html.lastIndexOf(`"x"`));
  assert.match(text, /"x": Tag<"a">;/);
  assert.doesNotMatch(text, /"x": Tag<"p">/);
});

test("maps a double-quoted id as Verbatim", () => {
  const html = `<p>日本語</p>\r\n<b id="ok"></b>`;
  const { text, mappings } = transform(html);
  assert.equal(mappings.length, 1);
  const [virtualStart, virtualLength, originalStart, originalLength, kind] = mappings[0];
  assert.equal(kind, SpanMapKind.Verbatim);
  assert.equal(text.slice(virtualStart, virtualStart + virtualLength), `"ok"`);
  assert.equal(html.slice(originalStart, originalStart + originalLength), `"ok"`);
});

test("maps an unquoted id or one with a character reference as Atom", () => {
  for (const [html, raw] of [
    [`<b id=plain></b>`, "plain"],
    [`<b id='single'></b>`, "'single'"],
    [`<b id="a&amp;b"></b>`, `"a&amp;b"`],
  ]) {
    const [, , originalStart, originalLength, kind] = transform(html).mappings[0];
    assert.equal(kind, SpanMapKind.Atom);
    assert.equal(html.slice(originalStart, originalStart + originalLength), raw);
  }
});

test("keeps a leading NBSP in an unquoted value", () => {
  const html = `<b id=\n\u00a0x></b>`;
  const [, , originalStart, originalLength] = transform(html).mappings[0];
  assert.equal(html.slice(originalStart, originalStart + originalLength), "\u00a0x");
});

test("ignores an empty id", () => {
  assert.doesNotMatch(idLines(`<b id=""></b>`), /Tag</);
});

test("emits a default export only when requested", () => {
  assert.doesNotMatch(transform("").text, /export default/);
  assert.match(transform("", { bunHtmlBundle: true }).text, /import\("bun"\)\.HTMLBundle/);
});
