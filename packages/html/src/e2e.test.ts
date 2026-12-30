import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const tsc = join(root, "node_modules/typescript/bin/tsc");
const example = join(root, "examples/basic");

function check(project: string) {
  const args = [tsc, "-p", project, "--runExternalCode", "--pretty", "false"];
  return spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
}

/** example を複製して HTML を書き換える。typesafe-dom を解決できるようリポジトリ内に置く */
function exampleWith(t: TestContext, edit: (html: string) => string) {
  const directory = mkdtempSync(join(root, "examples/tmp-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  cpSync(example, directory, { recursive: true });
  const file = join(directory, "index.html");
  writeFileSync(file, edit(readFileSync(file, "utf8")));
  return directory;
}

test("the example type-checks", () => {
  const { status, stdout } = check(example);
  assert.equal(status, 0, stdout);
});

test("changing a tag in the HTML causes a type error", (t) => {
  const project = exampleWith(t, (html) =>
    html.replace(`<button id="save-button"`, `<a id="save-button"`).replace("</button>", "</a>"),
  );
  const { status, stdout } = check(project);
  assert.notEqual(status, 0);
  assert.match(stdout, /main\.ts\(\d+,\d+\): error TS\d+: .*HTMLAnchorElement/);
});

test("a duplicate id is reported at its position in the HTML", (t) => {
  const project = exampleWith(t, (html) => html.replace(`id="help-link"`, `id="name"`));
  const { status, stdout } = check(project);
  assert.notEqual(status, 0);
  assert.match(stdout, /index\.html\(6,\d+\): error .*Duplicate id "name"/);
});
