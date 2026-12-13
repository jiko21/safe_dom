import type { Schema } from "./index.html";

export const button: Schema["ids"]["save-button"] extends HTMLButtonElement ? true : false = true;

// @ts-expect-error Schema が any になっていれば、この指定は「未使用」として失敗する
export const missing: Schema["ids"]["nope"] = null;
