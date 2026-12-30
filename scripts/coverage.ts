// Runs every test with Node's built-in coverage, then writes a Markdown summary, an HTML report,
// an SVG badge and coverage.json. COVERAGE_BASE names a coverage.json to compare against.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = "coverage";
mkdirSync(out, { recursive: true });
// Keeps the generated files out of git
writeFileSync(`${out}/.gitignore`, "*\n");

const { status } = spawnSync(
  process.execPath,
  [
    "--test",
    "--experimental-test-coverage",
    "--test-coverage-include-all",
    "--test-coverage-include=packages/*/src/**/*.ts",
    "--test-coverage-exclude=**/*.test.ts",
    "--test-reporter=spec",
    "--test-reporter-destination=stdout",
    "--test-reporter=lcov",
    `--test-reporter-destination=${out}/lcov.info`,
    "packages/*/src/**/*.test.ts",
  ],
  { stdio: "inherit" },
);
if (status !== 0) process.exit(status ?? 1);

type Count = { hit: number; found: number };
type Counts = { lines: Count; branches: Count; functions: Count };
type File = Counts & {
  path: string;
  /** Line number to execution count */
  hits: Map<number, number>;
  /** Lines that have a branch which never ran */
  partial: Set<number>;
};
type Totals = { total: Counts; files: Record<string, Counts> };

const files: File[] = readFileSync(`${out}/lcov.info`, "utf8")
  .split("end_of_record")
  .filter((record) => record.includes("SF:"))
  .map((record) => {
    const fields = (name: string) =>
      [...record.matchAll(new RegExp(`^${name}:(.*)$`, "gm"))].map((match) => match[1] ?? "");
    const count = (prefix: string): Count => ({
      hit: Number(fields(`${prefix}H`)[0]),
      found: Number(fields(`${prefix}F`)[0]),
    });
    const hits = new Map(
      fields("DA").map((value): [number, number] => {
        const [line = 0, times = 0] = value.split(",").map(Number);
        return [line, times];
      }),
    );
    const partial = new Set(
      fields("BRDA")
        .map((value) => value.split(","))
        .filter(([, , , taken]) => taken === "0" || taken === "-")
        .map(([line]) => Number(line)),
    );
    const path = fields("SF")[0] ?? "";
    return { path, lines: count("L"), branches: count("BR"), functions: count("FN"), hits, partial };
  })
  .sort((a, b) => a.path.localeCompare(b.path));

const kinds = ["lines", "branches", "functions"] as const;
const sum = (key: (typeof kinds)[number]): Count =>
  files.reduce(
    (total, file) => ({ hit: total.hit + file[key].hit, found: total.found + file[key].found }),
    { hit: 0, found: 0 },
  );
const total: Counts = { lines: sum("lines"), branches: sum("branches"), functions: sum("functions") };

const ratio = ({ hit, found }: Count) => (found === 0 ? 100 : (hit / found) * 100);
const percent = (count: Count) => `${ratio(count).toFixed(2)}%`;
const mark = (count: Count) => (ratio(count) >= 90 ? "🟢" : ratio(count) >= 75 ? "🟡" : "🔴");

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;
const isCount = (value: unknown): value is Count =>
  isObject(value) && "hit" in value && typeof value.hit === "number" && "found" in value && typeof value.found === "number";
const isCounts = (value: unknown): value is Counts =>
  isObject(value) && kinds.every((key) => key in value) && Object.values(value).every(isCount);
const isTotals = (value: unknown): value is Totals =>
  isObject(value) &&
  "total" in value &&
  isCounts(value.total) &&
  "files" in value &&
  isObject(value.files) &&
  Object.values(value.files).every(isCounts);

/** The coverage to compare against. Undefined when it is missing or has another shape */
function readBase(path: string | undefined): Totals | undefined {
  if (!path || !existsSync(path)) return undefined;
  const value: unknown = JSON.parse(readFileSync(path, "utf8"));
  return isTotals(value) ? value : undefined;
}
const base = readBase(process.env.COVERAGE_BASE);

/** Change from the base, such as " (+1.20)". Empty when there is nothing to compare or no change */
const delta = (count: Count, before: Count | undefined) => {
  if (!before) return "";
  const difference = ratio(count) - ratio(before);
  return Math.abs(difference) < 0.005 ? "" : ` (${difference > 0 ? "+" : ""}${difference.toFixed(2)})`;
};

