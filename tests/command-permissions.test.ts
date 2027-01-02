import assert from 'node:assert/strict';
import test from 'node:test';
import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import { canExecuteCommand } from '../src/services/command-permissions.js';

const required = PermissionFlagsBits.ManageGuild.toString();

test('public commands remain accessible', () => {
  assert.equal(canExecuteCommand(undefined, false, null), true);
  assert.equal(canExecuteCommand(null, true, new PermissionsBitField(0n)), true);
});

test('restricted commands deny DMs and missing permissions', () => {
  assert.equal(canExecuteCommand(required, false, new PermissionsBitField(PermissionFlagsBits.Administrator)), false);
  assert.equal(canExecuteCommand(required, true, null), false);
  assert.equal(canExecuteCommand(required, true, new PermissionsBitField(PermissionFlagsBits.SendMessages)), false);
});

test('restricted commands accept managers and administrators', () => {
  assert.equal(canExecuteCommand(required, true, new PermissionsBitField(PermissionFlagsBits.ManageGuild)), true);
  assert.equal(canExecuteCommand(required, true, new PermissionsBitField(PermissionFlagsBits.Administrator)), true);
});

test('combined permissions require every declared bit', () => {
  const combined = (PermissionFlagsBits.ManageGuild | PermissionFlagsBits.ManageMessages).toString();
  assert.equal(canExecuteCommand(combined, true, new PermissionsBitField(PermissionFlagsBits.ManageGuild)), false);
  assert.equal(canExecuteCommand(combined, true, new PermissionsBitField(BigInt(combined))), true);
});

test('zero permission declaration is administrator-only', () => {
  assert.equal(canExecuteCommand('0', true, new PermissionsBitField(0n)), false);
  assert.equal(canExecuteCommand('0', true, new PermissionsBitField(PermissionFlagsBits.ManageGuild)), false);
  assert.equal(canExecuteCommand('0', true, new PermissionsBitField(PermissionFlagsBits.Administrator)), true);
});
