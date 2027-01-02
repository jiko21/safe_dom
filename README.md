# typesafe-dom

[![coverage](https://raw.githubusercontent.com/jiko21/typesafe-dom/badges/coverage.svg)](https://github.com/jiko21/typesafe-dom/actions/workflows/ci.yml?query=branch%3Amain)

Types for `id` and `data-*` attributes, generated from your markup.

| Package | Description |
|---|---|
| [@typesafe-dom/core](packages/core/README.md) | Typed DOM accessors |
| [@typesafe-dom/html](packages/html/README.md) | TypeScript content mapper that types static HTML |
| [@typesafe-dom/jsx](packages/jsx/README.md) | Collects `id` and `data-*` from JSX |
| [@typesafe-dom/vite](packages/vite/README.md) | Vite plugin that generates types from JSX |

## Install

React with Vite ([setup](packages/vite/README.md)):

```sh
pnpm add @typesafe-dom/core
pnpm add -D @typesafe-dom/vite
```

Static HTML ([setup](packages/html/README.md)):

```sh
pnpm add @typesafe-dom/html
pnpm add -D typescript@^7.1.2
```

Only the accessors, with a hand-written `Schema`:

```sh
pnpm add @typesafe-dom/core
```

The `html`, `jsx` and `vite` packages require Node.js 26 or later.

## Development

Requires Node.js 26 or later and pnpm.

```sh
pnpm install
pnpm test       # builds, then runs the tests
pnpm typecheck  # builds, then type-checks
pnpm coverage   # builds, runs the tests and writes coverage/
pnpm lint       # type-aware; run after a build
```

Packages import each other through their `dist` directories. Run `pnpm build` after changing a package that another one depends on.

Coverage counts only the `src` files that tests load directly. Code reached through another package's `dist` is not counted.
Each CI run attaches the HTML report as the `coverage-report.html` artifact.

## Releasing

1. Set the same version in every `packages/*/package.json` and merge it into `main`
2. Tag that commit and push the tag: `git tag v0.1.1 && git push origin v0.1.1`
3. The `Release` workflow stages the four packages with [trusted publishing](https://docs.npmjs.com/trusted-publishers/)
4. Approve them on npmjs.com under Staged Packages, `core` first

Each package needs a trusted publisher on npmjs.com: repository `jiko21/typesafe-dom`, workflow `release.yml`, environment `npm`, allowed action `npm stage publish`.

## License

[MIT](LICENSE)
