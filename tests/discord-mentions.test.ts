import assert from 'node:assert/strict';
import test from 'node:test';
import { neutralizeMentions } from '../src/services/discord-mentions.js';

test('untrusted titles cannot introduce Discord mentions', () => {
  const title = '@everyone @here <@123> <@!456> <@&789>';
  assert.equal(neutralizeMentions(title), '@\u200beveryone @\u200bhere <@\u200b123> <@\u200b!456> <@\u200b&789>');
});

test('normal titles and SQL-like text are preserved', () => {
  for (const title of ["admin' --", "L'été dernier", 'Movie (2027)']) {
    assert.equal(neutralizeMentions(title), title);
  }
});

test('intentional announcement mentions remain outside untrusted title', () => {
  const content = '@here\n' + neutralizeMentions('@everyone <@456>') + '\n<@123>';
  assert.deepEqual(content.match(/@everyone|@here|<@!?\d+>/g), ['@here', '<@123>']);
});
