import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const sessionTime = 8 * 60 * 60 * 1000;
const attemptTime = 5 * 60 * 1000;
const cookie = 'cerebro_admin';

function fail(message, status) {
  throw Object.assign(new Error(message), { status });
}

export function adminAccess(base) {
  const path = join(base, '.admin-credentials.json');
  const sessions = new Map();
  const attempts = new Map();
  let credentials;
  try { credentials = JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const sessionId = request => request.headers.cookie?.match(/(?:^|;\s*)cerebro_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
  const authorized = request => (sessions.get(sessionId(request)) || 0) > Date.now();
  const status = request => ({
    authenticated: authorized(request),
    configured: Boolean(credentials),
    canSetup: !credentials && request.socket.remoteAddress === '127.0.0.1',
  });
  function start(response) {
    const now = Date.now();
    for (const [key, until] of sessions) if (until <= now) sessions.delete(key);
    const id = randomBytes(32).toString('hex');
    sessions.set(id, now + sessionTime);
    response.setHeader('Set-Cookie', `${cookie}=${id}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${sessionTime / 1000}`);
  }
  function login(request, response, password, setup = false) {
    if (typeof password !== 'string' || password.length > 128 || !password.trim()) fail('Informe uma senha válida.', 400);
    if (setup) {
      if (!status(request).canSetup) fail('Configure a senha pelo navegador da máquina servidora.', 403);
      if (password.length < 8) fail('Use pelo menos oito caracteres.', 400);
      const salt = randomBytes(16).toString('hex');
      const value = { salt, hash: scryptSync(password, salt, 64).toString('hex') };
      try { writeFileSync(path, JSON.stringify(value), { mode: 0o600, flag: 'wx' }); }
      catch (error) { if (error.code === 'EEXIST') fail('Já existe uma senha configurada.', 409); throw error; }
      credentials = value;
    } else {
      if (!credentials) fail('Configure a senha primeiro na máquina servidora.', 403);
      const now = Date.now();
      for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
      const key = request.socket.remoteAddress;
      const attempt = attempts.get(key) || { count: 0, until: now + attemptTime };
      if (attempt.count >= 6) fail('Limite de tentativas atingido. Aguarde cinco minutos.', 429);
      const provided = scryptSync(password, credentials.salt, 64);
      if (!timingSafeEqual(provided, Buffer.from(credentials.hash, 'hex'))) {
        attempts.set(key, { ...attempt, count: attempt.count + 1 });
        fail('Senha administrativa incorreta.', 401);
      }
      attempts.delete(key);
    }
    start(response);
  }
  function logout(request, response) {
    sessions.delete(sessionId(request));
    response.setHeader('Set-Cookie', `${cookie}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0`);
  }
  return { authorized, status, login, logout, require: request => {
    if (!authorized(request)) fail('Entre com a senha administrativa para acessar a curadoria.', 401);
  } };
}
