# @typesafe-dom/html

静的な HTML の `id` と `data-*` から型を作り、DOM 取得APIに型を付けます。
TypeScript 7.1 の content mapper を使うので、生成ファイルはありません。

```ts
import { typed } from "@typesafe-dom/html";
import type { Schema } from "./index.html";

const dom = typed<Schema>(); // 起点を変えるときは typed<Schema>({ root: element })

dom.getElementById("save-button"); // HTMLButtonElement & { dataset: ... }
dom.getElementById("save-buton"); // 型エラー
dom.getByData("action", "save"); // 値は HTML にあるものだけ
dom.getAllByData("action"); // 配列
```

`data-*` の名前は `dataset` のキーで指定します (`data-user-id` は `userId`)。

## 設定

`tsconfig.json`:

```json
{ "contentMappers": [{ "package": "@typesafe-dom/html", "extensions": [".html"] }] }
```

型チェックには `--runExternalCode` が必要です。

```sh
tsc --runExternalCode --noEmit
```

Bun の `import page from "./index.html"` と併用する場合は、
mapper のエントリに `"options": { "bunHtmlBundle": true }` を追加します。

型チェック用の例が `packages/html/examples/basic/` にあります。型エラーになる書き方も含むので、ブラウザでは実行しません。

## 制限

- 実行時に確認するのは要素の有無だけです。見つからなければ throw し、タグは検証しません
- JS で追加した要素と `<template>` の中身は型に出ません
- 型注釈を付けて受けると (`const b: HTMLButtonElement = ...`)、`dataset` のキーの型は落ちます
- エディタの定義ジャンプは `Schema["ids"]["save-button"]` と import のパスから HTML に飛べます。`getElementById("save-button")` の文字列からは飛べません
- エディタでは TypeScript 7 の拡張と workspace trust の許可が必要です
- 現状は `.ts` のまま配っています。Node は `node_modules` 内の `.ts` を実行できないので、公開する前にビルドが必要です
- content mapper は安定版前の機能で、仕様が変わる可能性があります

## 開発

```sh
pnpm install
pnpm test
pnpm lint
pnpm typecheck
```
