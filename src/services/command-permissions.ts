import { PermissionFlagsBits, type PermissionsBitField } from 'discord.js';

export function canExecuteCommand(
  required: string | null | undefined,
  inGuild: boolean,
  permissions: Pick<PermissionsBitField, 'has'> | null,
): boolean {
  if (required == null) return true;
  if (!inGuild || !permissions) return false;
  const bits = BigInt(required);
  return permissions.has(bits === 0n ? PermissionFlagsBits.Administrator : bits);
}
