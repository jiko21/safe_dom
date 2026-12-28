# @typesafe-dom/vite

JSX の `id` と `data-*` から `Schema` 型を生成する Vite plugin です。

```ts
// vite.config.ts
import typesafeDom from "@typesafe-dom/vite";

export default { plugins: [typesafeDom()] }; // { include: "src", output: "src/typesafe-dom.gen.d.ts" }
```

```ts
import { typed } from "@typesafe-dom/core";
import type { Schema } from "./typesafe-dom.gen";

const dom = typed<Schema>();
dom.getByData("action", "save");
```

生成は `vite build` と開発サーバーの起動時、ファイルの変更時に行います。
`tsc` を単独で実行する CI のために、生成したファイルはコミットしてください。

## 制限

- HTML などのタグに直接書いた属性だけを拾います。コンポーネントに渡した属性と `{...props}` は追いません
- 文字列などのリテラルと、分岐がすべてリテラルの三項演算子は、値を型にします
- 実行時に決まる値がある `data-*` は、任意の文字列を受け付け、値の補完は出ません
- 実行時に決まる `id` は型に出ません
- 型はソースに書かれていることを表します。画面に描画されていることは保証しません
