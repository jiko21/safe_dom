import { serve } from "./rpc.ts";
import { type TransformOptions, transform } from "./transform.ts";

const INVALID_OPTION = 2001;

type OpenProjectParams = { projectHandle: string; options?: Record<string, unknown> };
type TransformParams = { projectHandle: string; content: string };

const projects = new Map<string, TransformOptions>();

function openProject({ projectHandle, options = {} }: OpenProjectParams) {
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
      const { positionEncodings } = params as { positionEncodings: string[] };
      if (!positionEncodings.includes("utf-16")) throw new Error("UTF-16 position encoding is required");
      return { positionEncoding: "utf-16", diagnosticSource: "typesafe-dom" };
    }
    case "openProject":
      return openProject(params as OpenProjectParams);
    case "transform": {
      const { projectHandle, content } = params as TransformParams;
      const options = projects.get(projectHandle);
      if (!options) throw new Error(`Project is not open: ${projectHandle}`);
      return transform(content, options);
    }
    case "closeProject":
      projects.delete((params as { projectHandle: string }).projectHandle);
      return null;
    default:
      throw new Error(`Unsupported method: ${method}`);
  }
});
