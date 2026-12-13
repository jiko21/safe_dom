import assert from "node:assert/strict";
import { test } from "node:test";
import { SpanMapKind, transform } from "../src/mapper/transform.ts";

const idLines = (html: string) => {
  const { text } = transform(html);
  return text.slice(text.indexOf("ids: {"), text.indexOf("data: {"));
};

test("id を持つ要素のタグから型を作る", () => {
  assert.match(idLines(`<button id="save">x</button>`), /"save": Tag<"button">;/);
});

test("SVG と MathML は別の対応表を使う", () => {
  const ids = idLines(`<svg id="s"><linearGradient id="g"/></svg><math id="m"></math>`);
  assert.match(ids, /"s": Svg<"svg">;/);
  assert.match(ids, /"g": Svg<"linearGradient">;/);
  assert.match(ids, /"m": MathMl<"math">;/);
});

test("カスタム要素はタグ名をそのまま渡す", () => {
  assert.match(idLines(`<my-el id="c"></my-el>`), /"c": Tag<"my-el">;/);
});

test("template の中身は含めない", () => {
  const { text } = transform(`<template id="t"><p id="inner" data-a="1"></p></template>`);
  assert.match(text, /"t": Tag<"template">/);
  assert.doesNotMatch(text, /inner|"a"/);
});

test("data 属性は dataset のキー名にする", () => {
  const { text } = transform(`<a id="x" data-user-id="1" data-a-1="2"></a>`);
  assert.match(text, /"x": Tag<"a"> & \{ dataset: \{ "userId": string; "a-1": string \} \};/);
});

test("data の値ごとに要素型の union を作る", () => {
  const { text } = transform(`<a data-k="v"></a><p data-k="v"></p><p data-k="w"></p>`);
  assert.match(text, /"v": \(Tag<"a"> & [^|]+\) \| \(Tag<"p"> & [^|]+\);/);
  assert.match(text, /"w": \(Tag<"p"> & [^|]+\);/);
});

test("id の重複は2つ目の位置に diagnostics を出し、型は最初の要素にする", () => {
  const html = `<a id="x"></a>\r\n<p id="x"></p>`;
  const { text, diagnostics } = transform(html);
  assert.equal(diagnostics.length, 1);
  const [{ start, length }] = diagnostics;
  assert.equal(html.slice(start, start + length), `"x"`);
  assert.equal(start, html.lastIndexOf(`"x"`));
  assert.match(text, /"x": Tag<"a">;/);
  assert.doesNotMatch(text, /"x": Tag<"p">/);
});

test("二重引用符の id は Verbatim で対応付ける", () => {
  const html = `<p>日本語</p>\r\n<b id="ok"></b>`;
  const { text, mappings } = transform(html);
  assert.equal(mappings.length, 1);
  const [virtualStart, virtualLength, originalStart, originalLength, kind] = mappings[0];
  assert.equal(kind, SpanMapKind.Verbatim);
  assert.equal(text.slice(virtualStart, virtualStart + virtualLength), `"ok"`);
  assert.equal(html.slice(originalStart, originalStart + originalLength), `"ok"`);
});

test("引用符なしや文字参照の id は Atom で対応付ける", () => {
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

test("引用符なしの値の先頭にある NBSP は値に含める", () => {
  const html = `<b id=\n\u00a0x></b>`;
  const [, , originalStart, originalLength] = transform(html).mappings[0];
  assert.equal(html.slice(originalStart, originalStart + originalLength), "\u00a0x");
});

test("空の id は無視する", () => {
  assert.doesNotMatch(idLines(`<b id=""></b>`), /Tag</);
});

test("default export は指定したときだけ出す", () => {
  assert.doesNotMatch(transform("").text, /export default/);
  assert.match(transform("", { bunHtmlBundle: true }).text, /import\("bun"\)\.HTMLBundle/);
});
