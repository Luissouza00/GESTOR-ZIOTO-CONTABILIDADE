import { areas, contractsFolder, legislativeAreas } from './areas.js';
import { icon } from './icons.js';
import { contractTypes, contractFields, generateContract } from './contracts.js';

const $ = selector => document.querySelector(selector);
const areaById = id => areas.find(area => area.id === id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const historyText = value => String(value || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const dateKey = date => dayFormat.format(date);
const formatDate = value => value ? dateFormat.format(new Date(`${value.slice(0, 10)}T12:00:00`)) : '—';
const dateTime = value => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const sizeLabel = bytes => bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
const isLegislative = id => legislativeAreas.some(area => area.id === id);
const isAreaConversation = item => isLegislative(item.area) && item.turns.every(turn => turn.area === item.area);
const external = (url, label) => /^https:\/\//i.test(url || '') ? `<a class="source-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${label} ${icon('arrow', 14)}</a>` : '';
const evidenceLink = entry => entry.url ? external(entry.url, 'Abrir fonte oficial') : entry.sourceId ? `<a class="source-link" href="./api/sources/${Number(entry.sourceId)}">Baixar documento local</a>` : entry.area ? `<a class="source-link" href="./api/folders/${escape(entry.area)}/download?name=${encodeURIComponent(entry.file)}">Baixar documento local</a>` : '';

// =========================================================================
// PONTE DIRETA DE DADOS E SESSÃO COM O ZGESTOR (MESMA ORIGEM)
// =========================================================================
const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname.toLowerCase());
const ZGESTOR_DB_KEY = isLocalHost ? 'zgestor_db_homologacao_local_v1' : 'zgestor_db_v6';

function lerBancoZGestor() {
  try {
    const raw = localStorage.getItem(ZGESTOR_DB_KEY) || localStorage.getItem('zgestor_db_v6');
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { empresas: [], tarefas: [], cnds: [], alvaras: [], profiles: [], escritorio: {}, audit_logs: [] };
}

function salvarBancoZGestor(dbData) {
  localStorage.setItem(ZGESTOR_DB_KEY, JSON.stringify(dbData));
}

function obterSessaoZGestor(dbData) {
  try {
    const sessId = sessionStorage.getItem('zgestor_auth_session_uid_v2') ||
                   sessionStorage.getItem('zgestor_session_homologacao_local_v1') ||
                   sessionStorage.getItem('zgestor_current_user_id_v1');
    const profiles = Array.isArray(dbData?.profiles) ? dbData.profiles : [];
    if (sessId) {
      const found = profiles.find(p => p.id === sessId);
      if (found) return found;
    }
    return profiles.find(p => p.cargo === 'ADMIN') || profiles[0] || { nome: 'Luis Filipe', cargo: 'ADMIN', departamento: 'TODOS' };
  } catch {
    return { nome: 'Luis Filipe', cargo: 'ADMIN', departamento: 'TODOS' };
  }
}

let zgDb = lerBancoZGestor();
let zgUser = obterSessaoZGestor(zgDb);

if (zgUser && zgUser.cargo === 'CLIENTE') {
  window.location.replace('../');
}

const state = {
  page: 'hub',
  area: '',
  conversation: null,
  conversations: [],
  news: [],
  folders: {},
  folder: areas[0].id,
  files: [],
  sending: false,
  ready: false,
  loadingError: false,
  agentCompetencia: '10/2026',
  agentFilter: 'PENDENTES',
  agentLogs: [],
  selectedClientId: ''
};
state.admin = { authenticated: zgUser?.cargo === 'ADMIN', configured: true, canSetup: false };
let indexInfo = null;
let catalogResult = null;
let catalogSearch = '';
let catalogRequest = 0;
const curationAreas = [...areas, { id: 'stj', name: 'Jurisprudência do STJ', icon: 'file' }];
const contract = { type: 'contabilidade', name: '', template: '', values: {}, draft: '', edited: false, zgestorEmpId: '' };
let newsPending = false;
let newsReport = null;
let toastTimer;

let profile = {
  name: zgUser?.nome || 'Colaborador',
  logo: zgDb?.escritorio?.logo_data_url || ''
};
try {
  const savedProf = JSON.parse(localStorage.getItem('cerebro-profile') || 'null');
  if (savedProf && savedProf.logo) profile.logo = savedProf.logo;
} catch { /* default */ }

document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon, 18); });

async function api(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (zgUser?.cargo) headers.set('X-ZGestor-Role', zgUser.cargo);
  const cleanUrl = url.startsWith('/api/') ? '.' + url : url;
  const response = await fetch(cleanUrl, { ...options, headers });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Não foi possível concluir a operação local.'), { status: response.status });
  return data;
}

function showToast(message, error = false) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.toggle('error', error);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5200);
}

function popularSeletorEmpresasComposer() {
  const sel = $('#consult-empresa-select');
  if (!sel) return;
  zgDb = lerBancoZGestor();
  const empresas = [...(zgDb.empresas || [])]
    .filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING')
    .sort((a, b) => String(a.razao_social || a.nome_fantasia || '').localeCompare(String(b.razao_social || b.nome_fantasia || ''), 'pt-BR'));

  sel.innerHTML = `<option value="">Sem cliente específico (${empresas.length} na carteira)</option>` +
    empresas.map(e => {
      const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
      const label = `${cod ? cod + ' - ' : ''}${e.razao_social || e.nome_fantasia} (${e.regime_tributario || 'Simples'})`;
      return `<option value="${escape(e.id)}" ${state.selectedClientId === e.id ? 'selected' : ''}>${escape(label)}</option>`;
    }).join('');

  const badge = $('#zgestor-bridge-badge');
  if (badge) {
    badge.textContent = `${empresas.length} empresas sincronizadas`;
  }
}

function renderProfile() {
  zgDb = lerBancoZGestor();
  zgUser = obterSessaoZGestor(zgDb);
  profile.name = zgUser?.nome || profile.name;
  $('#profile-name').textContent = profile.name;
  const roleLabel = $('#profile-role-label');
  if (roleLabel) {
    roleLabel.textContent = zgUser?.cargo === 'ADMIN' ? 'Administrador Geral' : `Setor ${zgUser?.departamento || 'Interno'}`;
  }
  const words = profile.name.trim().split(/\s+/);
  $('#profile-initials').textContent = (words.length > 1 ? `${words[0][0]}${words.at(-1)[0]}` : words[0].slice(0, 2)).toUpperCase();
  const mark = $('.brand-mark');
  mark.replaceChildren();
  if (/^data:image\/(png|jpeg|webp);base64,/.test(profile.logo)) {
    const image = new Image();
    image.src = profile.logo;
    image.alt = 'Logo do escritório';
    mark.append(image);
  } else mark.innerHTML = icon('logo', 22);
}

function weekRange() {
  const end = new Date();
  const start = new Date(end.valueOf() - 6 * 86400000);
  return [dateKey(start), dateKey(end)];
}

