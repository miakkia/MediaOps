/** Bound decoded response bytes even when Content-Length is missing or inaccurate. */
export async function readBoundedImage(response: Response, limit: number): Promise<{ data: Uint8Array; contentType: string } | undefined> {
  const contentType = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  const length = Number(response.headers.get('content-length'));
  if (!contentType?.startsWith('image/') || length > limit || !response.body) {
    await response.body?.cancel().catch(() => undefined);
    return undefined;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > limit - total) {
        await reader.cancel().catch(() => undefined);
        return undefined;
      }
      total += value.byteLength;
      chunks.push(value);
    }
    if (!total) return undefined;
    const data = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
    return { data, contentType };
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}
