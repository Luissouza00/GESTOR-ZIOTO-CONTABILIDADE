import { DatabaseSync } from 'node:sqlite';
import { readdir, readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { extract } from './documents.mjs';
import { articleKey, normalize, splitArticles, statuteReference, tokens } from './legal-text.mjs';
import { legislativeAreas } from '../public/areas.js';

const roots = legislativeAreas.map(area => area.id);
const extensions = new Set(['.md', '.txt', '.pdf', '.docx']);
const namedAreas = new Map([
  ['lc:123:2006', 0], ['lei:5172:1966', 0], ['lei:9430:1996', 0],
  ['lc:87:1996', 1], ['decreto:48589:2023', 1],
  ['lei:10637:2002', 3], ['lei:10833:2003', 3], ['lei:9718:1998', 3],
  ['ec:132:2023', 4], ['lc:214:2025', 4], ['lc:227:2026', 4],
  ['lc:187:2021', 5], ['lei:13019:2014', 5], ['lei:8742:1993', 5],
]);

function metadata(text) {
  const head = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  const fields = {};
  for (const line of head?.[1].split(/\r?\n/) || []) {
    const entry = line.match(/^([a-z_]+):\s*(.*)$/);
    if (entry) fields[entry[1]] = entry[2].trim().replace(/^"(.*)"$|^'(.*)'$/, '$1$2');
  }
  return [fields, head ? text.slice(head[0].length) : text];
}

function identify(path, fields, body) {
  const file = path.split('/').at(-1);
  const coded = file.match(/^(lei|lcp|ec|decreto)-(\d+)-(\d{4})-/i);
  const heading = (fields.titulo || body.slice(0, 850)).replace(/,?\s+de\s+(\d{2})\/(\d{2})\/(\d{4})/i, '/$3');
  const inferred = statuteReference(heading) || statuteReference(file.replace(/[-_]/g, ' '));
  const type = coded ? (coded[1] === 'lcp' ? 'lc' : coded[1]) : inferred?.type || '';
  const number = (fields.numero || coded?.[2] || inferred?.number || '').replace(/\./g, '');
  const year = fields.data?.slice(0, 4) || coded?.[3] || inferred?.year || heading.match(/\bde\s+(\d{4})\b/i)?.[1] || '';
  return { type, number, year };
}

function classify(path, fields, body, ref) {
  const root = path.split('/')[0];
  if (roots.includes(root)) return root;
  const named = namedAreas.get(`${ref.type}:${ref.number}:${ref.year}`);
  if (named !== undefined) return roots[named];
  const subject = normalize([fields.titulo || '', fields.ementa || body.slice(0, 1200), path].join(' '));
  if (/reforma tributaria|imposto sobre bens e servicos|comite gestor do ibs|contribuicao social sobre bens e servicos|imposto seletivo/.test(subject)) return roots[4];
  if (/\bcofins\b|\bpis.pasep\b/.test(subject)) return roots[3];
  if (/cebas|beneficent|organizac(?:ao|oes) da sociedade civil|assistencia social|entidades? sem fins lucrativos|imunidade assistencial/.test(subject)) return roots[5];
  if (/inscricao estadual|cadastro (?:de|dos) contribuintes|cadastro estadual/.test(subject)) return roots[2];
  if (/\bicms\b|\/confaz\/|ricms/.test(subject)) return roots[1];
  return roots[0];
}

function precedent(fields, body) {
  if (fields.revogada === 'true' || /cancelad|revisad|desafetad|revogad/i.test(fields.situacao || '')) return [];
  const tipoNorm = normalize(fields.tipo || '');

  // Súmula Vinculante do STF (enunciado fica em ## Questão)
  if (tipoNorm === 'sumula vinculante') {
    const q = body.match(/^## Questão[^\S\n]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/im)?.[1]?.trim();
    return q ? [{ text: q, search: body.slice(0, 800), status: fields.situacao || 'Vigente', kind: 'precedent' }] : [];
  }

  // Súmula comum do STJ ou do STF
  if (tipoNorm === 'sumula') {
    const stjText = body.match(/^Enunciado[ \t]*\r?\n([\s\S]*?)(?=^[ \t]*(?:Órgão Julgador|Data da Decisão|Fonte|Referência Legislativa)\b|$(?![\s\S]))/im)?.[1]?.trim();
    if (stjText) return [{ text: stjText, search: body.slice(0, 750), kind: 'precedent' }];
    const stfText = body.match(/^SÚMULA\s+\d+[ \t]*\r?\n([\s\S]*?)(?=^[ \t]*(?:Data de Aprovação|Fonte|Referência)\b|$(?![\s\S]))/im)?.[1]?.trim();
    return stfText ? [{ text: stfText, search: body.slice(0, 750), status: 'Vigente', kind: 'precedent' }] : [];
  }

  // Tema de Repercussão Geral do STF (## Tese + ## Questão)
  if (tipoNorm.includes('repercussao geral')) {
    const tese = body.match(/^## Tese[^\S\n]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/im)?.[1]?.trim() || '';
    const questao = body.match(/^## Questão[^\S\n]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/im)?.[1]?.trim() || '';
    const situation = fields.situacao || '';
    if (!tese || /^n[aã]o informado$/i.test(tese) || /cancelad|revisad|desafetad|sem repercussao/i.test(situation)) return [];
    return [{ text: tese, search: `${questao} ${fields.titulo || ''}`, status: situation, kind: 'precedent' }];
  }

  // Tema Repetitivo do STJ
  return body.split(/^## Registro .+$/m).flatMap(record => {
    const section = key => record.match(new RegExp(`^### ${key}[^\\S\\n]*\\n([\\s\\S]*?)(?=^### |$(?![\\s\\S]))`, 'im'))?.[1]?.trim() || '';
    const thesis = section('teseFirmada');
    const situation = section('situacao') || fields.situacao || '';
    if (!thesis || /^(?:-|—|\.)$/.test(thesis) || /cancelad|revisad|desafetad|afetado|pendente/i.test(situation)) return [];
    return [{ text: thesis, search: section('questaoSubmetidaAJulgamento') + ' ' + section('Assuntos'), status: situation, kind: 'precedent' }];
  });
}

function documentEntries(path, text) {
  const [fields, body] = metadata(text);
  const isStj = /^Fontes-Leis\/jurisprudencia\/stj\//i.test(path);
  const isStf = /^Fontes-Leis\/jurisprudencia\/stf\//i.test(path);
  const isCourt = isStj || isStf;
  const ref = identify(path, fields, body);
  const partial = /retifica|\brepublica/.test(normalize(fields.versao_texto || ''));
  const status = fields.revogada === 'true' ? 'Revogada' : partial ? 'Publicação parcial' : fields.revogada === 'false' && /vigente|compilad/.test(normalize(fields.versao_texto || '')) ? 'Vigente' : fields.situacao || 'Vigência não informada';
  const title = fields.titulo || path.split('/').at(-1);
  const area = isStj ? 'stj' : isStf ? 'stf' : classify(path, fields, body, ref);
  const isConsultation = /solucao de consulta|consulta de contribuinte|orientacao tributaria/i.test(normalize(title));
  const articles = isCourt || isConsultation ? [] : splitArticles(body);
  const chunks = isCourt ? precedent(fields, body) : isConsultation ?
    [{ text: fields.ementa || body.trim(), kind: 'consultation' }] :
    articles.length ? articles.map(article => ({ ...article, kind: 'article' })) : partial ? [] :
    body.split(/\r?\n\s*\r?\n/).map(text => text.trim()).filter(text => text.length >= 40).map(text => ({ text, kind: 'bulletin' }));
  return { ...ref, title, area, status, source: fields.fonte || '', version: fields.versao_texto || '', number: isCourt ? fields.numero || '' : ref.number, chunks };
}

function open(base, write = false) {
  const db = new DatabaseSync(join(base, 'indice-legal.sqlite'), { readOnly: !write });
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
  if (write) db.exec(`
    PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT UNIQUE NOT NULL, signature TEXT NOT NULL,
      title TEXT NOT NULL, area TEXT NOT NULL, type TEXT NOT NULL, number TEXT NOT NULL,
      year TEXT NOT NULL, status TEXT NOT NULL, version TEXT NOT NULL, source TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sources_area ON sources(area, type, number, year);
    CREATE TABLE IF NOT EXISTS chunks (
      id INTEGER PRIMARY KEY, source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, article TEXT NOT NULL, article_key TEXT NOT NULL, status TEXT NOT NULL, text TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS chunks_source ON chunks(source_id, article_key);
    CREATE VIRTUAL TABLE IF NOT EXISTS search_text USING fts5(body, title, content='', contentless_delete=1, tokenize='unicode61 remove_diacritics 2');
    CREATE TRIGGER IF NOT EXISTS delete_search_row AFTER DELETE ON chunks BEGIN DELETE FROM search_text WHERE rowid=old.id; END;
  `);
  return db;
}

async function* walk(base, folder) {
  let entries;
  try { entries = await readdir(join(base, folder), { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || /^(?:_?leia-me|readme|licen[cs]e?|_regras-para-ia)[.-]/i.test(entry.name)) continue;
    const path = folder + '/' + entry.name;
    if (/^Fontes-Leis\/jurisprudencia\/(?!(?:stj|stf)(?:\/|$))/i.test(path)) continue;
    if (entry.isDirectory()) yield* walk(base, path);
    else if (entry.isFile() && extensions.has(extname(entry.name).toLowerCase())) yield path;
  }
}

export async function indexLibrary(base, folders = ['Fontes-Leis', ...roots], onProgress = () => {}) {
  await mkdir(base, { recursive: true });
  const db = open(base, true);
  const stats = { scanned: 0, updated: 0, removed: 0, errors: [] };
  try {
    const lookup = db.prepare('SELECT id, signature FROM sources WHERE path=?');
    const upsert = db.prepare(`INSERT INTO sources(path,signature,title,area,type,number,year,status,version,source)
      VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET signature=excluded.signature,title=excluded.title,
      area=excluded.area,type=excluded.type,number=excluded.number,year=excluded.year,status=excluded.status,
      version=excluded.version,source=excluded.source RETURNING id`);
    const removeChunks = db.prepare('DELETE FROM chunks WHERE source_id=?');
    const insertChunk = db.prepare('INSERT INTO chunks(source_id,kind,article,article_key,status,text) VALUES(?,?,?,?,?,?)');
    const insertSearch = db.prepare('INSERT INTO search_text(rowid,body,title) VALUES(?,?,?)');
    const remove = db.prepare('DELETE FROM sources WHERE path=? AND signature=?');
    for (const folder of folders) {
      const original = db.prepare('SELECT path,signature FROM sources WHERE path GLOB ?').all(folder + '/*');
      const seen = new Set();
      for await (const path of walk(base, folder)) {
        stats.scanned++;
        seen.add(path);
        if (stats.scanned % 2000 === 0) onProgress(stats.scanned);
        const absolute = join(base, path);
        try {
          const info = await stat(absolute);
          const signature = `2:${info.size}:${info.mtimeMs}`;
          if (lookup.get(path)?.signature === signature) continue;
          if (info.size > 64 * 1024 * 1024) throw new Error('Arquivo excede 64 MB.');
          const text = await extract(await readFile(absolute), extname(path).toLowerCase(), { maxPdfPages: 2500 });
          if (!text.trim()) throw new Error('Arquivo sem texto extraível.');
          const doc = documentEntries(path, text);
          const latest = await stat(absolute);
          if (latest.mtimeMs !== info.mtimeMs || latest.size !== info.size) throw new Error('Arquivo alterado durante a leitura. Reindexe novamente.');
          db.exec('BEGIN IMMEDIATE');
          try {
            const { id } = upsert.get(path, signature, doc.title, doc.area, doc.type, doc.number, doc.year, doc.status, doc.version, doc.source);
            removeChunks.run(id);
            for (const chunk of doc.chunks) {
              const result = insertChunk.run(id, chunk.kind, chunk.article || '', articleKey(chunk.article), chunk.status || doc.status, chunk.text);
              insertSearch.run(result.lastInsertRowid, tokens(chunk.text + ' ' + (chunk.search || '')).join(' '), tokens(doc.title).join(' '));
            }
            db.exec('COMMIT');
          } catch (error) { db.exec('ROLLBACK'); throw error; }
          stats.updated++;
        } catch (error) { stats.errors.push({ path, error: error.message }); }
      }
      for (const item of original) if (item.path.startsWith(folder + '/') && !seen.has(item.path)) stats.removed += remove.run(item.path, item.signature).changes;
    }
    return { ...stats, ...counts(db) };
  } finally { db.close(); }
}

function counts(db) {
  return {
    sources: db.prepare('SELECT count(*) AS total FROM sources').get().total,
    articles: db.prepare("SELECT count(*) AS total FROM chunks WHERE kind='article'").get().total,
    precedents: db.prepare("SELECT count(*) AS total FROM chunks WHERE kind='precedent'").get().total,
  };
}

function readIndex(base, callback, empty) {
  let db;
  try { db = open(base); }
  catch (error) { if (error.errcode === 14) return empty; throw error; }
  try { return callback(db); }
  finally { db.close(); }
}

export function indexStatus(base) {
  return readIndex(base, db => ({
    ...counts(db),
    importedByArea: Object.fromEntries(db.prepare("SELECT area, count(*) AS total FROM sources WHERE path GLOB 'Fontes-Leis/*' GROUP BY area").all().map(row => [row.area, row.total])),
  }), { sources: 0, articles: 0, precedents: 0, importedByArea: {} });
}

export const catalogPageSize = 30;

export function importedSources(base, area, search, page) {
  const terms = normalize(search).replace(/\blcp?\b/g, 'lei complementar').replace(/(\d)\.(?=\d)/g, '$1').match(/[a-z0-9]+/g) || [];
  return readIndex(base, db => {
    const parts = ["s.area = ? AND s.path GLOB 'Fontes-Leis/*'"];
    if (terms.length) {
      db.function('catalog_text', { deterministic: true }, value => normalize(value).replace(/(\d)\.(?=\d)/g, '$1'));
      for (const term of terms) parts.push("instr(catalog_text(s.title || ' ' || s.path || ' ' || s.number || ' ' || s.year), ?) > 0");
    }
    const filter = parts.join(' AND ');
    const total = db.prepare(`SELECT count(*) AS total FROM sources s WHERE ${filter}`).get(area, ...terms).total;
    const currentPage = Math.min(page, Math.max(1, Math.ceil(total / catalogPageSize)));
    const rows = db.prepare(`SELECT s.id, s.title, s.path, s.status,
        (SELECT count(*) FROM chunks c WHERE c.source_id = s.id) AS chunks
      FROM sources s WHERE ${filter} ORDER BY s.year DESC, s.title COLLATE NOCASE, s.id
      LIMIT ? OFFSET ?`).all(area, ...terms, catalogPageSize, (currentPage - 1) * catalogPageSize);
    return { rows, total, page: currentPage, pageSize: catalogPageSize };
  }, { rows: [], total: 0, page: 1, pageSize: catalogPageSize });
}

export function indexSource(base, id) {
  return readIndex(base, db => db.prepare('SELECT path, title FROM sources WHERE id=?').get(id), null);
}

export function searchIndex(base, area, question, query, article) {
  const ref = statuteReference(question);
  const precedentRef = normalize(question).match(/\b(sumula(?: vinculante)?|tema(?: repetitivo| de repercussao geral)?)\s*(?:n[º°o.]?\s*)?(\d+)/);
  const match = query.slice(0, 25).map(term => '"' + term + '"').join(' OR ');
  return readIndex(base, db => {
    const fields = 's.id AS sourceId, s.title AS file, s.path, s.type, s.number, s.year, s.version, s.source AS origin, c.kind, c.status, c.article, c.text';
    const source = 'FROM chunks c JOIN sources s ON s.id=c.source_id';

    const runAreaSearch = (targetArea, useRef) => {
      const clauses = ['s.area=?', "s.status != 'Revogada'"];
      const params = [targetArea];
      if (article) { clauses.push('c.article_key=?'); params.push(articleKey(article)); }
      if (useRef && ref) {
        clauses.push('s.type=? AND s.number=?');
        params.push(ref.type, ref.number);
        if (ref.year) { clauses.push('s.year=?'); params.push(ref.year); }
      }
      const filter = clauses.join(' AND ');
      const canMatch = match && !(article && useRef && ref);
      const select = (kind, statutesOnly = false) => canMatch ? db.prepare(`SELECT ${fields} ${source} JOIN search_text ON search_text.rowid=c.id
        WHERE ${filter} AND c.kind=? ${statutesOnly ? "AND s.type IN ('lei','lc','decreto','ec')" : ''} AND search_text MATCH ?
        ORDER BY bm25(search_text, 1.0, 2.0) LIMIT ?`).all(...params, kind, match, kind === 'article' ? 80 : 28) :
        article || (useRef && ref) ? db.prepare(`SELECT ${fields} ${source} WHERE ${filter} AND c.kind=? ORDER BY c.id LIMIT 90`).all(...params, kind) : [];
      return {
        legal: [...select('article'), ...(canMatch && !(useRef && ref) ? select('article', true) : []), ...select('bulletin')],
        consultations: article || precedentRef ? [] : select('consultation')
      };
    };

    let primary = runAreaSearch(area, true);
    // Se a lei/decreto citado não estiver indexado localmente (ex: Decreto Estadual MG) ou a pergunta citar múltiplas leis, amplia a busca na área inteira!
    if (ref && !article && primary.legal.length < 3) {
      const broader = runAreaSearch(area, false);
      const seenIds = new Set(primary.legal.map(x => `${x.sourceId}:${x.article}:${x.text.slice(0, 40)}`));
      for (const item of broader.legal) {
        const k = `${item.sourceId}:${item.article}:${item.text.slice(0, 40)}`;
        if (!seenIds.has(k)) primary.legal.push(item);
      }
      if (!primary.consultations.length) primary.consultations = broader.consultations;
    }
    // Se a pasta 03_cadastro_contribuintes tiver poucos resultados locais, complementa com 02_icms_mg e 01_nacional_simples
    if (area === '03_cadastro_contribuintes' && primary.legal.length < 3 && !article) {
      for (const fallbackArea of ['02_icms_mg', '01_nacional_simples']) {
        const extra = runAreaSearch(fallbackArea, false);
        primary.legal.push(...extra.legal.slice(0, 15));
        primary.consultations.push(...extra.consultations.slice(0, 6));
      }
    }

    const stj = precedentRef ? db.prepare(`SELECT ${fields} ${source} WHERE s.area IN ('stj','stf') AND c.kind='precedent' AND s.number=? AND s.title LIKE ? LIMIT 10`)
      .all(precedentRef[2], precedentRef[1].startsWith('sumula vinculante') ? 'Súmula vinculante%' : precedentRef[1].startsWith('sumula') ? 'Súmula%' : 'Tema%') :
      match ? db.prepare(`SELECT ${fields} ${source} JOIN search_text ON search_text.rowid=c.id WHERE s.area IN ('stj','stf') AND c.kind='precedent' AND search_text MATCH ? ORDER BY bm25(search_text) LIMIT 40`).all(match) : [];

    return { legal: primary.legal, stj, consultations: primary.consultations, ref, explicitPrecedent: Boolean(precedentRef) };
  }, { legal: [], stj: [], consultations: [], ref, explicitPrecedent: Boolean(precedentRef) });
}
