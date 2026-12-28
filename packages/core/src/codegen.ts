/** 型を組み立てる、収集元に依存しない処理。開発時だけ使う */

export type Namespace = "html" | "svg" | "mathml";

export const PREAMBLE = `type Tag<K> = K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement;
type Svg<K> = K extends keyof SVGElementTagNameMap ? SVGElementTagNameMap[K] : SVGElement;
type MathMl<K> = K extends keyof MathMLElementTagNameMap ? MathMLElementTagNameMap[K] : MathMLElement;
`;

/** data-user-id → userId (HTML 仕様の dataset の変換規則) */
export const datasetKey = (attribute: string): string =>
  attribute.slice("data-".length).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

export function elementType(tagName: string, namespace: Namespace, datasetKeys: string[]): string {
  const helper = { html: "Tag", svg: "Svg", mathml: "MathMl" }[namespace];
  const base = `${helper}<${JSON.stringify(tagName)}>`;
  if (datasetKeys.length === 0) return base;
  return `${base} & { dataset: { ${datasetKeys.map((key) => `${JSON.stringify(key)}: string`).join("; ")} } }`;
}

export type CollectedElement = {
  tagName: string;
  namespace: Namespace;
  /** `id` と `data-*`。values は取り得る値の一覧で、undefined なら実行時に決まる */
  attributes: { name: string; values: string[] | undefined }[];
};

const union = (types: Set<string>): string => [...types].map((type) => `(${type})`).join(" | ");

const members = (entries: Map<string, Set<string>>, indent: string): string =>
  [...entries]
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, types]) => `${indent}${JSON.stringify(key)}: ${union(types)};\n`)
    .join("");

const add = (map: Map<string, Set<string>>, key: string, type: string) =>
  map.set(key, (map.get(key) ?? new Set()).add(type));

/** 集めた要素から `Schema` 型を持つ `.d.ts` の中身を作る。キーは走査順に依存しないよう並べ替える */
export function generateSchema(elements: CollectedElement[]): string {
  const ids = new Map<string, Set<string>>();
  const data = new Map<string, { values: Map<string, Set<string>>; dynamic: Set<string> }>();

  for (const { tagName, namespace, attributes } of elements) {
    const keys = attributes.filter(({ name }) => name.startsWith("data-")).map(({ name }) => datasetKey(name));
    const type = elementType(tagName, namespace, keys);

    for (const { name, values } of attributes) {
      if (name === "id") {
        // 実行時に決まる id は名前が分からないので型に出せない
        for (const id of values ?? []) if (id) add(ids, id, type);
        continue;
      }
      const key = datasetKey(name);
      const entry = data.get(key) ?? { values: new Map(), dynamic: new Set<string>() };
      data.set(key, entry);
      if (values === undefined) entry.dynamic.add(type);
      else for (const value of values) add(entry.values, value, type);
    }
  }

  let dataText = "";
  for (const [key, { values, dynamic }] of [...data].toSorted(([a], [b]) => (a < b ? -1 : 1))) {
    // 動的な値が1つでもあれば、どんな文字列も来るので静的な値は区別できない
    const type =
      dynamic.size > 0
        ? `Record<string, ${union(new Set([...dynamic, ...[...values.values()].flatMap((types) => [...types])]))}>`
        : `{\n${members(values, "      ")}    }`;
    dataText += `    ${JSON.stringify(key)}: ${type};\n`;
  }

  return `// @typesafe-dom が生成したファイルです。直接編集しないでください
${PREAMBLE}export type Schema = {
  ids: {
${members(ids, "    ")}  };
  data: {
${dataText}  };
};
`;
}
