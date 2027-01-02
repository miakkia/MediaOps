// Neutralize mentions in untrusted text before combining it with intentional pings.
export function neutralizeMentions(value: string): string {
  return value.replace(/@/g, '@\u200b');
}
