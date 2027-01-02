# @typesafe-dom/jsx

Collects the `id` and `data-*` attributes written on intrinsic JSX elements.
Most users want [@typesafe-dom/vite](https://github.com/jiko21/typesafe-dom/tree/main/packages/vite#readme), which uses this package.

```sh
pnpm add @typesafe-dom/jsx
```

```ts
import { collect } from "@typesafe-dom/jsx";

collect("App.tsx", `<button id="save" data-state={open ? "on" : "off"} />`);
// [{ tagName: "button", namespace: "html", attributes: [
//   { name: "id", values: ["save"] },
//   { name: "data-state", values: ["on", "off"] },
// ] }]
```

`values` is `undefined` when the value is only known at runtime. `collect` throws on a syntax error.

A property-based test renders random JSX with React and checks that every rendered `id` and `data-*` attribute is collected. It does not cover `{...props}` or attributes passed to components.
