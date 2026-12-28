# content mapper の確認結果 (typescript@7.1.1-rc)

| 確認項目 | 結果 |
|---|---|
| `.html` を拡張子に登録できるか | できる |
| JSON-RPC の形式 | stdio、`Content-Length` ヘッダ区切り。メソッドは `initialize` / `openProject` / `transform` / `closeProject` |
| 同一パッケージの `examples/` から解決できるか | 自己参照では解決できない (TS18075)。`link:.` 依存で解決できる |
| `declare module "*.html"` より mapper が優先されるか | 優先される |

- 仕様の正は `packages/html/node_modules/typescript/schemas/contentmapper.schema.json`
- `exec` の相対パスは mapper パッケージのディレクトリが基準
- `--runExternalCode` がないと TS18068 になる
- 通信内容は `TS_CONTENT_MAPPER_DEBUG=1` で確認できる