function renderSidebar() {
  const query = historyText($('#history-search').value.trim());
  const items = [...state.conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter(item => {
    if (state.page === 'chat' && (!isAreaConversation(item) || item.area !== state.area)) return false;
    const searchable = [item.title, areaById(item.area)?.tag, ...item.turns.flatMap(turn => [turn.question, areaById(turn.area)?.tag])].join(' ');
    return historyText(searchable).includes(query);
  });
  const message = state.loadingError ? 'Histórico indisponível.' : !state.ready ? 'Carregando histórico…' : query ? 'Nenhuma consulta encontrada.' : 'Nenhuma consulta salva.';
  $('#history').innerHTML = items.length ? items.map(item => `<button class="history-item ${state.page === 'chat' && item.id === state.conversation ? 'selected' : ''}" data-conversation="${escape(item.id)}"><span class="history-tag">[${escape(areaById(item.area)?.tag || 'Geral')}]</span><span class="history-title">${escape(item.title)}</span></button>`).join('') : `<div class="history-empty">${icon('chat', 17)}<span>${message}</span></div>`;
  const [start, end] = weekRange();
  const count = state.news.filter(item => item.date >= start && item.date <= end).length;
  $('#week-count').textContent = count;
  $('#week-count').setAttribute('aria-label', `${count} notícias nos últimos sete dias`);
  if (indexInfo && $('#index-pill-count')) {
    $('#index-pill-count').textContent = `${indexInfo.articles.toLocaleString('pt-BR')} artigos indexados`;
  }
  document.querySelectorAll('[data-page]').forEach(button => {
    const active = button.dataset.page === state.page;
    button.classList.toggle('selected', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function suggestions() {
  const area = areaById(state.area);
  return area ? `<section class="suggestions" id="suggestions" aria-labelledby="suggestion-title"><h3 id="suggestion-title">${icon('spark', 16)} Perguntas sugeridas</h3><div>${area.prompts.map((prompt, index) => `<button data-prompt="${index}" type="button">${escape(prompt)} ${icon('arrow', 15)}</button>`).join('')}</div></section>` : '';
}

function hub() {
  zgDb = lerBancoZGestor();
  const qtdEmp = (zgDb.empresas || []).filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING').length;
  const qtdTarPend = (zgDb.tarefas || []).filter(t => t.competencia === state.agentCompetencia && !t.data_entrega).length;
  return `<section class="hero" aria-labelledby="welcome-title">
    <div class="hero-copy">
      <h1 id="welcome-title">Olá, ${escape(profile.name.split(' ')[0])}.</h1>
      <p>Consulte a legislação consolidada (${indexInfo ? indexInfo.articles.toLocaleString('pt-BR') + ' artigos e ' + indexInfo.precedents.toLocaleString('pt-BR') + ' precedentes STJ' : 'Base Legal RAG'}), gere contratos ou acione o Agente conectado ao ZGestor.</p>
    </div>
    <div class="hero-decoration" aria-hidden="true"><div class="orbit orbit-outer"></div><div class="orbit orbit-inner"></div><div class="hero-emblem">${icon('logo', 47)}</div><i class="orbit-dot first"></i><i class="orbit-dot second"></i><i class="orbit-dot third"></i><span class="hero-spark">${icon('spark', 19)}</span></div>
  </section>

  <section class="specialties" aria-labelledby="specialties-title">
    <div class="section-title"><h2 id="specialties-title">Áreas Tributárias, Contratos &amp; Operação Conectada</h2></div>
    <div class="specialty-grid">
      <button class="specialty-card featured" data-page="gestor_agent" style="background:linear-gradient(95deg,#eef2ff 0%,#ecfdf5 100%);border-color:#a5b4fc;">
        <span class="tile-icon" style="background:#312e81;color:#fbbf24;">${icon('spark', 21)}</span>
        <span class="card-copy">
          <span class="card-title">⚡ Agente Operacional Conectado ao Zioto Gestor (${qtdEmp} empresas • ${qtdTarPend} tarefas em aberto em ${escape(state.agentCompetencia)})</span>
          <span class="card-description">Analise empresas da carteira, identifique gargalos fiscais e crie, conclua ou marque obrigações p/ Retificar diretamente na base do ZGestor.</span>
        </span>
        <span class="card-arrow">${icon('arrow', 17)}</span>
      </button>
      ${areas.map((area, index) => `<button class="specialty-card ${index === 6 ? 'featured' : ''}" data-area="${area.id}"><span class="tile-icon tone-${index}">${icon(area.icon, 21)}</span><span class="card-copy"><span class="card-title">${escape(area.name)}</span><span class="card-description">${escape(area.description)}</span></span><span class="card-arrow">${icon('arrow', 17)}</span></button>`).join('')}
    </div>
  </section>`;
}

// =========================================================================
// CENTRAL DO AGENTE OPERACIONAL CONECTADO AO ZGESTOR
// Analisa a carteira e executa/cria/atualiza tarefas diretamente no ZGestor
// =========================================================================
function obterStatusSimplesTarefa(t) {
  if (!t) return 'NAO_INICIADA';
  if (t.data_entrega || t.status === 'ENTREGUE' || t.status === 'CONFERIDO') return 'ENTREGUE';
  if (t.status === 'PENDENTE') return 'PENDENTE';
  if (t.status === 'AGUARDANDO_DOCS' || t.status === 'COBRAR_DOCS') return 'AGUARDANDO_DOCS';
  if (t.status === 'EM_ANDAMENTO') return 'EM_ANDAMENTO';
  return 'NAO_INICIADA';
}

function gestorAgentView() {
  zgDb = lerBancoZGestor();
  const comp = state.agentCompetencia || '10/2026';
  const empresas = (zgDb.empresas || []).filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING');
  const empMap = new Map(empresas.map(e => [e.id, e]));
  const tarefasComp = (zgDb.tarefas || []).filter(t => t.competencia === comp);
  const hoje = dateKey(new Date());

  const entregues = tarefasComp.filter(t => obterStatusSimplesTarefa(t) === 'ENTREGUE');
  const pendentes = tarefasComp.filter(t => obterStatusSimplesTarefa(t) !== 'ENTREGUE');
  const atrasadas = pendentes.filter(t => t.prazo_entrega && t.prazo_entrega < hoje);
  const retificar = tarefasComp.filter(t => Boolean(t.precisa_retificar));
  const cndsVencidas = (zgDb.cnds || []).filter(c => c.situacao === 'POSITIVA_COM_PENDENCIA' || (c.data_vencimento && c.data_vencimento < hoje));

  let listaExibida = pendentes;
  if (state.agentFilter === 'ATRASADAS') listaExibida = atrasadas;
  else if (state.agentFilter === 'RETIFICAR') listaExibida = retificar;
  else if (state.agentFilter === 'ENTREGUES') listaExibida = entregues;

  const opcoesEmpresas = empresas
    .slice()
    .sort((a, b) => String(a.razao_social || a.nome_fantasia || '').localeCompare(String(b.razao_social || b.nome_fantasia || ''), 'pt-BR'))
    .map(e => {
      const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
      return `<option value="${escape(e.id)}">${escape((cod ? cod + ' — ' : '') + (e.razao_social || e.nome_fantasia))} (${escape(e.regime_tributario || 'Simples')})</option>`;
    }).join('');

  return `${backToAreas()}
    <div class="page-heading heading-with-action">
      <div>
        <span class="tile-icon" style="background:#312e81;color:#fbbf24;">${icon('spark')}</span>
        <h1>Agente Operacional Conectado ao ZGestor</h1>
        <p>Analise indicadores reais da carteira e crie ou execute tarefas diretamente no Sistema de Gestão.</p>
      </div>
      <div class="page-actions">
        <label style="display:inline-flex;align-items:center;gap:7px;font-size:.82rem;font-weight:700;">
          <span>Competência:</span>
          <input id="agent-comp-input" value="${escape(comp)}" maxlength="7" style="width:92px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;font-weight:700;" placeholder="MM/AAAA">
        </label>
        <button class="secondary-button" type="button" data-action="apply-agent-comp">Carregar</button>
      </div>
    </div>

    <div class="zg-agent-kpis">
      <div class="zg-kpi-card">
        <span>Empresas Ativas</span>
        <strong>${empresas.length}</strong>
        <small>Sincronizadas do ZGestor</small>
      </div>
      <div class="zg-kpi-card">
        <span>Tarefas em Aberto (${escape(comp)})</span>
        <strong style="color:#b45309;">${pendentes.length}</strong>
        <small>${entregues.length} já concluídas de ${tarefasComp.length}</small>
      </div>
      <div class="zg-kpi-card">
        <span>Vencidas / Em Atraso</span>
        <strong style="color:#dc2626;">${atrasadas.length}</strong>
        <small>Prazo anterior a ${formatDate(hoje)}</small>
      </div>
      <div class="zg-kpi-card">
        <span>Cards "🔄 Retificar"</span>
        <strong style="color:#d97706;">${retificar.length}</strong>
        <small>${cndsVencidas.length} CND(s) vencida(s)/pend.</small>
      </div>
    </div>

    <div class="zg-agent-grid">
      <!-- Painel Esquerdo: Diagnóstico & Execução Direta nas Tarefas -->
      <section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <h2>Fila Inteligente de Tarefas (${escape(comp)})</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'PENDENTES' ? 'warn' : ''}" data-agent-filter="PENDENTES">Em Aberto (${pendentes.length})</button>
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'ATRASADAS' ? 'warn' : ''}" data-agent-filter="ATRASADAS">Atrasadas (${atrasadas.length})</button>
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'RETIFICAR' ? 'warn' : ''}" data-agent-filter="RETIFICAR">🔄 Retificar (${retificar.length})</button>
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'ENTREGUES' ? 'warn' : ''}" data-agent-filter="ENTREGUES">Concluídas (${entregues.length})</button>
          </div>
        </div>

        ${tarefasComp.length === 0 ? `
          <div style="padding:20px;text-align:center;color:var(--muted);font-size:.86rem;">
            Nenhuma tarefa encontrada na competência ${escape(comp)}. Abra o Zioto Gestor para gerar a rotina mensal ou crie uma tarefa ao lado!
          </div>
        ` : listaExibida.length === 0 ? `
          <div style="padding:20px;text-align:center;color:var(--muted);font-size:.86rem;">
            Nenhum registro neste filtro para ${escape(comp)}.
          </div>
        ` : `
          <div class="zg-action-list">
            ${listaExibida.slice(0, 60).map(t => {
              const emp = empMap.get(t.empresa_id);
              const cod = emp ? String(emp.codigo_interno || '').replace(/^#+/, '').trim() : '';
              const nomeEmp = emp ? `${cod ? cod + ' — ' : ''}${emp.razao_social || emp.nome_fantasia}` : (t.empresa_nome || 'Empresa');
              return `
                <div class="zg-action-row">
                  <div>
                    <strong>${escape(nomeEmp)}</strong>
                    <small>${escape(t.titulo)} • Setor ${escape(t.departamento || 'FISCAL')} • Prazo: ${formatDate(t.prazo_entrega)}</small>
                    ${t.precisa_retificar ? `<span class="zg-task-pill">🔄 Retificar: ${escape(t.motivo_retificacao || 'Pendente')}</span>` : ''}
                  </div>
                  <div class="zg-mini-btns">
                    ${obterStatusSimplesTarefa(t) !== 'ENTREGUE' ? `
                      <button type="button" class="zg-mini-btn" data-zg-task="${escape(t.id)}" data-zg-op="NORMAL">✓ Normal</button>
                      <button type="button" class="zg-mini-btn" data-zg-task="${escape(t.id)}" data-zg-op="SEM_MOV">S/ Mov.</button>
                      <button type="button" class="zg-mini-btn warn" data-zg-task="${escape(t.id)}" data-zg-op="RETIFICAR_SM">S/ Mov + Retificar</button>
                    ` : t.precisa_retificar ? `
                      <button type="button" class="zg-mini-btn" data-zg-task="${escape(t.id)}" data-zg-op="BAIXAR_RETIFICAR">✓ Já Retificada</button>
                    ` : `<span style="font-size:.75rem;color:#10634e;font-weight:700;">✓ Entregue</span>`}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- Painel Direito: Comando para Criar Nova Tarefa / Solicitação Direto no ZGestor -->
      <div style="display:grid;gap:14px;">
        <section class="panel">
          <h2>+ Criar Tarefa / Providência no ZGestor</h2>
          <p style="font-size:.8rem;color:var(--muted);margin:4px 0 12px;">Exemplos: após uma consulta tributária, lance imediatamente a tarefa para o Fiscal, Contábil ou DP executar no ZGestor.</p>
          <form id="zg-create-task-form" class="news-form">
            <label>Empresa da Carteira *
              <select name="empresa_id" required>
                <option value="">Selecione a empresa...</option>
                ${opcoesEmpresas}
              </select>
            </label>
            <div class="form-columns">
              <label>Setor Destino *
                <select name="departamento">
                  <option value="FISCAL">Fiscal</option>
                  <option value="CONTABIL">Contábil</option>
                  <option value="PESSOAL">DP / Pessoal</option>
                  <option value="SOCIETARIO">Societário</option>
                </select>
              </label>
              <label>Prazo de Entrega *
                <input type="date" name="prazo_entrega" value="${dateKey(new Date(Date.now() + 5 * 86400000))}" required>
              </label>
            </div>
            <label>Título da Tarefa / Análise Tributária *
              <input name="titulo" required maxlength="180" placeholder="Ex: Revisar aproveitamento de crédito PIS/COFINS ou retificar DeSTDA">
            </label>
            <label>Orientação / Base Legal para o Colaborador
              <textarea name="descricao" rows="3" maxlength="1500" placeholder="Descreva a fundamentação ou providência prática..."></textarea>
            </label>
            <button class="primary-button" type="submit">${icon('plus', 17)} Lançar Tarefa Direto no ZGestor</button>
          </form>
        </section>

        ${state.agentLogs.length ? `
          <section class="panel" style="background:#f4faf6;border-color:#b2d7c5;">
            <h2 style="font-size:.95rem;">Últimas Ações Executadas pelo Cérebro no ZGestor</h2>
            <ul style="margin:8px 0 0;padding-left:18px;font-size:.8rem;color:#14532d;display:grid;gap:4px;">
              ${state.agentLogs.slice(0, 6).map(l => `<li>${escape(l)}</li>`).join('')}
            </ul>
          </section>
        ` : ''}
      </div>
    </div>`;
}

function answerDetails(title, glyph, entries, emptyText) {
  return `<details class="answer-detail"><summary>${icon(glyph, 17)} <span>${title}</span> ${icon('down', 16)}</summary>${entries.length ? entries.map(entry => `<div class="source-text"><strong>${escape(entry.file)}${entry.article ? ` · ${escape(entry.article)}` : ''}</strong>${entry.status ? `<small class="source-meta">${escape([entry.status, entry.version].filter(Boolean).join(' · '))}</small>` : ''}<p>${escape(entry.text)}</p>${evidenceLink(entry)}${entry.origin ? external(entry.origin, 'Origem do arquivo') : ''}</div>`).join('') : `<p>${emptyText}</p>`}</details>`;
}

function chatTurn(turn) {
  const attachments = (turn.attachments || []).map(file => `<span class="file-chip">${icon('clip', 14)} ${escape(file.name)}</span>`).join('');
  const clientCtx = turn.clientContext || turn.answer?.clientContext || '';
  return `<article class="turn">
    <div class="user-message">
      <span class="message-area">${escape(areaById(turn.area)?.tag || 'Todas as Pastas')}</span>
      ${clientCtx ? `<div style="font-size:.73rem;font-weight:700;color:#1e3a8a;margin-top:3px;">🏢 ${escape(clientCtx)}</div>` : ''}
      <p>${escape(turn.question)}</p>
      ${attachments ? `<div class="file-chips">${attachments}</div>` : ''}
    </div>
    <div class="assistant-message"><div class="answer-author"><span class="tile-icon tone-0">${icon('logo', 19)}</span><strong>Cérebro Tributário Zioto</strong></div>
      <div class="answer-body"><h3>Resposta Fundamentada</h3><p>${escape(turn.answer.text)}</p>
      ${turn.answer.objectiveSource ? evidenceLink(turn.answer.objectiveSource) : ''}
      ${turn.answer.sourceStatus === 'unavailable' ? '<small>As fontes oficiais externas ficaram indisponíveis nesta consulta (respondido pela base local de 37 mil artigos).</small>' : turn.answer.sourceStatus === 'partial' ? '<small>Algumas buscas externas oscilaram; base local consultada normalmente.</small>' : ''}
      ${turn.answer.unreadable ? '<small>Há documentos locais que não puderam ser lidos.</small>' : ''}
      ${(turn.attachments || []).some(file => /\.(png|jpe?g)$/i.test(file.name)) ? '<small>Imagens foram guardadas com a consulta. A busca usa anexos com texto extraível.</small>' : ''}
      ${answerDetails('Fundamentação Legal na Íntegra', 'book', turn.answer.legalBasis || [], 'Nenhum artigo vinculado a esta resposta.')}
      ${answerDetails('Soluções de Consulta e Jurisprudência Vinculada (COSIT / SEFAZ-MG / STJ)', 'file', turn.answer.formalConsultations || [], 'Nenhuma consulta formal ou jurisprudência vinculada a esta resposta.')}</div>
    </div></article>`;
}

function chat() {
  const conversation = state.conversations.find(item => item.id === state.conversation);
  const area = areaById(state.area);
  const turns = conversation?.turns.filter(turn => turn.area === state.area) || [];
  const history = state.conversations.filter(item => item.area === state.area && isAreaConversation(item)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return `${backToAreas()}<div class="page-heading heading-with-action"><div><span class="tile-icon tone-${areas.indexOf(area)}">${icon(area.icon)}</span><h1>${escape(area.name)}</h1><p>${escape(area.description)}</p></div>${conversation ? '<button class="secondary-button" data-action="new-area">+ Nova consulta nesta área</button>' : ''}</div>
    ${suggestions()}<section class="area-history"><h2>Histórico desta área</h2>${history.length ? `<div class="area-history-list">${history.map(item => `<button class="secondary-button" data-conversation="${escape(item.id)}" aria-pressed="${item.id === state.conversation}">${escape(item.title)}</button>`).join('')}</div>` : '<p>Nenhuma consulta salva nesta área.</p>'}</section>
    ${turns.length ? `<div class="turns" id="conversation-turns" aria-label="Mensagens da consulta">${turns.map(chatTurn).join('')}</div>` : ''}`;
}

function backToAreas() {
  return `<button class="text-button back-areas" data-action="new"><span aria-hidden="true">←</span> Voltar para Áreas do Cérebro</button>`;
}

function legacyChat() {
  const conversation = state.conversations.find(item => item.id === state.conversation);
  return `${backToAreas()}<div class="page-heading"><h1>${escape(conversation.title)}</h1><p>Consulta do histórico anterior</p></div><div class="turns">${conversation.turns.map(chatTurn).join('')}</div>`;
}

function newsCard(item) {
  return `<article class="news-card ${item.pinned ? 'pinned' : ''}"><div class="news-meta"><span class="scope-tag ${item.scope === 'Reforma' ? 'scope-reform' : item.scope === 'MG' ? 'scope-mg' : ''}">${escape(item.scope)}</span><time datetime="${escape(item.date)}">${formatDate(item.date)}</time><span>${escape(item.source || 'Aviso interno')}</span></div><h3>${escape(item.title)}</h3>${item.summary ? `<p>${escape(item.summary)}</p>` : ''}<div class="news-card-actions">${external(item.url, 'Ler no portal')}${state.admin.authenticated ? `<button class="text-button pin-button" type="button" data-pin="${escape(item.id)}" aria-pressed="${item.pinned}">${icon('pin', 16)} ${item.pinned ? 'Desafixar alerta' : 'Fixar Alerta Importante'}</button>` : ''}</div></article>`;
}

function empty(title, description, glyph) {
  return `<div class="empty-state"><span class="tile-icon tone-0">${icon(glyph)}</span><h3>${title}</h3><p>${description}</p></div>`;
}

function news() {
  const [start, today] = weekRange();
  const ordered = [...state.news].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const pinned = ordered.filter(item => item.pinned);
  const daily = ordered.filter(item => !item.pinned && item.date === today);
  const weekly = ordered.filter(item => !item.pinned && item.date >= start && item.date < today);
  const other = ordered.filter(item => !item.pinned && (item.date < start || item.date > today));
  const section = (title, glyph, items, titleEmpty, desc) => `<section class="news-section"><h2>${icon(glyph, 19)} ${title}</h2>${items.length ? `<div class="news-grid">${items.map(newsCard).join('')}</div>` : empty(titleEmpty, desc, glyph)}</section>`;
  return `<div class="page-heading heading-with-action"><div><span class="tile-icon tone-0">${icon('news')}</span><h1>Mural de Notícias Fiscais</h1><p>Atualizações automáticas da Receita Federal, SEFAZ/MG, CFC, Portal Contábeis e Reforma Tributária.</p></div><div class="page-actions">${state.admin.authenticated ? `<button class="secondary-button" data-action="register-news">${icon('plus', 18)} Cadastrar notícia</button>` : ''}<button class="primary-button" data-action="refresh-news" ${newsPending ? 'disabled' : ''}>Atualizar Agora</button></div></div>
  <p class="news-status" role="status">${newsPending ? 'Consultando portais oficiais (RFB, SEF/MG, CFC, Contábeis)…' : newsReport ? `Última consulta: ${dateTime(newsReport.checkedAt)}. ${newsReport.sources.filter(source => source.ok).length}/${newsReport.sources.length} fontes responderam.` : ''}</p>
  ${pinned.length ? section('Alertas Importantes', 'pin', pinned) : ''}
  ${section('Notícias do Dia', 'news', daily, 'Nenhuma notícia hoje', 'Publicações com a data de hoje aparecem aqui.')}
  ${section('Destaques da Semana', 'clock', weekly, 'Nenhum destaque nesta semana', 'Publicações dos seis dias anteriores aparecem aqui.')}
  ${other.length ? `<details class="news-archive"><summary>Demais notícias (${other.length})</summary><div class="news-grid">${other.map(newsCard).join('')}</div></details>` : ''}`;
}

function modelOptions(models) {
  return `<option value="">Modelo padrão deste tipo</option>${models.map(model => `<option value="${escape(model.name)}" ${model.name === contract.name ? 'selected' : ''}>${escape(model.name)}</option>`).join('')}`;
}

function contractView() {
  zgDb = lerBancoZGestor();
  const empresas = [...(zgDb.empresas || [])]
    .filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING')
    .sort((a, b) => String(a.razao_social || a.nome_fantasia || '').localeCompare(String(b.razao_social || b.nome_fantasia || ''), 'pt-BR'));

  const type = contractTypes[contract.type];
  const models = state.folders[contractsFolder] || [];
  const draft = contract.edited ? contract.draft : generateContract(type, contract.values, contract.template);
  return `${backToAreas()}<div class="page-heading"><span class="tile-icon tone-6">${icon('signature')}</span><h1>Contratos Integrados ao ZGestor</h1><p>Puxe automaticamente os dados cadastrais de qualquer cliente do ZGestor e exporte em Word (.docx) ou PDF.</p></div>
    <div class="contract-layout"><section class="panel contract-settings"><h2>Configuração &amp; Dados</h2>
    <div class="zg-client-banner">
      <label style="display:grid;gap:5px;font-weight:700;">
        <span>🏢 Preencher automaticamente com Empresa do ZGestor:</span>
        <select id="contract-zgestor-empresa" style="padding:7px 9px;border-radius:7px;border:1px solid #93c5fd;background:#fff;font-weight:650;">
          <option value="">— Escolher empresa da carteira (${empresas.length}) —</option>
          ${empresas.map(e => {
            const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
            return `<option value="${escape(e.id)}" ${contract.zgestorEmpId === e.id ? 'selected' : ''}>${escape((cod ? cod + ' - ' : '') + (e.razao_social || e.nome_fantasia))}</option>`;
          }).join('')}
        </select>
      </label>
    </div>
    <form id="contract-form" class="news-form"><label>Tipo de contrato<select id="contract-type">${Object.entries(contractTypes).map(([id, entry]) => `<option value="${id}" ${id === contract.type ? 'selected' : ''}>${escape(entry.name)}</option>`).join('')}</select></label>
    <label>Modelo base<select id="contract-model">${modelOptions(models)}</select></label>
    <small id="model-hint" ${models.length ? 'hidden' : ''}>Adicione modelos próprios (.docx/.txt/.md) na pasta Contratos em Base Legal &amp; Curadoria.</small>
    <div class="contract-fields">${contractFields(type).map(([key, label, multiline]) => `<label ${multiline ? 'class="wide"' : ''}>${escape(label)}${multiline ? `<textarea name="${key}" rows="2" maxlength="3000">${escape(contract.values[key])}</textarea>` : `<input name="${key}" value="${escape(contract.values[key])}" maxlength="600">`}</label>`).join('')}</div>
    <button class="primary-button" type="submit">${icon('signature', 18)} Gerar minuta</button></form></section>
    <section class="panel contract-preview"><h2>Minuta Gerada</h2><textarea id="contract-draft" aria-label="Minuta editável" maxlength="100000">${escape(draft)}</textarea>
    <div class="page-actions"><button class="secondary-button" data-action="copy-contract">Copiar Texto</button><button class="primary-button" data-action="word-contract">${icon('download', 16)} Exportar Word (.docx)</button><button class="secondary-button" data-action="print-contract">Imprimir / Salvar PDF</button></div></section></div>`;
}

function library() {
  if (!state.admin.authenticated) return adminGate();
  const active = curationAreas.find(area => area.id === state.folder);
  const files = state.folders[active.id] || [];
  return `<div class="page-heading heading-with-action"><div><span class="tile-icon tone-0">${icon('folder')}</span><h1>Base Legal &amp; Curadoria</h1><p>Gerencie documentos, modelos de contrato e consulte as 13.320 fontes legais indexadas.</p></div><div class="page-actions"><button class="secondary-button" data-action="refresh">${icon('folder', 17)} Atualizar pastas</button></div></div>
  <section class="panel index-summary"><h2>Índice legal ativo</h2><p>${indexInfo ? `${indexInfo.sources.toLocaleString('pt-BR')} fontes · ${indexInfo.articles.toLocaleString('pt-BR')} artigos · ${indexInfo.precedents.toLocaleString('pt-BR')} precedentes do STJ` : 'Carregando índice…'}</p></section>
  <div class="curation-layout"><nav class="folder-list panel" aria-label="Áreas do acervo"><h2>Áreas do acervo</h2>${curationAreas.map(area => {
    const count = (state.folders[area.id]?.length || 0) + (indexInfo?.importedByArea?.[area.id] || 0);
    return `<button data-folder="${area.id}" ${area.id === active.id ? 'aria-current="true"' : ''}>${icon(area.icon, 17)}<span>${escape(area.name)}</span><span class="folder-count">${count.toLocaleString('pt-BR')}</span></button>`;
  }).join('')}</nav>
  <section class="panel folder-panel" aria-labelledby="folder-title"><div class="folder-heading"><h2 id="folder-title">${escape(active.name)}</h2></div>
  ${active.id !== 'stj' ? `<div class="folder-heading"><h3>Documentos próprios do escritório nesta área</h3><code>./base_legislacao/${active.id}/</code></div>
  <form id="upload-form" class="upload-form"><label for="library-file">Adicionar documento</label><div><input id="library-file" name="file" type="file" accept=".pdf,.txt,.md,.docx" required><button class="primary-button" type="submit">${icon('upload', 17)} Enviar arquivo</button></div><small>PDF, TXT, MD ou DOCX · até 10 MB</small></form>
  ${files.length ? `<ul class="documents">${files.map(file => `<li>${icon('file', 19)}<span><strong>${escape(file.name)}</strong><small>${sizeLabel(file.size)} · ${dateTime(file.updatedAt)}</small></span><a class="icon-button" href="./api/folders/${active.id}/download?name=${escape(encodeURIComponent(file.name))}" title="Baixar arquivo" aria-label="Baixar ${escape(file.name)}">${icon('download', 18)}</a></li>`).join('')}</ul>` : '<p class="catalog-note">Nenhum documento extra adicionado diretamente à pasta.</p>'}` : ''}
  ${active.id !== contractsFolder ? importedCatalog() : ''}
  </section></div>
  <section class="panel news-form-panel" id="news-form-panel" aria-labelledby="news-form-heading"><h2 id="news-form-heading">Cadastrar alerta fiscal no mural</h2><form id="news-form" class="news-form"><label>Título<input name="title" maxlength="180" required></label><div class="form-columns"><label>Data<input name="date" type="date" value="${dateKey(new Date())}" required></label><label>Esfera<select name="scope"><option>Federal</option><option>MG</option><option>Reforma</option></select></label></div><label>Resumo prático para o escritório<textarea name="summary" rows="4" maxlength="2000" required></textarea></label><label class="checkbox-label"><input name="pinned" type="checkbox"> Fixar Alerta Importante</label><button class="primary-button" type="submit">${icon('plus', 18)} Cadastrar notícia</button></form></section>`;
}

function importedCatalog() {
  return `<section class="imported-catalog" aria-labelledby="imported-title"><h3 id="imported-title">Fontes-Leis vinculadas</h3>
    <form id="catalog-search" class="catalog-search"><input type="search" name="q" value="${escape(catalogSearch)}" aria-label="Buscar fonte vinculada" placeholder="Título ou número da norma (ex: LC 214, 123, RICMS)" maxlength="120"><button class="secondary-button" type="submit">Buscar</button></form>
    <div id="catalog-results">${catalogContents()}</div></section>`;
}

function catalogContents() {
  if (!catalogResult) return '<p class="catalog-note" role="status">Carregando fontes vinculadas…</p>';
  if (catalogResult.error) return `<p class="catalog-note" role="alert">${escape(catalogResult.error)}</p>`;
  const { total, rows, page, pageSize } = catalogResult;
  if (!total) return '<p class="catalog-note" role="status">Nenhuma fonte vinculada encontrada.</p>';
  const pages = Math.ceil(total / pageSize);
  return `<p class="catalog-note" role="status">${total.toLocaleString('pt-BR')} fontes vinculadas</p>
    <ul class="documents catalog-documents">${rows.map(file => {
      const detail = file.status === 'Revogada' ? 'fora da busca por vigência' : file.chunks ? `${file.chunks.toLocaleString('pt-BR')} trechos indexados` : 'sem trechos para citação';
      return `<li>${icon('file', 19)}<span><strong>${escape(file.title)}</strong><small>${escape(file.status)} · ${detail}</small><small>${escape(file.path)}</small></span><a class="icon-button" href="./api/sources/${file.id}" title="Baixar arquivo" aria-label="Baixar ${escape(file.title)}">${icon('download', 18)}</a></li>`;
    }).join('')}</ul>${pages > 1 ? `<div class="page-actions catalog-pagination"><button class="secondary-button" data-catalog-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Anterior</button><span>Página ${page} de ${pages}</span><button class="secondary-button" data-catalog-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Próxima</button></div>` : ''}`;
}

async function loadCatalog(page = 1) {
  const request = ++catalogRequest;
  const area = state.folder;
  if (area === contractsFolder || state.page !== 'library' || !state.admin.authenticated) return;
  const params = new URLSearchParams({ area, page, q: catalogSearch });
  const update = result => {
    if (request !== catalogRequest || state.folder !== area || state.page !== 'library' || !state.admin.authenticated) return;
    catalogResult = result;
    const container = $('#catalog-results');
    if (container) container.innerHTML = catalogContents();
  };
  update(null);
  try { update(await api('/api/admin/index/sources?' + params)); }
  catch (error) { update({ error: error.message }); }
}

function adminGate() {
  const { canSetup } = state.admin;
  return `<div class="page-heading"><span class="tile-icon tone-0">${icon('lock')}</span><h1>Base Legal &amp; Curadoria</h1><p>Acesso administrativo restrito a Administradores</p></div>
    <section class="panel admin-panel"><h2>${canSetup ? 'Criar senha administrativa' : 'Entrar na curadoria'}</h2><form id="admin-form" class="news-form">
    <label>Senha administrativa<input type="password" name="password" ${canSetup ? 'minlength="8"' : ''} maxlength="128" required></label>
    <p id="admin-error" class="admin-error" role="alert"></p>
    <button class="primary-button" type="submit">${canSetup ? 'Criar senha e entrar' : 'Entrar'}</button></form></section>`;
}

function render({ scroll = false } = {}) {
  $('#breadcrumb').textContent = {
    hub: 'Áreas & Nova Consulta',
    gestor_agent: 'Agente Operacional ZGestor',
    chat: areaById(state.area)?.name,
    contracts: 'Contratos Integrados',
    legacy: 'Histórico',
    news: 'Mural de Notícias Fiscais',
    library: 'Base Legal & Curadoria'
  }[state.page] || 'Cérebro Tributário';
  $('#composer').hidden = state.page !== 'chat';
  $('#active-area').textContent = areaById(state.area)?.name || '';
  popularSeletorEmpresasComposer();
  const renderView = { hub, gestor_agent: gestorAgentView, chat, contracts: contractView, legacy: legacyChat, news, library }[state.page] || hub;
  $('#view').className = `content view-${state.page}`;
  $('#view').innerHTML = renderView();
  renderSidebar();
  if (scroll) $('#main-scroll').scrollTop = 0;
}

function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  $('.sidebar-overlay').hidden = !open;
  $('.mobile-menu').setAttribute('aria-expanded', String(open));
  $('.mobile-menu').setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
}

function showPage(page) {
  state.page = page;
  setMenu(false);
  render({ scroll: true });
}

function renderFiles() {
  $('#pending-files').hidden = !state.files.length;
  $('#pending-files').innerHTML = state.files.map((file, index) => `<span class="file-chip">${icon('clip', 14)} ${escape(file.name)}<button type="button" data-remove-file="${index}" aria-label="Remover ${escape(file.name)}">${icon('close', 14)}</button></span>`).join('');
}

function clearDraft() {
  $('#question').value = '';
  state.files = [];
  renderFiles();
}

async function refresh() {
  try {
    const serverState = await api('/api/state');
    Object.assign(state, serverState, { ready: true, loadingError: false });
    if (zgUser?.cargo === 'ADMIN') state.admin.authenticated = true;
    if (serverState.indexSummary) indexInfo = serverState.indexSummary;
    else if (state.page === 'library' && state.admin.authenticated) indexInfo = await api('/api/admin/index');
    render();
    if (state.page === 'library') void loadCatalog();
    return true;
  } catch (error) {
    state.loadingError = true;
    renderSidebar();
    showToast(error.message, true);
    return false;
  }
}

function jsonOptions(method, data) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
}

async function refreshNews(force = false) {
  if (newsPending) return;
  newsPending = true;
  if (state.page === 'news') render();
  try {
    newsReport = await api('/api/news/refresh', jsonOptions('POST', { force }));
    state.news = newsReport.news;
  } catch (error) { showToast(error.message, true); }
  finally {
    newsPending = false;
    if (state.page === 'news') render();
    else renderSidebar();
  }
}

function showTurns() {
  $('#conversation-turns')?.lastElementChild?.scrollIntoView({ block: 'start' });
}

async function exportWord(text) {
  const opts = jsonOptions('POST', { text });
  if (zgUser?.cargo) opts.headers['X-ZGestor-Role'] = zgUser.cargo;
  const response = await fetch('./api/contracts/docx', opts);
  if (!response.ok) throw new Error((await response.json()).error);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'minuta-contrato-zioto.docx';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function refreshModels() {
  try {
    const models = await api('/api/folders/' + contractsFolder);
    const select = $('#contract-model');
    state.folders[contractsFolder] = models;
    if (select && !select.disabled) {
      select.innerHTML = modelOptions(models);
      $('#model-hint').hidden = models.length > 0;
    }
  } catch (error) { showToast(error.message, true); }
}

function executarAcaoRapidaZGestor(tarefaId, operacao) {
  const db = lerBancoZGestor();
  const tarefa = (db.tarefas || []).find(t => t.id === tarefaId);
  if (!tarefa) return showToast('Tarefa não encontrada na base do ZGestor.', true);

  const hoje = dateKey(new Date());
  const emp = (db.empresas || []).find(e => e.id === tarefa.empresa_id);
  const nomeEmp = emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa';

  if (operacao === 'NORMAL') {
    tarefa.status = 'ENTREGUE';
    tarefa.modalidade_entrega = 'COM_MOVIMENTO';
    tarefa.data_entrega = hoje;
    tarefa.responsavel_nome = profile.name;
    state.agentLogs.unshift(`✓ Concluída Normal: "${tarefa.titulo}" — ${nomeEmp}`);
  } else if (operacao === 'SEM_MOV') {
    tarefa.status = 'ENTREGUE';
    tarefa.modalidade_entrega = 'SEM_MOVIMENTO';
    tarefa.data_entrega = hoje;
    tarefa.responsavel_nome = profile.name;
    state.agentLogs.unshift(`✓ Concluída Sem Movimento: "${tarefa.titulo}" — ${nomeEmp}`);
  } else if (operacao === 'RETIFICAR_SM') {
    const obs = window.prompt('Observação para o card Retificar:', 'Transmitida sem movimento para não perder o prazo — retificar após apurar o imposto.');
    if (obs === null) return;
    tarefa.status = 'ENTREGUE';
    tarefa.modalidade_entrega = 'SEM_MOVIMENTO';
    tarefa.data_entrega = hoje;
    tarefa.precisa_retificar = true;
    tarefa.motivo_retificacao = obs.trim() || 'Retificar declaração posteriormente';
    tarefa.marcada_retificar_em = new Date().toISOString();
    tarefa.marcada_retificar_por = profile.name;
    tarefa.retificada = false;
    state.agentLogs.unshift(`🔄 Marcada Sem Mov. + Card Retificar: "${tarefa.titulo}" — ${nomeEmp}`);
  } else if (operacao === 'BAIXAR_RETIFICAR') {
    tarefa.historico_motivo_retificacao = tarefa.motivo_retificacao || '';
    tarefa.precisa_retificar = false;
    tarefa.retificada = true;
    tarefa.data_retificacao = hoje;
    state.agentLogs.unshift(`✓ Retificação concluída: "${tarefa.titulo}" — ${nomeEmp}`);
  }

  if (!Array.isArray(db.audit_logs)) db.audit_logs = [];
  db.audit_logs.unshift({
    id: 'log-cerebro-' + Date.now(),
    data_hora: new Date().toLocaleString('pt-BR'),
    usuario: `${profile.name} (via Zioto Cérebro)`,
    acao: 'AGENTE_CEREBRO_TAREFA',
    modulo: 'Tarefas',
    detalhes: state.agentLogs[0]
  });

  salvarBancoZGestor(db);
  render();
  showToast('Atualizado direto na base do Zioto Gestor!');
}

document.addEventListener('click', async event => {
  const jumpLink = event.target.closest('[data-action="jump-zgestor"]');
  if (jumpLink) {
    event.preventDefault();
    window.location.href = '../?sistema=zgestor';
    return;
  }

  const button = event.target.closest('button');
  if (!button) return;

  if (button.dataset.agentFilter) {
    state.agentFilter = button.dataset.agentFilter;
    render();
    return;
  }
  if (button.dataset.zgTask) {
    executarAcaoRapidaZGestor(button.dataset.zgTask, button.dataset.zgOp);
    return;
  }
  if (button.dataset.action === 'apply-agent-comp') {
    const val = $('#agent-comp-input')?.value.trim();
    if (/^\d{2}\/\d{4}$/.test(val)) {
      state.agentCompetencia = val;
      render();
    } else {
      showToast('Use o formato MM/AAAA (ex: 10/2026).', true);
    }
    return;
  }

  const { action, page, area, conversation, prompt, removeFile, folder, pin, catalogPage } = button.dataset;
  if (catalogPage) void loadCatalog(Number(catalogPage));
  if (page) {
    showPage(page);
    if (page === 'news') void refreshNews();
    if (page === 'library') void refresh();
  }
  if (area) {
    state.area = area;
    state.conversation = null;
    clearDraft();
    showPage(area === contractsFolder ? 'contracts' : 'chat');
    if (area === contractsFolder) void refreshModels();
    $('.back-areas')?.focus({ preventScroll: true });
  }
  if (conversation) {
    if (state.conversation !== conversation) clearDraft();
    state.conversation = conversation;
    const item = state.conversations.find(entry => entry.id === conversation);
    state.area = item.area;
    showPage(isAreaConversation(item) ? 'chat' : 'legacy');
    showTurns();
  }
  if (prompt !== undefined) {
    $('#question').value = areaById(state.area).prompts[Number(prompt)];
    $('#question').focus();
  }
  if (removeFile !== undefined) {
    state.files.splice(Number(removeFile), 1);
    renderFiles();
    $('.attach-button').focus();
  }
  if (folder) {
    state.folder = folder;
    catalogResult = null;
    catalogSearch = '';
    render();
    void loadCatalog();
    $(`[data-folder="${folder}"]`)?.focus();
  }
  if (pin) {
    const item = state.news.find(entry => entry.id === pin);
    button.disabled = true;
    try {
      Object.assign(item, await api(`/api/news/${pin}`, jsonOptions('PATCH', { pinned: !item.pinned })));
      render();
      showToast(item.pinned ? 'Alerta fixado no mural.' : 'Alerta desafixado.');
    } catch (error) {
      showToast(error.message, true);
    } finally { button.disabled = false; }
  }
  if (action === 'new') {
    state.conversation = null;
    state.area = '';
    clearDraft();
    showPage('hub');
  }
  if (action === 'new-area') {
    state.conversation = null;
    clearDraft();
    showPage('chat');
    $('#question').focus();
  }
  if (action === 'refresh-news') void refreshNews(true);
  if (['copy-contract', 'word-contract', 'print-contract'].includes(action)) {
    const text = $('#contract-draft').value;
    if (!text.trim()) return showToast('Preencha a minuta antes de continuar.', true);
    try {
      if (action === 'copy-contract') {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
        showToast('Minuta copiada.');
      } else if (action === 'word-contract') {
        button.disabled = true;
        await exportWord(text);
      } else {
        const paper = $('#print-contract');
        paper.textContent = text;
        window.print();
        paper.replaceChildren();
      }
    } catch (error) { showToast(error.message, true); }
    finally { button.disabled = false; }
  }
  if (action === 'toggle-menu') setMenu(!document.body.classList.contains('menu-open'));
  if (action === 'attach') $('#chat-file').click();
  if (action === 'profile') {
    $('#profile-form').reset();
    $('#name-input').value = profile.name;
    $('#profile-dialog').showModal();
  }
  if (action === 'close-profile') $('#profile-dialog').close();
  if (action === 'remove-logo') {
    profile = { ...profile, logo: '' };
    localStorage.setItem('cerebro-profile', JSON.stringify(profile));
    renderProfile();
    showToast('Logo removida.');
  }
  if (action === 'refresh' && await refresh()) showToast('Pastas atualizadas.');
  if (action === 'register-news') {
    showPage('library');
    $('#news-form-panel')?.scrollIntoView({ block: 'start' });
  }
});

$('#profile-form').addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(event.target);
  const name = data.get('name').trim();
  const file = data.get('logo');
  if (!name) return showToast('Informe o nome do colaborador.', true);
  const logo = file && file.size ? await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  }) : profile.logo;
  profile = { name, logo };
  localStorage.setItem('cerebro-profile', JSON.stringify(profile));
  renderProfile();
  if (state.page === 'hub') render();
  $('#profile-dialog').close();
});

$('#history-search').addEventListener('input', renderSidebar);

document.addEventListener('input', event => {
  const input = event.target;
  if (input.id === 'contract-draft') {
    contract.draft = input.value;
    contract.edited = true;
  } else if (input.closest('#contract-form') && input.name) {
    contract.values[input.name] = input.value;
    if (!contract.edited) $('#contract-draft').value = generateContract(contractTypes[contract.type], contract.values, contract.template);
  }
});

document.addEventListener('change', async event => {
  const select = event.target;
  if (select.id === 'consult-empresa-select') {
    state.selectedClientId = select.value;
    return;
  }
  if (select.id === 'contract-zgestor-empresa') {
    contract.zgestorEmpId = select.value;
    if (select.value) {
      const db = lerBancoZGestor();
      const emp = (db.empresas || []).find(e => e.id === select.value);
      const esc = db.escritorio || {};
      if (emp) {
        const endEmp = [emp.endereco || emp.logradouro, emp.numero, emp.bairro, emp.municipio_uf || `${emp.municipio || 'Mutum'}/${emp.uf || 'MG'}`].filter(Boolean).join(', ');
        const endEsc = [esc.logradouro || esc.endereco_escritorio, esc.numero, esc.bairro, esc.cidade_uf || `${esc.municipio || 'Mutum'}/${esc.uf || 'MG'}`].filter(Boolean).join(', ');
        contract.values.contratante = emp.razao_social || emp.nome_fantasia || '';
        contract.values.documento_contratante = emp.cnpj || '';
        contract.values.endereco_contratante = endEmp || 'Mutum/MG';
        contract.values.contratado = esc.razao_social || esc.nome_escritorio || 'ZIOTO CONTABILIDADE LTDA';
        contract.values.documento_contratado = esc.cnpj || esc.cnpj_escritorio || '';
        contract.values.endereco_contratado = endEsc;
        if (emp.valor_honorario_padrao) {
          contract.values.valor = `R$ ${Number(emp.valor_honorario_padrao).toFixed(2).replace('.', ',')} mensais (vencimento todo dia ${emp.dia_vencimento_honorario || 10})`;
        }
        contract.values.foro = emp.municipio_uf || 'Comarca de Mutum/MG';
        contract.values.local_data = `Mutum/MG, ${formatDate(dateKey(new Date()))}`;
        contract.edited = false;
        render();
        showToast(`Dados de "${emp.razao_social || emp.nome_fantasia}" preenchidos na minuta!`);
      }
    }
    return;
  }
  if (select.id === 'contract-type') {
    contract.type = select.value;
    render();
    $('#contract-type').focus();
  }
  if (select.id === 'contract-model') {
    const name = select.value;
    select.disabled = true;
    try {
      contract.template = name ? (await api('/api/contracts/model?name=' + encodeURIComponent(name))).text : '';
      contract.name = name;
      if (state.page === 'contracts' && !contract.edited) $('#contract-draft').value = generateContract(contractTypes[contract.type], contract.values, contract.template);
    } catch (error) {
      select.value = contract.name;
      showToast(error.message, true);
    } finally { select.disabled = false; }
  }
});

$('#chat-file').addEventListener('change', event => {
  const files = [...event.target.files];
  event.target.value = '';
  if (files.some(file => !/\.(pdf|xml|png|jpe?g)$/i.test(file.name) || !file.size || file.size > 10 * 1024 * 1024)) {
    return showToast('Escolha arquivos PDF, XML, PNG ou JPEG de até 10 MB.', true);
  }
  if (files.length + state.files.length > 4) return showToast('Envie até quatro anexos por pergunta.', true);
  state.files.push(...files);
  renderFiles();
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id === 'zg-create-task-form') {
    event.preventDefault();
    const fd = new FormData(form);
    const empresa_id = fd.get('empresa_id');
    const departamento = fd.get('departamento') || 'FISCAL';
    const prazo_entrega = fd.get('prazo_entrega');
    const titulo = String(fd.get('titulo') || '').trim();
    const descricao = String(fd.get('descricao') || '').trim();
    if (!empresa_id || !titulo) return showToast('Selecione a empresa e informe o título da tarefa.', true);

    const db = lerBancoZGestor();
    const emp = (db.empresas || []).find(e => e.id === empresa_id);
    if (!Array.isArray(db.tarefas)) db.tarefas = [];
    const novaTarefa = {
      id: 'tar-cerebro-' + Date.now(),
      empresa_id,
      competencia: state.agentCompetencia || '10/2026',
      departamento,
      tipo: 'AVULSA',
      titulo,
      descricao,
      solicitante: `Cérebro Tributário (${profile.name})`,
      prazo_entrega,
      data_entrega: null,
      modalidade_entrega: null,
      status: 'NAO_INICIADA',
      responsavel_nome: profile.name,
      protocolo_observacao: descricao ? `[Via Cérebro IA] ${descricao.slice(0, 140)}` : ''
    };
    db.tarefas.unshift(novaTarefa);
    if (!Array.isArray(db.audit_logs)) db.audit_logs = [];
    db.audit_logs.unshift({
      id: 'log-cerebro-' + Date.now(),
      data_hora: new Date().toLocaleString('pt-BR'),
      usuario: `${profile.name} (via Zioto Cérebro)`,
      acao: 'NOVA_TAREFA_CEREBRO',
      modulo: 'Tarefas',
      detalhes: `Criada tarefa "${titulo}" para ${emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa'} (${departamento}).`
    });
    salvarBancoZGestor(db);
    state.agentLogs.unshift(`+ Criada tarefa "${titulo}" p/ ${emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa'} (${departamento})`);
    form.reset();
    render();
    showToast('Tarefa criada com sucesso direto no Zioto Gestor!');
    return;
  }

  if (form.id === 'catalog-search') {
    event.preventDefault();
    catalogSearch = form.elements.q.value.trim();
    void loadCatalog();
    return;
  }
  if (form.id === 'admin-form') {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      const endpoint = state.admin.canSetup ? 'setup' : 'login';
      state.admin = await api('/api/admin/' + endpoint, jsonOptions('POST', { password: form.elements.password.value }));
      form.reset();
      await refresh();
    } catch (error) {
      form.querySelector('#admin-error').textContent = error.message;
    } finally { button.disabled = false; }
    return;
  }
  if (form.id === 'contract-form') {
    event.preventDefault();
    contract.edited = false;
    const draft = $('#contract-draft');
    draft.value = generateContract(contractTypes[contract.type], contract.values, contract.template);
    draft.focus({ preventScroll: true });
    return;
  }
  if (!['consult-form', 'upload-form', 'news-form'].includes(form.id)) return;
  event.preventDefault();
  const submit = form.querySelector('[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    if (form.id === 'consult-form') {
      if (state.sending) return;
      state.sending = true;
      $('#consult-status').textContent = 'Buscando nos 37.112 artigos locais e nas bases oficiais (Planalto, RFB, SEFAZ/MG)…';
      const data = new FormData();
      const submitted = { page: state.page, area: state.area, conversation: state.conversation, question: $('#question').value };
      data.set('question', submitted.question);
      data.set('area', submitted.area);
      if (submitted.conversation) data.set('conversationId', submitted.conversation);
      if (state.selectedClientId) {
        const db = lerBancoZGestor();
        const emp = (db.empresas || []).find(e => e.id === state.selectedClientId);
        if (emp) {
          data.set('clientContext', `${emp.razao_social || emp.nome_fantasia} • Doc: ${emp.cnpj || '—'} • Regime: ${emp.regime_tributario || 'Simples'} • IE: ${emp.inscricao_estadual || 'Isento'}`);
        }
      }
      state.files.forEach(file => data.append('files', file));
      const result = await api('/api/chat', { method: 'POST', body: data });
      state.conversations = [result, ...state.conversations.filter(item => item.id !== result.id)];
      state.conversation = result.id;
      clearDraft();
      showPage('chat');
      showTurns();
      $('#question').focus({ preventScroll: true });
    }
    if (form.id === 'upload-form') {
      const folder = state.folder;
      state.folders[folder] = await api(`/api/folders/${folder}`, { method: 'POST', body: new FormData(form) });
      if (state.page === 'library' && state.folder === folder) render();
      showToast('Arquivo adicionado à pasta local.');
    }
    if (form.id === 'news-form') {
      const data = Object.fromEntries(new FormData(form));
      data.pinned = data.pinned === 'on';
      state.news.unshift(await api('/api/news', jsonOptions('POST', data)));
      if (state.page === 'library') showPage('news');
      else render();
      showToast('Notícia cadastrada no mural.');
    }
  } catch (error) {
    showToast(error.message, true);
  } finally {
    submit.disabled = false;
    if (form.id === 'consult-form') {
      state.sending = false;
      $('#consult-status').textContent = '37.112 artigos indexados + Receita Federal + SEFAZ/MG + Carteira ZGestor';
    }
  }
});

renderProfile();
render();
refresh();
