import { typed } from "@typesafe-dom/html";
import type { Schema } from "./index.html";

const dom = typed<Schema>();

export const input: HTMLInputElement = dom.getElementById("name");
// 型注釈を付けずに受けると、dataset のキーの型も残る
const button = dom.getElementById("save-button");
export const saveButton: HTMLButtonElement = button;
export const dot: SVGCircleElement = dom.getElementById("dot");
export const userId: string = button.dataset.userId;
export const save: HTMLButtonElement = dom.getByData("action", "save");
export const actions: (HTMLButtonElement | HTMLAnchorElement)[] = dom.getAllByData("action");

// ここから下は型エラーになるべき書き方。エラーにならなければ tsc が失敗する

// @ts-expect-error id の打ち間違い
dom.getElementById("save-buton");

// @ts-expect-error タグの取り違え
export const wrong: HTMLAnchorElement = dom.getElementById("save-button");

// @ts-expect-error HTML にない data の値
dom.getByData("action", "delete");

// @ts-expect-error HTML にない data の名前
dom.getAllByData("unknown");
