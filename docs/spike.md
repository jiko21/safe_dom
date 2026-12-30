# Content mapper findings (typescript@7.1.1-rc)

| Question | Result |
|---|---|
| Can `.html` be registered as an extension? | Yes |
| What is the JSON-RPC format? | stdio with `Content-Length` headers. The methods are `initialize`, `openProject`, `transform` and `closeProject` |
| Can `examples/` in the same package resolve the mapper? | Not through self-reference (TS18075). A `link:.` dependency works |
| Does the mapper take precedence over `declare module "*.html"`? | Yes |

- The source of truth for the protocol is `packages/html/node_modules/typescript/schemas/contentmapper.schema.json`
- A relative path in `exec` is resolved from the mapper package's directory
- Without `--runExternalCode`, `tsc` reports TS18068
- Set `TS_CONTENT_MAPPER_DEBUG=1` to see the messages
