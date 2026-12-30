// Runs every test with Node's built-in coverage, then writes a Markdown summary and an SVG badge.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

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
type File = { path: string; lines: Count; branches: Count; functions: Count };

const files: File[] = readFileSync(`${out}/lcov.info`, "utf8")
  .split("end_of_record")
  .filter((record) => record.includes("SF:"))
  .map((record) => {
    const field = (name: string) => new RegExp(`^${name}:(.*)$`, "m").exec(record)?.[1] ?? "0";
    const count = (prefix: string): Count => ({
      hit: Number(field(`${prefix}H`)),
      found: Number(field(`${prefix}F`)),
    });
    return { path: field("SF"), lines: count("L"), branches: count("BR"), functions: count("FN") };
  })
  .sort((a, b) => a.path.localeCompare(b.path));

const sum = (key: "lines" | "branches" | "functions"): Count =>
  files.reduce(
    (total, file) => ({ hit: total.hit + file[key].hit, found: total.found + file[key].found }),
    { hit: 0, found: 0 },
  );
const ratio = ({ hit, found }: Count) => (found === 0 ? 100 : (hit / found) * 100);
const percent = (count: Count) => `${ratio(count).toFixed(2)}%`;
const row = (name: string, file: Omit<File, "path">) =>
  `| ${name} | ${percent(file.lines)} | ${percent(file.branches)} | ${percent(file.functions)} |`;

const total = { lines: sum("lines"), branches: sum("branches"), functions: sum("functions") };
const summary = [
  "## Coverage",
  "",
  "| File | Lines | Branches | Functions |",
  "|---|--:|--:|--:|",
  ...files.map((file) => row(`\`${file.path}\``, file)),
  row("**Total**", total),
  "",
].join("\n");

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
console.log(summary);

// GitHub Actions: show the table on the run page and hand both files to the later jobs
const { GITHUB_STEP_SUMMARY, GITHUB_OUTPUT } = process.env;
if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, summary);
if (GITHUB_OUTPUT) {
  for (const [name, text] of Object.entries({ summary, badge })) {
    const delimiter = randomUUID();
    appendFileSync(GITHUB_OUTPUT, `${name}<<${delimiter}\n${text}\n${delimiter}\n`);
  }
}
