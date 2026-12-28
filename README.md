# typesafe-dom

マークアップの `id` と `data-*` から型を作るツールのモノレポです。

| パッケージ | 内容 |
|---|---|
| [@typesafe-dom/core](packages/core) | 型付きの DOM 取得API |
| [@typesafe-dom/html](packages/html/README.md) | 静的な HTML から型を作る content mapper |
| [@typesafe-dom/jsx](packages/jsx) | JSX から `id` と `data-*` を収集する |
| [@typesafe-dom/vite](packages/vite/README.md) | JSX の型を生成する Vite plugin |

## 開発

```sh
pnpm install
pnpm test
pnpm lint
pnpm typecheck
```
