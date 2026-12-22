export const DEFAULT_BASE_URL = 'http://localhost:8080';

export type BaseUrlResult = { ok: true; url: string } | { ok: false; reason: string };

/** Hosts where plain http is acceptable: this machine and private networks used for development. */
export function isLocalDevHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (host === '::1') return true;
  // The Android emulator's alias for the host machine.
  if (host === '10.0.2.2') return true;
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!v4) return false;
  const [a, b] = [Number(v4[1]), Number(v4[2])];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/**
 * Validates and normalizes the server address typed in Settings.
 * Rules: http or https only, a host is required, no credentials, query or fragment,
 * and cleartext http only for localhost and private-network hosts.
 */
export function parseBaseUrl(input: string): BaseUrlResult {
  const raw = input.trim();
  if (raw.length === 0) return { ok: false, reason: 'Enter a server address.' };
  if (raw.length > 2048) return { ok: false, reason: 'The address is too long.' };

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: 'Enter a full address such as http://localhost:8080.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'Only http and https addresses are supported.' };
  }
  if (url.hostname.length === 0) return { ok: false, reason: 'The address needs a host name.' };
  if (url.username || url.password) {
    return { ok: false, reason: 'Do not put a user name or password in the address.' };
  }
  if (url.search || url.hash) {
    return { ok: false, reason: 'Remove the query string or fragment from the address.' };
  }
  if (url.protocol === 'http:' && !isLocalDevHost(url.hostname)) {
    return {
      ok: false,
      reason: 'Plain http is only allowed for localhost and private networks. Use https.',
    };
  }
  const path = url.pathname.replace(/\/+$/, '');
  return { ok: true, url: `${url.protocol}//${url.host}${path}` };
}
