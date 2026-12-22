import { DEFAULT_BASE_URL, isLocalDevHost, parseBaseUrl } from '@/data/base-url';

describe('parseBaseUrl accepts', () => {
  it.each([
    ['http://localhost:8080', 'http://localhost:8080'],
    ['  http://localhost:8099/  ', 'http://localhost:8099'],
    ['http://10.0.2.2:8080', 'http://10.0.2.2:8080'],
    ['http://192.168.1.20:8080', 'http://192.168.1.20:8080'],
    ['http://172.16.5.1', 'http://172.16.5.1'],
    ['http://[::1]:8080', 'http://[::1]:8080'],
    ['http://my-mac.local:8080', 'http://my-mac.local:8080'],
    ['https://api.example.com', 'https://api.example.com'],
    ['https://api.example.com/fleet///', 'https://api.example.com/fleet'],
  ])('%s', (input, expected) => {
    expect(parseBaseUrl(input)).toEqual({ ok: true, url: expected });
  });
});

describe('parseBaseUrl rejects', () => {
  it.each([
    ['', /Enter a server address/],
    ['   ', /Enter a server address/],
    ['localhost:8080', /http and https/],
    ['api.example.com', /full address/],
    ['ftp://example.com', /http and https/],
    ['javascript:alert(1)', /http and https/],
    ['http://example.com', /https/],
    ['http://172.32.0.1', /https/],
    ['http://8.8.8.8', /https/],
    ['https://user:secret@example.com', /user name or password/],
    ['https://example.com/?token=abc', /query string/],
    ['https://example.com/#frag', /query string or fragment/],
  ])('%s', (input, reason) => {
    const result = parseBaseUrl(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(reason);
  });

  it('rejects an absurdly long address', () => {
    expect(parseBaseUrl(`https://example.com/${'a'.repeat(3000)}`).ok).toBe(false);
  });
});

describe('isLocalDevHost', () => {
  it('recognizes loopback and private ranges only', () => {
    for (const host of [
      'localhost',
      'a.localhost',
      '127.0.0.1',
      '10.1.2.3',
      '192.168.0.9',
      '172.31.255.1',
      '::1',
    ]) {
      expect(isLocalDevHost(host)).toBe(true);
    }
    for (const host of [
      'example.com',
      '172.15.0.1',
      '172.32.0.1',
      '192.169.0.1',
      '11.0.0.1',
      'localhost.example.com',
    ]) {
      expect(isLocalDevHost(host)).toBe(false);
    }
  });

  it('keeps the contract default', () => {
    expect(DEFAULT_BASE_URL).toBe('http://localhost:8080');
  });
});
