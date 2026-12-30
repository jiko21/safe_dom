# typesafe-dom

Types for `id` and `data-*` attributes, generated from your markup.

| Package | Description |
|---|---|
| [@typesafe-dom/core](packages/core/README.md) | Typed DOM accessors |
| [@typesafe-dom/html](packages/html/README.md) | TypeScript content mapper that types static HTML |
| [@typesafe-dom/jsx](packages/jsx/README.md) | Collects `id` and `data-*` from JSX |
| [@typesafe-dom/vite](packages/vite/README.md) | Vite plugin that generates types from JSX |

The packages are not published to npm yet.

## Development

Requires Node.js 26 or later and pnpm.

```sh
pnpm install
pnpm test       # builds, then runs the tests
pnpm typecheck  # builds, then type-checks
pnpm lint       # type-aware; run after a build
```

Packages import each other through their `dist` directories. Run `pnpm build` after changing a package that another one depends on.
