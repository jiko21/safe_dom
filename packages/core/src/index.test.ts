import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import { typed } from "./index.ts";

type Schema = {
  ids: Record<string, Element>;
  data: Record<string, Record<string, Element>>;
};

function setup(body: string) {
  const { document } = new Window();
  document.body.innerHTML = body;
  // happy-dom の型は lib.dom の型と一致しない
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return document as unknown as Document;
}

test("gets elements by id and data attributes", () => {
  const root = setup(`<b id="a" data-user-id="1"></b><i data-user-id="2"></i>`);
  const dom = typed<Schema>({ root });
  assert.equal(dom.getElementById("a").tagName, "B");
  assert.equal(dom.getByData("userId", "2").tagName, "I");
  assert.equal(dom.getAllByData("userId").length, 2);
  assert.equal(dom.getAllByData("userId", "1").length, 1);
});

test("throws when a single-element lookup fails and returns an empty array when a list lookup finds no matches", () => {
  const dom = typed<Schema>({ root: setup("") });
  assert.throws(() => dom.getElementById("a"), /#a/);
  assert.throws(() => dom.getByData("k", "v"), /data-k/);
  assert.deepEqual(dom.getAllByData("k"), []);
});

test("searches only within a root element and handles values containing symbols", () => {
  const document = setup(`<b id="out"></b><div><b id='q"\\' data-k='"]'></b></div>`);
  const root = document.querySelector("div");
  assert.ok(root);
  const dom = typed<Schema>({ root });
  assert.equal(dom.getElementById('q"\\').tagName, "B");
  assert.equal(dom.getByData("k", '"]').tagName, "B");
  assert.throws(() => dom.getElementById("out"));
});

test("uses document when root is omitted", () => {
  const document = setup(`<b id="a"></b>`);
  Object.assign(globalThis, { document });
  try {
    assert.equal(typed<Schema>().getElementById("a").tagName, "B");
  } finally {
    Reflect.deleteProperty(globalThis, "document");
  }
});

// 型だけの確認。呼び出さないので実行はされず、pnpm typecheck で検査する
export function getAllByDataTypes() {
  type Typed = {
    ids: {};
    data: { action: { save: HTMLButtonElement; help: HTMLAnchorElement } };
  };
  const dom = typed<Typed>();
  const value = "save" as "save" | undefined;

  const exact: HTMLButtonElement[] = dom.getAllByData("action", "save");
  // @ts-expect-error value が undefined かもしれないので、全要素型の union になる
  const optional: HTMLButtonElement[] = dom.getAllByData("action", value);
  // @ts-expect-error value を省略すると全要素型の union になる
  const omitted: HTMLButtonElement[] = dom.getAllByData("action");

  return [exact, optional, omitted];
}
