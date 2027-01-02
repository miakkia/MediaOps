import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { MessageFlags, type ButtonInteraction } from 'discord.js';
import { requestProvider, setRequestProvider } from '../src/providers/request-provider-instance.js';
import type { RequestProvider, RequestSearchResult } from '../src/providers/request-provider.js';
import { handleRequestButton } from '../src/request/request-interactions.js';
import { clearRequestSelectionsForTests, getRequestSelection, storeRequestSelection } from '../src/request/request-selection-store.js';

const originalProvider = requestProvider;
const item: RequestSearchResult = {
  providerId: '123', mediaType: 'movie', title: 'Test Movie',
  originalTitle: undefined, year: 2026, overview: undefined, posterUrl: undefined,
  status: 'unavailable', requested: false, available: false,
};

afterEach(() => {
  setRequestProvider(originalProvider);
  clearRequestSelectionsForTests();
});

function fakeProvider() {
  const submissions: string[] = [];
  const provider: RequestProvider = {
    name: 'Mock',
    async healthCheck() {},
    async getCapabilities() {
      return { movies: true, series: true, requestStatus: false, autoApproval: false };
    },
    async search() { return []; },
    async request(_item, options) {
      submissions.push(options?.requester?.id ?? 'missing');
      // Avoid writing persistent state or making a real provider request.
      return { success: false, providerRequestId: undefined, status: 'unknown', message: undefined };
    },
    async getRequestStatus() { return 'unknown'; },
  };
  setRequestProvider(provider);
  return submissions;
}

function fakeButton(customId: string, userId = 'requester') {
  const replies: Array<{ content: string; flags: number }> = [];
  const updates: unknown[] = [];
  const interaction = {
    customId, user: { id: userId },
    async reply(value: { content: string; flags: number }) { replies.push(value); },
    async update(value: unknown) { updates.push(value); },
    async deferUpdate() {},
    async editReply(value: unknown) { updates.push(value); },
  } as unknown as ButtonInteraction;
  return { interaction, replies, updates };
}

test('legacy request controls expire without contacting a provider', async () => {
  const submissions = fakeProvider();
  for (const prefix of ['request-select:', 'request-confirm:', 'request-cancel:']) {
    const { interaction, replies, updates } = fakeButton(prefix + 'movie:123');
    assert.equal(await handleRequestButton(interaction), true);
    assert.match(replies[0]?.content ?? '', /expired/i);
    assert.equal(replies[0]?.flags, MessageFlags.Ephemeral);
    assert.deepEqual(updates, []);
  }
  assert.deepEqual(submissions, []);
});

test('another user cannot confirm or cancel the selection', async () => {
  const submissions = fakeProvider();
  const token = storeRequestSelection('requester', item);
  for (const action of ['confirm', 'cancel']) {
    const { interaction, replies, updates } = fakeButton('request-' + action + '-token:' + token, 'other');
    assert.equal(await handleRequestButton(interaction), true);
    assert.equal(replies[0]?.flags, MessageFlags.Ephemeral);
    assert.deepEqual(updates, []);
    assert.ok(getRequestSelection(token, 'requester'));
  }
  assert.deepEqual(submissions, []);
});

test('the selection owner can submit exactly once', async () => {
  const submissions = fakeProvider();
  const token = storeRequestSelection('requester', item);
  const customId = 'request-confirm-token:' + token;
  assert.equal(await handleRequestButton(fakeButton(customId).interaction), true);
  const replay = fakeButton(customId);
  assert.equal(await handleRequestButton(replay.interaction), true);
  assert.match(replay.replies[0]?.content ?? '', /expired/i);
  assert.deepEqual(submissions, ['requester']);
});

test('the selection owner can cancel and cannot submit afterwards', async () => {
  const submissions = fakeProvider();
  const token = storeRequestSelection('requester', item);
  const cancel = fakeButton('request-cancel-token:' + token);
  assert.equal(await handleRequestButton(cancel.interaction), true);
  assert.equal(cancel.updates.length, 1);
  assert.equal(getRequestSelection(token, 'requester'), undefined);
  assert.equal(await handleRequestButton(fakeButton('request-confirm-token:' + token).interaction), true);
  assert.deepEqual(submissions, []);
});

test('unrelated buttons are not handled', async () => {
  const { interaction, replies, updates } = fakeButton('watchparty:other');
  assert.equal(await handleRequestButton(interaction), false);
  assert.deepEqual(replies, []);
  assert.deepEqual(updates, []);
});
