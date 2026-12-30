# @typesafe-dom/core

Typed DOM accessors. The `Schema` type comes from [@typesafe-dom/html](../html/README.md) or [@typesafe-dom/vite](../vite/README.md), or you can write it by hand.

```ts
import { typed } from "@typesafe-dom/core";

type Schema = {
  ids: { "save-button": HTMLButtonElement };
  data: { action: { save: HTMLButtonElement } };
};

const dom = typed<Schema>(); // or typed<Schema>({ root: element })

dom.getElementById("save-button");
dom.getByData("action", "save");
dom.getAllByData("action");
```

Refer to `data-*` attributes by their `dataset` key (`data-user-id` is `userId`).

Only the existence of an element is checked at runtime: the accessor throws if the element is missing, and the tag name is not verified.

`@typesafe-dom/core/codegen` builds `Schema` declarations. It is meant for the other `@typesafe-dom` packages.
