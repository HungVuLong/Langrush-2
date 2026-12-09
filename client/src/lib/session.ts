/**
 * Per-tab race session. Lives in `sessionStorage` so an accidental F5 or a
 * short Wi-Fi drop can be restored without sending the child back home.
 */
export interface StoredSession {
  pin: string;
  playerId: string;
  nickname: string;
  petId: string;
}

const SESSION_KEY = 'langrush.session';

export function loadSession(): StoredSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<StoredSession>;

    if (
      typeof parsed.pin === 'string' &&
      /^\d{4}$/.test(parsed.pin) &&
      typeof parsed.playerId === 'string' &&
      parsed.playerId.length > 0
    ) {
      return {
        pin: parsed.pin,
        playerId: parsed.playerId,
        nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
        petId: typeof parsed.petId === 'string' ? parsed.petId : '',
      };
    }
  } catch {
    // Private-mode Safari can throw on sessionStorage access.
  }

  return null;
}

export function saveSession(session: StoredSession): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Best effort only; reconnect just won't work if storage is blocked.
  }
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage failures.
  }
}
