# @typesafe-dom/vite

A Vite plugin that generates a `Schema` type from the `id` and `data-*` attributes in JSX.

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

Install `@typesafe-dom/core` as a dependency and `@typesafe-dom/vite` as a dev dependency.

```sh
pnpm add @typesafe-dom/core
pnpm add -D @typesafe-dom/vite
```

The file is generated on `vite build`, when the dev server starts, and when a source file changes.
Commit it so that CI can run `tsc` on its own.

## Limitations

- Only attributes written directly on HTML, SVG and MathML tags are collected. The plugin does not trace attributes passed to components or spread via `{...props}`
- Literals, and ternaries whose branches are all literals, become literal types
- A `data-*` attribute that a branch omits with `undefined` or `null` is optional in `dataset`. A dynamic value such as `data-x={user.name}` is typed as `string`, even though it can be `undefined` at runtime
- If a `data-*` attribute has a value that cannot be determined statically, any string is accepted and no value completions are available
- An `id` that is only known at runtime does not appear in the types
- The types describe what the source says. They do not guarantee that an element is rendered
