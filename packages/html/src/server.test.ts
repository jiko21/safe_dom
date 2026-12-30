import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("./server.ts", import.meta.url));

type Response = {
  id?: unknown;
  result?: { optionDiagnostics?: { path: string[] }[]; extension?: string; text?: string } | null;
  error?: { code: number };
};

const isResponse = (value: unknown): value is Response =>
  typeof value === "object" && value !== null && ("result" in value || "error" in value);

/** 本文をそのまま流し、レスポンスを順に返す */
function send(...bodies: string[]): Response[] {
  const input = bodies.map((body) => `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`).join("");
  const { stdout } = spawnSync(process.execPath, [server], { input, encoding: "utf8" });
  return stdout
    .split(/Content-Length: \d+\r\n\r\n/)
    .filter(Boolean)
    .map((body) => {
      const response: unknown = JSON.parse(body);
      assert.ok(isResponse(response), body);
      return response;
    });
}

/** リクエストをまとめて流し、レスポンスを順に返す */
function call(...requests: [method: string, params: object][]) {
  return send(...requests.map(([method, params], id) => JSON.stringify({ jsonrpc: "2.0", id, method, params })));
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
  assert.equal(transformed.result?.extension, ".ts");
  assert.match(transformed.result?.text ?? "", /"日本語": Tag<"b">/);
  assert.match(transformed.result?.text ?? "", /export default bundle/);
  assert.equal(close.result, null);
});

test("returns diagnostics for invalid options in optionDiagnostics", () => {
  const [open] = call(["openProject", { projectHandle: "p", options: { bunHtmlBundle: 1, typo: true } }]);
  assert.deepEqual(
    open.result?.optionDiagnostics?.map((d) => d.path),
    [["bunHtmlBundle"], ["typo"]],
  );
});

test("returns an error for an unsupported method or a project that is not open", () => {
  const responses = call(["nope", {}], ["transform", { projectHandle: "x", content: "" }]);
  assert.deepEqual(
    responses.map((r) => r.error?.code),
    [-32603, -32603],
  );
});

test("keeps serving after a malformed request", () => {
  const responses = send("{", "[]", JSON.stringify({ id: 1, method: "transform", params: null }));
  assert.deepEqual(
    responses.map((r) => [r.id, r.error?.code]),
    [
      [null, -32700],
      [null, -32600],
      [1, -32603],
    ],
  );
});
