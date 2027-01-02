import type { PermissionsBitField } from 'discord.js';

export function canExecuteCommand(
  required: string | null | undefined,
  inGuild: boolean,
  permissions: Pick<PermissionsBitField, 'has'> | null,
): boolean {
  if (required == null) return true;
  if (!inGuild || !permissions) return false;
  return permissions.has(BigInt(required));
}
