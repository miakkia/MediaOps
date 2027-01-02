import assert from 'node:assert/strict';
import test from 'node:test';
import { readBoundedImage } from '../src/services/bounded-image.js';

test('bounded image accepts exact limit', async () => {
  const response = new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  assert.deepEqual((await readBoundedImage(response, 3))?.data, new Uint8Array([1, 2, 3]));
});
for (const length of [undefined, '1']) {
  test(`bounded image cancels oversized stream with length ${length}`, async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({ pull(controller) { controller.enqueue(new Uint8Array(2)); }, cancel() { cancelled = true; } });
    const headers = new Headers({ 'content-type': 'image/png' });
    if (length !== undefined) headers.set('content-length', length);
    assert.equal(await readBoundedImage(new Response(body, { headers }), 3), undefined);
    assert.equal(cancelled, true);
  });
}
