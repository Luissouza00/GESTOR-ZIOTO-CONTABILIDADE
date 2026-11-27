import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, extname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveCerebroDataDir } from './lib/deps.mjs';
import { areas, contractsFolder, legislativeAreas } from './public/areas.js';
import { extract, makeDocx } from './lib/documents.mjs';
import { answerQuestion } from './lib/rag.mjs';
import { collectNews } from './lib/news.mjs';
import { importedSources, indexSource, indexStatus } from './lib/legal-index.mjs';
import { adminAccess } from './lib/admin.mjs';

const cerebroRoot = fileURLToPath(new URL('.', import.meta.url));
const base = resolveCerebroDataDir();
const attachmentDir = join(base, 'anexos_consultas');
const areaIds = new Set(areas.map(area => area.id));
const legislativeIds = new Set(legislativeAreas.map(area => area.id));
const libraryExtensions = new Set(['.pdf', '.txt', '.md', '.docx']);
const chatExtensions = new Set(['.pdf', '.xml', '.png', '.jpg', '.jpeg']);
const maxFile = 10 * 1024 * 1024;

mkdirSync(base, { recursive: true });
for (const area of areas) mkdirSync(join(base, area.id), { recursive: true });
for (const store of ['noticias', 'conversas']) {
  if (!existsSync(join(base, `${store}.json`))) {
    writeFileSync(join(base, `${store}.json`), '[]\n');
  }
}
const legacyModels = '07_modelos_contratos_declaracoes';
if (existsSync(join(base, legacyModels))) {
  for (const file of library(legacyModels)) {
    const target = join(base, contractsFolder, file.name);
    if (!existsSync(target)) copyFileSync(join(base, legacyModels, file.name), target);
  }
}

const admin = adminAccess(base);

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/areas.js', ['areas.js', 'text/javascript; charset=utf-8']],
  ['/icons.js', ['icons.js', 'text/javascript; charset=utf-8']],
  ['/contracts.js', ['contracts.js', 'text/javascript; charset=utf-8']],
]);

function read(store) {
  return JSON.parse(readFileSync(join(base, `${store}.json`), 'utf8'));
}

function save(store, data) {
  const temporary = join(base, `.${store}-${randomUUID()}.tmp`);
  writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
  try {
    renameSync(temporary, join(base, `${store}.json`));
  } catch (error) {
    unlinkSync(temporary);
    throw error;
  }
}

