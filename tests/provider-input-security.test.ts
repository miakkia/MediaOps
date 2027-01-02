import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { searchEmbyMovies, searchEmbySeries } from '../src/services/emby.js';
import { JellyfinMediaProvider } from '../src/providers/jellyfin/jellyfin-provider.js';
import { OmbiClient } from '../src/providers/ombi/ombi-client.js';
import { OmbiRequestProvider } from '../src/providers/ombi/ombi-request-provider.js';
import { SeerrRequestProvider } from '../src/providers/seerr/seerr-request-provider.js';
import type { RequestSearchResult } from '../src/providers/request-provider.js';

const query = "admin' -- &Limit=999/?#%2F café";
const secret = 'mock-only-api-key';
const base = 'http://provider.test';

function configure(t: TestContext, prefix: string, url: string) {
  for (const [name, value] of Object.entries({
    [prefix + '_URL']: url,
    [prefix + '_API_KEY']: secret,
  })) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
}

function mockFetch(t: TestContext, handler: (url: URL, init: RequestInit | undefined) => Response) {
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => handler(new URL(String(input)), init);
  t.after(() => { globalThis.fetch = original; });
}

function json(value: unknown): Response {
  return new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
}

function assertBoundary(url: URL, init: RequestInit | undefined) {
  assert.equal(url.origin, base);
  assert.equal(url.hash, '');
  assert.equal(url.username, '');
  assert.equal(url.password, '');
  assert.equal(url.toString().includes(secret), false);
  assert.equal(init?.redirect, 'error');
}

for (const provider of ['EMBY', 'JELLYFIN'] as const) {
  test(provider + ' keeps the search title as a single query value', async t => {
    configure(t, provider, base + '/media');
    let calls = 0;
    mockFetch(t, (url, init) => {
      calls++;
      assertBoundary(url, init);
      assert.equal(url.pathname, '/media/Items');
      assert.deepEqual(url.searchParams.getAll('SearchTerm'), [query]);
      assert.deepEqual(url.searchParams.getAll('Limit'), ['5']);
      assert.equal(url.searchParams.get('IncludeItemTypes'), calls === 1 ? 'Movie' : 'Series');
      const headers = new Headers(init?.headers);
      if (provider === 'EMBY') assert.equal(headers.get('X-Emby-Token'), secret);
      else assert.ok(headers.get('Authorization')?.includes(secret));
      return json({ Items: [], TotalRecordCount: 0 });
    });
    const jellyfin = new JellyfinMediaProvider();
    if (provider === 'EMBY') {
      await searchEmbyMovies(query);
      await searchEmbySeries(query);
    } else {
      await jellyfin.searchMovies(query);
      await jellyfin.searchSeries(query);
    }
    assert.equal(calls, 2);
  });
}

test('Seerr keeps title characters in one search parameter', async t => {
  configure(t, 'SEERR', base + '/seerr');
  let calls = 0;
  mockFetch(t, (url, init) => {
    calls++;
    assertBoundary(url, init);
    assert.equal(url.pathname, '/seerr/api/v1/search');
    assert.deepEqual(url.searchParams.getAll('query'), [query]);
    assert.deepEqual(url.searchParams.getAll('page'), ['1']);
    assert.deepEqual([...url.searchParams.keys()].sort(), ['page', 'query']);
    assert.equal(new Headers(init?.headers).get('X-Api-Key'), secret);
    return json({ results: [] });
  });
  const provider = new SeerrRequestProvider();
  await provider.search(query, 'movie');
  await provider.search(query, 'series');
  assert.equal(calls, 2);
});

test('Ombi encodes the search title as a single path segment behind a reverse proxy', async t => {
  let calls = 0;
  mockFetch(t, (url, init) => {
    calls++;
    assertBoundary(url, init);
    const prefix = calls === 1 ? '/ombi/api/v1/Search/movie/' : '/ombi/api/v2/Search/multi/';
    assert.ok(url.pathname.startsWith(prefix));
    const segment = url.pathname.slice(prefix.length);
    assert.equal(segment.includes('/'), false);
    assert.equal(decodeURIComponent(segment), query);
    assert.equal(url.search, '');
    assert.equal(new Headers(init?.headers).get('ApiKey'), secret);
    assert.equal(init?.method, calls === 1 ? 'GET' : 'POST');
    return json([]);
  });
  const provider = new OmbiRequestProvider(new OmbiClient({ baseUrl: base + '/ombi/', apiKey: secret }));
  await provider.search(query, 'movie');
  await provider.search(query, 'series');
  assert.equal(calls, 2);
});

test('Ombi rejects traversal and an outside origin before sending credentials', async t => {
  let calls = 0;
  mockFetch(t, () => { calls++; return json([]); });
  const client = new OmbiClient({ baseUrl: base + '/ombi/', apiKey: secret });
  const provider = new OmbiRequestProvider(client);
  for (const path of ['https://outside.test/api', '/https://outside.test/api', '//outside.test/api', '/%2e%2e/api', '/../api', '/\\outside.test/api']) {
    await assert.rejects(client.get(path), /Invalid Ombi API path/);
  }
  for (const value of ['.', '..', 'x'.repeat(101)]) {
    await assert.rejects(provider.search(value, 'movie'), /Invalid Ombi search query/);
    await assert.rejects(provider.search(value, 'series'), /Invalid Ombi search query/);
  }
  assert.equal(calls, 0);
});

test('Ombi rejects ambiguous or out-of-range media IDs before network access', async t => {
  let calls = 0;
  mockFetch(t, () => { calls++; return json([]); });
  const provider = new OmbiRequestProvider(new OmbiClient({ baseUrl: base, apiKey: secret }));
  for (const mediaType of ['movie', 'series'] as const) {
    for (const providerId of ['123abc', '123/456', '0', '-1', '1e3', '9007199254740993']) {
      const item: RequestSearchResult = {
        providerId, mediaType, title: 'Test', originalTitle: undefined, year: undefined,
        overview: undefined, posterUrl: undefined, status: 'unavailable', requested: false, available: false,
      };
      await assert.rejects(provider.request(item, { requester: { source: 'discord', id: 'test-user' } }), /Invalid Ombi media identifier/);
    }
  }
  assert.equal(calls, 0);
});
