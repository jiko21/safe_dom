# @typesafe-dom/jsx

Collects the `id` and `data-*` attributes written on intrinsic JSX elements.
Most users want [@typesafe-dom/vite](../vite/README.md), which uses this package.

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
