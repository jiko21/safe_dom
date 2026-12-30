import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { type CollectedElement, generateSchema } from "@typesafe-dom/core/codegen";
import { collect } from "@typesafe-dom/jsx";
import type { Plugin } from "vite";

export type TypesafeDomOptions = {
  /** 走査するディレクトリ。Vite の root からの相対パス */
  include?: string;
  /** 生成するファイル。Vite の root からの相対パス */
  output?: string;
};

const isTarget = (file: string) => /\.[jt]sx$/.test(file) && !file.split(sep).includes("node_modules");

/** JSX の `id` と `data-*` から `Schema` 型のファイルを生成し、開発中は更新し続ける */
export default function typesafeDom({
  include = "src",
  output = "src/typesafe-dom.gen.d.ts",
}: TypesafeDomOptions = {}): Plugin {
  let directory: string;
  let outputFile: string;
  let warn: (message: string) => void;
  const files = new Map<string, CollectedElement[]>();

  function read(file: string) {
    try {
      files.set(file, collect(file, readFileSync(file, "utf8")));
    } catch (error) {
      // 編集途中の構文エラーでは、直前の結果を残す
      warn(`typesafe-dom: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  function write() {
    const text = generateSchema([...files].toSorted(([a], [b]) => (a < b ? -1 : 1)).flatMap(([, elements]) => elements));
    try {
      if (readFileSync(outputFile, "utf8") === text) return;
    } catch {
      mkdirSync(dirname(outputFile), { recursive: true });
    }
    writeFileSync(outputFile, text);
  }

  return {
    name: "typesafe-dom",
    configResolved({ root, logger }) {
      directory = resolve(root, include);
      outputFile = resolve(root, output);
      warn = (message) => logger.warn(message);
    },
    buildStart() {
      files.clear();
      for (const name of readdirSync(directory, { recursive: true, encoding: "utf8" })) {
        if (isTarget(name)) read(join(directory, name));
      }
      write();
    },
    configureServer(server) {
      server.watcher.add(directory);
      server.watcher.on("all", (event, file) => {
        if (!file.startsWith(directory + sep) || !isTarget(file.slice(directory.length))) return;
        if (event === "add" || event === "change") read(file);
        else if (event === "unlink") files.delete(file);
        else return;
        write();
      });
    },
  };
}
