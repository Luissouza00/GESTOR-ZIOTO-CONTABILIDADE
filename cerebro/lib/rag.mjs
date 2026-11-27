import { cheerio } from './deps.mjs';
const { load } = cheerio;
import { fallback } from '../public/areas.js';
import { extract, htmlText } from './documents.mjs';
import { allowedUrl, decode, fetchSource } from './http.mjs';
import { articleKey, normalize, splitArticles, statuteReference, tokens } from './legal-text.mjs';
import { indexLibrary, searchIndex } from './legal-index.mjs';

const federal = ['planalto.gov.br', 'normas.receita.fazenda.gov.br'];
const minas = ['fazenda.mg.gov.br'];
const mgLegal = 'https://www.fazenda.mg.gov.br/empresas/legislacao_tributaria/';
const legisFacil = 'https://legisfacil.fazenda.mg.gov.br/api/legisfacil/find-all';
const planalto = 'https://www.planalto.gov.br/ccivil_03/';
const acts = {
  '01': ['leis/l5172compilado.htm', 'leis/lcp/lcp123.htm', '_ato2015-2018/2018/decreto/d9580.htm'],
  '04': ['leis/2002/l10637.htm', 'leis/2003/l10.833.htm', 'leis/l9718.htm'],
  '05': ['leis/lcp/lcp214.htm', 'constituicao/emendas/emc/emc132.htm'],
  '06': ['leis/lcp/lcp187.htm', '_ato2011-2014/2014/lei/l13019.htm', 'constituicao/constituicao.htm'],
};

export { splitArticles };
const indexing = new Map();
function refreshArea(base, area) {
  const key = base + '/' + area;
  if (!indexing.has(key)) {
    indexing.set(key, indexLibrary(base, [area]).finally(() => indexing.delete(key)));
  }
  return indexing.get(key);
}

function readAttachments(files) {
  return Promise.allSettled(files.filter(file => ['.xml', '.pdf'].includes(file.extension)).map(file => extract(file.bytes, file.extension)));
}

function score(text, query) {
  const words = new Set(tokens(text));
  return query.filter(word => words.has(word)).length;
}

function ranked(entries, query, contextual = [], articleNumber = '') {
  if (!query.length && !articleNumber) return [];
  const minimum = query.length <= 2 ? query.length : Math.max(2, Math.ceil(query.length * .48));
  return entries.map(entry => {
    if (articleNumber && articleKey(entry.article) !== articleKey(articleNumber)) return null;
    const searchable = new Set(tokens(entry.text + ' ' + entry.file));
    if (searchable.has('creditamento') || searchable.has('creditar')) searchable.add('credito');
    const matched = query.filter(term => searchable.has(term));
    const hits = matched.length;
    const relevance = matched.reduce((total, term) => total + (/^(?:pi|cofins|icm|icms|tributario|mg|stj)$/.test(term) ? .55 : 1.5), 0);
    const density = hits / Math.sqrt(Math.max(20, tokens(entry.text).length));
    const lead = score(entry.text.slice(0, 430), query);
    const statute = entry.article && ['lei', 'lc', 'decreto', 'ec'].includes(entry.type) ? .75 : 0;
    return { entry, hits, rank: relevance + density + lead * .15 + statute + Math.min(score(entry.text, contextual), 3) * .06 };
  }).filter(item => item && item.hits >= minimum).sort((a, b) => b.rank - a.rank).map(item => item.entry);
}

function links($, source, domains) {
  return $('a[href]').map((_, anchor) => {
    const label = $(anchor).text().trim().replace(/\s+/g, ' ');
    const href = $(anchor).attr('href');
    const url = allowedUrl(href, domains, source);
    return url ? { url: url.href, label, context: $(anchor).closest('tr').text().replace(/\s+/g, ' ').trim() } : null;
  }).get();
}

function officialScope(area) {
  return area.startsWith('02') || area.startsWith('03') ? minas : area.startsWith('05') ? [...federal, ...minas] : federal;
}

