export class RequestBodyError extends Error {
  constructor(public readonly status: 400 | 413) { super(status === 413 ? 'Request too large.' : 'Invalid request body.'); }
}

// Bound actual bytes, not just the caller-controlled Content-Length header.
// Preserve the UTF-8 text unchanged for signed webhook verification.
export async function readBoundedText(request: Request, maxBytes: number): Promise<string> {
  const length = request.headers.get('content-length');
  if (length !== null && Number(length) > maxBytes) throw new RequestBodyError(413);
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let bytes = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new RequestBodyError(413);
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } catch (error) {
    if (error instanceof RequestBodyError) throw error;
    throw new RequestBodyError(400);
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  const text = await readBoundedText(request, maxBytes);
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new RequestBodyError(400);
    return parsed;
  } catch {
    throw new RequestBodyError(400);
  }
}
