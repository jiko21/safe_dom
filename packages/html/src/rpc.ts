/** Content-Length ヘッダで区切られた JSON-RPC 2.0 を stdio で処理する */
export type Handler = (method: string, params: unknown) => unknown;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function serve(handle: Handler): void {
  let buffer = Buffer.alloc(0);

  const send = (message: object): void => {
    const payload = Buffer.from(JSON.stringify({ jsonrpc: "2.0", ...message }));
    process.stdout.write(`Content-Length: ${payload.length}\r\n\r\n`);
    process.stdout.write(payload);
  };

  process.stdin.on("data", (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) return;
      const header = buffer.subarray(0, headerEnd).toString("ascii");
      const length = Number(/^Content-Length:\s*(\d+)\s*$/im.exec(header)?.[1]);
      if (Number.isNaN(length)) throw new Error("Missing Content-Length header");
      const start = headerEnd + 4;
      if (buffer.length < start + length) return;
      const body = buffer.toString("utf8", start, start + length);
      buffer = buffer.subarray(start + length);
      // id が読めないリクエストには null で返す (JSON-RPC 2.0)
      let id: unknown = null;
      let code = -32700;
      try {
        const request: unknown = JSON.parse(body);
        code = -32600;
        if (!isRecord(request)) throw new Error("Invalid request");
        id = request.id;
        if (typeof request.method !== "string") throw new Error("Invalid request");
        code = -32603;
        send({ id, result: handle(request.method, request.params) });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        send({ id, error: { code, message } });
      }
    }
  });
}
