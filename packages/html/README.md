# @typesafe-dom/html

Types DOM access from the `id` and `data-*` attributes in static HTML.
It uses TypeScript 7.1 content mappers, so no files are generated.

```ts
import { typed } from "@typesafe-dom/html";
import type { Schema } from "./index.html";

const dom = typed<Schema>(); // or typed<Schema>({ root: element })

dom.getElementById("save-button"); // HTMLButtonElement & { dataset: ... }
dom.getElementById("save-buton"); // type error
dom.getByData("action", "save"); // only values that appear in the HTML
dom.getAllByData("action"); // array
```

Refer to `data-*` attributes by their `dataset` key (`data-user-id` is `userId`).

## Setup

```sh
pnpm add @typesafe-dom/html
pnpm add -D typescript@^7.1.2
```

`tsconfig.json`:

```json
{ "contentMappers": [{ "package": "@typesafe-dom/html", "extensions": [".html"] }] }
```

Type checking requires `--runExternalCode`.

```sh
tsc --runExternalCode --noEmit
```

To use the mapper with Bun's `import page from "./index.html"`, add `"options": { "bunHtmlBundle": true }` to the mapper entry.

`examples/basic/` contains a type-checking example. It includes code that intentionally fails type checking, so it is not run in a browser. Run `pnpm build` in the repository root before using it.

## Limitations

- Only the existence of an element is checked at runtime: the accessor throws if the element is missing, and the tag name is not verified
- Elements added by JavaScript and the contents of `<template>` do not appear in the types
- Annotating the result (`const b: HTMLButtonElement = ...`) drops the types of the `dataset` keys
- Go to Definition navigates to the HTML from `Schema["ids"]["save-button"]` and from the import path, but not from the string in `getElementById("save-button")`
- Editors need the TypeScript 7 extension and workspace trust
- Content mappers are not stable yet, and the protocol may change