function requireInput(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

function field(value, max, label) {
  const input = typeof value === 'string' ? value.trim() : '';
  requireInput(input.length > 0 && input.length <= max, `${label} deve ter entre 1 e ${max} caracteres.`);
  return input;
}

async function requestBody(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) {
      request.resume();
      requireInput(false, 'O envio excede o limite permitido.', 413);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function form(request, fileCount = 1) {
  const contentType = request.headers['content-type'] || '';
  requireInput(contentType.startsWith('multipart/form-data;'), 'Formato de envio inválido.');
  const body = await requestBody(request, fileCount * maxFile + 128 * 1024);
  try {
    return await new Response(body, { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    requireInput(false, 'Não foi possível ler os arquivos enviados.');
  }
}

async function jsonBody(request, limit = 32 * 1024) {
  const body = await requestBody(request, limit);
  try {
    const data = JSON.parse(body.toString('utf8'));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* Same validation message */ }
  requireInput(false, 'Dados inválidos.');
}

async function fileData(file, allowed) {
  requireInput(file instanceof File && file.size > 0, 'Escolha um arquivo com conteúdo.');
  const name = file.name.trim();
  const extension = extname(name).toLowerCase();
  requireInput(allowed.has(extension), 'Tipo de arquivo não permitido.');
  requireInput(name.length <= 180 && !/[<>:"/\\|?*\x00-\x1F]/.test(name) && !/^\.|^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])\s*\./i.test(name), 'Nome de arquivo inválido.');
  requireInput(file.size <= maxFile, 'O tamanho máximo por arquivo é 10 MB.', 413);
  return { name, extension, size: file.size, bytes: Buffer.from(await file.arrayBuffer()) };
}

function library(area) {
  const folder = join(base, area);
  return readdirSync(folder, { withFileTypes: true })
    .filter(entry => entry.isFile() && libraryExtensions.has(extname(entry.name).toLowerCase()))
    .map(({ name }) => {
      const { size, mtime } = statSync(join(folder, name));
      return { name, size, updatedAt: mtime.toISOString() };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

function json(response, data, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

function isZGestorAdmin(request) {
  return request.headers['x-zgestor-role'] === 'ADMIN' || admin.authorized(request);
}

function adminStatusUnified(request) {
  if (request.headers['x-zgestor-role'] === 'ADMIN') {
    return { authenticated: true, configured: true, canSetup: false, ssoAdmin: true };
  }
  return admin.status(request);
}

function requireAdminUnified(request) {
  if (isZGestorAdmin(request)) return;
  admin.require(request);
}

async function addTurn(request, response) {
  const input = await form(request, 4);
  const area = input.get('area') || '';
  const conversationId = input.get('conversationId');
  const rawQuestion = field(input.get('question'), 5000, 'A pergunta');
  const clientContext = typeof input.get('clientContext') === 'string' ? input.get('clientContext').trim().slice(0, 800) : '';
  requireInput(legislativeIds.has(area), 'Selecione uma das seis áreas legislativas.');
  const files = input.getAll('files');
  requireInput(files.length <= 4, 'Envie até quatro anexos por pergunta.');
  const prepared = await Promise.all(files.map(file => fileData(file, chatExtensions)));
  const previous = read('conversas').find(item => item.id === conversationId);
  requireInput(!conversationId || previous, 'Conversa não encontrada.', 404);
  requireInput(!previous || (previous.area === area && previous.turns.every(turn => turn.area === area)), 'Esta conversa do histórico não pode ser continuada nesta área.');

  const answer = await answerQuestion({ base, area, question: rawQuestion, files: prepared });
  if (clientContext && answer && answer.text) {
    answer.clientContext = clientContext;
  }

  const conversations = read('conversas');
  const createdAt = new Date().toISOString();
  let conversation = conversations.find(item => item.id === conversationId);
  requireInput(!conversationId || conversation, 'Conversa não encontrada.', 404);
  if (!conversation) {
    conversation = { id: randomUUID(), title: rawQuestion.replace(/\s+/g, ' ').slice(0, 88), area, createdAt, turns: [] };
    conversations.unshift(conversation);
  }
  const written = [];
  try {
    if (prepared.length) mkdirSync(attachmentDir, { recursive: true });
    const attachments = prepared.map(file => {
      const storedName = `${randomUUID()}${file.extension}`;
      const path = join(attachmentDir, storedName);
      writeFileSync(path, file.bytes, { flag: 'wx' });
      written.push(path);
      return { name: file.name, size: file.size, storedName };
    });
    conversation.area = area;
    conversation.updatedAt = createdAt;
    conversation.turns.push({ id: randomUUID(), question: rawQuestion, clientContext, area, attachments, createdAt, answer });
    save('conversas', conversations);
  } catch (error) {
    for (const path of written) unlinkSync(path);
    throw error;
  }
  json(response, conversation, 201);
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

let collectionInProgress;
async function refreshNews(fresh) {
  if (collectionInProgress) return collectionInProgress;
  collectionInProgress = (async () => {
    const collected = await collectNews(fresh, read('noticias'));
    const records = new Map(read('noticias').map(item => [item.url || item.id, item]));
    for (const item of collected.items) {
      const previous = records.get(item.url);
      records.set(item.url, { ...item, pinned: previous?.pinned ?? false, createdAt: previous?.createdAt || item.createdAt, summary: item.summary || previous?.summary || '' });
    }
    const all = [...records.values()].sort((a, b) => b.date.localeCompare(a.date));
    const retained = all.filter(item => item.pinned || !item.url);
    const news = [...retained, ...all.filter(item => item.url && !item.pinned).slice(0, 500)];
    save('noticias', news);
    return { news, sources: collected.sources, checkedAt: new Date().toISOString() };
  })();
  try { return await collectionInProgress; }
  finally { collectionInProgress = undefined; }
}

export async function handleCerebroRequest(request, response) {
  try {
    const host = request.headers.host || 'localhost:3080';
    const fullUrl = new URL(request.url || '/cerebro/', `http://${host}`);

    if (fullUrl.pathname === '/cerebro') {
      response.writeHead(302, { Location: '/cerebro/' });
      response.end();
      return;
    }

    const pathname = fullUrl.pathname.replace(/^\/cerebro/, '') || '/';
    const method = request.method;

    if (method === 'GET' && assets.has(pathname)) {
      const [name, type] = assets.get(pathname);
      response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      return response.end(readFileSync(join(cerebroRoot, 'public', name)));
    }

    if (method === 'GET' && pathname === '/api/state') {
      const folders = isZGestorAdmin(request) ? areas : [areas.find(a => a.id === contractsFolder)].filter(Boolean);
      return json(response, {
        admin: adminStatusUnified(request),
        indexSummary: indexStatus(base),
        news: read('noticias'),
        conversations: read('conversas'),
        folders: Object.fromEntries(folders.map(area => [area.id, library(area.id)]))
      });
    }

    if (method === 'GET' && pathname === '/api/admin') return json(response, adminStatusUnified(request));
    if (method === 'POST' && ['/api/admin/setup', '/api/admin/login'].includes(pathname)) {
      const input = await jsonBody(request);
      admin.login(request, response, input.password, pathname.endsWith('/setup'));
      return json(response, { authenticated: true, configured: true, canSetup: false });
    }
    if (method === 'POST' && pathname === '/api/admin/logout') {
      admin.logout(request, response);
      return json(response, { authenticated: false, configured: admin.status(request).configured, canSetup: false });
    }
    if (method === 'GET' && pathname === '/api/admin/index') {
      requireAdminUnified(request);
      return json(response, indexStatus(base));
    }
    if (method === 'GET' && pathname === '/api/admin/index/sources') {
      requireAdminUnified(request);
      const params = fullUrl.searchParams;
      const area = params.get('area');
      const page = Number(params.get('page') ?? 1);
      requireInput(legislativeIds.has(area) || area === 'stj', 'Área inválida.');
      requireInput(Number.isSafeInteger(page) && page > 0, 'Página inválida.');
      return json(response, importedSources(base, area, (params.get('q') || '').trim().slice(0, 120), page));
    }

    const indexedSource = pathname.match(/^\/api\/sources\/([1-9]\d{0,12})$/);
    if (method === 'GET' && indexedSource) {
      const source = indexSource(base, Number(indexedSource[1]));
      requireInput(source, 'Fonte não encontrada.', 404);
      const candidate = join(base, source.path);
      requireInput(existsSync(candidate), 'Fonte não encontrada no disco.', 404);
      const file = realpathSync(candidate);
      const rel = relative(realpathSync(base), file);
      requireInput(rel && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel) && statSync(file).isFile(), 'Fonte inválida.', 404);
      const name = encodeURIComponent(basename(source.path)).replace(/['()]/g, character => '%' + character.charCodeAt(0).toString(16));
      response.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${name}` });
      return response.end(readFileSync(file));
    }

    if (method === 'POST' && pathname === '/api/chat') return await addTurn(request, response);
    if (method === 'POST' && pathname === '/api/news/refresh') {
      return json(response, await refreshNews((await jsonBody(request)).force === true));
    }
    if (method === 'GET' && pathname === '/api/contracts/model') {
      const name = fullUrl.searchParams.get('name');
      const model = library(contractsFolder).find(file => file.name === name);
      requireInput(model, 'Modelo não encontrado.', 404);
      requireInput(model.size <= maxFile, 'O modelo excede 10 MB.', 413);
      let content;
      try { content = await extract(readFileSync(join(base, contractsFolder, model.name)), extname(model.name).toLowerCase()); }
      catch { return json(response, { error: 'Não foi possível extrair o texto do modelo.' }, 422); }
      requireInput(content.trim(), 'O modelo não contém texto extraível.', 422);
      requireInput(content.length <= 100000, 'O modelo excede 100.000 caracteres.', 413);
      return json(response, { text: content.trim() });
    }
    if (method === 'POST' && pathname === '/api/contracts/docx') {
      const input = await jsonBody(request, 512 * 1024);
      const text = field(input.text, 100000, 'A minuta');
      response.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': 'attachment; filename="minuta-contrato-zioto.docx"',
        'Cache-Control': 'no-store'
      });
      return response.end(makeDocx(text));
    }

    const folderMatch = pathname.match(/^\/api\/folders\/([a-z0-9_]+)(\/download)?$/);
    if (folderMatch) {
      const [, area, download] = folderMatch;
      requireInput(areaIds.has(area), 'Pasta não encontrada.', 404);
      if (method === 'GET' && !download) {
        if (area !== contractsFolder) requireAdminUnified(request);
        return json(response, library(area));
      }
      if (method === 'POST' && !download) {
        requireAdminUnified(request);
        const file = await fileData((await form(request)).get('file'), libraryExtensions);
        try {
          writeFileSync(join(base, area, file.name), file.bytes, { flag: 'wx' });
        } catch (error) {
          if (error.code === 'EEXIST') return json(response, { error: 'Já existe um arquivo com esse nome nesta pasta.' }, 409);
          throw error;
        }
        return json(response, library(area), 201);
      }
      if (method === 'GET' && download) {
        const file = library(area).find(entry => entry.name === fullUrl.searchParams.get('name'));
        requireInput(file, 'Arquivo não encontrado.', 404);
        const bytes = readFileSync(join(base, area, file.name));
        response.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()]/g, character => `%${character.charCodeAt(0).toString(16)}`)}` });
        return response.end(bytes);
      }
    }

    if (method === 'POST' && pathname === '/api/news') {
      requireAdminUnified(request);
      const input = await jsonBody(request);
      requireInput(validDate(input.date), 'Informe uma data válida.');
      requireInput(['Federal', 'MG', 'Reforma'].includes(input.scope), 'Selecione uma esfera válida.');
      const item = { id: randomUUID(), title: field(input.title, 180, 'O título'), summary: field(input.summary, 2000, 'O resumo'), date: input.date, scope: input.scope, pinned: input.pinned === true, createdAt: new Date().toISOString() };
      const news = read('noticias');
      news.unshift(item);
      save('noticias', news);
      return json(response, item, 201);
    }

    const newsMatch = pathname.match(/^\/api\/news\/([a-f0-9-]+)$/);
    if (method === 'PATCH' && newsMatch) {
      requireAdminUnified(request);
      const input = await jsonBody(request);
      requireInput(typeof input.pinned === 'boolean', 'Informe se o alerta deve ser fixado.');
      const news = read('noticias');
      const item = news.find(entry => entry.id === newsMatch[1]);
      requireInput(item, 'Notícia não encontrada.', 404);
      item.pinned = input.pinned;
      save('noticias', news);
      return json(response, item);
    }

    json(response, { error: 'Rota do Cérebro Tributário não encontrada.' }, 404);
  } catch (error) {
    if (!error.status) console.error('[CerebroRouter]', error);
    if (!response.headersSent) {
      json(response, { error: error.status ? error.message : 'Não foi possível concluir a operação no Cérebro Tributário.' }, error.status || 500);
    } else {
      response.destroy();
    }
  }
}
