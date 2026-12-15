/**
 * Single source of truth for the backend URL.
 *
 * Local dev leaves `VITE_SERVER_URL` empty: REST calls go through the Vite
 * proxy and Socket.io falls back to `http://localhost:3001`.
 *
 * On Render the blueprint injects the service host (`langrush-server.onrender.com`)
 * without a protocol, so normalise it to HTTPS here and strip trailing slashes.
 */
function normalizeServerUrl(value: string | undefined): string {
  const trimmed = (value ?? '').trim().replace(/\/+$/, '');

  if (!trimmed) {
    return '';
  }

  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export const SERVER_URL = normalizeServerUrl(import.meta.env.VITE_SERVER_URL);

/** Empty in dev so `/api/...` stays same-origin and hits the Vite proxy. */
export const API_BASE_URL = SERVER_URL;