/** [1, 2, 3, 7] becomes "1-3, 7" */
const ranges = (lines: number[]) =>
  lines
    .reduce<[number, number][]>((result, line) => {
      const last = result.at(-1);
      if (last && line === last[1] + 1) last[1] = line;
      else result.push([line, line]);
      return result;
    }, [])
    .map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`))
    .join(", ");
const uncovered = (file: File) =>
  [...file.hits].filter(([, hits]) => hits === 0).map(([line]) => line);

const labels = { lines: "Lines", branches: "Branches", functions: "Functions" };
const summary = [
  "## Coverage",
  "",
  "| | Coverage | Covered |",
  "|---|--:|--:|",
  ...kinds.map((key) => {
    const count = total[key];
    return `| ${mark(count)} ${labels[key]} | ${percent(count)}${delta(count, base?.total[key])} | ${count.hit} / ${count.found} |`;
  }),
  "",
  base ? "Numbers in parentheses are the change from `main`." : "No `main` result to compare with yet.",
  "",
  "<details><summary>Files</summary>",
  "",
  "| File | Lines | Branches | Functions | Uncovered lines |",
  "|---|--:|--:|--:|---|",
  ...files.map((file) => {
    const cells = kinds.map((key) => `${percent(file[key])}${delta(file[key], base?.files[file.path]?.[key])}`);
    return `| ${mark(file.lines)} \`${file.path}\` | ${cells.join(" | ")} | ${ranges(uncovered(file))} |`;
  }),
  "",
  "</details>",
  "",
].join("\n");

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const source = (file: File) =>
  readFileSync(file.path, "utf8")
    .replace(/\n$/, "")
    .split("\n")
    .map((text, index) => {
      const line = index + 1;
      const hits = file.hits.get(line);
      const state = hits === 0 ? "miss" : file.partial.has(line) ? "partial" : hits ? "hit" : "";
      return `<li class="${state}"><code>${escape(text) || " "}</code></li>`;
    })
    .join("");
const figures = (counts: Counts) =>
  kinds.map((key) => `<td>${percent(counts[key])} <small>${counts[key].hit}/${counts[key].found}</small></td>`).join("");

// One file without external assets, so that it opens straight from the artifact
const report = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Coverage report</title>
<style>
:root { color-scheme: light dark; }
body { font-family: system-ui, sans-serif; margin: 2rem; }
table { border-collapse: collapse; } th, td { padding: .25rem .75rem; text-align: right; border-bottom: 1px solid #8884; }
th:first-child, td:first-child { text-align: left; }
details { margin-top: 1rem; } summary { cursor: pointer; font-family: monospace; }
ol { font-size: 12px; font-family: monospace; padding-left: 4em; } code { white-space: pre; }
.hit { background: #2da44e26; } .miss { background: #cf222e40; } .partial { background: #bf870040; }
</style></head><body>
<h1>Coverage report</h1>
<p>Green: ran. Red: never ran. Yellow: ran, but a branch on the line never did.</p>
<table><tr><th>File</th><th>Lines</th><th>Branches</th><th>Functions</th></tr>
${files.map((file, index) => `<tr><td><a href="#f${index}">${escape(file.path)}</a></td>${figures(file)}</tr>`).join("")}
<tr><th>Total</th>${figures(total)}</tr></table>
${files.map((file, index) => `<details id="f${index}" open><summary>${escape(file.path)}</summary><ol>${source(file)}</ol></details>`).join("")}
</body></html>
`;

const totals: Totals = {
  total,
  files: Object.fromEntries(
    files.map(({ path, lines, branches, functions }) => [path, { lines, branches, functions }]),
  ),
};
const json = JSON.stringify(totals);

// The badge shows line coverage
const value = `${Math.floor(ratio(total.lines))}%`;
const color = ratio(total.lines) >= 90 ? "#4c1" : ratio(total.lines) >= 75 ? "#dfb317" : "#e05d44";
const badge = `<svg xmlns="http://www.w3.org/2000/svg" width="106" height="20" role="img" aria-label="coverage: ${value}">
<rect width="64" height="20" fill="#555"/><rect x="64" width="42" height="20" fill="${color}"/>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="32" y="14">coverage</text><text x="85" y="14">${value}</text></g></svg>
`;

writeFileSync(`${out}/summary.md`, summary);
writeFileSync(`${out}/badge.svg`, badge);
writeFileSync(`${out}/coverage-report.html`, report);
writeFileSync(`${out}/coverage.json`, json);
console.log(summary);

// GitHub Actions: show the table on the run page and hand the results to the later jobs
const { GITHUB_STEP_SUMMARY, GITHUB_OUTPUT } = process.env;
if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, summary);
if (GITHUB_OUTPUT) {
  for (const [name, text] of Object.entries({ summary, badge, json })) {
    const delimiter = randomUUID();
    appendFileSync(GITHUB_OUTPUT, `${name}<<${delimiter}\n${text}\n${delimiter}\n`);
  }
}
