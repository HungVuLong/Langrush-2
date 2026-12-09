/** Short, kid-friendly fallback identities (no login required). */
export function randomNickname(): string {
  return `TayDua${Math.floor(1000 + Math.random() * 9000)}`;
}

/** Collapses whitespace and trims a nickname to the server's 20-char limit. */
export function normalizeNickname(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 20);
}
