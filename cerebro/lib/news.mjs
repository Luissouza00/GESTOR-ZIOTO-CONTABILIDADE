import { createHash } from 'node:crypto';
import { cheerio } from './deps.mjs';
const { load } = cheerio;
import { allowedUrl, decode, fetchSource } from './http.mjs';

export const newsSources = [
  { name: 'Receita Federal', domain: 'gov.br', url: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/', format: 'rf' },
  { name: 'SEF/MG', domain: 'fazenda.mg.gov.br', url: 'https://www.fazenda.mg.gov.br/noticias/', format: 'mg' },
  { name: 'Portal Contábeis', domain: 'contabeis.com.br', url: 'https://www.contabeis.com.br/rss/noticias/', format: 'rss' },
  { name: 'CFC', domain: 'cfc.org.br', url: 'https://cfc.org.br/category/noticias/feed/', format: 'rss' },
];
const clean = value => value.replace(/\s+/g, ' ').trim();
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const plain = value => clean(load(value || '').text());

function publicationDate(value) {
  const text = clean(value || '');
  const brazilian = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  if (brazilian) return [brazilian[3], brazilian[2], brazilian[1]].join('-');
  if (/^\d{4}-\d{2}-\d{2}(?: |$)/.test(text)) return text.slice(0, 10);
  const date = new Date(text.replace(/\bBRT\b/, '-0300').replace(/\bBRST\b/, '-0200'));
  return Number.isFinite(date.valueOf()) ? day.format(date) : '';
}

function collectFeed(text) {
  const $ = load(text, { xml: true });
  return $('item,entry').map((_, node) => {
    const item = $(node);
    const link = item.children('link').first();
    return { title: plain(item.children('title').text()), url: link.attr('href') || link.text(), date: publicationDate(item.children('pubDate,published,updated,dc\\:date').first().text()), summary: plain(item.children('description,summary,content\\:encoded').first().text()) };
  }).get();
}

function collectPage(text, source) {
  const $ = load(text);
  const pattern = source.format === 'rf' ? /\/assuntos\/noticias\/\d{4}\/[a-z]+\/[\w-]+/i : /\/noticias\/\d{4}\/\d{4}\.\d{2}\.\d{2}/i;
  return $('a[href]').map((_, node) => {
    const link = $(node);
    const href = link.attr('href');
    if (!pattern.test(href)) return null;
    const title = clean(link.find('.title-small,h2,h3,h4').first().text() || link.text());
    if (title.length < 15) return null;
    const card = link.closest('article,.tileItem,.noticia,.news-item,.item,li');
    const scope = source.format === 'rf' ? link.closest('h2,h3').parent() : card.length ? card : link.parent();
    const time = scope.find('time').first();
    const body = clean(scope.text());
    const listedDate = body.match(/\b\d{2}\/\d{2}\/\d{4}\b|\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} \d{1,2} [\d:]+ BRS?T \d{4}\b/);
    const mgDate = link.find('.text-time').first().text();
    const summary = source.format === 'mg' ? '' : clean(scope.find('.descricao,.description,.tileDescription,.summary,.resumo,p').first().text()).replace(/^\d{2}\/\d{2}\/\d{4}\s*[-–]\s*/, '');
    return { title, url: href, date: publicationDate(time.attr('datetime') || clean(mgDate) || listedDate?.[0]), summary };
  }).get();
}

function scopeFor(source, content) {
  if (/reforma tribut[aá]ria|\b(?:ibs|cbs|cgibs)\b|imposto seletivo|split payment/i.test(content)) return 'Reforma';
  if (source.format === 'mg' || /minas gerais|sef\/?-?mg|sefaz\/?-?mg|mineir[oa]/i.test(content)) return 'MG';
  return 'Federal';
}

export function parseNews(text, source, baseUrl = source.url) {
  const entries = source.format === 'rss' ? collectFeed(text) : collectPage(text, source);
  const now = new Date().toISOString();
  return [...new Map(entries.flatMap(entry => {
    const url = allowedUrl(entry.url.trim(), [source.domain], baseUrl);
    if (!url || !entry.date || !entry.title) return [];
    url.hash = '';
    url.search = '';
    const id = createHash('sha256').update(url.href).digest('hex').slice(0, 32);
    return [[url.href, { id, url: url.href, title: entry.title, summary: entry.summary !== entry.title ? entry.summary : '', date: entry.date, source: source.name, scope: scopeFor(source, entry.title + ' ' + entry.summary), pinned: false, createdAt: now }]];
  })).values()];
}

async function enrich(item, source, fresh) {
  if (item.summary) return item;
  try {
    const page = await fetchSource(item.url, [source.domain], { fresh });
    const $ = load(decode(page.bytes, page.type));
    const summary = clean($('meta[name="description"],meta[property="og:description"]').first().attr('content') || $('.documentDescription, #content-core p, main article p, #conteudo p').first().text());
    return { ...item, summary: summary === item.title ? '' : summary, scope: scopeFor(source, item.title + ' ' + summary) };
  } catch { return item; }
}

export async function collectNews(fresh = false, existing = []) {
  const cached = new Map(existing.map(item => [item.url, item]));
  const results = await Promise.allSettled(newsSources.map(async source => {
    const response = await fetchSource(source.url, [source.domain], { fresh });
    const items = parseNews(decode(response.bytes, response.type), source, response.url);
    if (!items.length) throw new Error('Nenhuma notícia reconhecida.');
    const recent = items.slice(0, 30);
    let detailReads = 0;
    return Promise.all(recent.map(item => {
      if (item.summary) return item;
      if (cached.get(item.url)?.summary) return { ...item, summary: cached.get(item.url).summary };
      if (detailReads >= 7) return item;
      detailReads += 1;
      return enrich(item, source, fresh);
    }));
  }));
  return {
    items: results.flatMap(result => result.status === 'fulfilled' ? result.value : []),
    sources: results.map((result, index) => ({ name: newsSources[index].name, ok: result.status === 'fulfilled', count: result.status === 'fulfilled' ? result.value.length : 0 })),
  };
}
