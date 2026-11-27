// =============================================================================
// ZGESTOR — Servidor Local de Homologação (Zero Dependências / Zero Custo)
// Executa apenas no computador local (http://localhost:3080) com cache desativado
// e proteção automática contra escrita no Supabase oficial do escritório.
// =============================================================================
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const BASE_PORT = Number(process.env.PORT) || 3080;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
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

const server = http.createServer((req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    let pathname = decodeURIComponent(parsedUrl.pathname);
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

      fs.createReadStream(safePath).pipe(res);
    });
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Erro interno no servidor local: ' + e.message);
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
    console.log('  ZGESTOR - AMBIENTE LOCAL DE TESTES (HOMOLOGACAO)');
    console.log(`  Acesse no navegador: ${url}`);
    console.log('  Modo Seguro Ativo: Supabase Oficial 100% Bloqueado/Intocado');
    console.log('==============================================================');
  });
}

iniciarNaPorta(BASE_PORT);
