import { cpSync, rmSync } from "node:fs";

const output = new URL("../docs/dist/", import.meta.url);
rmSync(output, { recursive: true, force: true });
cpSync(new URL("../docs/site/", import.meta.url), output, { recursive: true });

for (const family of ["inter", "roboto-mono"]) {
  const source = new URL(`../node_modules/@fontsource-variable/${family}/`, import.meta.url);
  cpSync(new URL(`files/${family}-latin-wght-normal.woff2`, source), new URL(`${family}.woff2`, output));
  cpSync(new URL("LICENSE", source), new URL(`${family}-LICENSE.txt`, output));
}
