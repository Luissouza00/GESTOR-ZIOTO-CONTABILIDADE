export function allowedUrl(value, domains, base) {
  try {
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (domains.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain))) return url;
  } catch { /* Skip invalid links. */ }
  return null;
}

const cache = new Map();

export async function fetchSource(value, domains, { fresh = false, payload } = {}) {
  let url = allowedUrl(value, domains);
  if (!url) throw new Error('Fonte fora dos domínios autorizados.');
  const body = payload === undefined ? undefined : JSON.stringify(payload);
  const key = body ? url.href + ' ' + body : url.href;
  if (!fresh && cache.get(key)?.until > Date.now()) return cache.get(key).source;

  const signal = AbortSignal.timeout(6500);
  for (let redirects = 0; redirects < 4; redirects += 1) {
    const headers = { Accept: 'application/json, text/html, application/rss+xml, application/xml, application/pdf, */*', 'User-Agent': 'CerebroTributario/1.0' };
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, { signal, redirect: 'manual', method: body ? 'POST' : 'GET', body, headers });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      url = location && allowedUrl(location, domains, url);
      if (!url || (body && ![307, 308].includes(response.status))) throw new Error('Redirecionamento inesperado.');
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status}`);
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 12 * 1024 * 1024) throw new Error('Documento oficial excede 12 MB.');
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    const type = response.headers.get('content-type') || '';
    const source = { url: url.href, bytes, type };
    if (cache.size >= 32) cache.delete(cache.keys().next().value);
    cache.set(key, { source, until: Date.now() + 15 * 60 * 1000 });
    return source;
  }
  throw new Error('Limite de redirecionamentos excedido.');
}

export function decode(bytes, type = '') {
  if (/charset\s*=\s*["']?(?:iso-8859-1|latin-1|windows-1252)/i.test(type + ' ' + bytes.subarray(0, 2048).toString('ascii'))) {
    return new TextDecoder('windows-1252').decode(bytes);
  }
  const text = new TextDecoder('utf-8').decode(bytes);
  return text.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : text;
}
