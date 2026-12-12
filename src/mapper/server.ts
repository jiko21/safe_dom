import { serve } from "./rpc.ts";

// スパイク: どの HTML にも固定の Schema を返す
serve((method) => {
  switch (method) {
    case "initialize":
      return { positionEncoding: "utf-16", diagnosticSource: "typesafe-html" };
    case "openProject":
      return {};
    case "transform":
      return {
        text: `export interface Schema { ids: { "save-button": HTMLButtonElement } }\n`,
        extension: ".ts",
        mappings: [],
      };
    case "closeProject":
      return null;
    default:
      throw new Error(`未対応のメソッド: ${method}`);
  }
});
