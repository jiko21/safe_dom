import { isRecord, serve } from "./rpc.ts";
import { type TransformOptions, transform } from "./transform.ts";

const INVALID_OPTION = 2001;

const projects = new Map<string, TransformOptions>();

function record(value: unknown, name: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${name} must be an object`);
  return value;
}

function string(params: Record<string, unknown>, name: string): string {
  const value = params[name];
  if (typeof value !== "string") throw new Error(`${name} must be a string`);
  return value;
}

function openProject(params: Record<string, unknown>) {
  const projectHandle = string(params, "projectHandle");
  const options = params.options === undefined ? {} : record(params.options, "options");
  const optionDiagnostics = Object.entries(options).flatMap(([name, value]) => {
    const messageText =
      name !== "bunHtmlBundle"
        ? `Unknown option: ${name}`
        : typeof value !== "boolean"
          ? "bunHtmlBundle must be a boolean"
          : undefined;
    return messageText ? [{ path: [name], messageText, code: INVALID_OPTION }] : [];
  });
  projects.set(projectHandle, { bunHtmlBundle: options.bunHtmlBundle === true });
  return { optionDiagnostics };
}

serve((method, params) => {
  switch (method) {
    case "initialize": {
      const { positionEncodings } = record(params, "params");
      if (!Array.isArray(positionEncodings) || !positionEncodings.includes("utf-16"))
        throw new Error("UTF-16 position encoding is required");
      return { positionEncoding: "utf-16", diagnosticSource: "typesafe-dom" };
    }
    case "openProject":
      return openProject(record(params, "params"));
    case "transform": {
      const request = record(params, "params");
      const projectHandle = string(request, "projectHandle");
      const options = projects.get(projectHandle);
      if (!options) throw new Error(`Project is not open: ${projectHandle}`);
      return transform(string(request, "content"), options);
    }
    case "closeProject":
      projects.delete(string(record(params, "params"), "projectHandle"));
      return null;
    default:
      throw new Error(`Unsupported method: ${method}`);
  }
});
