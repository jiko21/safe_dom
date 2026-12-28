import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { build, createServer } from "vite";
import typesafeDom from "../src/index.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const tsc = join(root, "node_modules/typescript/bin/tsc");

/** @typesafe-dom/core を解決できるようパッケージ内に作る */
function project(t: TestContext) {
  const directory = mkdtempSync(join(root, "tmp-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, "src"));
  writeFileSync(join(directory, "index.html"), `<div id="root"></div>`);
  writeFileSync(join(directory, "src/App.tsx"), `export const App = () => <button id="save" data-action="save" />;`);
  writeFileSync(
    join(directory, "src/main.ts"),
    `import { typed } from "@typesafe-dom/core";
import type { Schema } from "./typesafe-dom.gen";

const dom = typed<Schema>();
export const save: HTMLButtonElement = dom.getElementById("save");
export const byData: HTMLButtonElement = dom.getByData("action", "save");
// @ts-expect-error JSX にない値
dom.getByData("action", "delete");
// @ts-expect-error id の打ち間違い
dom.getElementById("sav");
`,
  );
  writeFileSync(
    join(directory, "tsconfig.json"),
    JSON.stringify({
      extends: "../../../tsconfig.base.json",
      // Vite のプロジェクトと同じ解決方法にする
      compilerOptions: { module: "preserve", moduleResolution: "bundler" },
      include: ["src/main.ts"],
    }),
  );
  return directory;
}

const generated = (directory: string) => readFileSync(join(directory, "src/typesafe-dom.gen.d.ts"), "utf8");

async function waitFor(condition: () => boolean) {
  for (let i = 0; i < 100; i++) {
    if (condition()) return;
    await sleep(50);
  }
  assert.fail("時間内に更新されませんでした");
}

test("build で生成した型で型チェックできる", async (t) => {
  const directory = project(t);
  await build({ root: directory, configFile: false, logLevel: "silent", plugins: [typesafeDom()] });
  const { status, stdout } = spawnSync(process.execPath, [tsc, "-p", directory, "--pretty", "false"], {
    encoding: "utf8",
  });
  assert.equal(status, 0, stdout);
});

test("開発サーバーはファイルの変更、追加、削除を反映する", async (t) => {
  const directory = project(t);
  const server = await createServer({
    root: directory,
    configFile: false,
    logLevel: "silent",
    server: { middlewareMode: true, ws: false },
    plugins: [typesafeDom()],
  });
  t.after(() => server.close());
  await waitFor(() => generated(directory).includes(`"save"`));
  // watcher の初回走査を待つ
  await sleep(500);

  writeFileSync(join(directory, "src/App.tsx"), `export const App = () => <button data-action="remove" />;`);
  await waitFor(() => generated(directory).includes(`"remove"`));

  writeFileSync(join(directory, "src/Other.tsx"), `export const Other = () => <a id="other" />;`);
  await waitFor(() => generated(directory).includes(`"other"`));

  rmSync(join(directory, "src/Other.tsx"));
  await waitFor(() => !generated(directory).includes(`"other"`));
});
