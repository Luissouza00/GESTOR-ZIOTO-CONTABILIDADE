import { areas, contractsFolder, legislativeAreas } from './areas.js';
import { icon } from './icons.js';
import { contractTypes, contractFields, generateContract } from './contracts.js';

const $ = selector => document.querySelector(selector);
const areaById = id => areas.find(area => area.id === id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const historyText = value => String(value || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const brl = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = value => `${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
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
const FAV_STORAGE_KEY = 'zioto_cerebro_favoritos_v1';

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

function detectarCompetenciaInicial(dbData) {
  const tarefas = Array.isArray(dbData?.tarefas) ? dbData.tarefas : [];
  const comps = [...new Set(tarefas.map(t => t.competencia).filter(c => /^\d{2}\/\d{4}$/.test(c || '')))];
  if (comps.length) {
    comps.sort((a, b) => {
      const [ma, ya] = a.split('/').map(Number);
      const [mb, yb] = b.split('/').map(Number);
      return (yb * 12 + mb) - (ya * 12 + ma);
    });
    return comps[0];
  }
  return '10/2026';
}

function lerFavoritos() {
  try {
    return new Set(JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function salvarFavoritos(favSet) {
  localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify([...favSet]));
}

let zgDb = lerBancoZGestor();
let zgUser = obterSessaoZGestor(zgDb);
let favIds = lerFavoritos();

if (zgUser && zgUser.cargo === 'CLIENTE') {
  window.location.replace('../');
}

const state = {
  page: 'hub',
  area: '01_nacional_simples',
  conversation: null,
  conversations: [],
  news: [],
  folders: {},
  folder: areas[0].id,
  files: [],
  sending: false,
  ready: false,
  loadingError: false,
  favOnly: false,
  agentCompetencia: detectarCompetenciaInicial(zgDb),
  agentFilter: 'PENDENTES',
  agentDept: 'TODOS',
  agentSearch: '',
  agentPrefill: { empresa_id: '', departamento: 'FISCAL', titulo: '', descricao: '' },
  agentLogs: [],
  selectedClientId: '',
  homeArea: '01_nacional_simples',
  calcTab: 'simples',
  calcSimples: { anexo: 'III', rbt12: 360000, folha12: 105000, receitaMes: 35000, percSegregado: 0 },
  calcDifal: { valorOperacao: 10000, aliqInter: 12, aliqInternaMg: 18 },
  calcRetencao: { valorServico: 5000, aliqIrrf: 1.5, aplicarCsrf: true, aliqInss: 0, aliqIss: 0 }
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
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4800);
}

async function copiarTexto(texto, msgSucesso = 'Copiado para a área de transferência!') {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
    } else {
      const ta = document.createElement('textarea');
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(msgSucesso);
  } catch {
    showToast('Não foi possível copiar automaticamente.', true);
  }
}

function listarEmpresasAtivasOrdenadas() {
  zgDb = lerBancoZGestor();
  return [...(zgDb.empresas || [])]
    .filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING')
    .sort((a, b) => String(a.razao_social || a.nome_fantasia || '').localeCompare(String(b.razao_social || b.nome_fantasia || ''), 'pt-BR'));
}

function popularSeletoresComposer() {
  const areaSel = $('#composer-area-select');
  if (areaSel) {
    areaSel.innerHTML = legislativeAreas.map(a => `<option value="${escape(a.id)}" ${state.area === a.id ? 'selected' : ''}>${escape(a.name)}</option>`).join('');
  }

  const sel = $('#consult-empresa-select');
  const empresas = listarEmpresasAtivasOrdenadas();
  if (sel) {
    sel.innerHTML = `<option value="">Sem cliente específico (${empresas.length} na carteira)</option>` +
      empresas.map(e => {
        const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
        const label = `${cod ? cod + ' - ' : ''}${e.razao_social || e.nome_fantasia} (${e.regime_tributario || 'Simples'})`;
        return `<option value="${escape(e.id)}" ${state.selectedClientId === e.id ? 'selected' : ''}>${escape(label)}</option>`;
      }).join('');
  }

  const badge = $('#zgestor-bridge-badge');
  if (badge) {
    const pendentes = (zgDb.tarefas || []).filter(t => t.competencia === state.agentCompetencia && !t.data_entrega).length;
    badge.textContent = `${empresas.length} empresas • ${pendentes} pend. (${state.agentCompetencia})`;
  }
}

function renderProfile() {
  zgDb = lerBancoZGestor();
  zgUser = obterSessaoZGestor(zgDb);
  profile.name = zgUser?.nome || profile.name;
  $('#profile-name').textContent = profile.name;
  const roleLabel = $('#profile-role-label');
  if (roleLabel) {
    roleLabel.textContent = zgUser?.cargo === 'ADMIN' ? 'Administrador • Zioto' : `Setor ${zgUser?.departamento || 'Interno'}`;
  }
  const words = profile.name.trim().split(/\s+/);
  $('#profile-initials').textContent = (words.length > 1 ? `${words[0][0]}${words.at(-1)[0]}` : words[0].slice(0, 2)).toUpperCase();

  const mark = $('#brand-mark');
  if (mark) {
    mark.replaceChildren();
    const customLogo = /^data:image\/(png|jpeg|webp);base64,/.test(profile.logo) ? profile.logo : '../assets/logo-contabil.svg';
    const image = new Image();
    image.src = customLogo;
    image.alt = 'Zioto Contabilidade';
    image.onerror = () => { mark.innerHTML = icon('logo', 22); };
    mark.append(image);
  }
}

function weekRange() {
  const end = new Date();
  const start = new Date(end.valueOf() - 6 * 86400000);
  return [dateKey(start), dateKey(end)];
}

function renderSidebar() {
  const query = historyText($('#history-search').value.trim());
  const favBtn = $('#fav-filter-btn');
  if (favBtn) favBtn.classList.toggle('active', state.favOnly);

  const items = [...state.conversations]
    .sort((a, b) => {
      const fa = favIds.has(a.id) ? 1 : 0;
      const fb = favIds.has(b.id) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .filter(item => {
      if (state.favOnly && !favIds.has(item.id)) return false;
      if (state.page === 'chat' && (!isAreaConversation(item) || item.area !== state.area)) return false;
      const searchable = [item.title, areaById(item.area)?.tag, ...item.turns.flatMap(turn => [turn.question, areaById(turn.area)?.tag])].join(' ');
      return historyText(searchable).includes(query);
    });

  const message = state.loadingError ? 'Histórico indisponível.' : !state.ready ? 'Carregando histórico…' : state.favOnly ? 'Nenhuma consulta favoritada.' : query ? 'Nenhuma consulta encontrada.' : 'Nenhuma consulta salva.';

  $('#history').innerHTML = items.length
    ? items.map(item => {
        const isFav = favIds.has(item.id);
        const selected = state.page === 'chat' && item.id === state.conversation;
        return `
          <div class="history-item-row ${selected ? 'selected' : ''}">
            <button class="history-item" type="button" data-conversation="${escape(item.id)}">
              <span class="history-tag">${escape(areaById(item.area)?.tag || 'Geral')}</span>
              <span class="history-title">${escape(item.title)}</span>
            </button>
            <button class="history-star-btn ${isFav ? 'starred' : ''}" type="button" data-fav-conv="${escape(item.id)}" title="${isFav ? 'Remover dos favoritos' : 'Favoritar consulta'}">
              ${isFav ? '★' : '☆'}
            </button>
          </div>
        `;
      }).join('')
    : `<div class="history-empty">${icon('chat', 16)}<span>${message}</span></div>`;

  const [start, end] = weekRange();
  const count = state.news.filter(item => item.date >= start && item.date <= end).length;
  $('#week-count').textContent = count;
  $('#week-count').setAttribute('aria-label', `${count} notícias nos últimos sete dias`);
  if (indexInfo && $('#index-pill-count')) {
    $('#index-pill-count').textContent = `${indexInfo.articles.toLocaleString('pt-BR')} artigos • ${indexInfo.sources.toLocaleString('pt-BR')} normas`;
  }

  document.querySelectorAll('[data-page]').forEach(button => {
    const active = button.dataset.page === state.page;
    button.classList.toggle('selected', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.sidebar-module-btn[data-area]').forEach(button => {
    button.classList.toggle('selected', state.page === 'contracts' && button.dataset.area === contractsFolder);
  });
}

function suggestions() {
  const area = areaById(state.area);
  return area ? `<section class="suggestions" id="suggestions" aria-labelledby="suggestion-title"><h3 id="suggestion-title">${icon('spark', 16)} Perguntas rápidas sobre ${escape(area.tag)}</h3><div>${area.prompts.map((prompt, index) => `<button data-prompt="${index}" type="button">${escape(prompt)} ${icon('arrow', 14)}</button>`).join('')}</div></section>` : '';
}

// =========================================================================
// TELA INICIAL DO CÉREBRO (PADRÃO ZIOTO CONTABILIDADE)
// =========================================================================
const quickRoutinePrompts = [
  { area: '01_nacional_simples', label: 'Fator R (28%) no Simples Nacional', question: 'Quais atividades se sujeitam ao Fator R de 28% na LC 123/2006 e o que entra na folha de salários?' },
  { area: '02_icms_mg', label: 'Antecipação / DIFAL ICMS em MG', question: 'Quando é devida a antecipação de ICMS na entrada interestadual por empresa do Simples Nacional em Minas Gerais (RICMS/MG)?' },
  { area: '04_pis_cofins', label: 'Produtos Monofásicos PIS/COFINS', question: 'Como funciona a tributação concentrada (monofásica) de PIS e COFINS e a segregação para revendedores?' },
  { area: '01_nacional_simples', label: 'Retenção CSRF 4,65% e dispensa R$ 10', question: 'Quais serviços sofrem retenção de PIS, COFINS e CSLL (4,65%) e qual a regra de dispensa para valores até R$ 10,00?' },
  { area: '05_reforma_tributaria', label: 'Transição IBS e CBS (2026–2033)', question: 'Qual é o cronograma oficial de transição de IBS e CBS previsto na EC 132/2023 e na LC 214/2025?' }
];

function hub() {
  const empresas = listarEmpresasAtivasOrdenadas();
  const qtdTarPend = (zgDb.tarefas || []).filter(t => t.competencia === state.agentCompetencia && !t.data_entrega).length;
  const qtdRetificar = (zgDb.tarefas || []).filter(t => t.competencia === state.agentCompetencia && t.precisa_retificar).length;
  const primeiroNome = profile.name.trim().split(/\s+/)[0];

  return `
    <section class="hero" aria-labelledby="welcome-title">
      <div class="hero-copy">
        <span class="hero-eyebrow">${icon('shield', 13)} Inteligência Tributária • Zioto Contabilidade</span>
        <h1 id="welcome-title">Olá, ${escape(primeiroNome)}. O que vamos analisar hoje?</h1>
        <p>Pesquise diretamente na legislação federal e estadual de MG com fundamentação por artigo, simule impostos na hora ou execute tarefas na carteira do Zioto Gestor.</p>
        <div class="hero-metrics">
          <span class="hero-metric-chip">Normas indexadas: <strong>${indexInfo ? indexInfo.sources.toLocaleString('pt-BR') : '13.320'}</strong></span>
          <span class="hero-metric-chip">Artigos na base: <strong>${indexInfo ? indexInfo.articles.toLocaleString('pt-BR') : '37.112'}</strong></span>
          <span class="hero-metric-chip">Precedentes STJ: <strong>${indexInfo ? indexInfo.precedents.toLocaleString('pt-BR') : '1.728'}</strong></span>
          <span class="hero-metric-chip">Carteira ZGestor: <strong>${empresas.length} empresas</strong></span>
        </div>
      </div>
      <div class="hero-decoration" aria-hidden="true">
        <div class="orbit"></div>
        <div class="orbit orbit-inner"></div>
        <div class="hero-emblem">${icon('logo', 42)}</div>
      </div>
    </section>

    <!-- Barra de Consulta Rápida Universal (sem precisar entrar antes na pasta!) -->
    <section class="home-quick-ask" aria-label="Consulta Tributária Rápida">
      <div class="home-quick-ask-head">
        <strong>${icon('search', 16)} Consulta Tributária Direta</strong>
        <small>Escolha a área e (opcionalmente) vincule um cliente da carteira Zioto</small>
      </div>
      <form id="home-quick-form" class="home-quick-row">
        <select name="area" id="home-quick-area" aria-label="Área tributária">
          ${legislativeAreas.map(a => `<option value="${escape(a.id)}" ${state.homeArea === a.id ? 'selected' : ''}>${escape(a.name)}</option>`).join('')}
        </select>
        <select name="client" id="home-quick-client" aria-label="Empresa do ZGestor">
          <option value="">🏢 Sem cliente específico</option>
          ${empresas.map(e => {
            const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
            return `<option value="${escape(e.id)}" ${state.selectedClientId === e.id ? 'selected' : ''}>${escape((cod ? cod + ' - ' : '') + (e.razao_social || e.nome_fantasia))}</option>`;
          }).join('')}
        </select>
        <input name="question" id="home-quick-question" required maxlength="5000" placeholder="Digite sua pergunta (ex: substituição tributária MG, exclusão do Simples, crédito PIS/COFINS)...">
        <button class="primary-button" type="submit">${icon('spark', 15)} Consultar Base</button>
      </form>
      <div class="home-quick-prompts">
        ${quickRoutinePrompts.map((p, idx) => `<button type="button" class="quick-prompt-chip" data-quick-idx="${idx}">⚡ ${escape(p.label)}</button>`).join('')}
      </div>
    </section>

    <!-- Atalhos Operacionais do Escritório -->
    <section class="specialties" aria-labelledby="ops-title">
      <div class="home-action-strip">
        <button class="action-banner-card" type="button" data-page="gestor_agent">
          <span class="tile-icon" style="background:#012147;color:#fbbf24;">${icon('spark', 20)}</span>
          <span class="card-copy">
            <span class="card-title">Agente Conectado ao Zioto Gestor (${qtdTarPend} em aberto${qtdRetificar ? ` • ${qtdRetificar} p/ Retificar` : ''})</span>
            <span class="card-description">Audite obrigações atrasadas, CNDs com pendência e lance ou baixe tarefas direto na base de gestão.</span>
          </span>
          <span class="card-arrow">${icon('arrow', 17)}</span>
        </button>

        <button class="action-banner-card calc-banner" type="button" data-page="calculators">
          <span class="tile-icon" style="background:#fef3c7;color:#b45309;">${icon('calc', 20)}</span>
          <span class="card-copy">
            <span class="card-title">Calculadoras Fiscais Rápidas (Simples • DIFAL MG • Retenções)</span>
            <span class="card-description">Simule Fator R 28%, alíquota efetiva LC 123, ICMS "por dentro" MG e retenções na fonte c/ resumo p/ WhatsApp.</span>
          </span>
          <span class="card-arrow">${icon('arrow', 17)}</span>
        </button>
      </div>

      <div class="section-title">
        <h2 id="ops-title">Especialidades Legislativas &amp; Minutas Contratuais</h2>
      </div>
      <div class="specialty-grid">
        ${areas.map((area, index) => `
          <button class="specialty-card ${index === 6 ? 'featured' : ''}" type="button" data-area="${area.id}">
            <span class="tile-icon tone-${index}">${icon(area.icon, 20)}</span>
            <span class="card-copy">
              <span class="card-title">${escape(area.name)}</span>
              <span class="card-description">${escape(area.description)}</span>
            </span>
            <span class="card-arrow">${icon('arrow', 16)}</span>
          </button>
        `).join('')}
      </div>
    </section>
  `;
}

// =========================================================================
// CALCULADORAS & SIMULADORES FISCAIS DO DIA A DIA (SIMPLES, DIFAL MG, RETENÇÕES)
// =========================================================================
const TABELAS_SIMPLES = {
  I: [
    [180000, 0.04, 0],
    [360000, 0.073, 5940],
    [720000, 0.095, 13860],
    [1800000, 0.107, 22500],
    [3600000, 0.143, 87300],
    [4800000, 0.19, 378000]
  ],
  II: [
    [180000, 0.045, 0],
    [360000, 0.078, 5940],
    [720000, 0.10, 13860],
    [1800000, 0.112, 22500],
    [3600000, 0.147, 85500],
    [4800000, 0.30, 720000]
  ],
  III: [
    [180000, 0.06, 0],
    [360000, 0.112, 9360],
    [720000, 0.135, 17640],
    [1800000, 0.16, 35640],
    [3600000, 0.21, 125640],
    [4800000, 0.33, 648000]
  ],
  IV: [
    [180000, 0.045, 0],
    [360000, 0.09, 8100],
    [720000, 0.102, 12420],
    [1800000, 0.14, 39780],
    [3600000, 0.22, 183780],
    [4800000, 0.33, 828000]
  ],
  V: [
    [180000, 0.155, 0],
    [360000, 0.18, 4500],
    [720000, 0.195, 9900],
    [1800000, 0.205, 17100],
    [3600000, 0.23, 62100],
    [4800000, 0.305, 540000]
  ]
};

function calcularAliquotaSimples(anexo, rbt12) {
  const faixas = TABELAS_SIMPLES[anexo] || TABELAS_SIMPLES.III;
  const receitaBase = Math.max(0, Number(rbt12) || 0);
  if (receitaBase <= 180000) {
    return { faixa: 1, aliqNominal: faixas[0][1] * 100, deducao: 0, aliqEfetiva: faixas[0][1] * 100 };
  }
  const idx = faixas.findIndex(f => receitaBase <= f[0]);
  const escolhida = idx >= 0 ? faixas[idx] : faixas[faixas.length - 1];
  const faixaNum = idx >= 0 ? idx + 1 : 6;
  const efetiva = ((receitaBase * escolhida[1] - escolhida[2]) / receitaBase) * 100;
  return {
    faixa: faixaNum,
    aliqNominal: escolhida[1] * 100,
    deducao: escolhida[2],
    aliqEfetiva: Math.max(0, efetiva)
  };
}

function calculatorsView() {
  const s = state.calcSimples;
  const d = state.calcDifal;
  const r = state.calcRetencao;

  // Cálculo Simples + Fator R
  const fatorR = s.rbt12 > 0 ? (s.folha12 / s.rbt12) * 100 : (s.folha12 > 0 ? 100 : 0);
  const migraParaAnexoIII = s.anexo === 'V' && fatorR >= 28;
  const anexoAplicado = migraParaAnexoIII ? 'III' : s.anexo;
  const resSimples = calcularAliquotaSimples(anexoAplicado, s.rbt12);
  const resSemFatorR = s.anexo === 'V' ? calcularAliquotaSimples('V', s.rbt12) : null;
  const fatorReducaoSegreg = Math.max(0, Math.min(85, Number(s.percSegregado) || 0)) / 100;
  const baseTributavelCheia = s.receitaMes * (1 - fatorReducaoSegreg * 0.48); // estimativa conservadora quando há ST/Monofásico
  const dasEstimado = s.percSegregado > 0
    ? (baseTributavelCheia * (resSimples.aliqEfetiva / 100))
    : (s.receitaMes * (resSimples.aliqEfetiva / 100));
  const economiaFatorR = migraParaAnexoIII && resSemFatorR
    ? Math.max(0, (s.receitaMes * (resSemFatorR.aliqEfetiva / 100)) - (s.receitaMes * (resSimples.aliqEfetiva / 100)))
    : 0;

  // Cálculo DIFAL / Antecipação MG ("Por Dentro" Decreto 48.589/2023)
  const icmsOrigem = d.valorOperacao * (d.aliqInter / 100);
  const valorSemIcmsOrigem = d.valorOperacao - icmsOrigem;
  const divisorMg = 1 - (d.aliqInternaMg / 100);
  const basePorDentroMg = divisorMg > 0 ? valorSemIcmsOrigem / divisorMg : d.valorOperacao;
  const icmsInternoMg = basePorDentroMg * (d.aliqInternaMg / 100);
  const difalMg = Math.max(0, icmsInternoMg - icmsOrigem);
  const cargaEfetivaMg = d.valorOperacao > 0 ? (difalMg / d.valorOperacao) * 100 : 0;

  // Cálculo Retenções na Fonte em Serviços
  const irrfBruto = r.valorServico * (r.aliqIrrf / 100);
  const irrfRetido = irrfBruto > 10 ? irrfBruto : 0;
  const csrfBruto = r.aplicarCsrf ? r.valorServico * 0.0465 : 0;
  const csrfRetido = csrfBruto > 10 ? csrfBruto : 0;
  const inssRetido = r.valorServico * ((Number(r.aliqInss) || 0) / 100);
  const issRetido = r.valorServico * ((Number(r.aliqIss) || 0) / 100);
  const totalRetido = irrfRetido + csrfRetido + inssRetido + issRetido;
  const valorLiquidoNfse = Math.max(0, r.valorServico - totalRetido);

  return `
    ${backToAreas()}
    <div class="page-heading heading-with-action">
      <div>
        <span class="tile-icon tone-4">${icon('calc')}</span>
        <h1>Calculadoras &amp; Simuladores Fiscais</h1>
        <p>Simulações instantâneas para atendimento consultivo ao cliente, já com memória pronta para enviar no WhatsApp.</p>
      </div>
    </div>

    <div class="calc-tabs">
      <button type="button" class="calc-tab-btn ${state.calcTab === 'simples' ? 'active' : ''}" data-calc-tab="simples">📊 Simples Nacional &amp; Fator R (LC 123)</button>
      <button type="button" class="calc-tab-btn ${state.calcTab === 'difal' ? 'active' : ''}" data-calc-tab="difal">🚚 Antecipação / DIFAL ICMS-MG (Por Dentro)</button>
      <button type="button" class="calc-tab-btn ${state.calcTab === 'retencoes' ? 'active' : ''}" data-calc-tab="retencoes">🧾 Retenções NFS-e (IRRF • CSRF 4,65% • INSS • ISS)</button>
    </div>

    ${state.calcTab === 'simples' ? `
      <div class="calc-grid">
        <section class="panel">
          <h2>Parâmetros do Simples Nacional</h2>
          <form id="calc-simples-form" class="news-form">
            <label>Anexo da Atividade (LC 123/2006)
              <select name="anexo">
                <option value="I" ${s.anexo === 'I' ? 'selected' : ''}>Anexo I — Comércio</option>
                <option value="II" ${s.anexo === 'II' ? 'selected' : ''}>Anexo II — Indústria</option>
                <option value="III" ${s.anexo === 'III' ? 'selected' : ''}>Anexo III — Serviços Gerais / Locação / Contabilidade</option>
                <option value="IV" ${s.anexo === 'IV' ? 'selected' : ''}>Anexo IV — Construção Civil / Vigilância / Advocacia</option>
                <option value="V" ${s.anexo === 'V' ? 'selected' : ''}>Anexo V — Serviços Intelectuais (Sujeito ao Fator R ≥ 28%)</option>
              </select>
            </label>
            <div class="form-columns">
              <label>RBT12 — Receita Bruta 12 meses (R$)
                <input type="number" step="0.01" min="0" name="rbt12" value="${s.rbt12}">
              </label>
              <label>Folha de Salários + Pró-Labore 12m (R$)
                <input type="number" step="0.01" min="0" name="folha12" value="${s.folha12}">
              </label>
            </div>
            <div class="form-columns">
              <label>Faturamento do Mês Atual (R$)
                <input type="number" step="0.01" min="0" name="receitaMes" value="${s.receitaMes}">
              </label>
              <label>% Receita c/ ST ou Monofásico (opcional)
                <input type="number" step="1" min="0" max="100" name="percSegregado" value="${s.percSegregado}">
              </label>
            </div>
          </form>
        </section>

        <section class="calc-result-box">
          <h3>Resultado Estimado — Anexo ${anexoAplicado} (${resSimples.faixa}ª Faixa)</h3>
          <div class="calc-highlight">${brl(dasEstimado)} <span style="font-size:.85rem;font-weight:600;color:#cbd5e1;">DAS estimado no mês</span></div>
          <div class="calc-breakdown">
            <div><span>Alíquota Efetiva Aplicada:</span><strong>${pct(resSimples.aliqEfetiva)}</strong></div>
            <div><span>Alíquota Nominal / Parcela a Deduzir:</span><strong>${pct(resSimples.aliqNominal)} / ${brl(resSimples.deducao)}</strong></div>
            <div><span>Fator R apurado (Folha ÷ RBT12):</span><strong style="color:${fatorR >= 28 ? '#6ee7b7' : '#fcd34d'};">${pct(fatorR)} ${s.anexo === 'V' ? (migraParaAnexoIII ? '✓ Enquadra no Anexo III!' : '⚠ Permanece no Anexo V (< 28%)') : ''}</strong></div>
            ${economiaFatorR > 0 ? `<div><span>Economia gerada pelo Fator R neste mês:</span><strong style="color:#6ee7b7;">${brl(economiaFatorR)}</strong></div>` : ''}
            ${s.rbt12 > 3600000 ? `<div><span>Alerta Sublimite Estadual ICMS/ISS:</span><strong style="color:#fca5a5;">Acima de R$ 3,6 milhões!</strong></div>` : ''}
          </div>
          <div class="page-actions" style="margin-top:6px;">
            <button type="button" class="primary-button" data-action="copy-calc-simples">${icon('copy', 15)} Copiar Memória p/ WhatsApp</button>
            <button type="button" class="secondary-button" data-action="ask-calc-simples">Consultar LC 123 no Cérebro</button>
          </div>
        </section>
      </div>
    ` : state.calcTab === 'difal' ? `
      <div class="calc-grid">
        <section class="panel">
          <h2>Antecipação / DIFAL MG — Cálculo Oficial "Por Dentro"</h2>
          <p style="font-size:.79rem;color:var(--muted);margin-top:4px;">Fórmula oficial SEF/MG (Decreto 48.589/2023): exclusão do ICMS interestadual e recomposição pela alíquota interna de Minas Gerais.</p>
          <form id="calc-difal-form" class="news-form">
            <label>Valor Total da Operação (Produtos + Frete + IPI na base) (R$)
              <input type="number" step="0.01" min="0" name="valorOperacao" value="${d.valorOperacao}">
            </label>
            <div class="form-columns">
              <label>Alíquota Interestadual Destacada (%)
                <select name="aliqInter">
                  <option value="4" ${Number(d.aliqInter) === 4 ? 'selected' : ''}>4% — Importados (Res. SF 13/2012)</option>
                  <option value="7" ${Number(d.aliqInter) === 7 ? 'selected' : ''}>7% — Origem N / NE / CO / ES</option>
                  <option value="12" ${Number(d.aliqInter) === 12 ? 'selected' : ''}>12% — Origem Sul / Sudeste (SP, RJ, PR, RS, SC)</option>
                </select>
              </label>
              <label>Alíquota Interna do Produto em MG (%)
                <input type="number" step="0.5" min="4" max="35" name="aliqInternaMg" value="${d.aliqInternaMg}">
              </label>
            </div>
          </form>
        </section>

        <section class="calc-result-box">
          <h3>Memória de Cálculo DAE — SEFAZ/MG</h3>
          <div class="calc-highlight">${brl(difalMg)} <span style="font-size:.85rem;font-weight:600;color:#cbd5e1;">ICMS a recolher em MG</span></div>
          <div class="calc-breakdown">
            <div><span>1. ICMS Interestadual (${pct(d.aliqInter)}):</span><strong>${brl(icmsOrigem)}</strong></div>
            <div><span>2. Valor líquido sem ICMS origem:</span><strong>${brl(valorSemIcmsOrigem)}</strong></div>
            <div><span>3. Base Dupla "Por Dentro" MG (÷ ${(1 - d.aliqInternaMg / 100).toFixed(2)}):</span><strong>${brl(basePorDentroMg)}</strong></div>
            <div><span>4. ICMS Interno MG (${pct(d.aliqInternaMg)}) − Crédito Origem:</span><strong>${brl(difalMg)}</strong></div>
            <div><span>Carga Efetiva Real sobre a Nota:</span><strong style="color:#fbbf24;">${pct(cargaEfetivaMg)}</strong></div>
          </div>
          <div class="page-actions" style="margin-top:6px;">
            <button type="button" class="primary-button" data-action="copy-calc-difal">${icon('copy', 15)} Copiar Memória DAE p/ Cliente</button>
            <button type="button" class="secondary-button" data-action="ask-calc-difal">Consultar RICMS/MG no Cérebro</button>
          </div>
        </section>
      </div>
    ` : `
      <div class="calc-grid">
        <section class="panel">
          <h2>Retenções Federais, Previdenciárias e ISS na NFS-e</h2>
          <form id="calc-retencao-form" class="news-form">
            <label>Valor Bruto da Nota Fiscal de Serviço (R$)
              <input type="number" step="0.01" min="0" name="valorServico" value="${r.valorServico}">
            </label>
            <div class="form-columns">
              <label>IRRF (%)
                <select name="aliqIrrf">
                  <option value="0" ${Number(r.aliqIrrf) === 0 ? 'selected' : ''}>Isento / Não sujeito (0%)</option>
                  <option value="1.5" ${Number(r.aliqIrrf) === 1.5 ? 'selected' : ''}>1,5% — Serviços Profissionais / Contabilidade / Consultoria</option>
                  <option value="1" ${Number(r.aliqIrrf) === 1 ? 'selected' : ''}>1,0% — Limpeza / Conservação / Locação Mão de Obra</option>
                  <option value="4.8" ${Number(r.aliqIrrf) === 4.8 ? 'selected' : ''}>4,8% — Órgão Público Federal (IR + CSLL/PIS/COFINS IN 1234)</option>
                </select>
              </label>
              <label>INSS Retido — Cessão Mão de Obra (%)
                <input type="number" step="0.5" min="0" max="11" name="aliqInss" value="${r.aliqInss}">
              </label>
            </div>
            <div class="form-columns">
              <label>ISS Retido pelo Tomador (%)
                <input type="number" step="0.5" min="0" max="5" name="aliqIss" value="${r.aliqIss}">
              </label>
              <label class="checkbox-label" style="padding-top:22px;">
                <input type="checkbox" name="aplicarCsrf" ${r.aplicarCsrf ? 'checked' : ''}>
                Aplicar CSRF 4,65% (PIS 0,65% + COFINS 3% + CSLL 1%)
              </label>
            </div>
          </form>
        </section>

        <section class="calc-result-box">
          <h3>Resumo Líquido da NFS-e</h3>
          <div class="calc-highlight">${brl(valorLiquidoNfse)} <span style="font-size:.85rem;font-weight:600;color:#cbd5e1;">Valor líquido a receber</span></div>
          <div class="calc-breakdown">
            <div><span>IRRF (${pct(r.aliqIrrf)}):</span><strong>${irrfRetido > 0 ? brl(irrfRetido) : `Dispensado (≤ R$ 10,00 — calc: ${brl(irrfBruto)})`}</strong></div>
            <div><span>CSRF 4,65% (Lei 10.833/03 art. 31):</span><strong>${!r.aplicarCsrf ? 'Não aplicável' : csrfRetido > 0 ? brl(csrfRetido) : `Dispensado (≤ R$ 10,00 — calc: ${brl(csrfBruto)})`}</strong></div>
            <div><span>INSS (${pct(r.aliqInss)}) / ISS (${pct(r.aliqIss)}):</span><strong>${brl(inssRetido)} / ${brl(issRetido)}</strong></div>
            <div><span>Total de Retenções Destacadas:</span><strong style="color:#fbbf24;">${brl(totalRetido)}</strong></div>
          </div>
          <div class="page-actions" style="margin-top:6px;">
            <button type="button" class="primary-button" data-action="copy-calc-retencao">${icon('copy', 15)} Copiar Texto p/ Corpo da NFS-e</button>
          </div>
        </section>
      </div>
    `}
  `;
}

// =========================================================================
// CENTRAL DO AGENTE OPERACIONAL CONECTADO AO ZGESTOR
// =========================================================================
function obterStatusSimplesTarefa(t) {
  if (!t) return 'NAO_INICIADA';
  if (t.data_entrega || t.status === 'ENTREGUE' || t.status === 'CONFERIDO' || t.status === 'CONCLUIDA') return 'ENTREGUE';
  if (t.status === 'PENDENTE') return 'PENDENTE';
  if (t.status === 'AGUARDANDO_DOCS' || t.status === 'COBRAR_DOCS') return 'AGUARDANDO_DOCS';
  if (t.status === 'EM_ANDAMENTO') return 'EM_ANDAMENTO';
  return 'NAO_INICIADA';
}

function gestorAgentView() {
  const empresas = listarEmpresasAtivasOrdenadas();
  const empMap = new Map((zgDb.empresas || []).map(e => [e.id, e]));
  const comp = state.agentCompetencia || '10/2026';
  const tarefasComp = (zgDb.tarefas || []).filter(t => t.competencia === comp);
  const hoje = dateKey(new Date());

  const entregues = tarefasComp.filter(t => obterStatusSimplesTarefa(t) === 'ENTREGUE');
  const pendentes = tarefasComp.filter(t => obterStatusSimplesTarefa(t) !== 'ENTREGUE');
  const atrasadas = pendentes.filter(t => t.prazo_entrega && t.prazo_entrega < hoje);
  const retificar = tarefasComp.filter(t => Boolean(t.precisa_retificar));
  const cndsCriticas = (zgDb.cnds || []).filter(c => c.situacao === 'POSITIVA_COM_PENDENCIA' || (c.data_vencimento && c.data_vencimento < hoje));

  let listaExibida = pendentes;
  if (state.agentFilter === 'ATRASADAS') listaExibida = atrasadas;
  else if (state.agentFilter === 'RETIFICAR') listaExibida = retificar;
  else if (state.agentFilter === 'ENTREGUES') listaExibida = entregues;

  if (state.agentDept !== 'TODOS') {
    listaExibida = listaExibida.filter(t => (t.departamento || 'FISCAL') === state.agentDept);
  }
  const termo = historyText(state.agentSearch);
  if (termo) {
    listaExibida = listaExibida.filter(t => {
      const emp = empMap.get(t.empresa_id);
      const alvo = [t.titulo, emp?.razao_social, emp?.nome_fantasia, emp?.codigo_interno, emp?.cnpj].join(' ');
      return historyText(alvo).includes(termo);
    });
  }

  const opcoesEmpresas = empresas.map(e => {
    const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
    return `<option value="${escape(e.id)}" ${state.agentPrefill.empresa_id === e.id ? 'selected' : ''}>${escape((cod ? cod + ' — ' : '') + (e.razao_social || e.nome_fantasia))} (${escape(e.regime_tributario || 'Simples')})</option>`;
  }).join('');

  return `${backToAreas()}
    <div class="page-heading heading-with-action">
      <div>
        <span class="tile-icon tone-6">${icon('spark')}</span>
        <h1>Agente Operacional Conectado ao Zioto Gestor</h1>
        <p>Auditoria viva da carteira: conclua obrigações, marque declarações p/ Retificar ou lance novas providências direto no ZGestor.</p>
      </div>
      <div class="page-actions">
        <label style="display:inline-flex;align-items:center;gap:7px;font-size:.8rem;font-weight:700;">
          <span>Competência:</span>
          <input id="agent-comp-input" value="${escape(comp)}" maxlength="7" style="width:94px;padding:7px 10px;border:1px solid var(--line-strong);border-radius:9px;font-weight:800;background:#fff;" placeholder="MM/AAAA">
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
        <span>Em Aberto (${escape(comp)})</span>
        <strong style="color:#b45309;">${pendentes.length}</strong>
        <small>${entregues.length} concluídas de ${tarefasComp.length}</small>
      </div>
      <div class="zg-kpi-card">
        <span>Vencidas / Em Atraso</span>
        <strong style="color:#dc2626;">${atrasadas.length}</strong>
        <small>Prazo anterior a ${formatDate(hoje)}</small>
      </div>
      <div class="zg-kpi-card">
        <span>Cards "🔄 Retificar"</span>
        <strong style="color:#d97706;">${retificar.length}</strong>
        <small>${cndsCriticas.length} CND(s) vencida(s)/pend.</small>
      </div>
    </div>

    <div class="zg-agent-grid">
      <section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <h2>Fila Operacional (${escape(comp)})</h2>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'PENDENTES' ? 'active' : ''}" data-agent-filter="PENDENTES">Em Aberto (${pendentes.length})</button>
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'ATRASADAS' ? 'active' : ''}" data-agent-filter="ATRASADAS">Atrasadas (${atrasadas.length})</button>
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'RETIFICAR' ? 'warn' : ''}" data-agent-filter="RETIFICAR">🔄 Retificar (${retificar.length})</button>
            <button type="button" class="zg-mini-btn ${state.agentFilter === 'ENTREGUES' ? 'active' : ''}" data-agent-filter="ENTREGUES">Concluídas (${entregues.length})</button>
          </div>
        </div>

        <div class="zg-filter-bar">
          <input id="agent-search-input" type="search" value="${escape(state.agentSearch)}" placeholder="Filtrar por empresa, código, CNPJ ou obrigação...">
          <select id="agent-dept-select">
            <option value="TODOS" ${state.agentDept === 'TODOS' ? 'selected' : ''}>Todos os Setores</option>
            <option value="FISCAL" ${state.agentDept === 'FISCAL' ? 'selected' : ''}>Setor Fiscal</option>
            <option value="CONTABIL" ${state.agentDept === 'CONTABIL' ? 'selected' : ''}>Setor Contábil</option>
            <option value="PESSOAL" ${state.agentDept === 'PESSOAL' ? 'selected' : ''}>DP / Pessoal</option>
            <option value="SOCIETARIO" ${state.agentDept === 'SOCIETARIO' ? 'selected' : ''}>Societário</option>
          </select>
        </div>

        ${tarefasComp.length === 0 ? `
          <div class="empty-state" style="margin-top:10px;">
            <h3>Nenhuma tarefa na competência ${escape(comp)}</h3>
            <p>Abra o Zioto Gestor para gerar o pacote mensal ou lance uma tarefa avulsa no formulário ao lado.</p>
          </div>
        ` : listaExibida.length === 0 ? `
          <div class="empty-state" style="margin-top:10px;">
            <h3>Nenhum item encontrado neste filtro</h3>
            <p>Ajuste o filtro de status, setor ou busca acima.</p>
          </div>
        ` : `
          <div class="zg-action-list">
            ${listaExibida.slice(0, 75).map(t => {
              const emp = empMap.get(t.empresa_id);
              const cod = emp ? String(emp.codigo_interno || '').replace(/^#+/, '').trim() : '';
              const nomeEmp = emp ? `${cod ? cod + ' — ' : ''}${emp.razao_social || emp.nome_fantasia}` : (t.empresa_nome || 'Empresa');
              return `
                <div class="zg-action-row">
                  <div>
                    <strong>${escape(nomeEmp)}</strong>
                    <small>${escape(t.titulo)} • ${escape(t.departamento || 'FISCAL')} • Prazo: ${formatDate(t.prazo_entrega)}</small>
                    ${t.precisa_retificar ? `<span class="zg-task-pill">🔄 Retificar: ${escape(t.motivo_retificacao || 'Pendente')}</span>` : ''}
                  </div>
                  <div class="zg-mini-btns">
                    ${obterStatusSimplesTarefa(t) !== 'ENTREGUE' ? `
                      <button type="button" class="zg-mini-btn" data-zg-task="${escape(t.id)}" data-zg-op="NORMAL">✓ Normal</button>
                      <button type="button" class="zg-mini-btn" data-zg-task="${escape(t.id)}" data-zg-op="SEM_MOV">S/ Mov.</button>
                      <button type="button" class="zg-mini-btn warn" data-zg-task="${escape(t.id)}" data-zg-op="RETIFICAR_SM">S/ Mov + Retificar</button>
                    ` : t.precisa_retificar ? `
                      <button type="button" class="zg-mini-btn" data-zg-task="${escape(t.id)}" data-zg-op="BAIXAR_RETIFICAR">✓ Já Retificada</button>
                    ` : `<span style="font-size:.74rem;color:#059669;font-weight:800;">✓ Entregue</span>`}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <div style="display:grid;gap:14px;">
        <section class="panel" id="zg-task-creator-panel">
          <h2>+ Lançar Tarefa / Providência no ZGestor</h2>
          <p style="font-size:.79rem;color:var(--muted);margin:4px 0 10px;">Transforme qualquer parecer ou pendência tributária em tarefa atribuída na hora dentro do Zioto Gestor.</p>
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
                  <option value="FISCAL" ${state.agentPrefill.departamento === 'FISCAL' ? 'selected' : ''}>Fiscal</option>
                  <option value="CONTABIL" ${state.agentPrefill.departamento === 'CONTABIL' ? 'selected' : ''}>Contábil</option>
                  <option value="PESSOAL" ${state.agentPrefill.departamento === 'PESSOAL' ? 'selected' : ''}>DP / Pessoal</option>
                  <option value="SOCIETARIO" ${state.agentPrefill.departamento === 'SOCIETARIO' ? 'selected' : ''}>Societário</option>
                </select>
              </label>
              <label>Prazo de Entrega *
                <input type="date" name="prazo_entrega" value="${dateKey(new Date(Date.now() + 5 * 86400000))}" required>
              </label>
            </div>
            <label>Título da Tarefa / Providência *
              <input name="titulo" required maxlength="180" value="${escape(state.agentPrefill.titulo)}" placeholder="Ex: Segregar receita monofásica PIS/COFINS ou retificar PGDAS">
            </label>
            <label>Fundamentação Legal / Orientação para a Equipe
              <textarea name="descricao" rows="3" maxlength="1500" placeholder="Artigos aplicáveis e instrução prática...">${escape(state.agentPrefill.descricao)}</textarea>
            </label>
            <button class="primary-button" type="submit">${icon('plus', 16)} Gravar Tarefa no Zioto Gestor</button>
          </form>
        </section>

        ${cndsCriticas.length ? `
          <section class="panel" style="border-color:#fecaca;background:#fff1f2;">
            <h2 style="font-size:.92rem;color:#991b1b;">⚠️ Radar de CNDs Vencidas / Com Pendência (${cndsCriticas.length})</h2>
            <div style="display:grid;gap:6px;margin-top:8px;max-height:175px;overflow-y:auto;">
              ${cndsCriticas.slice(0, 12).map(c => {
                const emp = empMap.get(c.empresa_id);
                const nome = emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa';
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#fff;padding:7px 10px;border-radius:9px;border:1px solid #fecdd3;font-size:.76rem;">
                    <div>
                      <strong style="color:#0f172a;">${escape(nome)}</strong>
                      <div style="color:#be123c;">CND ${escape(c.esfera || c.orgao || 'Fiscal')} • Venc: ${formatDate(c.data_vencimento)}</div>
                    </div>
                    <button type="button" class="zg-mini-btn" data-cnd-emp="${escape(c.empresa_id || '')}" data-cnd-org="${escape(c.esfera || c.orgao || 'Fiscal')}">+ Criar Tarefa</button>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        ` : ''}

        ${state.agentLogs.length ? `
          <section class="panel" style="background:#ecfdf5;border-color:#a7f3d0;">
            <h2 style="font-size:.9rem;color:#065f46;">Últimas Ações Gravadas no ZGestor</h2>
            <ul style="margin:8px 0 0;padding-left:18px;font-size:.78rem;color:#065f46;display:grid;gap:4px;">
              ${state.agentLogs.slice(0, 6).map(l => `<li>${escape(l)}</li>`).join('')}
            </ul>
          </section>
        ` : ''}
      </div>
    </div>`;
}

// =========================================================================
// RENDERIZAÇÃO DAS CONSULTAS COM AÇÕES DE PARECER / WHATSAPP / TAREFA ZGESTOR
// =========================================================================
function answerDetails(title, glyph, entries, emptyText) {
  return `<details class="answer-detail"><summary>${icon(glyph, 16)} <span>${title} (${entries.length})</span> ${icon('down', 15)}</summary>${entries.length ? entries.map(entry => `<div class="source-text"><strong>${escape(entry.file)}${entry.article ? ` · ${escape(entry.article)}` : ''}</strong>${entry.status ? `<small class="source-meta">${escape([entry.status, entry.version].filter(Boolean).join(' · '))}</small>` : ''}<p>${escape(entry.text)}</p>${evidenceLink(entry)}${entry.origin ? external(entry.origin, 'Origem do arquivo') : ''}</div>`).join('') : `<p>${emptyText}</p>`}</details>`;
}

function chatTurn(turn) {
  const attachments = (turn.attachments || []).map(file => `<span class="file-chip">${icon('clip', 13)} ${escape(file.name)}</span>`).join('');
  const clientCtx = turn.clientContext || turn.answer?.clientContext || '';
  return `<article class="turn" data-turn-id="${escape(turn.id)}">
    <div class="user-message">
      <span class="message-area">${escape(areaById(turn.area)?.tag || 'Consulta')}</span>
      ${clientCtx ? `<div style="font-size:.73rem;font-weight:700;color:#fde68a;margin-top:5px;">🏢 ${escape(clientCtx)}</div>` : ''}
      <p>${escape(turn.question)}</p>
      ${attachments ? `<div class="file-chips">${attachments}</div>` : ''}
    </div>

    <div class="assistant-message">
      <div class="answer-header-row">
        <div class="answer-author">
          <span class="tile-icon tone-6" style="width:30px;height:30px;">${icon('logo', 17)}</span>
          <div>
            <strong>Parecer Zioto Cérebro</strong>
            <div style="font-size:.7rem;color:var(--muted);">${dateTime(turn.createdAt || new Date().toISOString())}</div>
          </div>
        </div>
        <div class="answer-toolbar">
          <button type="button" class="answer-tool-btn" data-turn-action="copy" data-turn="${escape(turn.id)}" title="Copiar resposta completa">${icon('copy', 13)} Copiar</button>
          <button type="button" class="answer-tool-btn whatsapp" data-turn-action="whatsapp" data-turn="${escape(turn.id)}" title="Copiar orientação formatada para WhatsApp do cliente">💬 WhatsApp Cliente</button>
          <button type="button" class="answer-tool-btn" data-turn-action="print" data-turn="${escape(turn.id)}" title="Imprimir ou salvar Parecer Técnico em PDF">${icon('print', 13)} Parecer PDF</button>
          <button type="button" class="answer-tool-btn task-btn" data-turn-action="task" data-turn="${escape(turn.id)}" title="Transformar esta análise em tarefa no Zioto Gestor">⚡ Gerar Tarefa ZGestor</button>
        </div>
      </div>

      <div class="answer-body">
        <h3>Orientação Fundamentada</h3>
        <p>${escape(turn.answer.text)}</p>
        ${turn.answer.objectiveSource ? evidenceLink(turn.answer.objectiveSource) : ''}
        ${turn.answer.sourceStatus === 'unavailable' ? '<small>Fontes externas temporariamente offline — consulta respondida integralmente pela base local indexada (37.112 artigos).</small>' : turn.answer.sourceStatus === 'partial' ? '<small>Algumas fontes externas oscilaram; base local consultada normalmente.</small>' : ''}
        ${turn.answer.unreadable ? '<small>Há documentos locais que não puderam ser lidos.</small>' : ''}
        ${answerDetails('Dispositivos Legais Citados na Íntegra', 'book', turn.answer.legalBasis || [], 'Nenhum artigo vinculado a esta resposta.')}
        ${answerDetails('Soluções de Consulta COSIT, SEFAZ/MG & Jurisprudência STJ', 'file', turn.answer.formalConsultations || [], 'Nenhuma consulta formal ou jurisprudência vinculada a esta resposta.')}
      </div>
    </div>
  </article>`;
}

function chat() {
  const conversation = state.conversations.find(item => item.id === state.conversation);
  const area = areaById(state.area) || legislativeAreas[0];
  const turns = conversation?.turns.filter(turn => turn.area === area.id) || [];
  const history = state.conversations.filter(item => item.area === area.id && isAreaConversation(item)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const isFav = conversation && favIds.has(conversation.id);
  return `${backToAreas()}
    <div class="page-heading heading-with-action">
      <div>
        <span class="tile-icon tone-${Math.max(0, areas.indexOf(area))}">${icon(area.icon)}</span>
        <h1>${escape(area.name)}</h1>
        <p>${escape(area.description)}</p>
      </div>
      <div class="page-actions">
        ${conversation ? `<button class="secondary-button" type="button" data-fav-conv="${escape(conversation.id)}">${isFav ? '★ Favoritada' : '☆ Favoritar consulta'}</button>` : ''}
        ${conversation ? '<button class="primary-button" type="button" data-action="new-area">+ Nova consulta nesta área</button>' : ''}
      </div>
    </div>
    ${suggestions()}
    <section class="area-history">
      <h2>Consultas recentes em ${escape(area.tag)}</h2>
      ${history.length ? `<div class="area-history-list">${history.slice(0, 12).map(item => `<button class="secondary-button" type="button" data-conversation="${escape(item.id)}" aria-pressed="${item.id === state.conversation}">${favIds.has(item.id) ? '★ ' : ''}${escape(item.title)}</button>`).join('')}</div>` : '<p>Nenhuma consulta anterior salva nesta área. Digite sua dúvida no campo abaixo.</p>'}
    </section>
    ${turns.length ? `<div class="turns" id="conversation-turns" aria-label="Mensagens da consulta">${turns.map(chatTurn).join('')}</div>` : ''}`;
}

function backToAreas() {
  return `<button class="text-button back-areas" type="button" data-action="new"><span aria-hidden="true">←</span> Voltar ao Painel Principal do Cérebro</button>`;
}

function legacyChat() {
  const conversation = state.conversations.find(item => item.id === state.conversation);
  return `${backToAreas()}<div class="page-heading"><h1>${escape(conversation.title)}</h1><p>Consulta do histórico anterior</p></div><div class="turns">${conversation.turns.map(chatTurn).join('')}</div>`;
}

function newsCard(item) {
  return `<article class="news-card ${item.pinned ? 'pinned' : ''}"><div class="news-meta"><span class="scope-tag ${item.scope === 'Reforma' ? 'scope-reform' : item.scope === 'MG' ? 'scope-mg' : ''}">${escape(item.scope)}</span><time datetime="${escape(item.date)}">${formatDate(item.date)}</time><span>${escape(item.source || 'Comunicado Zioto')}</span></div><h3>${escape(item.title)}</h3>${item.summary ? `<p>${escape(item.summary)}</p>` : ''}<div class="news-card-actions">${external(item.url, 'Abrir publicação oficial')}${state.admin.authenticated ? `<button class="text-button pin-button" type="button" data-pin="${escape(item.id)}" aria-pressed="${item.pinned}">${icon('pin', 15)} ${item.pinned ? 'Desafixar alerta' : 'Fixar Alerta'}</button>` : ''}</div></article>`;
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
  const section = (title, glyph, items, titleEmpty, desc) => `<section class="news-section"><h2>${icon(glyph, 18)} ${title}</h2>${items.length ? `<div class="news-grid">${items.map(newsCard).join('')}</div>` : empty(titleEmpty, desc, glyph)}</section>`;
  return `${backToAreas()}<div class="page-heading heading-with-action"><div><span class="tile-icon tone-1">${icon('news')}</span><h1>Mural de Notícias Fiscais</h1><p>Monitoramento automático da Receita Federal, SEFAZ/MG, CFC, Portal Contábeis e Reforma Tributária.</p></div><div class="page-actions">${state.admin.authenticated ? `<button class="secondary-button" type="button" data-action="register-news">${icon('plus', 16)} Cadastrar comunicado</button>` : ''}<button class="primary-button" type="button" data-action="refresh-news" ${newsPending ? 'disabled' : ''}>Buscar Atualizações Oficiais</button></div></div>
  <p class="news-status" role="status">${newsPending ? 'Consultando portais oficiais (RFB, SEF/MG, CFC, Contábeis)…' : newsReport ? `Última varredura: ${dateTime(newsReport.checkedAt)} • ${newsReport.sources.filter(source => source.ok).length}/${newsReport.sources.length} portais responderam.` : ''}</p>
  ${pinned.length ? section('Alertas Fixados pela Diretoria', 'pin', pinned) : ''}
  ${section('Publicações de Hoje', 'news', daily, 'Nenhuma publicação com data de hoje', 'Clique em "Buscar Atualizações Oficiais" para varrer os portais.')}
  ${section('Destaques dos Últimos 7 Dias', 'clock', weekly, 'Nenhum destaque recente', 'Publicações da última semana aparecem aqui.')}
  ${other.length ? `<details class="news-archive"><summary>Arquivo anterior (${other.length} publicações)</summary><div class="news-grid">${other.map(newsCard).join('')}</div></details>` : ''}`;
}

function modelOptions(models) {
  return `<option value="">Modelo padrão Zioto Contabilidade</option>${models.map(model => `<option value="${escape(model.name)}" ${model.name === contract.name ? 'selected' : ''}>${escape(model.name)}</option>`).join('')}`;
}

function contractView() {
  const empresas = listarEmpresasAtivasOrdenadas();
  const type = contractTypes[contract.type];
  const models = state.folders[contractsFolder] || [];
  const draft = contract.edited ? contract.draft : generateContract(type, contract.values, contract.template);
  return `${backToAreas()}<div class="page-heading"><span class="tile-icon tone-6">${icon('signature')}</span><h1>Contratos Integrados à Carteira Zioto</h1><p>Selecione qualquer empresa ativa do ZGestor para preencher automaticamente qualificação, CNPJ, endereço e honorários.</p></div>
    <div class="contract-layout"><section class="panel contract-settings"><h2>Dados Contratuais</h2>
    <div class="zg-client-banner">
      <label style="display:grid;gap:6px;font-weight:800;">
        <span>🏢 Puxar cadastro automático do Zioto Gestor:</span>
        <select id="contract-zgestor-empresa" style="padding:8px 10px;border-radius:8px;border:1px solid #818cf8;background:#fff;font-weight:700;color:#0f172a;">
          <option value="">— Escolher empresa da carteira (${empresas.length}) —</option>
          ${empresas.map(e => {
            const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
            return `<option value="${escape(e.id)}" ${contract.zgestorEmpId === e.id ? 'selected' : ''}>${escape((cod ? cod + ' - ' : '') + (e.razao_social || e.nome_fantasia))}</option>`;
          }).join('')}
        </select>
      </label>
    </div>
    <form id="contract-form" class="news-form"><label>Modalidade de instrumento<select id="contract-type">${Object.entries(contractTypes).map(([id, entry]) => `<option value="${id}" ${id === contract.type ? 'selected' : ''}>${escape(entry.name)}</option>`).join('')}</select></label>
    <label>Modelo base do escritório<select id="contract-model">${modelOptions(models)}</select></label>
    <small id="model-hint" ${models.length ? 'hidden' : ''}>Você também pode subir modelos próprios (.docx/.txt/.md) em Acervo &amp; Curadoria → Contratos.</small>
    <div class="contract-fields">${contractFields(type).map(([key, label, multiline]) => `<label ${multiline ? 'class="wide"' : ''}>${escape(label)}${multiline ? `<textarea name="${key}" rows="2" maxlength="3000">${escape(contract.values[key])}</textarea>` : `<input name="${key}" value="${escape(contract.values[key])}" maxlength="600">`}</label>`).join('')}</div>
    <button class="primary-button" type="submit">${icon('signature', 17)} Atualizar Minuta</button></form></section>
    <section class="panel contract-preview"><h2>Minuta Pronta para Revisão</h2><textarea id="contract-draft" aria-label="Minuta editável" maxlength="100000">${escape(draft)}</textarea>
    <div class="page-actions"><button class="secondary-button" type="button" data-action="copy-contract">${icon('copy', 15)} Copiar Texto</button><button class="primary-button" type="button" data-action="word-contract">${icon('download', 15)} Baixar Word (.docx)</button><button class="secondary-button" type="button" data-action="print-contract">${icon('print', 15)} Imprimir / Salvar PDF</button></div></section></div>`;
}

function library() {
  if (!state.admin.authenticated) return adminGate();
  const active = curationAreas.find(area => area.id === state.folder);
  const files = state.folders[active.id] || [];
  return `${backToAreas()}<div class="page-heading heading-with-action"><div><span class="tile-icon tone-0">${icon('folder')}</span><h1>Acervo Legal &amp; Curadoria Zioto</h1><p>Gerencie manuais internos do escritório, modelos de contrato e inspecione as 13.320 normas indexadas.</p></div><div class="page-actions"><button class="secondary-button" type="button" data-action="refresh">${icon('folder', 16)} Sincronizar pastas</button></div></div>
  <section class="panel index-summary"><h2>Motor SQLite FTS5 Ativo</h2><p>${indexInfo ? `${indexInfo.sources.toLocaleString('pt-BR')} fontes normativas · ${indexInfo.articles.toLocaleString('pt-BR')} artigos indexados · ${indexInfo.precedents.toLocaleString('pt-BR')} precedentes do STJ` : 'Carregando índice…'}</p></section>
  <div class="curation-layout"><nav class="folder-list panel" aria-label="Áreas do acervo"><h2>Pastas Temáticas</h2>${curationAreas.map(area => {
    const count = (state.folders[area.id]?.length || 0) + (indexInfo?.importedByArea?.[area.id] || 0);
    return `<button type="button" data-folder="${area.id}" ${area.id === active.id ? 'aria-current="true"' : ''}>${icon(area.icon, 16)}<span>${escape(area.name)}</span><span class="folder-count">${count.toLocaleString('pt-BR')}</span></button>`;
  }).join('')}</nav>
  <section class="panel folder-panel" aria-labelledby="folder-title"><div class="folder-heading"><h2 id="folder-title">${escape(active.name)}</h2></div>
  ${active.id !== 'stj' ? `<div class="folder-heading"><h3 style="font-size:.86rem;">Arquivos próprios da Zioto Contabilidade nesta pasta</h3><code>./base_legislacao/${active.id}/</code></div>
  <form id="upload-form" class="upload-form"><label for="library-file">Adicionar PDF, DOCX, TXT ou MD ao acervo</label><div><input id="library-file" name="file" type="file" accept=".pdf,.txt,.md,.docx" required><button class="primary-button" type="submit">${icon('upload', 16)} Incluir no Acervo</button></div><small>Os arquivos enviados passam a compor automaticamente as respostas desta área (máx. 10 MB).</small></form>
  ${files.length ? `<ul class="documents">${files.map(file => `<li>${icon('file', 18)}<span><strong>${escape(file.name)}</strong><small>${sizeLabel(file.size)} · ${dateTime(file.updatedAt)}</small></span><a class="icon-button" href="./api/folders/${active.id}/download?name=${escape(encodeURIComponent(file.name))}" title="Baixar arquivo" aria-label="Baixar ${escape(file.name)}">${icon('download', 17)}</a></li>`).join('')}</ul>` : '<p class="catalog-note">Nenhum documento personalizado adicionado ainda nesta pasta.</p>'}` : ''}
  ${active.id !== contractsFolder ? importedCatalog() : ''}
  </section></div>
  <section class="panel news-form-panel" id="news-form-panel" aria-labelledby="news-form-heading"><h2 id="news-form-heading">Publicar Comunicado ou Alerta Fiscal Interno</h2><form id="news-form" class="news-form"><label>Título do alerta<input name="title" maxlength="180" required></label><div class="form-columns"><label>Data<input name="date" type="date" value="${dateKey(new Date())}" required></label><label>Esfera<select name="scope"><option>Federal</option><option>MG</option><option>Reforma</option></select></label></div><label>Orientação prática para os departamentos<textarea name="summary" rows="4" maxlength="2000" required></textarea></label><label class="checkbox-label"><input name="pinned" type="checkbox"> Fixar no topo do Mural Fiscal</label><button class="primary-button" type="submit">${icon('plus', 16)} Publicar no Mural</button></form></section>`;
}

function importedCatalog() {
  return `<section class="imported-catalog" aria-labelledby="imported-title"><h3 id="imported-title" style="font-size:.9rem;">Normas Oficiais Indexadas nesta Área</h3>
    <form id="catalog-search" class="catalog-search"><input type="search" name="q" value="${escape(catalogSearch)}" aria-label="Buscar fonte vinculada" placeholder="Filtrar norma (ex: LC 123, LC 214, Decreto 48.589, IN 2110)..." maxlength="120"><button class="secondary-button" type="submit">Filtrar</button></form>
    <div id="catalog-results">${catalogContents()}</div></section>`;
}

function catalogContents() {
  if (!catalogResult) return '<p class="catalog-note" role="status">Carregando normas indexadas…</p>';
  if (catalogResult.error) return `<p class="catalog-note" role="alert">${escape(catalogResult.error)}</p>`;
  const { total, rows, page, pageSize } = catalogResult;
  if (!total) return '<p class="catalog-note" role="status">Nenhuma norma encontrada para este termo.</p>';
  const pages = Math.ceil(total / pageSize);
  return `<p class="catalog-note" role="status">${total.toLocaleString('pt-BR')} normas localizadas</p>
    <ul class="documents catalog-documents">${rows.map(file => {
      const detail = file.status === 'Revogada' ? 'fora da busca por vigência' : file.chunks ? `${file.chunks.toLocaleString('pt-BR')} artigos/trechos indexados` : 'sem trechos para citação';
      return `<li>${icon('file', 18)}<span><strong>${escape(file.title)}</strong><small>${escape(file.status)} · ${detail}</small><small>${escape(file.path)}</small></span><a class="icon-button" href="./api/sources/${file.id}" title="Baixar norma original" aria-label="Baixar ${escape(file.title)}">${icon('download', 17)}</a></li>`;
    }).join('')}</ul>${pages > 1 ? `<div class="page-actions catalog-pagination"><button class="secondary-button" type="button" data-catalog-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Anterior</button><span style="font-size:.8rem;font-weight:700;">Página ${page} de ${pages}</span><button class="secondary-button" type="button" data-catalog-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Próxima</button></div>` : ''}`;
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
  return `${backToAreas()}<div class="page-heading"><span class="tile-icon tone-0">${icon('lock')}</span><h1>Acervo &amp; Curadoria</h1><p>Acesso administrativo restrito a sócios/administradores</p></div>
    <section class="panel admin-panel" style="max-width:430px;"><h2>${canSetup ? 'Criar senha administrativa' : 'Desbloquear curadoria'}</h2><form id="admin-form" class="news-form">
    <label>Senha administrativa<input type="password" name="password" ${canSetup ? 'minlength="8"' : ''} maxlength="128" required></label>
    <p id="admin-error" class="admin-error" role="alert"></p>
    <button class="primary-button" type="submit">${canSetup ? 'Criar senha e entrar' : 'Desbloquear'}</button></form></section>`;
}

function render({ scroll = false } = {}) {
  $('#breadcrumb').textContent = {
    hub: 'Painel Inicial',
    gestor_agent: 'Agente Operacional ZGestor',
    calculators: 'Calculadoras Fiscais',
    chat: areaById(state.area)?.name || 'Consulta Tributária',
    contracts: 'Contratos Integrados',
    legacy: 'Histórico',
    news: 'Mural de Notícias Fiscais',
    library: 'Acervo & Curadoria'
  }[state.page] || 'Cérebro Tributário';

  $('#composer').hidden = state.page !== 'chat';
  popularSeletoresComposer();

  const renderView = {
    hub,
    gestor_agent: gestorAgentView,
    calculators: calculatorsView,
    chat,
    contracts: contractView,
    legacy: legacyChat,
    news,
    library
  }[state.page] || hub;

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
  $('#pending-files').innerHTML = state.files.map((file, index) => `<span class="file-chip">${icon('clip', 13)} ${escape(file.name)}<button type="button" data-remove-file="${index}" aria-label="Remover ${escape(file.name)}">${icon('close', 13)}</button></span>`).join('');
}

function clearDraft() {
  if ($('#question')) $('#question').value = '';
  state.files = [];
  renderFiles();
}

async function dispararConsultaDireta({ areaId, question, clientId = '', conversationId = null }) {
  if (state.sending) return;
  state.area = areaId || state.area || '01_nacional_simples';
  if (clientId !== undefined) state.selectedClientId = clientId;
  state.conversation = conversationId;
  showPage('chat');

  state.sending = true;
  const statusEl = $('#consult-status');
  if (statusEl) statusEl.innerHTML = `${icon('spark', 13)} <span>Consultando os 37.112 artigos indexados + Receita Federal, Planalto e SEFAZ/MG…</span>`;

  try {
    const data = new FormData();
    data.set('question', question);
    data.set('area', state.area);
    if (conversationId) data.set('conversationId', conversationId);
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
    render();
    showTurns();
    $('#question')?.focus({ preventScroll: true });
  } catch (error) {
    showToast(error.message, true);
  } finally {
    state.sending = false;
    if ($('#consult-status')) {
      $('#consult-status').innerHTML = `${icon('shield', 13)} <span>Base Zioto: 13.320 normas • 37.112 artigos • 1.728 precedentes STJ + Planalto, RFB/COSIT e SEFAZ/MG</span>`;
    }
  }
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

function localizarTurnPorId(turnId) {
  for (const conv of state.conversations) {
    const found = (conv.turns || []).find(t => t.id === turnId);
    if (found) return { conv, turn: found };
  }
  return null;
}

function executarAcaoTurn(turnId, acao) {
  const hit = localizarTurnPorId(turnId);
  if (!hit) return;
  const { turn } = hit;
  const bases = (turn.answer?.legalBasis || []).slice(0, 4).map(b => `• ${b.file}${b.article ? ' (' + b.article + ')' : ''}`).join('\n');
  const clienteTxt = turn.clientContext ? `Empresa: ${turn.clientContext}\n` : '';

  if (acao === 'copy') {
    const texto = `CONSULTA TRIBUTÁRIA — ZIOTO CONTABILIDADE\n${clienteTxt}Pergunta: ${turn.question}\n\nParecer Fundamentado:\n${turn.answer.text}${bases ? '\n\nBase Legal:\n' + bases : ''}`;
    void copiarTexto(texto, 'Parecer copiado!');
    return;
  }

  if (acao === 'whatsapp') {
    const zap = `*ZIOTO CONTABILIDADE — Orientação Tributária*\n` +
      (turn.clientContext ? `🏢 *Cliente:* ${turn.clientContext.split('•')[0].trim()}\n` : '') +
      `📌 *Assunto:* ${turn.question}\n\n` +
      `✅ *Orientação Técnica:*\n${turn.answer.text}\n` +
      (bases ? `\n📚 *Fundamentação Legal:*\n${bases}\n` : '') +
      `\n_Equipe Consultiva Zioto Contabilidade_`;
    void copiarTexto(zap, 'Resumo formatado p/ WhatsApp copiado!');
    return;
  }

  if (acao === 'print') {
    const paper = $('#print-contract');
    paper.textContent =
      `========================================================================\n` +
      `ZIOTO CONTABILIDADE — PARECER TÉCNICO TRIBUTÁRIO\n` +
      `Data: ${dateTime(turn.createdAt || new Date().toISOString())} | Responsável: ${profile.name}\n` +
      `Área: ${areaById(turn.area)?.name || 'Legislação Tributária'}\n` +
      (turn.clientContext ? `Cliente Vinculado: ${turn.clientContext}\n` : '') +
      `========================================================================\n\n` +
      `1. QUESTÃO ANALISADA:\n${turn.question}\n\n` +
      `2. ORIENTAÇÃO FUNDAMENTADA:\n${turn.answer.text}\n\n` +
      (bases ? `3. DISPOSITIVOS LEGAIS VINCULADOS:\n${bases}\n` : '');
    window.print();
    paper.replaceChildren();
    return;
  }

  if (acao === 'task') {
    state.agentPrefill = {
      empresa_id: state.selectedClientId || '',
      departamento: turn.area === '06_terceiro_setor_assistencial' ? 'CONTABIL' : 'FISCAL',
      titulo: `Providência Tributária: ${turn.question.slice(0, 110)}`,
      descricao: `${turn.answer.text.slice(0, 900)}${bases ? '\n\nBase Legal:\n' + bases : ''}`
    };
    showPage('gestor_agent');
    $('#zg-task-creator-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('Dados preenchidos! Selecione a empresa (se necessário) e clique em Gravar Tarefa.');
  }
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

// =========================================================================
// EVENTOS DE INTERAÇÃO
// =========================================================================
document.addEventListener('click', async event => {
  const jumpLink = event.target.closest('[data-action="jump-zgestor"]');
  if (jumpLink) {
    event.preventDefault();
    window.location.href = '../?sistema=zgestor';
    return;
  }

  const button = event.target.closest('button');
  if (!button) return;

  if (button.dataset.favConv) {
    const id = button.dataset.favConv;
    if (favIds.has(id)) favIds.delete(id);
    else favIds.add(id);
    salvarFavoritos(favIds);
    render();
    return;
  }

  if (button.dataset.action === 'toggle-fav-filter') {
    state.favOnly = !state.favOnly;
    renderSidebar();
    return;
  }

  if (button.dataset.quickIdx !== undefined) {
    const item = quickRoutinePrompts[Number(button.dataset.quickIdx)];
    if (item) {
      const clientSel = $('#home-quick-client')?.value || state.selectedClientId;
      void dispararConsultaDireta({ areaId: item.area, question: item.question, clientId: clientSel });
    }
    return;
  }

  if (button.dataset.calcTab) {
    state.calcTab = button.dataset.calcTab;
    render();
    return;
  }

  if (button.dataset.turnAction) {
    executarAcaoTurn(button.dataset.turn, button.dataset.turnAction);
    return;
  }

  if (button.dataset.cndEmp !== undefined) {
    state.agentPrefill = {
      empresa_id: button.dataset.cndEmp,
      departamento: 'FISCAL',
      titulo: `Regularizar / Renovar CND ${button.dataset.cndOrg || 'Fiscal'}`,
      descricao: 'Pendência ou vencimento identificado pelo Radar do Zioto Cérebro. Verificar situação fiscal e emitir nova certidão.'
    };
    render();
    $('#zg-task-creator-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('Dados da CND preenchidos no formulário ao lado!');
    return;
  }

  if (button.dataset.action === 'copy-calc-simples') {
    const s = state.calcSimples;
    const fatorR = s.rbt12 > 0 ? (s.folha12 / s.rbt12) * 100 : 0;
    const anexoAplicado = (s.anexo === 'V' && fatorR >= 28) ? 'III' : s.anexo;
    const res = calcularAliquotaSimples(anexoAplicado, s.rbt12);
    const das = s.receitaMes * (res.aliqEfetiva / 100);
    void copiarTexto(
      `*ZIOTO CONTABILIDADE — Simulação Simples Nacional*\n` +
      `• Anexo aplicado: *Anexo ${anexoAplicado}* (${res.faixa}ª Faixa)\n` +
      `• RBT12 (12 meses): ${brl(s.rbt12)}\n` +
      `• Fator R (Folha/RBT12): ${pct(fatorR)}\n` +
      `• Alíquota Efetiva: *${pct(res.aliqEfetiva)}*\n` +
      `• Faturamento do mês: ${brl(s.receitaMes)}\n` +
      `💰 *DAS Estimado:* *${brl(das)}*`,
      'Simulação do Simples copiada p/ WhatsApp!'
    );
    return;
  }

  if (button.dataset.action === 'ask-calc-simples') {
    void dispararConsultaDireta({
      areaId: '01_nacional_simples',
      question: `Quais são as regras de cálculo da alíquota efetiva e Fator R do Anexo ${state.calcSimples.anexo} na Lei Complementar 123/2006?`
    });
    return;
  }

  if (button.dataset.action === 'copy-calc-difal') {
    const d = state.calcDifal;
    const icmsOrig = d.valorOperacao * (d.aliqInter / 100);
    const baseMg = (d.valorOperacao - icmsOrig) / (1 - d.aliqInternaMg / 100);
    const difal = Math.max(0, baseMg * (d.aliqInternaMg / 100) - icmsOrig);
    void copiarTexto(
      `*ZIOTO CONTABILIDADE — Memória DAE Antecipação / DIFAL MG*\n` +
      `• Valor da Operação: ${brl(d.valorOperacao)}\n` +
      `• Alíquota Interestadual: ${pct(d.aliqInter)} (${brl(icmsOrig)})\n` +
      `• Base "Por Dentro" MG (${pct(d.aliqInternaMg)}): ${brl(baseMg)}\n` +
      `💰 *DAE ICMS-MG a recolher:* *${brl(difal)}*`,
      'Memória de cálculo DIFAL MG copiada!'
    );
    return;
  }

  if (button.dataset.action === 'ask-calc-difal') {
    void dispararConsultaDireta({
      areaId: '02_icms_mg',
      question: 'Como funciona o cálculo por dentro da antecipação de alíquota e DIFAL no RICMS/MG (Decreto 48.589/2023)?'
    });
    return;
  }

  if (button.dataset.action === 'copy-calc-retencao') {
    const r = state.calcRetencao;
    const ir = r.valorServico * (r.aliqIrrf / 100) > 10 ? r.valorServico * (r.aliqIrrf / 100) : 0;
    const csrf = r.aplicarCsrf && (r.valorServico * 0.0465 > 10) ? r.valorServico * 0.0465 : 0;
    const inss = r.valorServico * ((Number(r.aliqInss) || 0) / 100);
    const iss = r.valorServico * ((Number(r.aliqIss) || 0) / 100);
    const liq = Math.max(0, r.valorServico - ir - csrf - inss - iss);
    const partes = [
      ir > 0 ? `IRRF (${pct(r.aliqIrrf)}): ${brl(ir)}` : '',
      csrf > 0 ? `PIS/COFINS/CSLL (4,65%): ${brl(csrf)}` : '',
      inss > 0 ? `INSS (${pct(r.aliqInss)}): ${brl(inss)}` : '',
      iss > 0 ? `ISS Retido (${pct(r.aliqIss)}): ${brl(iss)}` : ''
    ].filter(Boolean).join(' | ');
    void copiarTexto(
      `Retenções na fonte: ${partes || 'Sem retenções destacáveis (dispensa legal)'}. Valor Líquido da NFS-e: ${brl(liq)}.`,
      'Texto p/ discriminação da NFS-e copiado!'
    );
    return;
  }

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
    clearDraft();
    showPage('hub');
  }
  if (action === 'new-area') {
    state.conversation = null;
    clearDraft();
    showPage('chat');
    $('#question')?.focus();
  }
  if (action === 'refresh-news') void refreshNews(true);
  if (['copy-contract', 'word-contract', 'print-contract'].includes(action)) {
    const text = $('#contract-draft').value;
    if (!text.trim()) return showToast('Preencha a minuta antes de continuar.', true);
    try {
      if (action === 'copy-contract') {
        await copiarTexto(text, 'Minuta copiada!');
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
    showToast('Logo padrão Zioto restaurada.');
  }
  if (action === 'refresh' && await refresh()) showToast('Acervo sincronizado.');
  if (action === 'register-news') {
    showPage('library');
    $('#news-form-panel')?.scrollIntoView({ block: 'start' });
  }
});

// Envio com Enter no composer (Shift+Enter quebra linha)
document.addEventListener('keydown', event => {
  if (event.target.id === 'question' && event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    $('#consult-form')?.requestSubmit();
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
  if (input.id === 'agent-search-input') {
    state.agentSearch = input.value;
    const pos = input.selectionStart;
    render();
    const again = $('#agent-search-input');
    if (again) {
      again.focus();
      again.setSelectionRange(pos, pos);
    }
    return;
  }
  if (input.closest('#calc-simples-form') && input.name) {
    state.calcSimples[input.name] = input.name === 'anexo' ? input.value : Number(input.value || 0);
    render();
    const f = $(`#calc-simples-form [name="${input.name}"]`);
    if (f && f.type === 'number') f.focus();
    return;
  }
  if (input.closest('#calc-difal-form') && input.name) {
    state.calcDifal[input.name] = Number(input.value || 0);
    render();
    const f = $(`#calc-difal-form [name="${input.name}"]`);
    if (f && f.type === 'number') f.focus();
    return;
  }
  if (input.closest('#calc-retencao-form') && input.name) {
    state.calcRetencao[input.name] = input.type === 'checkbox' ? input.checked : Number(input.value || 0);
    render();
    const f = $(`#calc-retencao-form [name="${input.name}"]`);
    if (f && f.type === 'number') f.focus();
    return;
  }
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
  if (select.id === 'composer-area-select') {
    state.area = select.value;
    state.conversation = null;
    render();
    return;
  }
  if (select.id === 'home-quick-area') {
    state.homeArea = select.value;
    return;
  }
  if (select.id === 'home-quick-client' || select.id === 'consult-empresa-select') {
    state.selectedClientId = select.value;
    return;
  }
  if (select.id === 'agent-dept-select') {
    state.agentDept = select.value;
    render();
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

  if (form.id === 'home-quick-form') {
    event.preventDefault();
    const q = $('#home-quick-question')?.value.trim();
    const areaId = $('#home-quick-area')?.value || '01_nacional_simples';
    const clientId = $('#home-quick-client')?.value || '';
    if (!q) return;
    await dispararConsultaDireta({ areaId, question: q, clientId });
    return;
  }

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
      protocolo_observacao: descricao ? `[Via Zioto Cérebro] ${descricao.slice(0, 140)}` : ''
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
    state.agentPrefill = { empresa_id: '', departamento: 'FISCAL', titulo: '', descricao: '' };
    form.reset();
    render();
    showToast('Tarefa gravada direto no Zioto Gestor!');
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
      const q = $('#question').value.trim();
      if (!q) return;
      await dispararConsultaDireta({
        areaId: state.area,
        question: q,
        clientId: state.selectedClientId,
        conversationId: state.conversation
      });
    }
    if (form.id === 'upload-form') {
      const folder = state.folder;
      state.folders[folder] = await api(`/api/folders/${folder}`, { method: 'POST', body: new FormData(form) });
      if (state.page === 'library' && state.folder === folder) render();
      showToast('Arquivo adicionado ao acervo da Zioto Contabilidade.');
    }
    if (form.id === 'news-form') {
      const data = Object.fromEntries(new FormData(form));
      data.pinned = data.pinned === 'on';
      state.news.unshift(await api('/api/news', jsonOptions('POST', data)));
      if (state.page === 'library') showPage('news');
      else render();
      showToast('Comunicado publicado no Mural Fiscal.');
    }
  } catch (error) {
    showToast(error.message, true);
  } finally {
    submit.disabled = false;
  }
});

renderProfile();
render();
refresh();
