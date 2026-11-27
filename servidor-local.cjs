// =============================================================================
// ZGESTOR — Servidor Unificado de Homologação Local (Porta 3080)
// Serve o Hub Central + Sistema 01 (Zioto Gestor) + Sistema 02 (Zioto Cérebro IA)
// Modo Seguro Ativo: Supabase Oficial 100% Bloqueado/Intocado
// =============================================================================
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT_DIR = __dirname;
const BASE_PORT = Number(process.env.PORT) || 3080;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

const lastValidJsCache = new Map();

function lerJsBlindadoContraOneDrive(safePath, pathname) {
  const rawBuf = fs.readFileSync(safePath);
  const code = rawBuf.toString('utf8');
  try {
    new vm.Script(code, { filename: pathname });
    lastValidJsCache.set(safePath, rawBuf);
    return rawBuf;
  } catch (syntaxErr) {
    console.warn(`[ServidorLocal] Alerta: sincronizacao parcial detectada em ${pathname} (${syntaxErr.message}). Restaurando versao integra...`);
    if (lastValidJsCache.has(safePath)) {
      return lastValidJsCache.get(safePath);
    }
    try {
      const relGitPath = path.relative(ROOT_DIR, safePath).split(path.sep).join('/');
      const gitBuf = execFileSync('git', ['show', `HEAD:${relGitPath}`], { cwd: ROOT_DIR, maxBuffer: 15 * 1024 * 1024 });
      new vm.Script(gitBuf.toString('utf8'), { filename: pathname });
      lastValidJsCache.set(safePath, gitBuf);
      return gitBuf;
    } catch (_) {
      return rawBuf;
    }
  }
}

let cerebroHandlerPromise = null;
function obterCerebroHandler() {
  if (!cerebroHandlerPromise) {
    const routerPath = pathToFileURL(path.join(ROOT_DIR, 'cerebro', 'router.mjs')).href;
    cerebroHandlerPromise = import(routerPath).then(mod => mod.handleCerebroRequest);
  }
  return cerebroHandlerPromise;
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    let pathname = decodeURIComponent(parsedUrl.pathname);

    // Roteia todas as chamadas /cerebro e /cerebro/api/* para o motor do Cérebro Tributário
    if (pathname === '/cerebro' || pathname.startsWith('/cerebro/')) {
      const handleCerebro = await obterCerebroHandler();
      await handleCerebro(req, res);
      return;
    }

    if (pathname === '/' || pathname === '') pathname = '/index.html';

    const safePath = path.normalize(path.join(ROOT_DIR, pathname));
    if (!safePath.startsWith(ROOT_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Acesso negado.');
      return;
    }

    fs.stat(safePath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Arquivo não encontrado: ' + pathname);
        return;
      }

      const ext = path.extname(safePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });

      if (ext === '.js' && pathname.startsWith('/src/')) {
        res.end(lerJsBlindadoContraOneDrive(safePath, pathname));
        return;
      }

      fs.createReadStream(safePath).pipe(res);
    });
  } catch (e) {
    console.error('[ServidorLocal]', e);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Erro interno no servidor local: ' + e.message);
    }
  }
});

function iniciarNaPorta(porta) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && porta < BASE_PORT + 15) {
      iniciarNaPorta(porta + 1);
    } else {
      console.error('Falha ao iniciar servidor local:', err.message);
      process.exit(1);
    }
  });

  server.listen(porta, '127.0.0.1', () => {
    const url = `http://localhost:${porta}`;
    console.log('==============================================================');
    console.log('  ECOSSISTEMA ZIOTO - HOMOLOGACAO LOCAL (HUB + GESTOR + CEREBRO)');
    console.log(`  Hub Central:        ${url}`);
    console.log(`  Cérebro Tributário: ${url}/cerebro/`);
    console.log('  Modo Seguro Ativo:  Supabase Oficial 100% Bloqueado/Intocado');
    console.log('==============================================================');
  });
}

iniciarNaPorta(BASE_PORT);
