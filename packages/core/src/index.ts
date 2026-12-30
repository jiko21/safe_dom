/** content mapper が `.html` から生成する型の形 */
export type HtmlSchema = {
  ids: object;
  data: Record<string, object>;
};

export type TypedOptions = {
  /** 検索の起点。省略すると `document` */
  root?: ParentNode;
};

/** 属性名と値が一致する要素を返す。値をセレクタに埋め込まないので、エスケープが要らない */
const find = (root: ParentNode, attribute: string, value: string | undefined): Element[] =>
  [...root.querySelectorAll(`[${attribute.replace(/[^\w\u0080-\uffff-]/g, "\\$&")}]`)].filter(
    (element) => value === undefined || element.getAttribute(attribute) === value,
  );

/** dataset のキー (userId) を属性名 (data-user-id) にする */
const dataAttribute = (name: string): string => `data-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

const hasGetElementById = (root: ParentNode): root is ParentNode & Pick<Document, "getElementById"> =>
  "getElementById" in root;

function required<T>(element: unknown, description: string): T {
  if (!element) throw new Error(`Element not found: ${description}`);
  // Schema はマークアップから生成した型で、実行時には検証できない。ここが信頼の境界
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return element as T;
}

/**
 * HTML の Schema で型付けした DOM 取得APIを返す。
 * 実行時に確認するのは要素の有無だけで、タグは検証しない。
 */
export function typed<S extends HtmlSchema>({ root = document }: TypedOptions = {}) {
  type Id = keyof S["ids"] & string;
  type Name = keyof S["data"] & string;
  type Value<K extends Name> = keyof S["data"][K] & string;

  // value が undefined になり得る呼び出しは、2つ目の型 (全要素型の union) になる
  function getAllByData<K extends Name, V extends Value<K>>(name: K, value: V): S["data"][K][V][];
  function getAllByData<K extends Name>(name: K, value?: Value<K>): S["data"][K][Value<K>][];
  function getAllByData(name: Name, value?: string): unknown[] {
    return find(root, dataAttribute(name), value);
  }

  return {
    getElementById<K extends Id>(id: K): S["ids"][K] {
      const element = hasGetElementById(root) ? root.getElementById(id) : find(root, "id", id)[0];
      return required(element, `#${id}`);
    },

    getByData<K extends Name, V extends Value<K>>(name: K, value: V): S["data"][K][V] {
      const attribute = dataAttribute(name);
      return required(find(root, attribute, value)[0], `[${attribute}="${value}"]`);
    },

    getAllByData,
  };
}
