import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("./server.ts", import.meta.url));

/** リクエストをまとめて流し、レスポンスを順に返す */
function call(...requests: [method: string, params: object][]) {
  const input = requests
    .map(([method, params], id) => {
      const body = JSON.stringify({ jsonrpc: "2.0", id, method, params });
      return `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
    })
    .join("");
  const { stdout } = spawnSync(process.execPath, [server], { input, encoding: "utf8" });
  return stdout
    .split(/Content-Length: \d+\r\n\r\n/)
    .filter(Boolean)
    .map((body) => JSON.parse(body));
}

test("responds to initialization, transformation, and shutdown requests", () => {
  const [init, open, transformed, close] = call(
    ["initialize", { positionEncodings: ["utf-8", "utf-16"] }],
    ["openProject", { projectHandle: "p", options: { bunHtmlBundle: true } }],
    ["transform", { projectHandle: "p", content: `<b id="日本語"></b>` }],
    ["closeProject", { projectHandle: "p" }],
  );
  assert.deepEqual(init.result, { positionEncoding: "utf-16", diagnosticSource: "typesafe-dom" });
  assert.deepEqual(open.result, { optionDiagnostics: [] });
  assert.equal(transformed.result.extension, ".ts");
  assert.match(transformed.result.text, /"日本語": Tag<"b">/);
  assert.match(transformed.result.text, /export default bundle/);
  assert.equal(close.result, null);
});

test("returns diagnostics for invalid options in optionDiagnostics", () => {
  const [open] = call(["openProject", { projectHandle: "p", options: { bunHtmlBundle: 1, typo: true } }]);
  assert.deepEqual(
    open.result.optionDiagnostics.map((d: { path: string[] }) => d.path),
    [["bunHtmlBundle"], ["typo"]],
  );
});

test("returns an error for an unsupported method or a project that is not open", () => {
  const responses = call(["nope", {}], ["transform", { projectHandle: "x", content: "" }]);
  assert.deepEqual(
    responses.map((r) => r.error.code),
    [-32603, -32603],
  );
});