function searchTerms(question, query) {
  const clean = question.replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, ' ').replace(/\b(?:\d[.\-/ ]?){8,}\d\b/g, ' ').replace(/["“][^"”]+["”]/g, ' ');
  const words = clean.toLowerCase().match(/[\p{L}]{3,}|\b(?:st|mg|lc|ec|ie)\b/gu) || [];
  return [...new Set(words.filter(word => tokens(word).some(token => query.includes(token))))].slice(0, 7);
}

async function mgSearch(terms, query, area) {
  const sources = ['Consulta de Contribuinte', 'Orientação Tributária'];
  if (area.startsWith('03')) sources.push('Portaria', 'Resolução', 'Instrução Normativa');
  const payload = { page: 0, size: 24, tipoPesquisa: 'LEGISFACIL', txtSearch: terms.join(' '), fontes: sources };
  const source = await fetchSource(legisFacil, minas, { payload });
  const data = JSON.parse(decode(source.bytes, source.type));
  if (!Array.isArray(data.documents)) throw new Error('Pesquisa LegisFácil sem formato reconhecido.');
  return data.documents.flatMap(document => {
    const url = allowedUrl(document.url, minas);
    const label = typeof document.title === 'string' ? document.title : '';
    if (!url || !label || document.restrict) return [];
    const fragment = load(document.fragmentText || '').text();
    return [{ url: url.href, label, hits: score(label + ' ' + fragment, query), year: Number(document.year) || 0 }];
  }).filter(item => item.hits > 0).sort((a, b) => b.hits - a.hits || b.year - a.year).slice(0, 5);
}

async function cositSearch(terms) {
  const root = 'https://normas.receita.fazenda.gov.br';
  const payload = { orgaosSelecionados: 'Cosit', tiposAtosSelecionados: '72', apenasAtosVigentes: true, publicado: true, internet: true, paginacaoPaginaAtual: 1, paginacaoQuantidadePorPagina: 20, termo: terms.join(' ') };
  const source = await fetchSource(root + '/api/indexacao/ato/pesquisar', federal, { payload });
  const data = JSON.parse(decode(source.bytes, source.type));
  if (!Array.isArray(data.atos)) throw new Error('Pesquisa COSIT sem formato reconhecido.');
  return data.atos.flatMap(act => {
    if (act.tipoAto?.siglaTipoAto !== 'SC' || !act.orgaos?.some(org => org.siglaOrgao?.toLowerCase() === 'cosit') || !Number.isInteger(Number(act.idAto)) || !act.numeroAto || !act.anoAto || act.vigente === '0' || !act.ementa) return [];
    const $ = load(act.ementa);
    const text = htmlText($, $('body')[0]);
    if (!text) return [];
    return [{ file: `Solução de Consulta COSIT nº ${act.numeroAto}/${act.anoAto}`, text, url: root + '/sijut2consulta/link.action?idAto=' + act.idAto }];
  });
}

function numberFrom(text, url) {
  if (url.includes('normas.receita.fazenda.gov.br')) {
    const match = text.match(/Soluç[aã]o de Consulta\s*(?:(?:RFB|Cosit|COSIT)\s*[-–/]?\s*)?(?:n[º°o.]?\s*)?(\d+(?:\.\d+|\/\d{4})?)/i);
    if (match && /\bCOSIT\b/i.test(text.slice(0, 1800))) return 'Solução de Consulta COSIT nº ' + match[1];
  }
  if (url.includes('.fazenda.mg.gov.br')) {
    const match = text.match(/(Consulta de Contribuinte|Orientaç[aã]o Tribut[aá]ria)\s*(?:(?:DOLT|SUTRI)\s*[-–/]?\s*)*(?:n[º°o.]?\s*)?(\d+\s*\/\s*\d{4})/i);
    if (match) return match[1] + ' SEFAZ/MG nº ' + match[2].replace(/\s/g, '');
  }
  return '';
}

async function officialDocument(candidate, domains) {
  const source = await fetchSource(candidate.url, domains);
  let text, title;
  if (source.type.includes('pdf') || source.bytes.subarray(0, 5).toString() === '%PDF-') {
    text = await extract(source.bytes, '.pdf');
    title = candidate.label || new URL(source.url).pathname.split('/').at(-1);
  } else {
    const $ = load(decode(source.bytes, source.type));
    title = $('main h1, main h2, #conteudo h1').first().text().trim() || $('title').text().trim() || candidate.label;
    text = htmlText($, $('main, #conteudo, #content-core').first()[0] || $('body')[0]);
  }
  if (!text.trim() || /captcha|cloudflare/i.test(title)) throw new Error('Documento oficial indisponível.');
  const number = numberFrom(candidate.label + '\n' + title + '\n' + text.slice(0, 2200), source.url);
  const file = number || title || source.url;
  // Articles quoted inside formal consultations are not canonical copies of the act.
  const articles = number ? [] : splitArticles(text).map(article => ({ ...article, file, url: source.url }));
  const formalText = text.split(/\n\s*(?:EXPOSIÇÃO|RELATÓRIO)\s*:/i, 1)[0];
  return { articles, formal: number ? { file, text: formalText, url: source.url } : null };
}

async function official(area, question, query) {
  const domains = officialScope(area);
  const terms = searchTerms(question, query);
  const prefix = area.slice(0, 2);
  const staticActs = (acts[prefix] || []).map(path => ({ url: planalto + path, label: '' }));
  const indexes = [];
  const consultations = [];
  const directSearches = [];
  if (domains.includes('planalto.gov.br') && terms.length) {
    indexes.push({ kind: 'planalto', url: 'https://www4.planalto.gov.br/legislacao/@@busca?' + new URLSearchParams({ SearchableText: terms.join(' ') }) });
    consultations.push(cositSearch(terms));
  }
  if (domains.includes('fazenda.mg.gov.br')) {
    indexes.push({ kind: 'orientacao', url: mgLegal + 'orientacao/index.html' });
    if (terms.length) directSearches.push(mgSearch(terms, query, area));
    if (prefix === '02') indexes.push({ kind: 'ricms', url: mgLegal + 'ricms_2023_seco/sumario2023seco.html' });
    if (prefix === '03') indexes.push({ kind: 'cadastro', url: mgLegal });
  }
  const searches = indexes.map(async index => {
    const source = await fetchSource(index.url, domains);
    const $ = load(decode(source.bytes, source.type));
    if (/captcha|cloudflare/i.test($('title').text())) throw new Error('Pesquisa oficial indisponível.');
    const found = links($, source.url, domains);
    if (index.kind === 'planalto') return found.filter(link => /planalto\.gov\.br\/ccivil_03\/.+\.html?(?:#.*)?$/i.test(link.url)).slice(0, 2);
    const candidates = found.filter(link => /(?:orientacao|ricms_2023_seco|consultas_contribuintes|cadastro|resolucoes)\/.+\.(?:html?|pdf)$/i.test(link.url) && link.url !== source.url);
    const relevant = candidates.map(link => ({ ...link, hits: score(link.label + ' ' + link.context, query) })).filter(link => link.hits > 0).sort((a, b) => b.hits - a.hits);
    if (index.kind === 'ricms') {
      const primary = candidates.find(link => /(?:parte.?geral|regulamento)\w*\.pdf$/i.test(link.url));
      if (primary && !relevant.some(link => link.url === primary.url)) relevant.push({ ...primary, label: 'RICMS/MG 2023 — Parte Geral', hits: 0 });
      for (const link of relevant) if (/^PDF$/i.test(link.label)) link.label = 'RICMS/MG 2023 — ' + link.context.replace(/\s*PDF\s*$/i, '').trim();
    }
    return [...new Map(relevant.map(link => [link.url, link])).values()].slice(0, 3);
  });
  const staticReads = Promise.allSettled(staticActs.map(candidate => officialDocument(candidate, domains)));
  const formalReads = Promise.allSettled(consultations);
  const searched = await Promise.allSettled([...searches, ...directSearches]);
  const candidates = [...new Map(searched.flatMap(result => result.status === 'fulfilled' ? result.value : []).filter(candidate => !staticActs.some(act => act.url === candidate.url)).map(link => [link.url, link])).values()];
  const read = [...await staticReads, ...await Promise.allSettled(candidates.slice(0, 9).map(candidate => officialDocument(candidate, domains)))];
  const formal = await formalReads;
  const checks = [...searched, ...read, ...formal];
  return {
    articles: read.flatMap(result => result.status === 'fulfilled' ? result.value.articles : []),
    formal: [...read.flatMap(result => result.status === 'fulfilled' && result.value.formal ? [result.value.formal] : []), ...formal.flatMap(result => result.status === 'fulfilled' ? result.value : [])],
    partial: checks.some(result => result.status === 'rejected'),
    checked: checks.some(result => result.status === 'fulfilled'),
  };
}

function excerpt(entry, query) {
  const logicalText = entry.article ? entry.text.replace(/\n+(?!\s*(?:§|Parágrafo único|[IVXLCDM]+\s*[-–]|[a-z]\)|\d+\.\s))/g, ' ') : entry.text;
  const parts = logicalText.split(/\n+|(?<=[!?])\s+|(?<=\.)\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/u).map(text => text.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const selected = parts.filter(text => text.length > 25 && score(text, query)).sort((a, b) => score(b, query) - score(a, query))[0] || parts[0] || '';
  return selected.length <= 950 ? selected : selected.slice(0, 940).replace(/\s+\S*$/, '') + ' […]';
}

function matchesAct(entry, ref) {
  const remote = statuteReference(entry.file) || statuteReference(entry.url?.match(/\/(lcp|l|d|emc)(\d[\d.]*)\.html?$/i)?.slice(1).join(' ').replace(/^l /, 'lei ').replace(/^d /, 'decreto ').replace(/^emc /, 'ec ') || '');
  if (/RICMS\/MG 2023/i.test(entry.file)) return ref.type === 'decreto' && ref.number === '48589';
  return remote?.type === ref.type && remote.number === ref.number && (!ref.year || !remote.year || remote.year === ref.year);
}

export async function answerQuestion({ base, area, question, files }) {
  const query = tokens(question).filter(term => !['pode', 'podem', 'gerar', 'mostre', 'mostrar', 'diga', 'traga'].includes(term));
  const articleNumber = question.match(/\bart(?:igo)?\.?\s*(\d+(?:\.\d{3})*[º°o]?(?:[-–][a-z]{1,3}\b)?)/i)?.[1] || '';
  const [remote, attachments, sync] = await Promise.all([
    official(area, question, query),
    readAttachments(files),
    refreshArea(base, area).catch(error => { console.error(error); return { errors: [error] }; }),
  ]);
  const local = searchIndex(base, area, question, query, articleNumber);
  const context = tokens(attachments.flatMap(result => result.status === 'fulfilled' ? [result.value] : []).join(' '));
  const articles = local.legal.filter(entry => entry.article);
  const officialArticles = local.ref ? remote.articles.filter(entry => matchesAct(entry, local.ref)) : remote.articles;
  const precise = local.ref && articleNumber;
  const found = precise ? [...articles, ...officialArticles.filter(entry => articleKey(entry.article) === articleKey(articleNumber))] : ranked([...articles, ...officialArticles], query, context, articleNumber);
  const legalBasis = found.filter((entry, index, all) => all.findIndex(item => normalize(item.text.replace(/\s+/g, ' ')) === normalize(entry.text.replace(/\s+/g, ' '))) === index).slice(0, 3);
  const bulletin = articleNumber ? [] : ranked(local.legal.filter(entry => !entry.article), query, context);
  const matchedFormal = ranked([...remote.formal, ...local.consultations], query, context)
    .filter((entry, index, all) => all.findIndex(item => normalize(item.file) === normalize(entry.file)) === index).slice(0, 3);
  const relevantStj = local.explicitPrecedent ? local.stj : ranked(local.stj, query, context);
  const precedents = relevantStj.filter((entry, index) => relevantStj.findIndex(item => item.text === entry.text) === index).slice(0, 2);
  const formalConsultations = [...matchedFormal.map(entry => ({ ...entry, text: excerpt(entry, query) })), ...precedents];
  const selected = (local.explicitPrecedent && precedents[0]) || legalBasis[0] || (!precise && (matchedFormal[0] || precedents[0] || bulletin[0]));
  const text = selected ? `Trecho pertinente de ${selected.file}${selected.article ? ' · ' + selected.article : ''}:\n\n“${excerpt(selected, query)}”` : fallback;
  const objectiveSource = selected ? { file: selected.file, sourceId: selected.sourceId, url: selected.url } : undefined;
  return { text, objectiveSource, legalBasis, formalConsultations, sourceStatus: remote.partial ? (remote.checked ? 'partial' : 'unavailable') : 'available', unreadable: sync.errors.length, attachmentText: attachments.some(result => result.status === 'fulfilled' && result.value.trim()) };
}
