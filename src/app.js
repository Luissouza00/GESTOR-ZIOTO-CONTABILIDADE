// =============================================================================
// ZGESTOR - Controlador Principal da Aplicação, Hub de Sistemas, Modais e Eventos
// - Honorários visível na Tela Inicial e no Menu SOMENTE para quem tem acesso
// - Delegação de Responsável em Lista Suspensa (<select>) nas Solicitações Avulsas/Tarefas
// - Seleção de Regime Tributário da Empresa nos Modelos Recorrentes (Criação e Edição)
// - Controle de Envio de Guias de Impostos (DAS Simples Nacional, DAE ICMS, DARF, FGTS)
// - Parcelamentos: Apenas Emitida e Enviada + Seletor de Status do Parcelamento
//   (Ativo, Ativo em Atraso, Encerrado por Falta de Pagamento, Encerrado por Opção)
// - Controle de CNDs (Certidões Negativas de Débitos) e Central do Cliente 360°
// =============================================================================

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function obterCompetenciaPadraoAtual(dataRef = new Date()) {
  const mesAtual = dataRef.getMonth() + 1;
  const anoAtual = dataRef.getFullYear();
  const mesComp = mesAtual === 1 ? 12 : mesAtual - 1;
  const anoComp = mesAtual === 1 ? anoAtual - 1 : anoAtual;
  return `${String(mesComp).padStart(2, '0')}/${anoComp}`;
}

const COMPETENCIA_PADRAO_INICIAL = obterCompetenciaPadraoAtual();
const ANO_PADRAO_INICIAL = Number(COMPETENCIA_PADRAO_INICIAL.split('/')[1]);

window.ZGestorApp = {
  state: {
    activeSystem: 'hub', // 'hub' (Central de Sistemas) | 'zgestor' (Sistema de Gestão)
    currentTab: 'dashboard', // Aba Visão Geral original do Sistema de Gestão intacta
    filtroHubSetorBase: 'TODOS',
    competencia: COMPETENCIA_PADRAO_INICIAL, // Sempre abre na competência em trabalho (mês anterior ao atual)
    calendarioCompetenciaAberto: false,
    anoCalendarioHeader: ANO_PADRAO_INICIAL,
    subTabTarefas: 'obrigacoes', // 'obrigacoes' | 'fechamentos_geral' | 'guias_impostos'
    anoFechamentoContabil: ANO_PADRAO_INICIAL,
    filtroSetorFechamento: 'CONTABIL',
    filtroStatusGeralAnual: 'TODOS',
    subTabParcelamentos: 'guias', // 'guias' | 'cadastros'
    subTabCentralCliente: 'arquivos_portal', // 'arquivos_portal' | 'solicitacoes_portal' | 'visao_360'
    modoVisaoPortalCliente: false,
    filtroPastaPortal: 'TODAS',
    filtroTarefaCliente: 'TODOS',
    filtroTarefaDept: 'TODOS',
    filtroTarefaModalidade: 'TODOS',
    filtroTarefaStatus: 'TODOS',
    filtroTarefaObrigacao: 'TODOS',
    filtroTarefaObrigacoes: [],
    dropdownObrigacoesAberto: false,
    filtroTarefaBusca: '',
    filtroTarefaTransmissao: 'TODAS',
    filtroTarefaCarteira: 'TODOS',
    ordenacaoTarefas: 'ALFABETICA',
    dashboardSomenteMinhas: false,
    dashboardSetorFiltro: 'TODOS',
    dashboardRotinaAba: 'tarefas',
    calendarioDiaSelecionado: null,
    filtroGuiaImpostoTipo: 'TODOS',
    filtroGuiaImpostoStatus: 'TODOS',
    filtroGuiaPreferenciaEnvio: 'TODOS',
    guiasSelecionadas: [],
    guiasSecoesColapsadas: {},
    guiasArquivadasDiasExpandidos: {},
    parcelamentoGuiasSelecionadas: [],
    tarefasSelecionadas: [],
    honorariosSelecionados: [],
    filtroCNDCliente: 'TODOS',
    filtroCNDOrgao: 'TODOS',
    filtroCNDStatus: 'TODOS',
    filtroParcelamentoBusca: '',
    filtroParcelamentoStatus: 'TODOS',
    subTabEmpresas: 'lista',
    importacaoEmpresasPreview: null,
    importacaoEmpresasAtualizar: true,
    filtroAlvaraEmpresa: 'TODAS',
    filtroAlvaraTipo: 'TODOS',
    filtroAlvaraStatus: 'TODOS',
    filtroAlvaraBusca: '',
    empresaCentralId: 'emp-01',
    filtroCentralCategoria: 'TODOS',
    filtroEmpresaBusca: '',
    filtroEmpresaRegime: 'TODOS',
    filtroHonorarioBusca: '',
    filtroHonorarioStatus: 'TODOS',
    filtroHonorarioTipo: 'TODOS',
    filtroHonorarioVencimento: 'TODOS',
    filtroHonorarioCanal: 'TODOS',
    filtroHonorarioPreferencia: 'TODOS',
    relatorioHonorarioOrdem: 'ALFABETICA',
    relatorioHonorarioCriterioCustom: 'SALDO_ABERTO_DESC',
    relatorioHonorarioOrdemManual: [],
    relatorioHonorarioBuscaManual: '',
    empresaOnboardingId: null,
    filtroOnboardingSomentePendentes: true,
    filtroOnboardingItensPendentes: false,
    rlsFiltroSetor: true,
    parcelamentoPendenteEdicao: null,
    arquivoPortalLeituraTemp: null,
    // Propriedades da Visão Notion Hub de Tarefas
    notionFiltroView: 'TODOS', // 'TODOS' | 'SIMPLES' | 'PRESUMIDO' | 'FISCAL' | 'CONTABIL' | 'PESSOAL'
    notionGruposColapsados: {}, // { 'NAO_INICIADA': false, 'PENDENTE': false, ... }
    notionSidePeekTarefaId: null,
    modoVisualizacaoTarefas: 'kanban', // 'lista' | 'kanban' | 'calendario'
    draggedTarefaId: null,
    // Modo de Simulação do Portal do Cliente para Administradores
    modoSimulacaoCliente: null,
    // Inteligência Artificial & Z-IA
    subTabIA: 'diagnostico',
    iaChatHistorico: [],
    comunicadoIAGerado: null,
    iaDiagnosticoResultado: null
  },

  init() {
    // Remove qualquer resquício de sessão antiga em localStorage para garantir tela de login na abertura
    try {
      localStorage.removeItem('zgestor_current_user_id_v1');
    } catch (_) {}

    const db = window.zgestorDB;
    if (!db.supabaseConnected && db.data.empresas && db.data.empresas.length > 0) {
      db.sincronizarSaldosAnterioresHonorarios(this.state.competencia);
      db.sincronizarPendenciasParcelamento(this.state.competencia);
    }
    const user = db.getCurrentUser();

    // Se o usuário logado for CLIENTE, trava estritamente em central_cliente
    if (user && user.cargo === 'CLIENTE') {
      this.state.currentTab = 'central_cliente';
    } else if (this.state.currentTab === 'seguranca' && (!user || user.cargo !== 'ADMIN')) {
      this.state.currentTab = 'dashboard';
    }

    // Processa ativação de convite ou retorno direto de sistema via URL (?convite=TOKEN ou ?sistema=zgestor)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('sistema') === 'zgestor' && user && user.cargo !== 'CLIENTE') {
        this.state.activeSystem = 'zgestor';
      }
      let tokenConvite = urlParams.get('convite');
      if (!tokenConvite && window.location.hash) {
        const hashMatch = window.location.hash.match(/convite=([^&]+)/);
        if (hashMatch) tokenConvite = hashMatch[1];
      }
      if (tokenConvite) {
        setTimeout(() => {
          this.processarLinkConviteURL(tokenConvite);
        }, 80);
      }
    } catch (_) {}

    document.addEventListener('click', (ev) => {
      if (this.state.calendarioCompetenciaAberto && !ev.target.closest('#competencia-calendar-wrapper')) {
        this.state.calendarioCompetenciaAberto = false;
        this.renderHeader();
      }
      if (!ev.target.closest('#wrapper-filtro-empresa')) {
        this.fecharDropdownEmpresaFiltro();
      }
      if (!ev.target.closest('#wrapper-filtro-obrigacao') && this.state.dropdownObrigacoesAberto) {
        this.state.dropdownObrigacoesAberto = false;
        const menuOb = document.getElementById('dropdown-menu-obrigacoes');
        if (menuOb) menuOb.classList.add('hidden');
      }
      if (!ev.target.closest('.zgestor-emp-combobox')) {
        this.fecharTodosComboboxEmpresa();
      }
    });
    this.initVisualizacaoTelasMenores();
    this.initTemaVisual();
    this.renderAll();
    const executarAutoSyncNuvem = () => {
      if (!db.supabaseConnected || db.supabaseConfig?.autoSync === false) return;
      if (db._pushInFlight || db._syncInFlight || db._cloudSyncTimer) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const modalAberto = Boolean(document.getElementById('modal-root')?.innerHTML?.trim());
      const tagAtiva = document.activeElement?.tagName;
      const digitando = tagAtiva === 'INPUT' || tagAtiva === 'TEXTAREA' || tagAtiva === 'SELECT';
      if (modalAberto || digitando || document.getElementById('form-cadastro-escritorio')?.dataset.editando) return;
      const atualizar = async () => {
        if (db.hasPendingCloudChanges()) {
          const envio = await db.pushToSupabase({ silent: true });
          if (!envio.ok) return envio;
        }
        return db.syncFromSupabase();
      };
      atualizar().then(res => {
        if (res && res.ok && res.atualizado && !document.getElementById('form-cadastro-escritorio')?.dataset.editando) {
          db.sincronizarSaldosAnterioresHonorarios(this.state.competencia);
          db.sincronizarPendenciasParcelamento(this.state.competencia);
          this.renderAll();
        }
      }).catch(() => {});
    };
    if (db.supabaseConnected && db.supabaseConfig?.autoSync !== false) {
      db.syncFromSupabase().then(res => {
        if (res && res.ok) {
          db.sincronizarSaldosAnterioresHonorarios(this.state.competencia);
          db.sincronizarPendenciasParcelamento(this.state.competencia);
          if (res.atualizado && !document.getElementById('form-cadastro-escritorio')?.dataset.editando) this.renderAll();
        }
      }).catch(() => {});
    }
    if (this._autoSyncInterval) clearInterval(this._autoSyncInterval);
    this._autoSyncInterval = setInterval(executarAutoSyncNuvem, 15000);
    if (typeof window !== 'undefined' && window.addEventListener && !this._autoSyncFocusBound) {
      this._autoSyncFocusBound = true;
      window.addEventListener('focus', executarAutoSyncNuvem);
      window.addEventListener('online', executarAutoSyncNuvem);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') executarAutoSyncNuvem();
        else if (db.supabaseConnected && db.supabaseConfig?.autoSync !== false && db.hasPendingCloudChanges()) {
          db.pushToSupabase({ silent: true }).catch(() => {});
        }
      });
    }
  },

  navigate(tab) {
    this.fecharMenuMobile();
    const db = window.zgestorDB;
    const user = db.getCurrentUser();

    // Se for CLIENTE ou se estiver em MODO SIMULAÇÃO DE CLIENTE:
    // Bloqueia qualquer rota interna e mantém no Portal do Cliente
    if ((user && user.cargo === 'CLIENTE') || this.state.modoSimulacaoCliente) {
      if (tab !== 'central_cliente') {
        this.showToast('Acesso restrito exclusivamente ao Portal do Cliente.', 'error');
        this.state.currentTab = 'central_cliente';
        this.renderAll();
        return;
      }
    }

    if (tab === 'honorarios' && !db.canAccessModule('honorarios', user)) {
      this.showToast('Acesso restrito: apenas Admin ou Financeiro podem acessar Honorários.', 'error');
      return;
    }
    if (tab === 'seguranca' && (!user || user.cargo !== 'ADMIN')) {
      this.showToast('Acesso restrito: apenas Administradores podem acessar Gestão de Usuários.', 'error');
      return;
    }
    this.state.currentTab = tab;
    this.renderAll();
  },

  irParaTarefa(tarefaId, empresaId) {
    const db = window.zgestorDB;
    this.state.currentTab = 'tarefas';
    this.state.subTabTarefas = 'obrigacoes';
    if (empresaId) {
      this.state.filtroTarefaCliente = empresaId;
    }
    this.renderAll();
    const emp = db.data.empresas.find(e => e.id === empresaId);
    const nome = emp ? emp.nome_fantasia : '';
    this.showToast(`Redirecionado para as tarefas ${nome ? 'de ' + nome : ''}`, 'info');
  },

  setCompetencia(novaComp) {
    this.state.competencia = novaComp;
    this.state.tarefasSelecionadas = [];
    const partes = String(novaComp || '10/2026').split('/');
    if (partes[1]) {
      this.state.anoCalendarioHeader = Number(partes[1]);
      this.state.anoFechamentoContabil = Number(partes[1]);
    }
    this.state.calendarioCompetenciaAberto = false;
    window.zgestorDB.sincronizarSaldosAnterioresHonorarios(novaComp);
    window.zgestorDB.sincronizarPendenciasParcelamento(novaComp);
    this.renderAll();
  },

  toggleCalendarioCompetencia(ev) {
    if (ev) ev.stopPropagation();
    const [m, y] = String(this.state.competencia || '10/2026').split('/');
    if (!this.state.calendarioCompetenciaAberto && y) {
      this.state.anoCalendarioHeader = Number(y);
    }
    this.state.calendarioCompetenciaAberto = !this.state.calendarioCompetenciaAberto;
    this.renderHeader();
  },

  mudarAnoCalendario(delta, ev) {
    if (ev) ev.stopPropagation();
    this.state.anoCalendarioHeader = Number(this.state.anoCalendarioHeader || 2026) + Number(delta);
    this.renderHeader();
  },

  selecionarMesCalendario(mesNum, ano, ev) {
    if (ev) ev.stopPropagation();
    const novaComp = `${String(mesNum).padStart(2, '0')}/${ano}`;
    this.setCompetencia(novaComp);
    this.showToast(`Competência alterada para ${window.zgestorDB.formatarNomeCompetencia(novaComp)} (${novaComp})!`, 'info');
  },

  passoCompetencia(deltaMes) {
    const [mStr, yStr] = String(this.state.competencia || '10/2026').split('/');
    let m = parseInt(mStr, 10) + Number(deltaMes);
    let y = parseInt(yStr, 10);
    if (m > 12) {
      m = 1;
      y += 1;
    } else if (m < 1) {
      m = 12;
      y -= 1;
    }
    const novaComp = `${String(m).padStart(2, '0')}/${y}`;
    this.setCompetencia(novaComp);
  },

  setFiltro(chave, valor) {
    this.state[chave] = valor;
    this.renderContentOnly();
  },

  setFiltroOnboardingPendentes(somentePendentes) {
    this.state.filtroOnboardingSomentePendentes = Boolean(somentePendentes);
    this.renderAll();
  },

  trocarUsuarioSessao(userId) {
    const db = window.zgestorDB;
    if (!db.isAdmin()) {
      this.showToast('Apenas Administradores podem alternar perfis de usuário.', 'error');
      throw new Error('Acesso não autorizado para troca de usuário.');
    }
    db.setCurrentUser(userId);
    const user = db.getCurrentUser();
    if (this.state.currentTab === 'honorarios' && !db.canAccessModule('honorarios', user)) {
      this.state.currentTab = 'dashboard';
    }
    this.showToast(`Sessão alterada para ${user.nome} (${user.departamento}).`, 'info');
    this.renderAll();
  },

  showToast(msg, tipo = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const colors = {
      success: 'bg-emerald-600 text-white',
      error: 'bg-rose-600 text-white',
      info: 'bg-slate-900 text-white'
    };
    const el = document.createElement('div');
    el.className = `px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 transition-all duration-300 ${colors[tipo] || colors.info}`;
    el.innerHTML = `<span>${msg}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      if (el && el.style) el.style.opacity = '0';
      setTimeout(() => { if (el && typeof el.remove === 'function') el.remove(); }, 300);
    }, 4200);
  },

  renderAll() {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const authScreen = document.getElementById('app-auth-screen');
    const hubScreen = document.getElementById('app-hub-screen');
    const authWrapper = document.getElementById('app-authenticated');
    const sidebar = document.getElementById('main-sidebar');
    const bannerContainer = document.getElementById('simulacao-portal-banner');

    if (!user) {
      if (hubScreen) {
        hubScreen.hidden = true;
        hubScreen.classList.add('hidden');
        hubScreen.innerHTML = '';
      }
      if (authWrapper) {
        authWrapper.hidden = true;
        authWrapper.classList.add('hidden');
      }
      if (bannerContainer) bannerContainer.innerHTML = '';
      if (authScreen) {
        authScreen.hidden = false;
        authScreen.classList.remove('hidden');
        authScreen.innerHTML = window.ZGestorViews.renderLogin(this.state);
        if (window.lucide) window.lucide.createIcons();
        this.agendarAtualizacaoRolagemHorizontal();
      }
      return;
    }

    if (authScreen) {
      authScreen.hidden = true;
      authScreen.classList.add('hidden');
      authScreen.innerHTML = '';
    }

    const isCliente = user.cargo === 'CLIENTE';
    const isSimulacao = Boolean(this.state.modoSimulacaoCliente && this.state.modoSimulacaoCliente.ativo);

    // TELA INDEPENDENTE DO HUB DE SISTEMAS (Separada do Sistema ZGestor)
    if (!isCliente && !isSimulacao && this.state.activeSystem === 'hub' && hubScreen) {
      if (authWrapper) {
        authWrapper.hidden = true;
        authWrapper.classList.add('hidden');
      }
      hubScreen.hidden = false;
      hubScreen.classList.remove('hidden');
      hubScreen.innerHTML = window.ZGestorViews.renderHub(this.state);
      if (window.lucide) window.lucide.createIcons();
      this.agendarAtualizacaoRolagemHorizontal();
      return;
    }

    if (hubScreen) {
      hubScreen.hidden = true;
      hubScreen.classList.add('hidden');
      hubScreen.innerHTML = '';
    }
    if (authWrapper) {
      authWrapper.hidden = false;
      authWrapper.classList.remove('hidden');
    }

    // Se o perfil for "Cliente" ou estiver em Modo Simulação:
    // 1. Redireciona exclusivamente para o Portal do Cliente
    // 2. Oculta COMPLETAMENTE o menu lateral interno do escritório
    if (isCliente || isSimulacao) {
      this.state.currentTab = 'central_cliente';
      if (sidebar) {
        sidebar.hidden = true;
        sidebar.classList.add('hidden');
      }
    } else {
      if (sidebar) {
        sidebar.hidden = false;
        sidebar.classList.remove('hidden');
      }
    }

    // Renderiza banner discreto de simulação no topo se estiver ativo
    if (bannerContainer) {
      if (isSimulacao) {
        const sim = this.state.modoSimulacaoCliente;
        bannerContainer.innerHTML = `
          <div class="bg-amber-500 text-slate-950 px-4 py-2.5 flex items-center justify-between shadow-md text-xs font-bold w-full border-b border-amber-600 sticky top-0 z-50">
            <div class="flex items-center gap-2.5">
              <div class="w-6 h-6 rounded-lg bg-slate-950 text-amber-400 flex items-center justify-center font-bold text-[11px] shrink-0">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i>
              </div>
              <span>Modo Simulação: Visualizando como <strong>${sim.clienteNome}</strong> (${sim.empresaNome})</span>
            </div>
            <button
              type="button"
              onclick="ZGestorApp.encerrarSimulacaoCliente()"
              class="px-3.5 py-1.5 bg-slate-950 hover:bg-slate-900 text-amber-400 hover:text-amber-300 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shadow-sm cursor-pointer">
              <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
              <span>Voltar para Administração</span>
            </button>
          </div>
        `;
      } else if (db.modoHomologacaoLocal) {
        bannerContainer.innerHTML = `
          <div class="bg-teal-900 text-teal-50 px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold w-full border-b border-teal-700">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 font-black text-[10px] uppercase tracking-wider">🧪 Homologação Local</span>
              <span>Ambiente isolado no seu PC (<strong>dev-local</strong>) — Nenhuma alteração aqui afeta o sistema oficial do escritório nem consome Vercel/Supabase.</span>
            </div>
            <span class="font-mono text-[10px] text-teal-200">Oficial intacto em v1.5.4</span>
          </div>
        `;
      } else {
        bannerContainer.innerHTML = '';
      }
    }

    if (!isCliente && !isSimulacao) {
      this.renderSidebar();
    }
    this.renderHeader();
    this.renderContentOnly();
  },

  submitLogin(e) {
    e.preventDefault();
    try {
      const email = document.getElementById('login-email').value.trim();
      const senha = document.getElementById('login-senha').value.trim();
      const db = window.zgestorDB;
      const user = db.login(email, senha);
      this.showToast(`Bem-vindo(a), ${user.nome}!`, 'success');

      // Roteamento pós-login:
      // Se for Cliente: redireciona diretamente e exclusivamente para o Portal do Cliente
      // Se for Escritório (Admin/Colaborador): abre o Hub de Sistemas (e mantém currentTab = 'dashboard' intacta para quando entrar no ZGestor)
      if (user.cargo === 'CLIENTE') {
        this.state.activeSystem = 'zgestor';
        this.state.currentTab = 'central_cliente';
      } else {
        this.state.activeSystem = 'hub';
        this.state.currentTab = 'dashboard';
      }

      this.renderAll();

      // Garante hidratação imediata dos dados da nuvem ao logar em qualquer navegador/dispositivo
      if (db.supabaseConnected && db.supabaseConfig?.autoSync !== false) {
        db.syncFromSupabase().then(res => {
          if (res && res.ok) {
            db.sincronizarSaldosAnterioresHonorarios(this.state.competencia);
            db.sincronizarPendenciasParcelamento(this.state.competencia);
            this.renderAll();
          }
        }).catch(() => {});
      }
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  limparFiltrosHonorarios() {
    this.state.filtroHonorarioBusca = '';
    this.state.filtroHonorarioStatus = 'TODOS';
    this.state.filtroHonorarioTipo = 'TODOS';
    this.state.filtroHonorarioVencimento = 'TODOS';
    this.state.filtroHonorarioCanal = 'TODOS';
    this.state.filtroHonorarioPreferencia = 'TODOS';
    this.renderContentOnly();
  },

  // ===========================================================================
  // MODAL RÁPIDO DE PREFERÊNCIA DE ENVIO DO CLIENTE (EXCLUSIVO PARA OPERADORES)
  // ===========================================================================
  openModalPreferenciaEnvio(empresaId, competenciaRef = null) {
    const db = window.zgestorDB;
    if (!db.ehOperadorInterno || !db.ehOperadorInterno()) {
      this.showToast('Informação interna restrita aos operadores do escritório.', 'error');
      return;
    }
    const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(empresaId) : (db.data.empresas || []).find(e => e.id === empresaId);
    if (!emp) return;

    const compInicial = competenciaRef || this.state.competencia || '10/2026';
    const prefAtual = db.obterPreferenciaEnvioEmpresa(emp, compInicial) || { canal: 'NAO_DEFINIDO', observacao: '' };
    const historico = Array.isArray(emp.historico_preferencia_envio)
      ? [...emp.historico_preferencia_envio].sort((a, b) => db.compararCompetencias(b.competencia_inicio, a.competencia_inicio))
      : [];

    const mapLabels = {
      IMPRESSO: '🖨️ Impresso (Office Boy)',
      WHATSAPP: '💬 WhatsApp',
      EMAIL: '✉️ E-mail',
      NAO_DEFINIDO: '⚪ Não definido'
    };

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                🔒 Visível Somente para Operadores
              </span>
              <h3 class="text-base font-bold text-slate-900 mt-1">Preferência de Envio do Cliente</h3>
              <p class="text-xs text-slate-500">Guias de impostos, documentos e recibos de honorários</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitPreferenciaEnvio(event, '${escapeHtml(emp.id)}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div class="font-bold text-slate-900">${emp.codigo_interno ? `<span class="font-mono text-indigo-700 mr-1">${escapeHtml(String(emp.codigo_interno).replace(/^#+/, ''))}</span>` : ''}${escapeHtml(emp.razao_social || emp.nome_fantasia)}</div>
              <div class="text-[11px] text-slate-500 font-mono mt-0.5">CNPJ: ${escapeHtml(emp.cnpj || '—')}${emp.telefone ? ` • Tel: ${escapeHtml(emp.telefone)}` : ''}${emp.email ? ` • ${escapeHtml(emp.email)}` : ''}</div>
            </div>

            <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
              <label class="block font-bold text-indigo-950">Válido a partir da Competência (Mês/Ano) *</label>
              <input
                id="f-pref-comp"
                type="text"
                required
                value="${escapeHtml(compInicial)}"
                placeholder="MM/AAAA (ex: 10/2026)"
                class="w-40 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 font-mono font-extrabold text-indigo-950"
              />
              <p class="text-[10px] text-indigo-800">
                A preferência escolhida valerá <strong>deste mês para frente</strong> até que seja alterada novamente em algum mês futuro (mantendo o histórico dos meses anteriores).
              </p>
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-2">Por onde o cliente prefere receber? *</label>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="f-pref-canal" value="IMPRESSO" ${prefAtual.canal === 'IMPRESSO' ? 'checked' : ''} onchange="ZGestorApp.aoTrocarCanalPreferenciaEnvio(this.value)" class="sr-only peer" />
                  <div class="p-3 rounded-xl border-2 text-center transition peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:text-blue-950 border-slate-200 hover:border-slate-300 font-bold">
                    <div class="text-base">🖨️</div>
                    <div class="mt-0.5">Impresso</div>
                    <div class="text-[10px] font-normal text-slate-500">Protocolo / Office Boy</div>
                  </div>
                </label>

                <label class="cursor-pointer">
                  <input type="radio" name="f-pref-canal" value="WHATSAPP" ${prefAtual.canal === 'WHATSAPP' || prefAtual.canal === 'NAO_DEFINIDO' ? 'checked' : ''} onchange="ZGestorApp.aoTrocarCanalPreferenciaEnvio(this.value)" class="sr-only peer" />
                  <div class="p-3 rounded-xl border-2 text-center transition peer-checked:border-emerald-600 peer-checked:bg-emerald-50 peer-checked:text-emerald-950 border-slate-200 hover:border-slate-300 font-bold">
                    <div class="text-base">💬</div>
                    <div class="mt-0.5">WhatsApp</div>
                    <div class="text-[10px] font-normal text-slate-500">Envio digital c/ obs.</div>
                  </div>
                </label>

                <label class="cursor-pointer">
                  <input type="radio" name="f-pref-canal" value="EMAIL" ${prefAtual.canal === 'EMAIL' ? 'checked' : ''} onchange="ZGestorApp.aoTrocarCanalPreferenciaEnvio(this.value)" class="sr-only peer" />
                  <div class="p-3 rounded-xl border-2 text-center transition peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-950 border-slate-200 hover:border-slate-300 font-bold">
                    <div class="text-base">✉️</div>
                    <div class="mt-0.5">E-mail</div>
                    <div class="text-[10px] font-normal text-slate-500">Envio digital c/ obs.</div>
                  </div>
                </label>
              </div>
            </div>

            <div id="wrap-pref-obs">
              <label class="block font-bold text-slate-800 mb-1">
                Observação Interna para os Operadores (WhatsApp / E-mail / Destinatário)
              </label>
              <textarea
                id="f-pref-obs"
                rows="2"
                placeholder="Ex: Enviar no WhatsApp (33) 99999-0000 falar c/ Maria, ou e-mail financeiro@empresa.com.br..."
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium focus:border-indigo-500 focus:outline-none"
              >${escapeHtml(prefAtual.observacao || '')}</textarea>
            </div>

            ${historico.length > 0 ? `
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div class="text-[10px] font-bold uppercase text-slate-500">Histórico de Vigência Salvo por Competência:</div>
                <div class="divide-y divide-slate-200/70">
                  ${historico.map(it => `
                    <div class="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <div>
                        <span class="font-mono font-extrabold text-indigo-800">De ${escapeHtml(it.competencia_inicio)} em diante:</span>
                        <strong class="ml-1 text-slate-900">${mapLabels[it.canal] || it.canal}</strong>
                        ${it.observacao ? `<span class="text-slate-600"> — ${escapeHtml(it.observacao)}</span>` : ''}
                      </div>
                      <button
                        type="button"
                        onclick="ZGestorApp.excluirHistoricoPreferenciaEnvio('${escapeHtml(emp.id)}', '${escapeHtml(it.competencia_inicio)}')"
                        class="text-rose-500 hover:text-rose-700 font-bold px-1.5 cursor-pointer"
                        title="Remover este marco de competência">
                        ×
                      </button>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div class="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onclick="ZGestorApp.limparPreferenciaEnvioMes('${escapeHtml(emp.id)}')"
                class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold cursor-pointer">
                Deixar Sem Preferência
              </button>
              <div class="flex items-center gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow cursor-pointer">
                  Salvar Preferência
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  aoTrocarCanalPreferenciaEnvio(canal) {
    const obsEl = document.getElementById('f-pref-obs');
    if (!obsEl) return;
    if (canal === 'WHATSAPP') {
      obsEl.placeholder = 'Ex: Enviar no WhatsApp (33) 99999-0000 (Financeiro / Sócio)...';
    } else if (canal === 'EMAIL') {
      obsEl.placeholder = 'Ex: Enviar p/ financeiro@empresa.com.br c/ cópia p/ socio@empresa.com.br...';
    } else {
      obsEl.placeholder = 'Ex: Entregar na recepção em horário comercial (opcional)...';
    }
  },

  submitPreferenciaEnvio(e, empresaId) {
    e.preventDefault();
    try {
      const comp = document.getElementById('f-pref-comp')?.value.trim() || this.state.competencia;
      const canal = document.querySelector('input[name="f-pref-canal"]:checked')?.value || 'WHATSAPP';
      const obs = document.getElementById('f-pref-obs')?.value.trim() || '';
      window.zgestorDB.salvarPreferenciaEnvioEmpresa(empresaId, comp, canal, obs);
      this.closeModal();
      this.showToast(`Preferência de envio salva de ${comp} em diante!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  limparPreferenciaEnvioMes(empresaId) {
    try {
      const comp = document.getElementById('f-pref-comp')?.value.trim() || this.state.competencia;
      window.zgestorDB.salvarPreferenciaEnvioEmpresa(empresaId, comp, 'NAO_DEFINIDO', '');
      this.closeModal();
      this.showToast(`Preferência de envio limpa de ${comp} em diante.`, 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirHistoricoPreferenciaEnvio(empresaId, compInicio) {
    try {
      window.zgestorDB.removerHistoricoPreferenciaEnvio(empresaId, compInicio);
      this.openModalPreferenciaEnvio(empresaId, this.state.competencia);
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // COMBOBOX REUTILIZÁVEL DE BUSCA DE EMPRESA (POR RAZÃO SOCIAL, CÓDIGO OU CNPJ)
  // ===========================================================================
  _formatarLabelComboboxEmpresa(emp) {
    if (!emp) return '';
    const cod = String(emp.codigo_interno || '').replace(/^#+/, '').trim();
    const razao = emp.razao_social || emp.nome_fantasia || '';
    return `${cod ? cod + ' — ' : ''}${razao} (${emp.cnpj || ''})`;
  },

  abrirComboboxEmpresa(uid) {
    document.querySelectorAll('.zgestor-emp-combobox').forEach(wrap => {
      if (wrap.getAttribute('data-cbx-uid') !== uid) {
        const m = document.getElementById('emp-cbx-menu-' + wrap.getAttribute('data-cbx-uid'));
        if (m) m.classList.add('hidden');
      }
    });
    const wrap = document.getElementById('emp-cbx-wrap-' + uid);
    const menu = document.getElementById('emp-cbx-menu-' + uid);
    const searchInput = document.getElementById('emp-cbx-search-' + uid);
    const hiddenInput = wrap ? document.getElementById(wrap.getAttribute('data-input-id')) : null;
    if (!wrap || !menu) return;
    menu.classList.remove('hidden');

    const db = window.zgestorDB;
    const empAtual = hiddenInput ? (db.data.empresas || []).find(e => e.id === hiddenInput.value) : null;
    const labelAtual = this._formatarLabelComboboxEmpresa(empAtual);
    const termo = (searchInput && searchInput.value !== labelAtual) ? searchInput.value : '';
    this.renderOpcoesComboboxEmpresa(uid, termo);
  },

  toggleComboboxEmpresa(uid) {
    const menu = document.getElementById('emp-cbx-menu-' + uid);
    const searchInput = document.getElementById('emp-cbx-search-' + uid);
    if (!menu) return;
    if (menu.classList.contains('hidden')) {
      this.abrirComboboxEmpresa(uid);
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
    } else {
      this.fecharComboboxEmpresa(uid);
    }
  },

  fecharComboboxEmpresa(uid) {
    const wrap = document.getElementById('emp-cbx-wrap-' + uid);
    const menu = document.getElementById('emp-cbx-menu-' + uid);
    const searchInput = document.getElementById('emp-cbx-search-' + uid);
    if (menu) menu.classList.add('hidden');
    if (!wrap || !searchInput) return;
    const hiddenInput = document.getElementById(wrap.getAttribute('data-input-id'));
    const allowAll = wrap.getAttribute('data-allow-all') === '1';
    const allVal = wrap.getAttribute('data-all-val') || 'TODOS';
    if (hiddenInput) {
      if (allowAll && hiddenInput.value === allVal) {
        searchInput.value = '';
      } else {
        const emp = (window.zgestorDB.data.empresas || []).find(e => e.id === hiddenInput.value);
        if (emp) searchInput.value = this._formatarLabelComboboxEmpresa(emp);
      }
    }
  },

  fecharTodosComboboxEmpresa() {
    document.querySelectorAll('.zgestor-emp-combobox').forEach(wrap => {
      const uid = wrap.getAttribute('data-cbx-uid');
      const menu = document.getElementById('emp-cbx-menu-' + uid);
      if (menu && !menu.classList.contains('hidden')) {
        this.fecharComboboxEmpresa(uid);
      }
    });
  },

  filtrarComboboxEmpresa(uid, termo) {
    const menu = document.getElementById('emp-cbx-menu-' + uid);
    if (menu && menu.classList.contains('hidden')) menu.classList.remove('hidden');
    this.renderOpcoesComboboxEmpresa(uid, termo);
  },

  renderOpcoesComboboxEmpresa(uid, termo = '') {
    const wrap = document.getElementById('emp-cbx-wrap-' + uid);
    const menu = document.getElementById('emp-cbx-menu-' + uid);
    if (!wrap || !menu) return;
    const hiddenInput = document.getElementById(wrap.getAttribute('data-input-id'));
    const selectedId = hiddenInput ? hiddenInput.value : '';
    const allowAll = wrap.getAttribute('data-allow-all') === '1';
    const allVal = wrap.getAttribute('data-all-val') || 'TODOS';
    const allLabel = wrap.getAttribute('data-all-label') || 'Todas as Empresas';

    const db = window.zgestorDB;
    const q = String(termo || '').toLowerCase().trim();
    const qNum = q.replace(/\D/g, '');

    let lista = db.data.empresas.filter(e => !e.cadastro_excluido);
    if (q) {
      lista = lista.filter(e => {
        const cod = String(e.codigo_interno || '').replace(/^#+/, '').toLowerCase();
        const razao = String(e.razao_social || '').toLowerCase();
        const fantasia = String(e.nome_fantasia || '').toLowerCase();
        const cnpjFmt = String(e.cnpj || '').toLowerCase();
        const cnpjNum = cnpjFmt.replace(/\D/g, '');
        if (cod.includes(q) || razao.includes(q) || fantasia.includes(q) || cnpjFmt.includes(q)) return true;
        if (qNum.length >= 2 && (cnpjNum.includes(qNum) || cod === qNum)) return true;
        return false;
      });
    }

    let html = '';
    if (allowAll) {
      const selAll = selectedId === allVal;
      html += `
        <div
          onclick="ZGestorApp.selecionarComboboxEmpresa('${uid}', '${escapeHtml(allVal)}')"
          class="px-3 py-2 cursor-pointer flex items-center justify-between transition ${selAll ? 'bg-indigo-50 font-bold text-indigo-900' : 'hover:bg-slate-50 text-slate-700'}">
          <span>🌐 <strong>${escapeHtml(allLabel)}</strong></span>
          ${selAll ? '<span class="text-[10px] font-bold text-indigo-600">✓</span>' : ''}
        </div>
      `;
    }

    if (lista.length === 0) {
      html += `<div class="p-3 text-center text-slate-400">Nenhuma empresa encontrada para "${escapeHtml(termo)}"</div>`;
    } else {
      html += lista.map(e => {
        const cod = String(e.codigo_interno || '').replace(/^#+/, '').trim();
        const razao = e.razao_social || e.nome_fantasia || '—';
        const sel = e.id === selectedId;
        return `
          <div
            onclick="ZGestorApp.selecionarComboboxEmpresa('${uid}', '${escapeHtml(e.id)}')"
            class="px-3 py-2 cursor-pointer transition ${sel ? 'bg-indigo-50 border-l-4 border-indigo-600 text-indigo-950 font-bold' : 'hover:bg-slate-50 text-slate-800'}">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                ${cod ? `<span class="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[10px] font-extrabold shrink-0">${escapeHtml(cod)}</span>` : ''}
                <span class="font-bold truncate">${escapeHtml(razao)}</span>
              </div>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold shrink-0">${escapeHtml(e.regime_tributario || '')}</span>
            </div>
            <div class="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
              CNPJ: ${escapeHtml(e.cnpj || '—')}${e.nome_fantasia && e.nome_fantasia !== razao ? ` • Fantasia: ${escapeHtml(e.nome_fantasia)}` : ''}
            </div>
          </div>
        `;
      }).join('');
    }
    menu.innerHTML = html;
  },

  selecionarComboboxEmpresa(uid, valor) {
    const wrap = document.getElementById('emp-cbx-wrap-' + uid);
    const menu = document.getElementById('emp-cbx-menu-' + uid);
    const searchInput = document.getElementById('emp-cbx-search-' + uid);
    if (!wrap) return;
    const hiddenInput = document.getElementById(wrap.getAttribute('data-input-id'));
    const allowAll = wrap.getAttribute('data-allow-all') === '1';
    const allVal = wrap.getAttribute('data-all-val') || 'TODOS';
    if (hiddenInput) hiddenInput.value = valor;

    if (searchInput) {
      if (allowAll && valor === allVal) {
        searchInput.value = '';
      } else {
        const emp = (window.zgestorDB.data.empresas || []).find(e => e.id === valor);
        searchInput.value = this._formatarLabelComboboxEmpresa(emp);
      }
    }
    if (menu) menu.classList.add('hidden');

    const onChangeCode = wrap.getAttribute('data-onchange') || '';
    if (onChangeCode) {
      if (onChangeCode.includes('aoMudarEmpresaModalGuia')) {
        this.aoMudarEmpresaModalGuia(valor);
      } else if (onChangeCode.includes('selecionarEmpresaCentral')) {
        this.selecionarEmpresaCentral(valor);
      } else if (onChangeCode.includes('setFiltroAlvaraEmpresa')) {
        this.setFiltroAlvaraEmpresa(valor);
      } else if (onChangeCode.includes('filtroTarefaCliente')) {
        this.setFiltro('filtroTarefaCliente', valor);
      } else if (onChangeCode.includes('filtroCNDCliente')) {
        this.setFiltro('filtroCNDCliente', valor);
      }
    }
  },

  aoTeclarComboboxEmpresa(ev, uid) {
    if (ev.key === 'Escape') {
      this.fecharComboboxEmpresa(uid);
      return;
    }
    if (ev.key === 'Enter') {
      const wrap = document.getElementById('emp-cbx-wrap-' + uid);
      const menu = document.getElementById('emp-cbx-menu-' + uid);
      if (!wrap || !menu || menu.classList.contains('hidden')) return;
      ev.preventDefault();
      const searchInput = document.getElementById('emp-cbx-search-' + uid);
      const q = String(searchInput ? searchInput.value : '').toLowerCase().trim();
      const qNum = q.replace(/\D/g, '');
      const allowAll = wrap.getAttribute('data-allow-all') === '1';
      const allVal = wrap.getAttribute('data-all-val') || 'TODOS';
      if (!q && allowAll) {
        this.selecionarComboboxEmpresa(uid, allVal);
        return;
      }
      const encontrada = (window.zgestorDB.data.empresas || []).find(e => {
        const cod = String(e.codigo_interno || '').replace(/^#+/, '').toLowerCase();
        const razao = String(e.razao_social || '').toLowerCase();
        const fantasia = String(e.nome_fantasia || '').toLowerCase();
        const cnpjNum = String(e.cnpj || '').replace(/\D/g, '');
        return cod === q || razao.includes(q) || fantasia.includes(q) || (qNum.length >= 2 && cnpjNum.includes(qNum));
      });
      if (encontrada) {
        this.selecionarComboboxEmpresa(uid, encontrada.id);
      }
    }
  },

  logout() {
    this.state.modoSimulacaoCliente = null;
    window.zgestorDB.logout();
    this.showToast('Sessão encerrada com segurança.', 'info');
    this.renderAll();
  },

  iniciarSimulacaoCliente(clienteId) {
    const db = window.zgestorDB;
    const adminAtual = db.getCurrentUser();
    if (!adminAtual || adminAtual.cargo !== 'ADMIN') {
      this.showToast('Apenas Administradores podem testar o Portal do Cliente.', 'error');
      return;
    }
    const cli = (db.data.profiles || []).find(p => p.id === clienteId && p.cargo === 'CLIENTE');
    if (!cli) {
      this.showToast('Perfil do cliente não encontrado.', 'error');
      return;
    }
    const emp = db.data.empresas.find(e => e.id === cli.empresa_id);

    this.state.modoSimulacaoCliente = {
      ativo: true,
      adminOriginalId: adminAtual.id,
      clienteId: cli.id,
      clienteNome: cli.nome,
      empresaNome: emp ? emp.nome_fantasia : 'Empresa Vinculada'
    };

    // Altera a sessão para o cliente com RLS ativado
    db.setCurrentUser(cli.id);
    this.state.currentTab = 'central_cliente';
    this.showToast(`Modo Simulação ativado: visualizando como ${cli.nome}`, 'info');
    this.renderAll();
  },

  encerrarSimulacaoCliente() {
    if (!this.state.modoSimulacaoCliente) return;
    const adminId = this.state.modoSimulacaoCliente.adminOriginalId;
    const db = window.zgestorDB;
    this.state.modoSimulacaoCliente = null;
    db.setCurrentUser(adminId, true);
    this.state.currentTab = 'seguranca';
    this.state.subTabSeguranca = 'clientes';
    this.showToast('Modo Simulação encerrado. Painel administrativo restaurado.', 'success');
    this.renderAll();
  },

  preencherLoginDemo(email, senha = '123456') {
    const emailEl = document.getElementById('login-email');
    const senhaEl = document.getElementById('login-senha');
    if (emailEl) emailEl.value = email;
    if (senhaEl) senhaEl.value = senha;
    this.showToast(`Credencial preenchida: ${email}`, 'info');
  },

  toggleVerSenha() {
    const senhaEl = document.getElementById('login-senha');
    const iconEl = document.getElementById('icon-ver-senha');
    if (!senhaEl) return;
    if (senhaEl.type === 'password') {
      senhaEl.type = 'text';
      if (iconEl) iconEl.setAttribute('data-lucide', 'eye-off');
    } else {
      senhaEl.type = 'password';
      if (iconEl) iconEl.setAttribute('data-lucide', 'eye');
    }
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  toggleSidebar() {
    this.state.sidebarCollapsed = !this.state.sidebarCollapsed;
    this.renderSidebar();
  },

  abrirMenuMobile() {
    const sb = document.getElementById('main-sidebar');
    const backdrop = document.getElementById('mobile-sidebar-backdrop');
    if (sb) {
      sb.classList.remove('-translate-x-full');
      sb.classList.add('translate-x-0');
    }
    if (backdrop) backdrop.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  fecharMenuMobile() {
    const sb = document.getElementById('main-sidebar');
    const backdrop = document.getElementById('mobile-sidebar-backdrop');
    if (sb) {
      sb.classList.add('-translate-x-full');
      sb.classList.remove('translate-x-0');
    }
    if (backdrop) backdrop.classList.add('hidden');
  },

  // Validação centralizada de arquivos de upload (extensões e limite de 15 MB)
  validarArquivoUpload(file, formatosPermitidos, maxMb = 15) {
    if (!file) return { valido: false, erro: 'Nenhum arquivo selecionado.' };
    const maxBytes = maxMb * 1024 * 1024;
    if (file.size > maxBytes) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      return {
        valido: false,
        erro: `O arquivo "${file.name}" possui ${mb} MB e ultrapassa o limite máximo permitido de ${maxMb} MB.`
      };
    }
    const ext = '.' + (file.name || '').split('.').pop().toLowerCase();
    const permitidos = formatosPermitidos.map(f => f.toLowerCase());
    if (!permitidos.includes(ext)) {
      return {
        valido: false,
        erro: `Formato de arquivo "${ext}" não suportado. Formatos aceitos: ${formatosPermitidos.join(', ')}.`
      };
    }
    return { valido: true, extensao: ext };
  },

  // Identificador visual e ícones para arquivos por extensão
  obterIconeEBadgeArquivo(nomeOuExt) {
    const ext = (nomeOuExt || '').split('.').pop().toLowerCase();
    if (ext === 'pdf') {
      return {
        icone: 'file-text',
        corTexto: 'text-rose-600',
        corBg: 'bg-rose-50',
        corBorder: 'border-rose-200',
        tipoLabel: 'PDF',
        mime: 'application/pdf'
      };
    }
    if (ext === 'xml') {
      return {
        icone: 'file-code',
        corTexto: 'text-amber-600',
        corBg: 'bg-amber-50',
        corBorder: 'border-amber-200',
        tipoLabel: 'XML',
        mime: 'application/xml'
      };
    }
    if (['xlsx', 'xls', 'csv'].includes(ext)) {
      return {
        icone: 'file-spreadsheet',
        corTexto: 'text-emerald-600',
        corBg: 'bg-emerald-50',
        corBorder: 'border-emerald-200',
        tipoLabel: ext.toUpperCase(),
        mime: 'application/vnd.ms-excel'
      };
    }
    if (['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext)) {
      return {
        icone: 'image',
        corTexto: 'text-blue-600',
        corBg: 'bg-blue-50',
        corBorder: 'border-blue-200',
        tipoLabel: ext.toUpperCase(),
        mime: 'image/' + (ext === 'jpg' ? 'jpeg' : ext)
      };
    }
    return {
      icone: 'file',
      corTexto: 'text-slate-600',
      corBg: 'bg-slate-50',
      corBorder: 'border-slate-200',
      tipoLabel: ext ? ext.toUpperCase() : 'DOC',
      mime: 'application/octet-stream'
    };
  },

  renderSidebar() {
    const sb = document.getElementById('sidebar-nav');
    if (!sb) return;
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const canSeeHon = db.canAccessModule('honorarios', user);
    const isAdmin = Boolean(user && (user.cargo === 'ADMIN' || db.isAdmin(user)));
    const tab = this.state.currentTab;
    const collapsed = Boolean(this.state.sidebarCollapsed);

    const esc = db.getEscritorioConfig();
    const brandTitleEl = document.getElementById('sidebar-brand-title');
    const brandSubEl = document.getElementById('sidebar-brand-subtitle');
    const brandLogoEl = document.getElementById('sidebar-brand-logo');
    if (brandTitleEl) brandTitleEl.textContent = esc.marca_titulo || 'ZIOTO';
    if (brandSubEl) brandSubEl.textContent = esc.marca_subtitulo || 'CONTABILIDADE';
    if (brandLogoEl) brandLogoEl.src = esc.logo_customizada || './assets/icone-zioto.png';

    // Ajusta a largura e classes visuais da Sidebar em todas as telas desktop (md, lg e xl)
    const sidebarEl = document.getElementById('main-sidebar');
    const headerBarEl = document.getElementById('sidebar-header-bar');
    const brandBlockEl = document.getElementById('sidebar-brand-block');
    const brandTexts = (typeof document.querySelectorAll === 'function') ? document.querySelectorAll('.sidebar-brand-text') : [];
    const toggleBtnEl = document.getElementById('sidebar-toggle-btn');
    const versionEl = document.getElementById('sidebar-system-version');
    const versionCollapsedEl = document.getElementById('sidebar-collapsed-version');
    const versaoAtual = window.ZGESTOR_VERSION || 'v1.5.37';

    if (versionEl) versionEl.textContent = versaoAtual;
    if (versionCollapsedEl) {
      versionCollapsedEl.textContent = versaoAtual;
      if (collapsed) versionCollapsedEl.classList.remove('hidden');
      else versionCollapsedEl.classList.add('hidden');
    }

    if (sidebarEl) {
      if (collapsed) {
        sidebarEl.classList.remove('md:w-56', 'lg:w-56', 'xl:w-60');
        sidebarEl.classList.add('md:w-20', 'lg:w-20', 'xl:w-20');
      } else {
        sidebarEl.classList.remove('md:w-20', 'lg:w-20', 'xl:w-20');
        sidebarEl.classList.add('md:w-56', 'lg:w-56', 'xl:w-60');
      }
    }

    if (headerBarEl) {
      if (collapsed) {
        headerBarEl.classList.remove('p-3.5', 'justify-between');
        headerBarEl.classList.add('py-3', 'px-2', 'flex-col', 'justify-center');
      } else {
        headerBarEl.classList.remove('py-3', 'px-2', 'flex-col', 'justify-center');
        headerBarEl.classList.add('p-3.5', 'justify-between');
      }
    }

    if (brandBlockEl) {
      if (collapsed) {
        brandBlockEl.classList.remove('flex-1');
        brandBlockEl.classList.add('justify-center');
      } else {
        brandBlockEl.classList.remove('justify-center');
        brandBlockEl.classList.add('flex-1');
      }
    }

    if (brandTexts && brandTexts.forEach) {
      brandTexts.forEach(el => {
        if (collapsed) el.classList.add('hidden');
        else el.classList.remove('hidden');
      });
    }

    if (toggleBtnEl) {
      toggleBtnEl.title = collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral';
      toggleBtnEl.innerHTML = collapsed
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m13 17 5-5-5-5"/><path d="m6 17 5-5-5-5"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/></svg>';
    }

    // Rodapé técnico: exibido SOMENTE para Administrador
    const footerEl = document.getElementById('sidebar-technical-footer');
    if (footerEl) {
      if (!isAdmin) {
        if (footerEl.style) footerEl.style.display = 'none';
        else footerEl.hidden = true;
      } else {
        if (footerEl.style) footerEl.style.display = 'block';
        else footerEl.hidden = false;
        const footerTexts = (footerEl.querySelectorAll && typeof footerEl.querySelectorAll === 'function') ? footerEl.querySelectorAll('.sidebar-footer-text') : [];
        if (footerTexts && footerTexts.forEach) {
          footerTexts.forEach(el => {
            if (collapsed) el.classList.add('hidden');
            else el.classList.remove('hidden');
          });
        }
      }
    }

    // Alertas numéricos REAIS (badges visuais APENAS para contagens de alertas)
    const pendentesOnbCount = db.data.empresas ? db.data.empresas.filter(e => {
      const prog = db.obterProgressoOnboarding(e.id);
      return e.status === 'EM_ONBOARDING' && !prog.completo;
    }).length : 0;

    const cndsAlertas = db.getCNDs().filter(c => {
      const cod = db.calcularStatusValidadeCND(c).codigo;
      return cod === 'VENCIDA' || cod === 'PENDENCIA' || cod === 'VENCENDO';
    }).length;

    const parcAlertas = db.data.parcelamentos ? db.data.parcelamentos.filter(p =>
      p.status === 'EM_ATRASO' || p.status === 'ENCERRADO_FALTA_PAGAMENTO'
    ).length : 0;

    const alvarasAlertas = (db.data.alvaras || []).filter(a => {
      const cod = db.calcularStatusAlvara(a).codigo;
      return cod === 'VENCIDO' || cod === 'VENCENDO' || cod === 'ATENCAO';
    }).length;

    const chamadosPendentes = db.data.solicitacoes_portal ? db.data.solicitacoes_portal.filter(s =>
      s.status === 'ABERTA' || s.status === 'EM_ANDAMENTO'
    ).length : 0;

    // 4 BLOCOS COM SUBTÍTULOS DISCRETOS EM CAIXA ALTA
    const blocos = [
      {
        titulo: 'PRINCIPAL',
        itens: [
          { id: 'dashboard', label: 'Visão Geral', icon: 'layout-dashboard', badge: null },
          { id: 'inteligencia_ia', label: 'Assistente IA & Análises', icon: 'sparkles', badge: 'Novo' },
          { id: 'tarefas', label: 'Tarefas & Fechamentos', icon: 'check-square', badge: null }
        ]
      },
      {
        titulo: 'PORTAL & ATENDIMENTO',
        itens: [
          {
            id: 'central_cliente',
            label: 'Portal do Cliente',
            icon: 'globe',
            emBreve: true,
            badge: 'Em breve',
            badgeCls: 'bg-slate-700 text-slate-300 border border-slate-600'
          }
        ]
      },
      {
        titulo: 'FISCAL & REGULARIDADE',
        itens: [
          {
            id: 'parcelamentos',
            label: 'Parcelamentos',
            icon: 'layers',
            badge: parcAlertas > 0 ? parcAlertas : null,
            badgeCls: 'bg-rose-500 text-white'
          },
          {
            id: 'cnds',
            label: 'Controle de CNDs',
            icon: 'file-badge',
            badge: cndsAlertas > 0 ? cndsAlertas : null,
            badgeCls: 'bg-amber-500 text-white'
          },
          {
            id: 'alvaras',
            label: 'Alvarás & Licenças',
            icon: 'file-check',
            badge: alvarasAlertas > 0 ? alvarasAlertas : null,
            badgeCls: 'bg-rose-500 text-white'
          }
        ]
      },
      {
        titulo: 'GESTÃO & CADASTROS',
        itens: [
          { id: 'empresas', label: 'Minhas Empresas', icon: 'building-2', badge: null },
          {
            id: 'onboarding',
            label: 'Onboarding Clientes',
            icon: 'rocket',
            badge: pendentesOnbCount > 0 ? pendentesOnbCount : null,
            badgeCls: 'bg-amber-500 text-white'
          },
          ...(canSeeHon ? [{ id: 'honorarios', label: 'Honorários', icon: 'wallet', badge: null }] : []),
          ...(isAdmin || canSeeHon ? [{ id: 'escritorio', label: 'Dados do Escritório', icon: 'landmark', badge: null }] : []),
          ...(isAdmin ? [{ id: 'seguranca', label: 'Equipe & Acessos', icon: 'shield-check', badge: null }] : [])
        ]
      }
    ];

    sb.innerHTML = blocos.map(b => {
      return `
        <div class="space-y-1">
          ${!collapsed ? `
            <div class="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500 px-2.5 pt-1.5 pb-0.5">
              ${b.titulo}
            </div>
          ` : `
            <div class="w-8 mx-auto border-t border-slate-800 my-1"></div>
          `}
          ${b.itens.map(it => {
            const active = tab === it.id;
            if (it.emBreve) {
              return `
                <button
                  type="button"
                  onclick="ZGestorApp.showToast('Portal do Cliente estará disponível em breve!', 'info')"
                  title="${it.label} (Em breve)"
                  class="w-full flex items-center ${collapsed ? 'justify-center p-2.5 relative' : 'justify-between px-3 py-2'} rounded-xl text-xs font-semibold transition cursor-not-allowed opacity-60 text-slate-400 hover:bg-slate-800/50">
                  <span class="flex items-center gap-2.5 truncate">
                    <i data-lucide="${it.icon}" class="${collapsed ? 'w-5 h-5' : 'w-4 h-4'} shrink-0"></i>
                    ${!collapsed ? `<span class="truncate">${it.label}</span>` : ''}
                  </span>
                  ${!collapsed ? `<span class="px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${it.badgeCls}">${it.badge}</span>` : ''}
                </button>
              `;
            }
            return `
              <button
                onclick="ZGestorApp.navigate('${it.id}')"
                title="${it.label}${it.badge ? ' (' + it.badge + ' pendentes)' : ''}"
                class="w-full flex items-center ${collapsed ? 'justify-center p-2.5 relative' : 'justify-between px-3 py-2'} rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }">
                <span class="flex items-center gap-2.5 truncate">
                  <i data-lucide="${it.icon}" class="${collapsed ? 'w-5 h-5' : 'w-4 h-4'} shrink-0"></i>
                  ${!collapsed ? `<span class="truncate">${it.label}</span>` : ''}
                </span>
                ${it.badge ? (
                  collapsed
                    ? `<span class="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center ${it.badgeCls || 'bg-rose-500 text-white'}">${it.badge}</span>`
                    : `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${it.badgeCls || 'bg-rose-500 text-white'}">${it.badge}</span>`
                ) : ''}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  renderHeader() {
    const hdr = document.getElementById('top-header');
    if (!hdr) return;
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    if (!user) return;

    const isCliente = user.cargo === 'CLIENTE';
    const isSimulacao = Boolean(this.state.modoSimulacaoCliente && this.state.modoSimulacaoCliente.ativo);

    // Se for CLIENTE ou Modo Simulação de Cliente:
    // Exibe cabeçalho exclusivo do Portal do Cliente (sem botões de competência ou relatórios internos do escritório)
    if (isCliente || isSimulacao) {
      const emp = user.empresa_id ? db.data.empresas.find(e => e.id === user.empresa_id) : null;
      const nomeEmpresa = emp ? emp.nome_fantasia : (this.state.modoSimulacaoCliente ? this.state.modoSimulacaoCliente.empresaNome : 'Empresa Vinculada');

      hdr.innerHTML = `
        <div class="flex items-center justify-between w-full">
          <!-- Logo Oficial & Título da Central do Cliente -->
          <div class="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onclick="ZGestorApp.abrirMenuMobile()"
              class="md:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 hover:text-indigo-600 border border-slate-200 transition shrink-0 cursor-pointer"
              title="Abrir Menu">
              <i data-lucide="menu" class="w-5 h-5"></i>
            </button>
            <div class="w-10 h-10 rounded-xl bg-[#012147] border border-slate-700/80 p-1 flex items-center justify-center shrink-0 shadow-sm">
              <img
                src="./assets/icone-zioto.png"
                alt="Zioto Contabilidade"
                class="w-full h-full object-contain"
                onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
              />
              <span style="display:none;" class="font-extrabold text-amber-400 text-xs">ZC</span>
            </div>
            <div>
              <div class="font-black text-sm text-slate-900 tracking-tight leading-tight">ZIOTO CONTABILIDADE</div>
              <div class="text-[11px] text-indigo-700 font-bold flex items-center gap-1 leading-tight">
                <i data-lucide="globe" class="w-3 h-3 text-indigo-600"></i>
                Portal do Cliente • Documentos & Guias
              </div>
            </div>
          </div>

          <!-- Identidade do Cliente & Ações -->
          <div class="flex items-center gap-2">
            <div class="flex items-center gap-2.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs">
              <div class="w-8 h-8 rounded-lg bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
                ${(user.avatar_iniciais || (user.nome || 'CL').slice(0, 2)).toUpperCase()}
              </div>
              <div class="flex flex-col text-left">
                <span class="text-xs font-bold text-slate-900 leading-tight truncate max-w-[200px]" title="${user.nome}">
                  ${user.nome}
                </span>
                <span class="text-[10px] text-emerald-700 font-bold leading-tight">
                  🏢 ${nomeEmpresa}
                </span>
              </div>
            </div>

            ${isSimulacao ? `
              <button
                type="button"
                onclick="ZGestorApp.encerrarSimulacaoCliente()"
                class="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                title="Sair do modo simulação e voltar para a administração">
                <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
                <span class="hidden sm:inline">Voltar Admin</span>
              </button>
            ` : `
              <button
                type="button"
                onclick="ZGestorApp.logout()"
                class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                title="Encerrar sessão com segurança">
                <i data-lucide="log-out" class="w-3.5 h-3.5 text-rose-600"></i>
                <span class="hidden sm:inline">Sair</span>
              </button>
            `}
          </div>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
      return;
    }

    const comp = this.state.competencia;
    const sub = db.obterMesSubsequente(comp);
    const nomeComp = db.formatarNomeCompetencia(comp);
    const calAberto = Boolean(this.state.calendarioCompetenciaAberto);
    const anoCal = Number(this.state.anoCalendarioHeader || comp.split('/')[1] || 2026);
    const mesesRaw = (window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.mesesAno) || [
      { num: '01', curto: 'Jan', nome: 'Janeiro' },
      { num: '02', curto: 'Fev', nome: 'Fevereiro' },
      { num: '03', curto: 'Mar', nome: 'Março' },
      { num: '04', curto: 'Abr', nome: 'Abril' },
      { num: '05', curto: 'Mai', nome: 'Maio' },
      { num: '06', curto: 'Jun', nome: 'Junho' },
      { num: '07', curto: 'Jul', nome: 'Julho' },
      { num: '08', curto: 'Ago', nome: 'Agosto' },
      { num: '09', curto: 'Set', nome: 'Setembro' },
      { num: '10', curto: 'Out', nome: 'Outubro' },
      { num: '11', curto: 'Nov', nome: 'Novembro' },
      { num: '12', curto: 'Dez', nome: 'Dezembro' }
    ];
    const meses = mesesRaw.map(m => ({
      ...m,
      curto: m.curto || m.abrev || (m.nome && m.nome.slice(0, 3)) || ''
    }));

    hdr.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 w-full">
        <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onclick="ZGestorApp.abrirMenuMobile()"
            class="md:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 hover:text-indigo-600 border border-slate-200 transition shrink-0 cursor-pointer"
            title="Abrir Menu">
            <i data-lucide="menu" class="w-5 h-5"></i>
          </button>
          <button
            type="button"
            onclick="ZGestorApp.voltarParaHub()"
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#012147] hover:bg-indigo-800 text-white text-xs font-extrabold shadow-2xs transition cursor-pointer"
            title="Sair do Sistema de Gestão e voltar ao Hub de Sistemas">
            <i data-lucide="layout-grid" class="w-3.5 h-3.5 text-amber-400"></i>
            <span class="hidden sm:inline">Trocar Sistema</span>
            <span class="sm:hidden">Hub</span>
          </button>
          <!-- SELETOR DE COMPETÊNCIA EM FORMATO DE CALENDÁRIO DE MESES -->
          <span id="cloud-save-status" role="status" aria-live="polite" class="text-[11px] font-semibold text-slate-600">${escapeHtml(db.getCloudSyncLabel())}</span>
          <div id="competencia-calendar-wrapper" class="relative flex items-center gap-1 bg-indigo-50 p-1 rounded-xl border border-indigo-200 shadow-xs">
            <button
              type="button"
              onclick="ZGestorApp.passoCompetencia(-1)"
              title="Mês Anterior"
              class="px-2 py-1.5 rounded-lg hover:bg-white text-indigo-700 font-extrabold text-xs transition">
              ◀
            </button>

            <button
              type="button"
              onclick="ZGestorApp.toggleCalendarioCompetencia(event)"
              class="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-600 hover:text-white text-indigo-900 border border-indigo-200 font-extrabold text-xs flex items-center gap-2 transition shadow-2xs">
              <i data-lucide="calendar-days" class="w-4 h-4 text-indigo-600"></i>
              <span><span class="hidden sm:inline">Competência: </span><strong>${nomeComp} (${comp})</strong></span>
              <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
            </button>

            <button
              type="button"
              onclick="ZGestorApp.passoCompetencia(1)"
              title="Próximo Mês"
              class="px-2 py-1.5 rounded-lg hover:bg-white text-indigo-700 font-extrabold text-xs transition">
              ▶
            </button>

            ${calAberto ? `
              <!-- POPOVER DO CALENDÁRIO DE MESES (JAN A DEZ) -->
              <div onclick="event.stopPropagation()" class="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-14 sm:top-full mt-0 sm:mt-2 sm:w-96 bg-white rounded-2xl shadow-2xl border-2 border-indigo-500 p-4 z-50">
                <div class="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                  <button
                    type="button"
                    onclick="ZGestorApp.mudarAnoCalendario(-1, event)"
                    class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 font-bold text-xs">
                    ◀ ${anoCal - 1}
                  </button>
                  <div class="text-center">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Calendário de Competência</div>
                    <div class="text-sm font-extrabold text-slate-900">Exercício ${anoCal}</div>
                  </div>
                  <button
                    type="button"
                    onclick="ZGestorApp.mudarAnoCalendario(1, event)"
                    class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 font-bold text-xs">
                    ${anoCal + 1} ▶
                  </button>
                </div>

                <div class="grid grid-cols-3 gap-2">
                  ${meses.map(m => {
                    const compItem = `${m.num}/${anoCal}`;
                    const selecionado = compItem === comp;
                    const qtdTar = (db.data.tarefas || []).filter(t => t.competencia === compItem).length;
                    const qtdEntregues = (db.data.tarefas || []).filter(t => t.competencia === compItem && Boolean(t.data_entrega)).length;
                    return `
                      <button
                        type="button"
                        onclick="ZGestorApp.selecionarMesCalendario('${m.num}', ${anoCal}, event)"
                        class="p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                          selecionado
                            ? 'bg-indigo-600 text-white border-indigo-700 shadow-md ring-2 ring-indigo-500/30'
                            : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                        }">
                        <div class="flex items-center justify-between w-full">
                          <span class="text-xs font-extrabold">${m.curto || m.abrev || (m.nome && m.nome.slice(0, 3)) || ''}</span>
                          <span class="text-[10px] font-mono ${selecionado ? 'text-indigo-200' : 'text-slate-400'}">${m.num}/${String(anoCal).slice(-2)}</span>
                        </div>
                        <div class="text-[11px] font-medium truncate mt-0.5 ${selecionado ? 'text-white' : 'text-slate-600'}">${m.nome}</div>
                        <div class="mt-1.5 flex items-center justify-between text-[10px]">
                          ${qtdTar > 0
                            ? `<span class="px-1.5 py-0.5 rounded font-bold ${
                                selecionado
                                  ? 'bg-white/20 text-white'
                                  : (qtdEntregues === qtdTar ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800')
                              }">${qtdEntregues}/${qtdTar}</span>`
                            : `<span class="${selecionado ? 'text-indigo-200' : 'text-slate-400'}">Selecionar</span>`}
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>

                <div class="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Clique em um mês para alternar a competência</span>
                  <button type="button" onclick="ZGestorApp.selecionarMesCalendario('10', 2026, event)" class="font-bold text-indigo-600 hover:underline">
                    Ir p/ Outubro/2026
                  </button>
                </div>
              </div>
            ` : ''}
          </div>

          <button onclick="ZGestorReports.emitirRelatorioAba(ZGestorApp.state.currentTab, ZGestorApp.state)" class="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white shadow-xs transition">
            <i data-lucide="printer" class="w-3.5 h-3.5"></i>
            <span class="hidden sm:inline">Relatório da Aba Atual</span>
            <span class="sm:hidden">Relatório</span>
          </button>
          <button
            type="button"
            onclick="ZGestorApp.ciclarEscalaVisualizacao()"
            class="hidden md:inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 transition cursor-pointer"
            title="Ajustar escala da tela para caber mais colunas em monitores/notebooks menores (Auto / 100% / 90% / 82%)">
            <i data-lucide="monitor" class="w-3.5 h-3.5 text-indigo-600"></i>
            <span>Tela: ${this.obterRotuloEscalaVisualizacao()}</span>
          </button>
          <button
            type="button"
            onclick="ZGestorApp.alternarTemaVisual()"
            class="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition cursor-pointer"
            title="Alternar entre Modo Claro e Modo Escuro">
            <span>${this.state.temaEscuro ? '☀️ Modo Claro' : '🌙 Modo Escuro'}</span>
          </button>
          <span class="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 font-mono font-bold text-[10.5px]" title="Versão ativa do ZGestor">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> ${window.ZGESTOR_VERSION || 'v1.5.37'}
          </span>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
          <!-- BADGE DE IDENTIDADE DO USUÁRIO LOGADO (SEM SELETOR PÚBLICO) -->
          <div class="flex items-center gap-2 bg-slate-50 border border-slate-200 px-2.5 sm:px-3 py-1.5 rounded-xl shadow-2xs min-w-0">
            <div class="w-8 h-8 rounded-lg bg-indigo-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
              ${(user.avatar_iniciais || (user.nome || 'US').split(' ').map(n => n[0]).slice(0, 2).join('')).toUpperCase()}
            </div>
            <div class="flex flex-col text-left min-w-0">
              <span class="text-xs font-bold text-slate-900 leading-tight truncate max-w-[150px] sm:max-w-[200px]" title="${user.nome || ''}">
                ${user.nome || 'Usuário'}
              </span>
              <span class="text-[10px] text-slate-500 font-semibold leading-tight flex items-center gap-1">
                ${user.cargo === 'ADMIN' 
                  ? '<span class="text-indigo-600 font-bold">👑 Administrador</span>' 
                  : (user.cargo === 'CLIENTE' 
                      ? '<span class="text-emerald-600 font-bold">🏢 Cliente do Portal</span>' 
                      : `<span class="text-slate-600">Setor: <strong>${user.departamento || 'Geral'}</strong></span>`)}
              </span>
            </div>
          </div>

          <button
            onclick="ZGestorApp.logout()"
            class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition shadow-2xs"
            title="Encerrar sessão com segurança">
            <i data-lucide="log-out" class="w-3.5 h-3.5 text-rose-600"></i>
            <span class="hidden sm:inline">Sair</span>
          </button>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  _sincronizarDomPreservandoInput(oldParent, newParent, activeEl) {
    if (!oldParent || !newParent || !activeEl) return false;
    const oldChildren = Array.from(oldParent.children || []);
    const newChildren = Array.from(newParent.children || []);
    if (oldChildren.length !== newChildren.length) {
      return false;
    }
    for (let i = 0; i < oldChildren.length; i++) {
      const oc = oldChildren[i];
      const nc = newChildren[i];
      if (oc === activeEl) {
        continue;
      }
      if (typeof oc.contains === 'function' && oc.contains(activeEl)) {
        if (oc.tagName !== nc.tagName || !this._sincronizarDomPreservandoInput(oc, nc, activeEl)) {
          return false;
        }
      } else if (typeof oc.replaceWith === 'function') {
        oc.replaceWith(nc);
      } else {
        return false;
      }
    }
    return true;
  },

  renderContentOnly() {
    const main = document.getElementById('main-view');
    if (!main) return;

    // Preserva foco contínuo, composição de acentos (IME) e posição do cursor ao digitar em campos de busca
    const activeEl = document.activeElement;
    const isTypingInMain = Boolean(
      activeEl &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') &&
      typeof main.contains === 'function' &&
      main.contains(activeEl)
    );
    const activeId = activeEl && activeEl.id ? activeEl.id : null;
    const activeOnInput = activeEl && typeof activeEl.getAttribute === 'function' ? activeEl.getAttribute('oninput') : null;
    const selStart = activeEl && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;
    const selEnd = activeEl && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null;

    let t = this.state.currentTab;
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    if (t === 'seguranca' && (!user || user.cargo !== 'ADMIN')) {
      this.state.currentTab = 'dashboard';
      t = 'dashboard';
    }
    const V = window.ZGestorViews;

    let novoHtml = '';
    if (t === 'dashboard') novoHtml = V.renderDashboard(this.state);
    else if (t === 'central_cliente') {
      if (user && user.cargo === 'CLIENTE') {
        novoHtml = V.renderCentralCliente(this.state);
      } else {
        novoHtml = `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center max-w-lg mx-auto my-8 space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <i data-lucide="globe" class="w-6 h-6"></i>
            </div>
            <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">Em breve</span>
            <h2 class="text-lg font-extrabold text-slate-900">Portal do Cliente</h2>
            <p class="text-xs text-slate-500">Este módulo ficará disponível em uma próxima etapa. Por enquanto, utilize o Gestor de Tarefas, Rotinas, Guias e Alvarás.</p>
          </div>
        `;
      }
    }
    else if (t === 'tarefas') novoHtml = V.renderTarefas(this.state);
    else if (t === 'parcelamentos') novoHtml = V.renderParcelamentos(this.state);
    else if (t === 'cnds') novoHtml = V.renderCNDs(this.state);
    else if (t === 'alvaras') novoHtml = V.renderAlvaras(this.state);
    else if (t === 'empresas') novoHtml = V.renderEmpresas(this.state);
    else if (t === 'onboarding') novoHtml = V.renderOnboarding(this.state);
    else if (t === 'honorarios') novoHtml = V.renderHonorarios(this.state);
    else if (t === 'escritorio') novoHtml = V.renderEscritorio(this.state);
    else if (t === 'seguranca') novoHtml = V.renderSeguranca(this.state);
    else if (t === 'inteligencia_ia') novoHtml = V.renderInteligenciaIA(this.state);

    let inputPreservadoIntacto = false;
    if (isTypingInMain && main.children && main.children.length > 0 && typeof document.createElement === 'function') {
      try {
        const tempContainer = document.createElement('div');
        tempContainer.innerHTML = novoHtml;
        if (tempContainer.children && tempContainer.children.length > 0) {
          inputPreservadoIntacto = this._sincronizarDomPreservandoInput(main, tempContainer, activeEl);
        }
      } catch (_) {
        inputPreservadoIntacto = false;
      }
    }

    if (!inputPreservadoIntacto) {
      main.innerHTML = novoHtml;
    }

    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();

    if (!inputPreservadoIntacto && (activeId || activeOnInput)) {
      let restoredEl = activeId ? document.getElementById(activeId) : null;
      if (!restoredEl && activeOnInput && typeof main.querySelectorAll === 'function') {
        restoredEl = Array.from(main.querySelectorAll('input, textarea')).find(
          el => typeof el.getAttribute === 'function' && el.getAttribute('oninput') === activeOnInput
        ) || null;
      }
      if (restoredEl && typeof restoredEl.focus === 'function') {
        try { restoredEl.focus({ preventScroll: true }); } catch (_) { restoredEl.focus(); }
        if (selStart !== null && selEnd !== null && typeof restoredEl.setSelectionRange === 'function') {
          try { restoredEl.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  },

  // ===========================================================================
  // AÇÕES RÁPIDAS DE ROTINA MENSAL
  // ===========================================================================
  gerarRotinaCompletaMes() {
    try {
      const comp = this.state.competencia;
      const sub = window.zgestorDB.obterMesSubsequente(comp);
      const tCriadas = window.zgestorDB.gerarTarefasCompetencia(comp);
      const giCriadas = window.zgestorDB.gerarGuiasImpostosCompetencia(comp);
      const gCriadas = window.zgestorDB.gerarGuiasParcelamentoCompetencia(comp);
      let hCriados = 0;
      if (window.zgestorDB.canAccessModule('honorarios')) {
        hCriados = window.zgestorDB.gerarHonorariosCompetencia(comp);
      }
      this.showToast(`Competência ${comp} (Venc. em ${sub.label}): ${tCriadas} tarefas, ${giCriadas} guias de impostos e ${gCriadas} parcelamentos gerados!`, 'success');
      this.renderAll();
    } catch (e) {
      this.showToast(e.message, 'error');
    }
  },

  setModoVisualizacaoTarefas(modo) {
    this.state.modoVisualizacaoTarefas = modo;
    this.renderContentOnly();
  },

  toggleDashboardMinhasObrigacoes() {
    this.state.dashboardSomenteMinhas = !Boolean(this.state.dashboardSomenteMinhas);
    this.renderContentOnly();
  },

  setDashboardSetorFiltro(setor) {
    this.state.dashboardSetorFiltro = setor || 'TODOS';
    this.renderContentOnly();
  },

  setDashboardRotinaAba(aba) {
    this.state.dashboardRotinaAba = aba === 'guias' ? 'guias' : 'tarefas';
    this.renderContentOnly();
  },

  toggleMinhasObrigacoesTarefas() {
    this.state.filtroTarefaCarteira = this.state.filtroTarefaCarteira === 'MINHA_CARTEIRA' ? 'TODOS' : 'MINHA_CARTEIRA';
    this.renderContentOnly();
  },

  toggleDropdownObrigacoes() {
    this.state.dropdownObrigacoesAberto = !Boolean(this.state.dropdownObrigacoesAberto);
    const menuOb = document.getElementById('dropdown-menu-obrigacoes');
    if (menuOb) {
      menuOb.classList.toggle('hidden', !this.state.dropdownObrigacoesAberto);
    }
  },

  toggleFiltroObrigacaoMulti(titulo, marcada) {
    const atual = new Set(Array.isArray(this.state.filtroTarefaObrigacoes) ? this.state.filtroTarefaObrigacoes : []);
    if (marcada) atual.add(titulo);
    else atual.delete(titulo);
    this.state.filtroTarefaObrigacoes = [...atual];
    this.state.filtroTarefaObrigacao = 'TODOS';
    this.state.dropdownObrigacoesAberto = true;
    this.renderContentOnly();
  },

  limparFiltroObrigacoesMulti() {
    this.state.filtroTarefaObrigacoes = [];
    this.state.filtroTarefaObrigacao = 'TODOS';
    this.renderContentOnly();
  },

  selecionarDiaCalendario(dataStr) {
    this.state.calendarioDiaSelecionado = this.state.calendarioDiaSelecionado === dataStr ? null : dataStr;
    this.renderContentOnly();
  },

  onDragStartTarefa(event, tarefaId) {
    this.state.draggedTarefaId = tarefaId;
    if (event && event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', tarefaId);
    }
  },

  onDragOverColunaKanban(event) {
    if (event && event.preventDefault) event.preventDefault();
    if (event && event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  },

  onDropColunaKanban(event, colunaKey) {
    if (event && event.preventDefault) event.preventDefault();
    const tarefaId = (event && event.dataTransfer && event.dataTransfer.getData('text/plain')) || this.state.draggedTarefaId;
    this.state.draggedTarefaId = null;
    if (!tarefaId) return;

    if (colunaKey === 'PENDENTE') {
      this.openModalPendenciaOuLoteTarefas([tarefaId], 'PENDENTE');
      return;
    }

    const mapAcao = {
      NAO_INICIADA: 'REABRIR',
      AGUARDANDO_DOCS: 'COBRAR_DOCS',
      EM_ANDAMENTO: 'EM_ANDAMENTO',
      ENTREGUE: 'ENTREGUE_NORMAL',
      SEM_MOVIMENTO: 'SEM_MOVIMENTO'
    };
    const acao = mapAcao[colunaKey];
    if (acao) {
      this.marcarEtapaRapida(tarefaId, acao);
    }
  },

  // ===========================================================================
  // SELEÇÃO EM LOTE DE TAREFAS E SITUAÇÃO PENDENTE COM MOTIVO
  // ===========================================================================
  _obterTarefasFiltradasVisiveis() {
    const db = window.zgestorDB;
    const comp = this.state.competencia;
    const rlsAtivo = this.state.rlsFiltroSetor !== false;
    const hoje = new Date().toISOString().slice(0, 10);
    const fDeptAtual = this.state.filtroTarefaDept || 'TODOS';
    const fRegimeAtual = this.state.filtroEmpresaRegime || 'TODOS';
    const fCliente = this.state.filtroTarefaCliente || 'TODOS';
    const fModalidade = this.state.filtroTarefaModalidade || 'TODOS';
    const fObrigacao = this.state.filtroTarefaObrigacao || 'TODOS';
    const fObrigacoes = Array.isArray(this.state.filtroTarefaObrigacoes) ? this.state.filtroTarefaObrigacoes : [];
    const fStatus = this.state.filtroTarefaStatus || 'TODOS';
    const fTransmissao = this.state.filtroTarefaTransmissao || 'TODAS';
    const fCarteira = this.state.filtroTarefaCarteira || 'TODOS';
    const fBusca = String(this.state.filtroTarefaBusca || '').toLowerCase().trim();

    let lista = db.getTarefasVisiveis(rlsAtivo).filter(t => t.competencia === comp);
    if (fDeptAtual !== 'TODOS') lista = lista.filter(t => t.departamento === fDeptAtual);
    if (fRegimeAtual !== 'TODOS') {
      lista = lista.filter(t => {
        const emp = db.obterEmpresaSegura(t.empresa_id, t);
        return emp && emp.regime_tributario === fRegimeAtual;
      });
    }
    if (fCliente !== 'TODOS') lista = lista.filter(t => t.empresa_id === fCliente);
    if (fModalidade !== 'TODOS') lista = lista.filter(t => t.tipo === fModalidade);
    if (fObrigacoes.length > 0) {
      const obSet = new Set(fObrigacoes);
      lista = lista.filter(t => obSet.has(t.titulo || ''));
    } else if (fObrigacao !== 'TODOS') {
      lista = lista.filter(t => (t.titulo || '') === fObrigacao);
    }
    if (fTransmissao === 'TRANSMISSOES') lista = lista.filter(t => db.ehTarefaTransmissaoObrigacao(t));
    else if (fTransmissao === 'OUTRAS') lista = lista.filter(t => !db.ehTarefaTransmissaoObrigacao(t));
    if (fCarteira !== 'TODOS') {
      const userAtual = db.getCurrentUser();
      lista = lista.filter(t => {
        const resp = db.obterResponsavelCarteiraEmpresa(t.empresa_id, t.departamento);
        if (fCarteira === 'MINHA_CARTEIRA') {
          return db.tarefaPertenceAoUsuario(t, userAtual);
        }
        if (fCarteira === 'SEM_CARTEIRA') {
          return !resp;
        }
        return Boolean(resp && resp.id === fCarteira);
      });
    }
    if (fStatus !== 'TODOS') {
      if (fStatus === 'PENDENTES_GERAL') lista = lista.filter(t => !t.data_entrega);
      else if (fStatus === 'ATRASADAS') lista = lista.filter(t => !t.data_entrega && t.prazo_entrega < hoje);
      else if (fStatus === 'ENTREGUE_NO_PRAZO') lista = lista.filter(t => t.data_entrega && t.data_entrega <= t.prazo_entrega);
      else if (fStatus === 'ENTREGUE_COM_ATRASO') lista = lista.filter(t => t.data_entrega && t.data_entrega > t.prazo_entrega);
      else if (fStatus === 'RETIFICAR') lista = lista.filter(t => Boolean(t.precisa_retificar));
      else lista = lista.filter(t => db.obterStatusSimplesTarefa(t) === fStatus);
    }
    if (fBusca) {
      lista = lista.filter(t => {
        const emp = db.obterEmpresaSegura(t.empresa_id, t);
        const empNome = emp ? `${emp.codigo_interno || ''} ${emp.razao_social || ''} ${emp.nome_fantasia || ''} ${emp.cnpj || ''}`.toLowerCase() : '';
        return (
          (t.titulo || '').toLowerCase().includes(fBusca) ||
          (t.descricao || '').toLowerCase().includes(fBusca) ||
          (t.motivo_pendencia || '').toLowerCase().includes(fBusca) ||
          (t.motivo_retificacao || '').toLowerCase().includes(fBusca) ||
          (t.precisa_retificar && 'retificar'.includes(fBusca)) ||
          (t.protocolo_observacao || '').toLowerCase().includes(fBusca) ||
          (t.solicitante || '').toLowerCase().includes(fBusca) ||
          (t.responsavel_nome || '').toLowerCase().includes(fBusca) ||
          empNome.includes(fBusca)
        );
      });
    }
    return lista;
  },

  toggleSelecionarTarefa(tarefaId, marcar) {
    const set = new Set(Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas : []);
    if (marcar === undefined) {
      if (set.has(tarefaId)) set.delete(tarefaId);
      else set.add(tarefaId);
    } else if (marcar) {
      set.add(tarefaId);
    } else {
      set.delete(tarefaId);
    }
    this.state.tarefasSelecionadas = Array.from(set);
    this.renderContentOnly();
  },

  toggleSelecionarGrupoTarefas(grupoKey, marcar) {
    const db = window.zgestorDB;
    const visiveis = this._obterTarefasFiltradasVisiveis();
    const doGrupo = visiveis.filter(t => {
      let st = db.obterStatusSimplesTarefa(t);
      if (st === 'CONFERIDO') st = 'ENTREGUE';
      if (st === 'ENTREGUE' && t.modalidade_entrega === 'SEM_MOVIMENTO') st = 'SEM_MOVIMENTO';
      return st === grupoKey;
    });
    const set = new Set(Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas : []);
    doGrupo.forEach(t => {
      if (marcar) set.add(t.id);
      else set.delete(t.id);
    });
    this.state.tarefasSelecionadas = Array.from(set);
    this.renderContentOnly();
  },

  toggleSelecionarTodasTarefasVisiveis(marcar) {
    const visiveis = this._obterTarefasFiltradasVisiveis();
    const set = new Set(Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas : []);
    visiveis.forEach(t => {
      if (marcar) set.add(t.id);
      else set.delete(t.id);
    });
    this.state.tarefasSelecionadas = Array.from(set);
    this.renderContentOnly();
  },

  limparSelecaoTarefas() {
    this.state.tarefasSelecionadas = [];
    this.renderContentOnly();
  },

  abrirModalLoteSelecionadas(acaoInicial = 'PENDENTE') {
    const ids = Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas : [];
    if (ids.length === 0) {
      this.showToast('Selecione ao menos uma tarefa na lista ou no Kanban.', 'info');
      return;
    }
    this.openModalPendenciaOuLoteTarefas(ids, acaoInicial === 'ESCOLHER' ? 'PENDENTE' : acaoInicial);
  },

  abrirModalExcluirLoteTarefas() {
    const ids = Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas.filter(Boolean) : [];
    if (ids.length === 0) {
      this.showToast('Selecione ao menos uma rotina/tarefa para apagar.', 'info');
      return;
    }
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const modal = document.getElementById('modal-root');
    if (!db || !V || !modal) return;

    const idSet = new Set(ids);
    const tarefasSel = (db.data.tarefas || []).filter(t => idSet.has(t.id));
    if (tarefasSel.length === 0) {
      this.state.tarefasSelecionadas = [];
      this.showToast('Nenhuma das tarefas selecionadas foi encontrada.', 'info');
      return;
    }

    this._excluirLoteTarefasIds = tarefasSel.map(t => t.id);
    const amostra = tarefasSel.slice(0, 8);
    const restantes = Math.max(0, tarefasSel.length - amostra.length);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-rose-200 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                1ª Confirmação • Exclusão em Lote
              </span>
              <h3 class="text-base font-bold text-slate-900 mt-1">
                Apagar ${tarefasSel.length} rotina(s) / tarefa(s)?
              </h3>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div id="excluir-lote-etapa-1" class="space-y-3 text-xs">
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-medium">
              Revise abaixo os itens selecionados. Esta operação remove permanentemente as tarefas escolhidas e sincroniza a remoção com a nuvem.
            </div>
            <div class="max-h-44 overflow-y-auto space-y-1 pr-1 border border-slate-200 rounded-xl p-2 bg-slate-50">
              ${amostra.map(t => {
                const emp = db.obterEmpresaSegura(t.empresa_id, t);
                const empNome = emp ? (emp.nome_fantasia || emp.razao_social) : 'Empresa';
                return `
                  <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-slate-200">
                    <span class="truncate font-semibold text-slate-800">${V.escapeHtml(empNome)} — ${V.escapeHtml(t.titulo)}</span>
                    <span class="text-[10px] font-bold text-slate-500 shrink-0">${V.escapeHtml(t.departamento)} • ${V.escapeHtml(t.competencia)}</span>
                  </div>
                `;
              }).join('')}
              ${restantes > 0 ? `<div class="text-center text-[11px] font-bold text-slate-500 py-1">... e mais ${restantes} tarefa(s) selecionada(s).</div>` : ''}
            </div>
            <label class="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 cursor-pointer font-semibold text-rose-950">
              <input
                id="chk-excluir-lote-c1"
                type="checkbox"
                onchange="document.getElementById('btn-excluir-lote-avancar').disabled = !this.checked"
                class="mt-0.5 rounded border-rose-300 text-rose-600"
              />
              <span>Confirmo que revisei as <strong>${tarefasSel.length}</strong> tarefa(s) e quero avançar para a 2ª confirmação.</span>
            </label>
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button
                id="btn-excluir-lote-avancar"
                type="button"
                disabled
                onclick="ZGestorApp.avancarSegundaConfirmacaoExcluirLote()"
                class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold cursor-pointer">
                Continuar (2ª Confirmação) →
              </button>
            </div>
          </div>

          <div id="excluir-lote-etapa-2" class="hidden space-y-3 text-xs">
            <div class="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-1">
              <div class="font-extrabold text-sm">2ª Confirmação Obrigatória — Ação Irreversível</div>
              <div>Você está prestes a apagar definitivamente <strong>${tarefasSel.length}</strong> tarefa(s).</div>
            </div>
            <div>
              <label for="inp-excluir-lote-palavra" class="block font-bold text-slate-800 mb-1">
                Digite <span class="font-mono px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">EXCLUIR</span> para confirmar:
              </label>
              <input
                id="inp-excluir-lote-palavra"
                type="text"
                autocomplete="off"
                placeholder="EXCLUIR"
                oninput="document.getElementById('btn-excluir-lote-final').disabled = (this.value.trim().toUpperCase() !== 'EXCLUIR')"
                class="w-full rounded-xl border border-rose-300 px-3 py-2 font-mono font-bold text-rose-900 focus:outline-none focus:border-rose-600"
              />
            </div>
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button
                id="btn-excluir-lote-final"
                type="button"
                disabled
                onclick="ZGestorApp.confirmarExclusaoLoteTarefas()"
                class="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white font-extrabold shadow cursor-pointer">
                Confirmar Exclusão Definitiva
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  avancarSegundaConfirmacaoExcluirLote() {
    const e1 = document.getElementById('excluir-lote-etapa-1');
    const e2 = document.getElementById('excluir-lote-etapa-2');
    if (e1) e1.classList.add('hidden');
    if (e2) e2.classList.remove('hidden');
    const inp = document.getElementById('inp-excluir-lote-palavra');
    if (inp && typeof inp.focus === 'function') inp.focus();
  },

  confirmarExclusaoLoteTarefas() {
    try {
      const ids = Array.isArray(this._excluirLoteTarefasIds) ? this._excluirLoteTarefasIds : [];
      const inp = document.getElementById('inp-excluir-lote-palavra');
      if (!inp || inp.value.trim().toUpperCase() !== 'EXCLUIR') {
        this.showToast('Digite EXCLUIR para concluir a 2ª confirmação.', 'error');
        return;
      }
      const res = window.zgestorDB.excluirTarefasEmLote(ids);
      this.state.tarefasSelecionadas = (this.state.tarefasSelecionadas || []).filter(id => !ids.includes(id));
      this._excluirLoteTarefasIds = [];
      this.closeModal();
      this.showToast(`${res.excluidas} rotina(s)/tarefa(s) apagada(s) em lote!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  aplicarAcaoRapidaLoteTarefas(acao) {
    const ids = Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas : [];
    if (ids.length === 0) return;
    if (acao === 'PENDENTE') {
      this.openModalPendenciaOuLoteTarefas(ids, 'PENDENTE');
      return;
    }
    try {
      const res = window.zgestorDB.atualizarTarefasEmLote(ids, acao, null);
      this.state.tarefasSelecionadas = [];
      const labels = {
        AGUARDANDO_DOCS: 'Aguardando Docs',
        COBRAR_DOCS: 'Aguardando Docs',
        EM_ANDAMENTO: 'Em Andamento',
        ENTREGUE_NORMAL: 'Concluída (Normal)',
        SEM_MOVIMENTO: 'Concluída (Sem Movimento)',
        REABRIR: 'Não Iniciada (A Fazer)'
      };
      this.showToast(`${res.atualizadas} tarefa(s) marcada(s) como "${labels[acao] || acao}"!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalPendenciaOuLoteTarefas(tarefaIds = [], acaoInicial = 'PENDENTE') {
    const ids = Array.isArray(tarefaIds) ? tarefaIds.filter(Boolean) : [];
    if (ids.length === 0) return;
    const db = window.zgestorDB;
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    this._loteTarefasModalIds = ids;
    const unica = ids.length === 1 ? (db.data.tarefas || []).find(t => t.id === ids[0]) : null;
    const empUnica = unica ? db.obterEmpresaSegura(unica.empresa_id, unica) : null;
    const motivoInicial = unica ? String(unica.motivo_pendencia || (unica.status === 'PENDENTE' ? unica.protocolo_observacao : '') || '').trim() : '';

    const opcoes = [
      { val: 'PENDENTE', label: '⚠ Pendente', desc: 'Com pendência / bloqueio', cls: 'peer-checked:border-rose-600 peer-checked:bg-rose-50 peer-checked:text-rose-950' },
      { val: 'AGUARDANDO_DOCS', label: '📄 Aguardando Docs', desc: 'Solicitado ao cliente', cls: 'peer-checked:border-amber-500 peer-checked:bg-amber-50 peer-checked:text-amber-950' },
      { val: 'EM_ANDAMENTO', label: '🔄 Em Andamento', desc: 'Em execução no setor', cls: 'peer-checked:border-sky-600 peer-checked:bg-sky-50 peer-checked:text-sky-950' },
      { val: 'ENTREGUE_NORMAL', label: '✓ Concluída Normal', desc: 'Entregue c/ movimento', cls: 'peer-checked:border-emerald-600 peer-checked:bg-emerald-50 peer-checked:text-emerald-950' },
      { val: 'SEM_MOVIMENTO', label: '⚪ Sem Movimento', desc: 'Concluída s/ movimento', cls: 'peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-950' },
      { val: 'REABRIR', label: '↩ A Fazer', desc: 'Voltar p/ não iniciada', cls: 'peer-checked:border-slate-600 peer-checked:bg-slate-100 peer-checked:text-slate-900' }
    ];

    const sugestoesMotivo = [
      'Aguardando envio de documentos / notas pelo cliente',
      'Certificado digital vencido ou sem procuração ativa',
      'Divergência fiscal aguardando confirmação do cliente',
      'Aguardando extrato bancário / fechamento anterior',
      'Bloqueio / pendência cadastral no portal governamental'
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${ids.length > 1 ? 'bg-indigo-100 text-indigo-800' : 'bg-rose-100 text-rose-800'}">
                ${ids.length > 1 ? `Ação em Lote • ${ids.length} tarefas selecionadas` : 'Atualizar Situação e Motivo'}
              </span>
              <h3 class="text-base font-bold text-slate-900 mt-1">
                ${ids.length > 1 ? `Definir Situação para ${ids.length} Tarefas` : escapeHtml(unica ? unica.titulo : 'Tarefa')}
              </h3>
              ${unica && empUnica ? `<p class="text-xs text-slate-500 mt-0.5">${escapeHtml(empUnica.codigo_interno ? empUnica.codigo_interno + ' — ' : '')}${escapeHtml(empUnica.razao_social || empUnica.nome_fantasia)} • Comp. ${escapeHtml(unica.competencia)}</p>` : ''}
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitModalPendenciaOuLoteTarefas(event)" class="space-y-4 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-800 mb-2">Escolha a Situação *</label>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                ${opcoes.map(op => `
                  <label class="cursor-pointer">
                    <input type="radio" name="f-lote-acao" value="${op.val}" ${acaoInicial === op.val ? 'checked' : ''} class="sr-only peer" />
                    <div class="p-2.5 rounded-xl border-2 border-slate-200 hover:border-slate-300 text-center transition ${op.cls}">
                      <div class="font-extrabold text-xs">${op.label}</div>
                      <div class="text-[10px] opacity-75 mt-0.5">${op.desc}</div>
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>

            <div>
              <label for="f-lote-motivo" class="block font-bold text-slate-800 mb-1">
                Motivo da Pendência / Observação (fica visível na tarefa)
              </label>
              <div class="flex flex-wrap gap-1 mb-2">
                ${sugestoesMotivo.map(sug => `
                  <button
                    type="button"
                    onclick="ZGestorApp.preencherSugestaoMotivoLote('${escapeHtml(sug)}')"
                    class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 border border-slate-200 text-[10px] font-semibold text-slate-600 transition cursor-pointer">
                    + ${escapeHtml(sug)}
                  </button>
                `).join('')}
              </div>
              <textarea
                id="f-lote-motivo"
                rows="3"
                placeholder="Digite o motivo de estar pendente ou observação da situação..."
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-600"
              >${escapeHtml(motivoInicial)}</textarea>
            </div>

            <div>
              <label for="f-lote-data-evento" class="block font-bold text-slate-800 mb-1">
                Data da Alteração / Realização (editável)
              </label>
              <input
                id="f-lote-data-evento"
                type="date"
                value="${new Date().toISOString().slice(0, 10)}"
                class="w-full sm:w-56 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow cursor-pointer">
                ${ids.length > 1 ? `Aplicar nas ${ids.length} Tarefas` : 'Salvar Situação'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    setTimeout(() => {
      const txt = document.getElementById('f-lote-motivo');
      if (txt && typeof txt.focus === 'function') txt.focus();
    }, 30);
  },

  preencherSugestaoMotivoLote(texto) {
    const el = document.getElementById('f-lote-motivo');
    if (!el) return;
    el.value = el.value.trim() ? `${el.value.trim()}; ${texto}` : texto;
    el.focus();
  },

  submitModalPendenciaOuLoteTarefas(e) {
    e.preventDefault();
    try {
      const ids = Array.isArray(this._loteTarefasModalIds) ? this._loteTarefasModalIds : [];
      if (ids.length === 0) {
        this.closeModal();
        return;
      }
      const acao = document.querySelector('input[name="f-lote-acao"]:checked')?.value || 'PENDENTE';
      const motivo = document.getElementById('f-lote-motivo')?.value.trim() || '';
      const dataEvento = document.getElementById('f-lote-data-evento')?.value || null;
      if (acao === 'PENDENTE' && !motivo) {
        this.showToast('Informe o motivo da pendência para registrar.', 'error');
        const txt = document.getElementById('f-lote-motivo');
        if (txt && typeof txt.focus === 'function') txt.focus();
        return;
      }

      const res = window.zgestorDB.atualizarTarefasEmLote(ids, acao, motivo, dataEvento);
      this.state.tarefasSelecionadas = (this.state.tarefasSelecionadas || []).filter(id => !ids.includes(id));
      this._loteTarefasModalIds = [];
      this.closeModal();

      const mapLabel = {
        PENDENTE: 'Pendente',
        AGUARDANDO_DOCS: 'Aguardando Docs',
        EM_ANDAMENTO: 'Em Andamento',
        ENTREGUE_NORMAL: 'Concluída (Normal)',
        SEM_MOVIMENTO: 'Concluída (Sem Movimento)',
        REABRIR: 'A Fazer'
      };
      this.showToast(
        ids.length > 1
          ? `${res.atualizadas} tarefas atualizadas para "${mapLabel[acao] || acao}"!`
          : `Tarefa marcada como "${mapLabel[acao] || acao}"!`,
        'success'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  marcarEtapaRapida(tarefaId, acao) {
    try {
      if (acao === 'PENDENTE') {
        this.openModalPendenciaOuLoteTarefas([tarefaId], 'PENDENTE');
        return;
      }
      const db = window.zgestorDB;
      const tarefaAlvo = (db.data.tarefas || []).find(item => item.id === tarefaId);
      if (tarefaAlvo) {
        const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(tarefaAlvo.empresa_id, tarefaAlvo) : null;
        const tipoFiscal = typeof db.identificarTipoApuracaoFiscal === 'function'
          ? db.identificarTipoApuracaoFiscal(tarefaAlvo, emp)
          : null;

        // 1. Apuração ICMS (Simples Nacional 2º mês sub. OU Lucro Presumido/Real dia 08 útil no 1º mês sub.)
        if (tipoFiscal === 'ICMS_PRESUMIDO_REAL' || tipoFiscal === 'ICMS_SIMPLES') {
          if (acao === 'EM_ANDAMENTO') {
            this.openModalApuracaoICMS(tarefaId, 'EM_ANDAMENTO');
            return;
          }
          if (acao === 'ENTREGUE_NORMAL') {
            if (tarefaAlvo.icms_apuracao_definida) {
              const tipos = tarefaAlvo.icms_sem_movimento ? [] : (tarefaAlvo.icms_apuracao_tipos || []);
              const res = db.registrarConclusaoApuracaoICMS(tarefaId, tipos, tarefaAlvo.icms_vencimento_previsto || null);
              this.showToast(
                res.guiasCriadas > 0
                  ? `ICMS concluído! ${res.guiasCriadas} guia(s) enviada(s) para o Controle de Guias / Protocolo.`
                  : 'ICMS concluído Sem Movimento!',
                res.guiasCriadas > 0 ? 'success' : 'info'
              );
              this.renderAll();
              return res.tarefa;
            }
            this.openModalApuracaoICMS(tarefaId, 'TRANSMITIR');
            return;
          }
        }

        // 2. Apuração Mensal de PIS e COFINS -> gera DARFs no Protocolo
        if (tipoFiscal === 'PIS_COFINS') {
          if (acao === 'EM_ANDAMENTO') {
            this.openModalApuracaoPisCofins(tarefaId, 'EM_ANDAMENTO');
            return;
          }
          if (acao === 'ENTREGUE_NORMAL') {
            if (tarefaAlvo.piscofins_apuracao_definida) {
              const res = db.salvarApuracaoPisCofins(tarefaId, {
                modo: 'TRANSMITIR',
                semMovimento: Boolean(tarefaAlvo.piscofins_sem_movimento),
                tributos: tarefaAlvo.piscofins_tributos || ['DARF - PIS', 'DARF - COFINS'],
                valores: tarefaAlvo.piscofins_valores || {},
                dataVencimento: tarefaAlvo.piscofins_vencimento_previsto || null
              });
              this.showToast(
                res.guiasCriadas > 0
                  ? `PIS/COFINS concluído! ${res.guiasCriadas} guia(s) gerada(s) no Protocolo.`
                  : 'PIS/COFINS concluído Sem Valor a Recolher!',
                res.guiasCriadas > 0 ? 'success' : 'info'
              );
              this.renderAll();
              return res.tarefa;
            }
            this.openModalApuracaoPisCofins(tarefaId, 'TRANSMITIR');
            return;
          }
        }

        // 3. Apuração Trimestral de IRPJ e CSLL (Quota Única ou até 3 Quotas no Protocolo)
        if (tipoFiscal === 'IRPJ_CSLL') {
          if (acao === 'EM_ANDAMENTO') {
            this.openModalApuracaoIrpjCsll(tarefaId, 'EM_ANDAMENTO');
            return;
          }
          if (acao === 'ENTREGUE_NORMAL') {
            if (tarefaAlvo.irpj_apuracao_definida && tarefaAlvo.irpj_config) {
              const cfg = tarefaAlvo.irpj_config;
              const res = db.salvarApuracaoIrpjCsllTrimestral({
                tarefaId,
                empresaId: tarefaAlvo.empresa_id,
                trimestre: cfg.trimestre,
                ano: cfg.ano,
                qtdQuotas: cfg.qtdQuotas,
                tributos: cfg.tributos,
                quotasConfig: cfg.quotasLista,
                semMovimento: Boolean(tarefaAlvo.irpj_sem_movimento),
                modo: 'TRANSMITIR'
              });
              this.showToast(
                res.guiasCriadas > 0
                  ? `IRPJ/CSLL concluído! ${res.guiasCriadas} guia(s) de quota(s) enviada(s) ao Protocolo.`
                  : 'IRPJ/CSLL concluído Sem Valor a Recolher!',
                res.guiasCriadas > 0 ? 'success' : 'info'
              );
              this.renderAll();
              return res.tarefa;
            }
            this.openModalApuracaoIrpjCsll(tarefaId, 'TRANSMITIR');
            return;
          }
        }

        // 4. Apuração Mensal de ISS Municipal (Próprio e/ou Retido — Dia 10 ou Dia 20 por município)
        if (tipoFiscal === 'ISS_MUNICIPAL') {
          if (acao === 'EM_ANDAMENTO') {
            this.openModalApuracaoIss(tarefaId, 'EM_ANDAMENTO');
            return;
          }
          if (acao === 'ENTREGUE_NORMAL') {
            if (tarefaAlvo.iss_apuracao_definida) {
              const res = db.salvarApuracaoIssMunicipal(tarefaId, {
                modo: 'TRANSMITIR',
                semMovimento: Boolean(tarefaAlvo.iss_sem_movimento),
                diaMunicipio: tarefaAlvo.iss_dia_municipio || 10,
                tributos: tarefaAlvo.iss_tributos || ['DAM / Guia ISS Próprio (Serviços Prestados)'],
                valores: tarefaAlvo.iss_valores || {},
                dataVencimento: tarefaAlvo.iss_vencimento_previsto || null
              });
              this.showToast(
                res.guiasCriadas > 0
                  ? `ISS concluído! ${res.guiasCriadas} guia(s) enviada(s) para o Protocolo.`
                  : 'ISS concluído Sem Movimento!',
                res.guiasCriadas > 0 ? 'success' : 'info'
              );
              this.renderAll();
              return res.tarefa;
            }
            this.openModalApuracaoIss(tarefaId, 'TRANSMITIR');
            return;
          }
        }
      }
      const t = window.zgestorDB.marcarEtapaTarefa(tarefaId, acao);
      const msgs = {
        COBRAR_DOCS: 'Marcado como Aguardando Documentos do cliente.',
        EM_ANDAMENTO: 'Etapa marcada como Em Andamento.',
        ENTREGUE_NORMAL: 'Obrigação concluída normalmente!',
        SEM_MOVIMENTO: 'Obrigação concluída como Sem Movimento!',
        REABRIR: 'Tarefa reaberta.'
      };
      this.showToast(msgs[acao] || 'Status atualizado.', 'success');
      this.renderAll();
      return t;
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  alternarRotinaAtiva(modId) {
    const mod = window.zgestorDB.alternarAtivoModeloTarefa(modId);
    if (mod) {
      this.showToast(`Rotina "${mod.titulo}" ${mod.ativo ? 'ATIVADA' : 'DESATIVADA'}.`, mod.ativo ? 'success' : 'info');
      this.renderContentOnly();
    }
  },

  alternarIEEmpresa(empresaId) {
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empresaId);
    if (!emp) return;
    const atualTem = db.empresaPossuiIE(emp);
    if (!atualTem) {
      const novoNum = prompt(`Informe o número da Inscrição Estadual de ${emp.nome_fantasia} (ou deixe "Ativa" para habilitar ICMS / DeSTDA / EFD-ICMS):`, 'Ativa');
      if (novoNum === null) return;
      db.toggleInscricaoEstadualEmpresa(empresaId, novoNum.trim() || 'Ativa');
      this.showToast(`Inscrição Estadual habilitada para ${emp.nome_fantasia}. Agora gerará ICMS/DeSTDA.`, 'success');
    } else {
      if (!confirm(`Deseja marcar ${emp.nome_fantasia} como SEM Inscrição Estadual (Isento)? Assim não gerará ICMS, DeSTDA nem EFD-ICMS.`)) return;
      db.toggleInscricaoEstadualEmpresa(empresaId, 'Isento');
      this.showToast(`${emp.nome_fantasia} marcada como Sem Inscrição Estadual (Isento).`, 'info');
    }
    this.renderContentOnly();
  },

  gerarTarefasMesAtual() {
    this.openModalGerarRotinas();
  },

  _obterOpcoesGerarRotinasModal() {
    const st = this._gerarRotinasModalState;
    if (!st) return null;
    if (st.modoEmpresas === 'SELECIONADAS' && (!st.empresaIds || st.empresaIds.length === 0)) {
      return { invalido: 'Selecione ao menos uma empresa.' };
    }
    if (!st.departamentos || st.departamentos.length === 0) {
      return { invalido: 'Selecione ao menos um setor/departamento.' };
    }
    if (!st.modeloIds || st.modeloIds.length === 0) {
      return { invalido: 'Selecione ao menos uma rotina/obrigação.' };
    }
    return {
      empresaIds: st.modoEmpresas === 'SELECIONADAS' ? [...st.empresaIds] : null,
      departamentos: [...st.departamentos],
      regimes: st.modoEmpresas === 'TODAS' && st.regime && st.regime !== 'TODOS' ? [st.regime] : null,
      modeloIds: [...st.modeloIds]
    };
  },

  _atualizarUIGerarRotinas() {
    const st = this._gerarRotinasModalState;
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    if (!st || !db || !V) return;

    // 1. Atualiza lista de empresas (se modo SELECIONADAS)
    const wrapEmp = document.getElementById('gerar-rotinas-wrap-empresas');
    if (wrapEmp) {
      wrapEmp.classList.toggle('hidden', st.modoEmpresas !== 'SELECIONADAS');
    }
    const wrapReg = document.getElementById('gerar-rotinas-wrap-regime');
    if (wrapReg) {
      wrapReg.classList.toggle('hidden', st.modoEmpresas !== 'TODAS');
    }

    const listaEmpEl = document.getElementById('gerar-rotinas-empresas-lista');
    if (listaEmpEl) {
      const empresasAtivas = db.data.empresas
        .filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING')
        .sort((a, b) => String(V.codLimpo(a.codigo_interno) || '').localeCompare(String(V.codLimpo(b.codigo_interno) || ''), 'pt-BR', { numeric: true }) || (a.nome_fantasia || '').localeCompare(b.nome_fantasia || ''));
      const q = (st.buscaEmpresa || '').toLowerCase().trim();
      const filtradas = q
        ? empresasAtivas.filter(e => `${e.codigo_interno || ''} ${e.nome_fantasia || ''} ${e.razao_social || ''} ${e.cnpj || ''}`.toLowerCase().includes(q))
        : empresasAtivas;
      const selSet = new Set(st.empresaIds || []);

      listaEmpEl.innerHTML = filtradas.length === 0
        ? '<div class="text-center py-4 text-slate-400">Nenhuma empresa encontrada para essa busca.</div>'
        : filtradas.map(e => {
            const checked = selSet.has(e.id);
            const cod = V.codLimpo(e.codigo_interno);
            return `
              <label class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${checked ? 'bg-indigo-50 border-indigo-300 text-indigo-950' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'}">
                <span class="flex items-center gap-2 min-w-0">
                  <input type="checkbox" ${checked ? 'checked' : ''} onchange="ZGestorApp.toggleEmpresaGerarRotinas('${e.id}', this.checked)" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                  <span class="truncate font-semibold">${cod ? `<span class="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-100 text-slate-700 mr-1">${V.escapeHtml(cod)}</span>` : ''}${V.escapeHtml(e.nome_fantasia || e.razao_social)}</span>
                </span>
                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">${V.escapeHtml(e.regime_tributario || '')}</span>
              </label>
            `;
          }).join('');
    }

    // 2. Atualiza botões de departamentos
    document.querySelectorAll('[data-gerar-dept]').forEach(btn => {
      const dep = btn.getAttribute('data-gerar-dept');
      const ativo = (st.departamentos || []).includes(dep);
      btn.className = `px-2.5 py-1.5 rounded-xl font-bold text-xs border transition cursor-pointer flex items-center gap-1.5 ${ativo ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`;
    });

    // 3. Atualiza lista de rotinas disponíveis para os departamentos selecionados
    const listaModEl = document.getElementById('gerar-rotinas-modelos-lista');
    if (listaModEl) {
      const deptsSet = new Set(st.departamentos || []);
      const modelosAtivos = db.getModelosTarefas().filter(m => m.ativo && deptsSet.has(m.departamento));
      const modSelSet = new Set(st.modeloIds || []);

      if (modelosAtivos.length === 0) {
        listaModEl.innerHTML = `
          <div class="text-center py-4 text-slate-500 space-y-1">
            <div>Nenhuma rotina ativa nos setores selecionados.</div>
            <div class="text-[11px] text-slate-400">Você pode ativar ou criar modelos na aba <strong>Definir Rotinas</strong>.</div>
          </div>
        `;
      } else {
        listaModEl.innerHTML = modelosAtivos.map(m => {
          const checked = modSelSet.has(m.id);
          const per = m.periodicidade || 'MENSAL';
          return `
            <label class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${checked ? 'bg-emerald-50/70 border-emerald-300 text-slate-900' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'}">
              <span class="flex items-center gap-2 min-w-0">
                <input type="checkbox" ${checked ? 'checked' : ''} onchange="ZGestorApp.toggleModeloGerarRotinas('${m.id}', this.checked)" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span class="truncate font-semibold">${V.escapeHtml(m.titulo)}</span>
              </span>
              <span class="flex items-center gap-1.5 shrink-0">
                ${V.deptBadge(m.departamento)}
                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${per} • Dia ${m.dia_prazo_padrao}</span>
              </span>
            </label>
          `;
        }).join('');
      }
    }

    // 4. Atualiza prévia de quantas tarefas serão geradas
    const previewEl = document.getElementById('gerar-rotinas-preview-box');
    const btnConfirmar = document.getElementById('btn-confirmar-gerar-rotinas');
    const opts = this._obterOpcoesGerarRotinasModal();
    if (previewEl) {
      if (opts && opts.invalido) {
        previewEl.className = 'p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold';
        previewEl.textContent = opts.invalido;
        if (btnConfirmar) btnConfirmar.disabled = true;
      } else {
        const qtdPrevista = db.gerarTarefasCompetencia(st.comp, null, { ...opts, apenasPreview: true });
        if (qtdPrevista > 0) {
          previewEl.className = 'p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold';
          previewEl.innerHTML = `Serão geradas <strong>${qtdPrevista}</strong> nova(s) tarefa(s) na competência <strong>${V.escapeHtml(st.comp)}</strong>.`;
        } else {
          previewEl.className = 'p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold';
          previewEl.textContent = `Nenhuma nova tarefa pendente para gerar em ${st.comp} com os filtros selecionados (já existem ou não se aplicam ao regime/I.E.).`;
        }
        if (btnConfirmar) btnConfirmar.disabled = false;
      }
    }
  },

  setModoEmpresasGerarRotinas(modo) {
    if (!this._gerarRotinasModalState) return;
    this._gerarRotinasModalState.modoEmpresas = modo;
    this._atualizarUIGerarRotinas();
  },

  setBuscaEmpresaGerarRotinas(valor) {
    if (!this._gerarRotinasModalState) return;
    this._gerarRotinasModalState.buscaEmpresa = valor || '';
    this._atualizarUIGerarRotinas();
  },

  toggleEmpresaGerarRotinas(empresaId, marcada) {
    const st = this._gerarRotinasModalState;
    if (!st) return;
    const set = new Set(st.empresaIds || []);
    if (marcada) set.add(empresaId);
    else set.delete(empresaId);
    st.empresaIds = [...set];
    this._atualizarUIGerarRotinas();
  },

  setRegimeGerarRotinas(regime) {
    if (!this._gerarRotinasModalState) return;
    this._gerarRotinasModalState.regime = regime || 'TODOS';
    this._atualizarUIGerarRotinas();
  },

  toggleDeptGerarRotinas(dept) {
    const st = this._gerarRotinasModalState;
    const db = window.zgestorDB;
    if (!st || !db) return;
    const set = new Set(st.departamentos || []);
    const modSet = new Set(st.modeloIds || []);
    const modelosDept = db.getModelosTarefas().filter(m => m.ativo && m.departamento === dept);
    if (set.has(dept)) {
      set.delete(dept);
      modelosDept.forEach(m => modSet.delete(m.id));
    } else {
      set.add(dept);
      modelosDept.forEach(m => modSet.add(m.id));
    }
    st.departamentos = [...set];
    st.modeloIds = [...modSet];
    this._atualizarUIGerarRotinas();
  },

  selecionarTodosDeptsGerarRotinas(marcar) {
    const st = this._gerarRotinasModalState;
    const db = window.zgestorDB;
    if (!st || !db) return;
    if (marcar) {
      st.departamentos = ['FISCAL', 'CONTABIL', 'PESSOAL', 'FINANCEIRO', 'SOCIETARIO'];
      st.modeloIds = db.getModelosTarefas().filter(m => m.ativo).map(m => m.id);
    } else {
      st.departamentos = [];
      st.modeloIds = [];
    }
    this._atualizarUIGerarRotinas();
  },

  toggleModeloGerarRotinas(modeloId, marcada) {
    const st = this._gerarRotinasModalState;
    if (!st) return;
    const set = new Set(st.modeloIds || []);
    if (marcada) set.add(modeloId);
    else set.delete(modeloId);
    st.modeloIds = [...set];
    this._atualizarUIGerarRotinas();
  },

  selecionarTodosModelosGerarRotinas(marcar) {
    const st = this._gerarRotinasModalState;
    const db = window.zgestorDB;
    if (!st || !db) return;
    const deptsSet = new Set(st.departamentos || []);
    if (marcar) {
      st.modeloIds = db.getModelosTarefas().filter(m => m.ativo && deptsSet.has(m.departamento)).map(m => m.id);
    } else {
      st.modeloIds = [];
    }
    this._atualizarUIGerarRotinas();
  },

  confirmarGerarRotinasModal() {
    const st = this._gerarRotinasModalState;
    const db = window.zgestorDB;
    if (!st || !db) return;
    const opts = this._obterOpcoesGerarRotinasModal();
    if (opts && opts.invalido) {
      this.showToast(opts.invalido, 'warning');
      return;
    }
    const sub = db.obterMesSubsequente(st.comp);
    const qtd = db.gerarTarefasCompetencia(st.comp, null, opts);
    this.closeModal();
    this._gerarRotinasModalState = null;
    if (qtd > 0) {
      this.showToast(`${qtd} nova(s) tarefa(s) da competência ${st.comp} geradas (prazo em ${sub.label})!`, 'success');
    } else {
      this.showToast(`Nenhuma nova tarefa gerada: as rotinas selecionadas já existem para ${st.comp} ou não se aplicam.`, 'info');
    }
    this.renderAll();
  },

  openModalGerarRotinas() {
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const modal = document.getElementById('modal-root');
    if (!db || !V || !modal) return;

    const comp = this.state.competencia;
    const sub = db.obterMesSubsequente(comp);
    const todosDepts = ['FISCAL', 'CONTABIL', 'PESSOAL', 'FINANCEIRO', 'SOCIETARIO'];
    const deptFiltroTela = this.state.filtroTarefaDept && this.state.filtroTarefaDept !== 'TODOS'
      ? [this.state.filtroTarefaDept]
      : todosDepts;
    const empFiltroTela = this.state.filtroTarefaCliente && this.state.filtroTarefaCliente !== 'TODOS'
      ? this.state.filtroTarefaCliente
      : null;
    const regimeFiltroTela = this.state.filtroEmpresaRegime && this.state.filtroEmpresaRegime !== 'TODOS'
      ? this.state.filtroEmpresaRegime
      : 'TODOS';

    const deptSetInit = new Set(deptFiltroTela);
    const modelosIniciais = db.getModelosTarefas()
      .filter(m => m.ativo && deptSetInit.has(m.departamento))
      .map(m => m.id);

    this._gerarRotinasModalState = {
      comp,
      modoEmpresas: empFiltroTela ? 'SELECIONADAS' : 'TODAS',
      empresaIds: empFiltroTela ? [empFiltroTela] : [],
      buscaEmpresa: '',
      departamentos: deptFiltroTela,
      regime: regimeFiltroTela,
      modeloIds: modelosIniciais
    };

    const totalEmpresasAtivas = db.data.empresas.filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING').length;
    const todosRegimes = (window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.regimesTributarios) || [
      'Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'MEI', 'Pessoa Física (Doméstica)', 'Imune/Isenta'
    ];
    const deptsLabels = [
      { id: 'FISCAL', label: 'Fiscal' },
      { id: 'CONTABIL', label: 'Contábil' },
      { id: 'PESSOAL', label: 'Pessoal (DP)' },
      { id: 'FINANCEIRO', label: 'Financeiro' },
      { id: 'SOCIETARIO', label: 'Societário' }
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Gerar Rotinas — Competência ${V.escapeHtml(comp)}</h3>
              <p class="text-xs text-slate-500">Escolha gerar para todas as empresas/setores ou apenas para uma empresa, setor ou rotina específica (entrega em ${V.escapeHtml(sub.label)}).</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="space-y-4 text-xs">
            <!-- 1. EMPRESAS -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="font-bold text-slate-800">1. Quais empresas?</div>
              <div class="flex flex-wrap gap-2">
                <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 cursor-pointer font-semibold">
                  <input type="radio" name="gerar-modo-emp" value="TODAS" ${!empFiltroTela ? 'checked' : ''} onchange="ZGestorApp.setModoEmpresasGerarRotinas('TODAS')" class="text-indigo-600" />
                  <span>Todas as empresas ativas (${totalEmpresasAtivas})</span>
                </label>
                <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 cursor-pointer font-semibold">
                  <input type="radio" name="gerar-modo-emp" value="SELECIONADAS" ${empFiltroTela ? 'checked' : ''} onchange="ZGestorApp.setModoEmpresasGerarRotinas('SELECIONADAS')" class="text-indigo-600" />
                  <span>Somente empresa(s) específica(s)</span>
                </label>
              </div>

              <div id="gerar-rotinas-wrap-regime" class="${empFiltroTela ? 'hidden' : ''} pt-1">
                <label class="block text-[11px] font-bold text-slate-600 mb-1">Filtrar por Regime Tributário (opcional)</label>
                <select onchange="ZGestorApp.setRegimeGerarRotinas(this.value)" class="w-full sm:w-72 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800">
                  <option value="TODOS" ${regimeFiltroTela === 'TODOS' ? 'selected' : ''}>Todos os Regimes</option>
                  ${todosRegimes.map(r => `<option value="${V.escapeHtml(r)}" ${regimeFiltroTela === r ? 'selected' : ''}>${V.escapeHtml(r)}</option>`).join('')}
                </select>
              </div>

              <div id="gerar-rotinas-wrap-empresas" class="${empFiltroTela ? '' : 'hidden'} space-y-2 pt-1">
                <input
                  type="text"
                  placeholder="Buscar empresa por código, nome ou CNPJ..."
                  oninput="ZGestorApp.setBuscaEmpresaGerarRotinas(this.value)"
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                />
                <div id="gerar-rotinas-empresas-lista" class="max-h-44 overflow-y-auto space-y-1 pr-1"></div>
              </div>
            </div>

            <!-- 2. SETORES / DEPARTAMENTOS -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-slate-800">2. Quais setores / departamentos?</span>
                <div class="flex items-center gap-2 text-[11px]">
                  <button type="button" onclick="ZGestorApp.selecionarTodosDeptsGerarRotinas(true)" class="font-bold text-indigo-600 hover:underline cursor-pointer">Todos</button>
                  <span class="text-slate-300">|</span>
                  <button type="button" onclick="ZGestorApp.selecionarTodosDeptsGerarRotinas(false)" class="font-bold text-slate-500 hover:underline cursor-pointer">Limpar</button>
                </div>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${deptsLabels.map(d => `
                  <button type="button" data-gerar-dept="${d.id}" onclick="ZGestorApp.toggleDeptGerarRotinas('${d.id}')">
                    <span>${d.label}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- 3. ROTINAS ESPECÍFICAS -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-slate-800">3. Quais rotinas / obrigações?</span>
                <div class="flex items-center gap-2 text-[11px]">
                  <button type="button" onclick="ZGestorApp.selecionarTodosModelosGerarRotinas(true)" class="font-bold text-indigo-600 hover:underline cursor-pointer">Marcar todas</button>
                  <span class="text-slate-300">|</span>
                  <button type="button" onclick="ZGestorApp.selecionarTodosModelosGerarRotinas(false)" class="font-bold text-slate-500 hover:underline cursor-pointer">Desmarcar todas</button>
                </div>
              </div>
              <div id="gerar-rotinas-modelos-lista" class="max-h-48 overflow-y-auto space-y-1 pr-1"></div>
            </div>

            <!-- PRÉVIA -->
            <div id="gerar-rotinas-preview-box"></div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer">Cancelar</button>
            <button id="btn-confirmar-gerar-rotinas" type="button" onclick="ZGestorApp.confirmarGerarRotinasModal()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm cursor-pointer">Gerar Rotinas Selecionadas</button>
          </div>
        </div>
      </div>
    `;

    this._atualizarUIGerarRotinas();
  },

  gerarGuiasImpostosMesAtual() {
    const comp = this.state.competencia;
    const sub = window.zgestorDB.obterMesSubsequente(comp);
    const qtd = window.zgestorDB.gerarGuiasImpostosCompetencia(comp);
    if (qtd > 0) {
      this.showToast(`${qtd} guias de impostos da competência ${comp} geradas com vencimento em ${sub.label}!`, 'success');
    } else {
      this.showToast(`As guias padrão de impostos para a competência ${comp} já foram geradas.`, 'info');
    }
    this.renderAll();
  },

  gerarGuiasParcelamentoMes() {
    const comp = this.state.competencia;
    const sub = window.zgestorDB.obterMesSubsequente(comp);
    const qtd = window.zgestorDB.gerarGuiasParcelamentoCompetencia(comp);
    window.zgestorDB.sincronizarPendenciasParcelamento(comp);
    if (qtd > 0) {
      this.showToast(`${qtd} guias de parcelamentos da competência ${comp} (vencimento em ${sub.label}) geradas!`, 'success');
    } else {
      this.showToast(`Guias e pendências anteriores de parcelamentos da competência ${comp} sincronizadas.`, 'info');
    }
    this.renderAll();
  },

  gerarHonorariosMesAtual() {
    this.openModalGerarHonorarios();
  },

  _obterOpcoesGerarHonorariosModal() {
    const st = this._gerarHonorariosModalState;
    if (!st) return null;
    if (st.modoEmpresas === 'SELECIONADAS' && (!st.empresaIds || st.empresaIds.length === 0)) {
      return { invalido: 'Selecione ao menos uma empresa.' };
    }
    return {
      empresaIds: st.modoEmpresas === 'SELECIONADAS' ? [...st.empresaIds] : null,
      regimes: st.modoEmpresas === 'TODAS' && st.regime && st.regime !== 'TODOS' ? [st.regime] : null
    };
  },

  _atualizarUIGerarHonorarios() {
    const st = this._gerarHonorariosModalState;
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    if (!st || !db || !V) return;

    const wrapEmp = document.getElementById('gerar-hon-wrap-empresas');
    if (wrapEmp) wrapEmp.classList.toggle('hidden', st.modoEmpresas !== 'SELECIONADAS');
    const wrapReg = document.getElementById('gerar-hon-wrap-regime');
    if (wrapReg) wrapReg.classList.toggle('hidden', st.modoEmpresas !== 'TODAS');

    const listaEmpEl = document.getElementById('gerar-hon-empresas-lista');
    if (listaEmpEl) {
      const empresasAtivas = db.data.empresas
        .filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING')
        .sort((a, b) => String(V.codLimpo(a.codigo_interno) || '').localeCompare(String(V.codLimpo(b.codigo_interno) || ''), 'pt-BR', { numeric: true }) || (a.nome_fantasia || '').localeCompare(b.nome_fantasia || ''));
      const q = (st.buscaEmpresa || '').toLowerCase().trim();
      const filtradas = q
        ? empresasAtivas.filter(e => `${e.codigo_interno || ''} ${e.nome_fantasia || ''} ${e.razao_social || ''} ${e.cnpj || ''}`.toLowerCase().includes(q))
        : empresasAtivas;
      const selSet = new Set(st.empresaIds || []);

      listaEmpEl.innerHTML = filtradas.length === 0
        ? '<div class="text-center py-4 text-slate-400">Nenhuma empresa encontrada para essa busca.</div>'
        : filtradas.map(e => {
            const checked = selSet.has(e.id);
            const cod = V.codLimpo(e.codigo_interno);
            const valPadrao = Number(e.valor_honorario_padrao || 0);
            return `
              <label class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${checked ? 'bg-indigo-50 border-indigo-300 text-indigo-950' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'}">
                <span class="flex items-center gap-2 min-w-0">
                  <input type="checkbox" ${checked ? 'checked' : ''} onchange="ZGestorApp.toggleEmpresaGerarHonorarios('${e.id}', this.checked)" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                  <span class="truncate font-semibold">${cod ? `<span class="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-100 text-slate-700 mr-1">${V.escapeHtml(cod)}</span>` : ''}${V.escapeHtml(e.nome_fantasia || e.razao_social)}</span>
                </span>
                <span class="flex items-center gap-1.5 shrink-0">
                  <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">${V.formatCurrency(valPadrao)}</span>
                  <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${V.escapeHtml(e.regime_tributario || '')}</span>
                </span>
              </label>
            `;
          }).join('');
    }

    const previewEl = document.getElementById('gerar-hon-preview-box');
    const btnConfirmar = document.getElementById('btn-confirmar-gerar-hon');
    const opts = this._obterOpcoesGerarHonorariosModal();
    if (previewEl) {
      if (opts && opts.invalido) {
        previewEl.className = 'p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold';
        previewEl.textContent = opts.invalido;
        if (btnConfirmar) btnConfirmar.disabled = true;
      } else {
        const qtdPrevista = db.gerarHonorariosCompetencia(st.comp, { ...opts, apenasPreview: true });
        if (qtdPrevista > 0) {
          previewEl.className = 'p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold';
          previewEl.innerHTML = `Serão gerados <strong>${qtdPrevista}</strong> novo(s) honorário(s) mensais na competência <strong>${V.escapeHtml(st.comp)}</strong>.`;
        } else {
          previewEl.className = 'p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold';
          previewEl.textContent = `Todos os honorários mensais para o filtro selecionado em ${st.comp} já foram gerados.`;
        }
        if (btnConfirmar) btnConfirmar.disabled = false;
      }
    }
  },

  setModoEmpresasGerarHonorarios(modo) {
    if (!this._gerarHonorariosModalState) return;
    this._gerarHonorariosModalState.modoEmpresas = modo;
    this._atualizarUIGerarHonorarios();
  },

  setBuscaEmpresaGerarHonorarios(valor) {
    if (!this._gerarHonorariosModalState) return;
    this._gerarHonorariosModalState.buscaEmpresa = valor || '';
    this._atualizarUIGerarHonorarios();
  },

  toggleEmpresaGerarHonorarios(empresaId, marcada) {
    const st = this._gerarHonorariosModalState;
    if (!st) return;
    const set = new Set(st.empresaIds || []);
    if (marcada) set.add(empresaId);
    else set.delete(empresaId);
    st.empresaIds = [...set];
    this._atualizarUIGerarHonorarios();
  },

  setRegimeGerarHonorarios(regime) {
    if (!this._gerarHonorariosModalState) return;
    this._gerarHonorariosModalState.regime = regime || 'TODOS';
    this._atualizarUIGerarHonorarios();
  },

  confirmarGerarHonorariosModal() {
    try {
      const st = this._gerarHonorariosModalState;
      const db = window.zgestorDB;
      if (!st || !db) return;
      const opts = this._obterOpcoesGerarHonorariosModal();
      if (opts && opts.invalido) {
        this.showToast(opts.invalido, 'warning');
        return;
      }
      const sub = db.obterMesSubsequente(st.comp);
      const geracaoTotal = !opts.empresaIds && !opts.regimes;
      const qtd = db.gerarHonorariosCompetencia(st.comp, geracaoTotal ? {} : opts);
      if (geracaoTotal) {
        db.sincronizarSaldosAnterioresHonorarios(st.comp);
      }
      this.closeModal();
      this._gerarHonorariosModalState = null;
      if (qtd > 0) {
        this.showToast(`${qtd} honorário(s) da competência ${st.comp} gerados com vencimento em ${sub.label}!`, 'success');
      } else {
        this.showToast(`Honorários da competência ${st.comp} já estavam gerados para as empresas selecionadas.`, 'info');
      }
      this.renderAll();
    } catch (e) {
      this.showToast(e.message, 'error');
    }
  },

  openModalGerarHonorarios() {
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const modal = document.getElementById('modal-root');
    if (!db || !V || !modal) return;

    const comp = this.state.competencia;
    const sub = db.obterMesSubsequente(comp);
    this._gerarHonorariosModalState = {
      comp,
      modoEmpresas: 'TODAS',
      empresaIds: [],
      buscaEmpresa: '',
      regime: 'TODOS'
    };

    const totalEmpresasAtivas = db.data.empresas.filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING').length;
    const todosRegimes = (window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.regimesTributarios) || [
      'Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'MEI', 'Pessoa Física (Doméstica)', 'Imune/Isenta'
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Gerar Honorários — Competência ${V.escapeHtml(comp)}</h3>
              <p class="text-xs text-slate-500">Gere para todas as empresas ou selecione apenas empresas específicas (vencimento em ${V.escapeHtml(sub.label)}).</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="space-y-4 text-xs">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="font-bold text-slate-800">Para quais empresas deseja gerar honorários?</div>
              <div class="flex flex-wrap gap-2">
                <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 cursor-pointer font-semibold">
                  <input type="radio" name="gerar-hon-modo-emp" value="TODAS" checked onchange="ZGestorApp.setModoEmpresasGerarHonorarios('TODAS')" class="text-indigo-600" />
                  <span>Todas as empresas ativas (${totalEmpresasAtivas})</span>
                </label>
                <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 cursor-pointer font-semibold">
                  <input type="radio" name="gerar-hon-modo-emp" value="SELECIONADAS" onchange="ZGestorApp.setModoEmpresasGerarHonorarios('SELECIONADAS')" class="text-indigo-600" />
                  <span>Somente empresa(s) específica(s)</span>
                </label>
              </div>

              <div id="gerar-hon-wrap-regime" class="pt-1">
                <label class="block text-[11px] font-bold text-slate-600 mb-1">Filtrar por Regime Tributário (opcional)</label>
                <select onchange="ZGestorApp.setRegimeGerarHonorarios(this.value)" class="w-full sm:w-72 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800">
                  <option value="TODOS" selected>Todos os Regimes</option>
                  ${todosRegimes.map(r => `<option value="${V.escapeHtml(r)}">${V.escapeHtml(r)}</option>`).join('')}
                </select>
              </div>

              <div id="gerar-hon-wrap-empresas" class="hidden space-y-2 pt-1">
                <input
                  type="text"
                  placeholder="Buscar empresa por código, nome ou CNPJ..."
                  oninput="ZGestorApp.setBuscaEmpresaGerarHonorarios(this.value)"
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                />
                <div id="gerar-hon-empresas-lista" class="max-h-56 overflow-y-auto space-y-1 pr-1"></div>
              </div>
            </div>

            <div id="gerar-hon-preview-box"></div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer">Cancelar</button>
            <button id="btn-confirmar-gerar-hon" type="button" onclick="ZGestorApp.confirmarGerarHonorariosModal()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm cursor-pointer">Gerar Honorários Selecionados</button>
          </div>
        </div>
      </div>
    `;

    this._atualizarUIGerarHonorarios();
  },

  // ===========================================================================
  // MODAIS DE TAREFAS E SOLICITAÇÕES AVULSAS
  // ===========================================================================
  closeModal() {
    const modal = document.getElementById('modal-root');
    if (modal) modal.innerHTML = '';
  },

  openModalTarefa(tipoPadrao = 'AVULSA', tarefaExistente = null) {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const empList = db.data.empresas;
    const perfisEquipe = db.data.profiles || [];
    const comp = this.state.competencia;
    const sub = db.obterMesSubsequente(comp);
    const defaultPrazo = db.calcularDataMesSubsequente(comp, 18);

    const t = tarefaExistente || {
      id: '',
      empresa_id: empList[0] ? empList[0].id : '',
      competencia: comp,
      departamento: user.departamento !== 'TODOS' ? user.departamento : 'FISCAL',
      tipo: tipoPadrao,
      titulo: '',
      descricao: '',
      solicitante: tipoPadrao === 'AVULSA' ? 'Solicitação do Cliente' : 'Rotina Mensal',
      prazo_entrega: defaultPrazo,
      data_entrega: '',
      status: 'PENDENTE',
      responsavel_nome: user.nome,
      protocolo_observacao: ''
    };

    const stSimples = db.obterStatusSimplesTarefa(t);
    const nomesPerfis = perfisEquipe.map(p => p.nome);
    const responsavelForaDaLista = t.responsavel_nome && !nomesPerfis.includes(t.responsavel_nome);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                ${t.id ? 'Editar Tarefa / Solicitação' : (t.tipo === 'AVULSA' ? 'Nova Solicitação Avulsa (Delegar para Responsável)' : 'Nova Tarefa Mensal')}
              </h3>
              <p class="text-[11px] text-indigo-700 font-semibold">Regra Contábil: Competência ${comp} → Prazo de Entrega sugerido em ${sub.label}</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFormTarefa(event)" class="space-y-4 mt-4 text-xs">
            <input type="hidden" id="f-tar-id" value="${t.id || ''}" />

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Empresa / Cliente *</label>
                ${window.ZGestorViews.renderSeletorEmpresaBusca({
                  uid: 'modal-tar-emp',
                  inputId: 'f-tar-empresa',
                  selectedId: t.empresa_id,
                  placeholder: 'Digite código, razão social ou CNPJ...'
                })}
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Competência (Mês/Ano) *</label>
                <input id="f-tar-comp" type="text" required value="${t.competencia}" placeholder="MM/AAAA" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Tipo de Tarefa (Departamento) *</label>
                <select id="f-tar-dept" required class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  <option value="FISCAL" ${t.departamento === 'FISCAL' ? 'selected' : ''}>Fiscal</option>
                  <option value="CONTABIL" ${t.departamento === 'CONTABIL' ? 'selected' : ''}>Contábil</option>
                  <option value="PESSOAL" ${t.departamento === 'PESSOAL' ? 'selected' : ''}>Pessoal (DP)</option>
                  <option value="FINANCEIRO" ${t.departamento === 'FINANCEIRO' ? 'selected' : ''}>Financeiro</option>
                  <option value="SOCIETARIO" ${t.departamento === 'SOCIETARIO' ? 'selected' : ''}>Societário</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Modalidade *</label>
                <select id="f-tar-tipo" required class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  <option value="MENSAL" ${t.tipo === 'MENSAL' ? 'selected' : ''}>Mensal Recorrente</option>
                  <option value="AVULSA" ${t.tipo === 'AVULSA' ? 'selected' : ''}>Avulsa (Solicitação do Cliente)</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Título da Tarefa / Solicitação Avulsa *</label>
              <input id="f-tar-titulo" type="text" required value="${escapeHtml(t.titulo)}" placeholder="Ex: Recálculo de Guia / Balancete p/ Licitação / Admissão urgente" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
              <div>
                <label class="block font-bold text-indigo-950 mb-1">Delegar para Responsável (Lista Suspensa) *</label>
                <select id="f-tar-resp" required class="w-full rounded-xl border border-indigo-300 px-3 py-2 bg-white font-bold text-indigo-900">
                  ${perfisEquipe.map(p => `
                    <option value="${p.nome}" ${p.nome === t.responsavel_nome ? 'selected' : ''}>
                      👤 ${p.nome} — Setor: ${p.departamento}
                    </option>
                  `).join('')}
                  ${responsavelForaDaLista ? `<option value="${t.responsavel_nome}" selected>👤 ${t.responsavel_nome}</option>` : ''}
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Solicitante (Cliente ou Rotina)</label>
                <input id="f-tar-solic" type="text" value="${t.solicitante || ''}" placeholder="Ex: Sócio Henrique via WhatsApp" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label class="block font-bold text-slate-800 mb-1">Status da Tarefa *</label>
                <select id="f-tar-status" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-bold">
                  <option value="NAO_INICIADA" ${stSimples === 'NAO_INICIADA' ? 'selected' : ''}>⚪ Não Iniciada</option>
                  <option value="PENDENTE" ${stSimples === 'PENDENTE' ? 'selected' : ''}>⏳ Pendente</option>
                  <option value="EM_ANDAMENTO" ${stSimples === 'EM_ANDAMENTO' ? 'selected' : ''}>🔄 Em Andamento</option>
                  <option value="ENTREGUE" ${stSimples === 'ENTREGUE' ? 'selected' : ''}>✅ Entregue</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">Prazo Limite *</label>
                <input id="f-tar-prazo" type="date" required value="${t.prazo_entrega}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-semibold" />
              </div>
              <div>
                <label class="block font-bold text-emerald-800 mb-1">Data Entregue (Se Entregue)</label>
                <input id="f-tar-entrega" type="date" value="${t.data_entrega || ''}" class="w-full rounded-xl border border-emerald-300 px-3 py-2 bg-white" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observação da Situação (Pendente / Em Andamento / Entregue)</label>
              <textarea id="f-tar-obs" rows="2" placeholder="Anote o motivo de estar pendente, o que está em andamento ou o protocolo de entrega..." class="w-full rounded-xl border border-indigo-300 px-3 py-2">${t.protocolo_observacao || ''}</textarea>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Descrição / Instruções Padrão</label>
              <textarea id="f-tar-desc" rows="2" class="w-full rounded-xl border border-slate-300 px-3 py-2">${escapeHtml(t.descricao || '')}</textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow">Salvar & Delegar Tarefa</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  openModalEditarTarefa(id) {
    const t = window.zgestorDB.data.tarefas.find(item => item.id === id);
    if (t) this.openModalTarefa(t.tipo, t);
  },

  submitFormTarefa(e) {
    e.preventDefault();
    try {
      const respNome = document.getElementById('f-tar-resp').value.trim();
      const perfil = (window.zgestorDB.data.profiles || []).find(p => p.nome === respNome);
      const statusSel = document.getElementById('f-tar-status').value;
      const hoje = new Date().toISOString().slice(0, 10);
      const dataEnt = document.getElementById('f-tar-entrega').value;
      const dados = {
        id: document.getElementById('f-tar-id').value || null,
        empresa_id: document.getElementById('f-tar-empresa').value,
        competencia: document.getElementById('f-tar-comp').value.trim(),
        departamento: document.getElementById('f-tar-dept').value,
        tipo: document.getElementById('f-tar-tipo').value,
        titulo: document.getElementById('f-tar-titulo').value.trim(),
        solicitante: document.getElementById('f-tar-solic').value.trim(),
        responsavel_id: perfil ? perfil.id : null,
        responsavel_nome: respNome,
        status: statusSel,
        prazo_entrega: document.getElementById('f-tar-prazo').value,
        data_entrega: statusSel === 'ENTREGUE' ? (dataEnt || hoje) : null,
        descricao: document.getElementById('f-tar-desc').value.trim(),
        protocolo_observacao: document.getElementById('f-tar-obs').value.trim()
      };
      window.zgestorDB.salvarTarefa(dados);
      this.closeModal();
      this.showToast(`Tarefa salva com status "${statusSel === 'ENTREGUE' ? 'Entregue' : statusSel === 'EM_ANDAMENTO' ? 'Em Andamento' : 'Pendente'}"!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // MODAL DE STATUS DA TAREFA (PENDENTE | EM ANDAMENTO | ENTREGUE) + OBSERVAÇÕES
  // ===========================================================================
  openModalStatusTarefa(tarefaId, statusInicial = null) {
    const db = window.zgestorDB;
    const t = db.data.tarefas.find(item => item.id === tarefaId);
    if (!t) return;
    const emp = db.data.empresas.find(e => e.id === t.empresa_id);
    const hoje = new Date().toISOString().slice(0, 10);
    const stSelecionado = statusInicial || db.obterStatusSimplesTarefa(t);

    const placeholdersObs = {
      NAO_INICIADA: 'Ex: Aguardando abertura do período contábil ou início dos trabalhos...',
      PENDENTE: 'Ex: Aguardando cliente enviar extrato bancário / XMLs de notas fiscais para iniciar...',
      EM_ANDAMENTO: 'Ex: Em conciliação contábil das contas de fornecedores; falta conferência final...',
      ENTREGUE: 'Ex: Fechamento concluído e entregue ao cliente via Portal / WhatsApp (Protocolo nº...)'
    };

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Controle de Status e Observações da Tarefa</span>
              <h3 class="text-base font-bold text-slate-900">Atualizar Situação & Observações</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitStatusTarefa(event, '${t.id}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div class="font-bold text-slate-900 text-sm">${escapeHtml(t.titulo)}</div>
              <div class="text-slate-600 mt-0.5">
                Empresa: <strong>${emp ? emp.nome_fantasia : '—'}</strong> • Competência: <strong>${t.competencia}</strong>
              </div>
              <div class="text-[11px] text-indigo-700 font-semibold mt-1">
                Prazo Limite: ${window.ZGestorViews.formatDate(t.prazo_entrega)} • Resp: ${t.responsavel_nome || '—'}
              </div>
            </div>

            <!-- Seletor das 4 Opções: Não Iniciada, Pendente, Em Andamento, Entregue -->
            <div>
              <label class="block font-bold text-slate-800 mb-2">Selecione a Opção de Situação da Tarefa *</label>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label class="cursor-pointer">
                  <input
                    type="radio"
                    name="f-st-opcao"
                    value="NAO_INICIADA"
                    ${stSelecionado === 'NAO_INICIADA' ? 'checked' : ''}
                    onchange="ZGestorApp.aoAlternarOpcaoStatusModal(this.value)"
                    class="sr-only peer"
                  />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-slate-500 peer-checked:bg-slate-100 border-slate-200 hover:border-slate-300">
                    <div class="font-extrabold text-slate-700 text-xs">⚪ Não Iniciada</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Aguardando período</div>
                  </div>
                </label>

                <label class="cursor-pointer">
                  <input
                    type="radio"
                    name="f-st-opcao"
                    value="PENDENTE"
                    ${stSelecionado === 'PENDENTE' ? 'checked' : ''}
                    onchange="ZGestorApp.aoAlternarOpcaoStatusModal(this.value)"
                    class="sr-only peer"
                  />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-amber-500 peer-checked:bg-amber-50 border-slate-200 hover:border-amber-300">
                    <div class="font-extrabold text-amber-800 text-xs">⏳ Pendente</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Aguardando docs</div>
                  </div>
                </label>

                <label class="cursor-pointer">
                  <input
                    type="radio"
                    name="f-st-opcao"
                    value="EM_ANDAMENTO"
                    ${stSelecionado === 'EM_ANDAMENTO' ? 'checked' : ''}
                    onchange="ZGestorApp.aoAlternarOpcaoStatusModal(this.value)"
                    class="sr-only peer"
                  />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-sky-600 peer-checked:bg-sky-50 border-slate-200 hover:border-sky-300">
                    <div class="font-extrabold text-sky-800 text-xs">🔄 Em Andamento</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Em execução</div>
                  </div>
                </label>

                <label class="cursor-pointer">
                  <input
                    type="radio"
                    name="f-st-opcao"
                    value="ENTREGUE"
                    ${stSelecionado === 'ENTREGUE' ? 'checked' : ''}
                    onchange="ZGestorApp.aoAlternarOpcaoStatusModal(this.value)"
                    class="sr-only peer"
                  />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-emerald-600 peer-checked:bg-emerald-50 border-slate-200 hover:border-emerald-300">
                    <div class="font-extrabold text-emerald-800 text-xs">✅ Entregue</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Concluída</div>
                  </div>
                </label>
              </div>
            </div>
              </div>
            </div>

            <!-- Campo de Data de Entrega (Exibido quando Entregue está marcado) -->
            <div id="box-data-entrega-status" class="${stSelecionado === 'ENTREGUE' ? '' : 'hidden'} p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <label class="block font-bold text-emerald-900 mb-1">Data Efetivamente Entregue / Concluída *</label>
              <input
                id="f-st-data-entrega"
                type="date"
                value="${t.data_entrega || hoje}"
                class="w-full rounded-xl border border-emerald-300 px-3 py-2 bg-white font-bold text-emerald-950"
              />
            </div>

            <!-- Campo de Observações disponível para QUALQUER UMA das 3 opções -->
            <div class="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
              <label id="lbl-obs-status" class="block font-bold text-indigo-950 mb-1">
                📝 Observações sobre a situação (${stSelecionado === 'ENTREGUE' ? 'Entregue' : stSelecionado === 'EM_ANDAMENTO' ? 'Em Andamento' : 'Pendente'}):
              </label>
              <textarea
                id="f-st-obs"
                rows="3"
                placeholder="${placeholdersObs[stSelecionado]}"
                class="w-full rounded-xl border border-indigo-300 px-3 py-2 bg-white text-slate-900 font-medium">${t.protocolo_observacao || ''}</textarea>
              <p class="text-[11px] text-indigo-700 mt-1">
                Você pode registrar ou atualizar observações tanto em <strong>Pendente</strong>, quanto em <strong>Em Andamento</strong> ou <strong>Entregue</strong>.
              </p>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow">
                Salvar Status & Observação
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  aoAlternarOpcaoStatusModal(novoSt) {
    const boxData = document.getElementById('box-data-entrega-status');
    const lblObs = document.getElementById('lbl-obs-status');
    const txtObs = document.getElementById('f-st-obs');
    if (boxData) {
      if (novoSt === 'ENTREGUE') boxData.classList.remove('hidden');
      else boxData.classList.add('hidden');
    }
    if (lblObs) {
      const mapNome = { NAO_INICIADA: 'Não Iniciada', PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento', ENTREGUE: 'Entregue' };
      lblObs.textContent = `📝 Observações sobre a situação (${mapNome[novoSt] || novoSt}):`;
    }
    if (txtObs) {
      const mapPh = {
        NAO_INICIADA: 'Ex: Aguardando abertura do período contábil ou início dos trabalhos...',
        PENDENTE: 'Ex: Aguardando cliente enviar extrato bancário / XMLs de notas fiscais para iniciar...',
        EM_ANDAMENTO: 'Ex: Em conciliação contábil das contas de fornecedores; falta conferência final...',
        ENTREGUE: 'Ex: Fechamento concluído e entregue ao cliente via Portal / WhatsApp (Protocolo nº...)'
      };
      txtObs.placeholder = mapPh[novoSt] || '';
    }
  },

  submitStatusTarefa(e, tarefaId) {
    e.preventDefault();
    try {
      const radio = document.querySelector('input[name="f-st-opcao"]:checked');
      const novoStatus = radio ? radio.value : 'NAO_INICIADA';
      const obs = document.getElementById('f-st-obs').value.trim();
      const dataEnt = document.getElementById('f-st-data-entrega') ? document.getElementById('f-st-data-entrega').value : null;

      window.zgestorDB.atualizarStatusObservacaoTarefa(tarefaId, novoStatus, obs, dataEnt);
      this.closeModal();
      const mapNome = { NAO_INICIADA: 'Não Iniciada', PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento', ENTREGUE: 'Entregue' };
      this.showToast(`Tarefa atualizada para "${mapNome[novoStatus] || novoStatus}" com observação salva!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalBaixaTarefa(tarefaId) {
    this.openModalStatusTarefa(tarefaId, 'ENTREGUE');
  },

  // ===========================================================================
  // MÉTODOS DO NOTION HUB DE TAREFAS & SIDE PEEK
  // ===========================================================================
  setNotionDept(dept) {
    this.state.filtroTarefaDept = dept;
    this.renderContentOnly();
  },

  setNotionRegime(regime) {
    this.state.filtroEmpresaRegime = regime;
    this.renderContentOnly();
  },

  setNotionView(viewKey) {
    this.state.notionFiltroView = viewKey;
    if (viewKey === 'SIMPLES') {
      this.state.filtroEmpresaRegime = 'Simples Nacional';
    } else if (viewKey === 'PRESUMIDO') {
      this.state.filtroEmpresaRegime = 'Lucro Presumido';
    } else if (viewKey === 'FISCAL') {
      this.state.filtroTarefaDept = 'FISCAL';
    } else if (viewKey === 'CONTABIL') {
      this.state.filtroTarefaDept = 'CONTABIL';
    } else if (viewKey === 'PESSOAL') {
      this.state.filtroTarefaDept = 'PESSOAL';
    } else {
      this.state.filtroTarefaDept = 'TODOS';
      this.state.filtroEmpresaRegime = 'TODOS';
    }
    this.renderContentOnly();
  },

  toggleNotionGrupo(statusKey) {
    if (!this.state.notionGruposColapsados) this.state.notionGruposColapsados = {};
    this.state.notionGruposColapsados[statusKey] = !this.state.notionGruposColapsados[statusKey];
    this.renderContentOnly();
  },

  toggleSecaoGuias(secao) {
    if (!this.state.guiasSecoesColapsadas) this.state.guiasSecoesColapsadas = {};
    this.state.guiasSecoesColapsadas[secao] = !this.state.guiasSecoesColapsadas[secao];
    this.renderContentOnly();
  },

  toggleDiaGuiasArquivadas(diaKey) {
    if (!this.state.guiasArquivadasDiasExpandidos) this.state.guiasArquivadasDiasExpandidos = {};
    this.state.guiasArquivadasDiasExpandidos[diaKey] = !this.state.guiasArquivadasDiasExpandidos[diaKey];
    this.renderContentOnly();
  },

  abrirNotionSidePeek(tarefaId) {
    this.state.notionSidePeekTarefaId = tarefaId;
    this.renderContentOnly();
  },

  fecharNotionSidePeek() {
    this.state.notionSidePeekTarefaId = null;
    this.renderContentOnly();
  },

  atualizarStatusRapidoNotion(tarefaId, novoStatus) {
    try {
      const db = window.zgestorDB;
      const t = db.data.tarefas.find(item => item.id === tarefaId);
      if (!t) return;
      const obs = t.protocolo_observacao || '';
      const dataEnt = (novoStatus === 'ENTREGUE') ? (t.data_entrega || new Date().toISOString().slice(0, 10)) : null;
      db.atualizarStatusObservacaoTarefa(tarefaId, novoStatus, obs, dataEnt);
      const mapNome = { NAO_INICIADA: 'Não Iniciada', PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento', ENTREGUE: 'Entregue' };
      this.showToast(`Notion: Tarefa alterada para "${mapNome[novoStatus] || novoStatus}"!`, 'success');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  salvarNotionSidePeek(e, tarefaId) {
    e.preventDefault();
    try {
      const radio = document.querySelector('input[name="notion-sp-status"]:checked');
      const novoStatus = radio ? radio.value : 'NAO_INICIADA';
      const obsEl = document.getElementById('notion-sp-obs');
      const obs = obsEl ? obsEl.value.trim() : '';
      const dataEntEl = document.getElementById('notion-sp-data-entrega');
      const dataEnt = dataEntEl && dataEntEl.value ? dataEntEl.value : null;

      window.zgestorDB.atualizarStatusObservacaoTarefa(tarefaId, novoStatus, obs, dataEnt);
      const mapNome = { NAO_INICIADA: 'Não Iniciada', PENDENTE: 'Pendente', AGUARDANDO_DOCS: 'Aguardando Docs', EM_ANDAMENTO: 'Em Andamento', ENTREGUE: 'Entregue' };
      this.showToast(`Notion: Tarefa salva como "${mapNome[novoStatus] || novoStatus}"!`, 'success');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // MODAL DA MATRIZ ANUAL DE FECHAMENTOS CONTÁBEIS (JAN A DEZ)
  // ===========================================================================
  openModalFechamentoMes(empresaId, competencia, departamento = 'CONTABIL') {
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empresaId);
    if (!emp) return;
    const hoje = new Date().toISOString().slice(0, 10);

    const tarefasMes = db.data.tarefas.filter(
      t => t.empresa_id === empresaId && t.competencia === competencia && (departamento === 'TODOS' || t.departamento === departamento)
    );
    const principal = tarefasMes[0] || null;
    const stAtual = principal ? db.obterStatusSimplesTarefa(principal) : 'PENDENTE';
    const obsAtual = principal ? (principal.protocolo_observacao || '') : '';
    const dataEntAtual = principal && principal.data_entrega ? principal.data_entrega : hoje;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-purple-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-purple-700">Matriz Geral de Fechamentos Contábeis</span>
              <h3 class="text-base font-bold text-slate-900">
                ${emp.nome_fantasia} — Competência ${competencia} (${db.formatarNomeCompetencia(competencia)})
              </h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFechamentoMes(event, '${empresaId}', '${competencia}', '${departamento}')" class="space-y-4 mt-4 text-xs">
            ${tarefasMes.length > 0 ? `
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div class="font-bold text-slate-700 uppercase text-[10px]">Obrigações / Rotinas vinculadas neste mês (${tarefasMes.length}):</div>
                ${tarefasMes.map(tm => `
                  <div class="flex items-center justify-between text-xs bg-white p-2 rounded-lg border border-slate-200">
                    <span class="font-semibold text-slate-900">${tm.titulo}</span>
                    ${window.ZGestorViews.statusTarefaBadge(tm)}
                  </div>
                `).join('')}
              </div>
            ` : `
              <div class="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-900">
                Ainda não havia tarefa gerada para <strong>${competencia}</strong> no setor <strong>${departamento}</strong>. Ao salvar abaixo, o registro de fechamento será criado automaticamente!
              </div>
            `}

            <div>
              <label class="block font-bold text-slate-800 mb-2">Situação do Fechamento de ${competencia} *</label>
              <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="f-fech-st" value="NAO_INICIADA" ${stAtual === 'NAO_INICIADA' ? 'checked' : ''} onchange="document.getElementById('box-fech-data').classList.add('hidden')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-slate-500 peer-checked:bg-slate-100 border-slate-200">
                    <div class="font-extrabold text-slate-700 text-xs">⚪ Não Inic.</div>
                    <div class="text-[10px] text-slate-500">Aguardando</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-fech-st" value="PENDENTE" ${stAtual === 'PENDENTE' ? 'checked' : ''} onchange="document.getElementById('box-fech-data').classList.add('hidden')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-amber-500 peer-checked:bg-amber-50 border-slate-200">
                    <div class="font-extrabold text-amber-800 text-xs">⏳ Pendente</div>
                    <div class="text-[10px] text-slate-500">Falta docs</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-fech-st" value="EM_ANDAMENTO" ${stAtual === 'EM_ANDAMENTO' ? 'checked' : ''} onchange="document.getElementById('box-fech-data').classList.add('hidden')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-sky-600 peer-checked:bg-sky-50 border-slate-200">
                    <div class="font-extrabold text-sky-800 text-xs">🔄 Em Andam.</div>
                    <div class="text-[10px] text-slate-500">Conciliação</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-fech-st" value="ENTREGUE" ${stAtual === 'ENTREGUE' ? 'checked' : ''} onchange="document.getElementById('box-fech-data').classList.remove('hidden')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-emerald-600 peer-checked:bg-emerald-50 border-slate-200">
                    <div class="font-extrabold text-emerald-800 text-xs">✅ Fechado</div>
                    <div class="text-[10px] text-slate-500">Lançado</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-fech-st" value="CONFERIDO" ${stAtual === 'CONFERIDO' ? 'checked' : ''} onchange="document.getElementById('box-fech-data').classList.remove('hidden')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-indigo-600 peer-checked:bg-indigo-50 border-slate-200">
                    <div class="font-extrabold text-indigo-900 text-xs">⭐ Conferido</div>
                    <div class="text-[10px] text-indigo-700">Auditado & Validado</div>
                  </div>
                </label>
              </div>
            </div>

            <div id="box-fech-data" class="${stAtual === 'ENTREGUE' || stAtual === 'CONFERIDO' ? '' : 'hidden'} p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
              <label class="block font-bold text-indigo-950 mb-1">Data de Conclusão / Conferência *</label>
              <input id="f-fech-data" type="date" value="${dataEntAtual}" class="w-full rounded-xl border border-indigo-300 px-3 py-2 bg-white font-bold" />
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-1">📝 Observações do Fechamento / Pendências do Mês (${competencia})</label>
              <textarea
                id="f-fech-obs"
                rows="3"
                placeholder="Ex: Balancete conciliado e fechado; ou pendente extrato do Banco Itaú..."
                class="w-full rounded-xl border border-purple-300 px-3 py-2 font-medium">${obsAtual}</textarea>
            </div>

            <div class="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onclick="ZGestorApp.closeModal(); ZGestorApp.setCompetencia('${competencia}'); ZGestorApp.setFiltro('subTabTarefas', 'obrigacoes');"
                class="text-xs font-bold text-indigo-600 hover:underline">
                Abrir Competência ${competencia} na Visão Mensal →
              </button>
              <div class="flex gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold shadow">
                  Salvar Fechamento (${competencia})
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitFechamentoMes(e, empresaId, competencia, departamento) {
    e.preventDefault();
    try {
      const radio = document.querySelector('input[name="f-fech-st"]:checked');
      const status = radio ? radio.value : 'PENDENTE';
      const obs = document.getElementById('f-fech-obs').value.trim();
      const dataEnt = document.getElementById('f-fech-data') ? document.getElementById('f-fech-data').value : null;

      window.zgestorDB.registrarOuAtualizarFechamentoMes(empresaId, competencia, departamento, status, obs, dataEnt);
      this.closeModal();
      const mapNome = { NAO_INICIADA: 'Não Iniciado', PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento', ENTREGUE: 'Fechado', CONFERIDO: 'Fechado e Conferido' };
      this.showToast(`Fechamento da competência ${competencia} salvo como "${mapNome[status] || status}"!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  abrirDropdownEmpresaFiltro() {
    const dropdown = document.getElementById('dropdown-menu-empresas');
    if (!dropdown) return;
    dropdown.classList.remove('hidden');
    const input = document.getElementById('input-filtro-empresa');
    const termo = input ? input.value : '';
    const db = window.zgestorDB;
    const empAtual = db.data.empresas.find(e => e.id === this.state.filtroTarefaCliente);
    const codAt = empAtual ? String(empAtual.codigo_interno || '').replace(/^#+/, '').trim() : '';
    const textoEmpAtual = empAtual ? `${codAt ? codAt + ' - ' : ''}${empAtual.razao_social || empAtual.nome_fantasia}` : '';
    // Se o texto no input for o nome da empresa já selecionada, lista todas as opções para fácil seleção de outra
    const termoBusca = (termo === textoEmpAtual) ? '' : termo;
    this.renderizarListaOpcoesEmpresas(termoBusca);
  },

  fecharDropdownEmpresaFiltro() {
    const dropdown = document.getElementById('dropdown-menu-empresas');
    if (dropdown && !dropdown.classList.contains('hidden')) {
      dropdown.classList.add('hidden');
    }
    // Restaura o texto original da empresa selecionada se o usuário saiu sem selecionar
    const input = document.getElementById('input-filtro-empresa');
    if (input) {
      const db = window.zgestorDB;
      const fCliente = this.state.filtroTarefaCliente || 'TODOS';
      const emp = db.data.empresas.find(e => e.id === fCliente);
      const cod = emp ? String(emp.codigo_interno || '').replace(/^#+/, '').trim() : '';
      input.value = emp ? `${cod ? cod + ' - ' : ''}${emp.razao_social || emp.nome_fantasia}` : '';
    }
  },

  toggleDropdownEmpresaFiltro() {
    const dropdown = document.getElementById('dropdown-menu-empresas');
    if (!dropdown) return;
    if (dropdown.classList.contains('hidden')) {
      this.abrirDropdownEmpresaFiltro();
      const input = document.getElementById('input-filtro-empresa');
      if (input) {
        input.focus();
        input.select();
      }
    } else {
      this.fecharDropdownEmpresaFiltro();
    }
  },

  aoDigitarFiltroEmpresaLista(termo) {
    const dropdown = document.getElementById('dropdown-menu-empresas');
    if (dropdown && dropdown.classList.contains('hidden')) {
      dropdown.classList.remove('hidden');
    }
    this.renderizarListaOpcoesEmpresas(termo);
  },

  aoDigitarEmpresaFiltro(val) {
    this.aoDigitarFiltroEmpresaLista(val);
  },

  renderizarListaOpcoesEmpresas(termo) {
    const listaEl = document.getElementById('lista-opcoes-empresas');
    if (!listaEl) return;
    const db = window.zgestorDB;
    const t = (termo || '').toLowerCase().trim();
    const tNumerico = t.replace(/\D/g, '');
    const fCliente = this.state.filtroTarefaCliente || 'TODOS';

    let empresas = db.data.empresas.filter(e => !e.cadastro_excluido);
    if (t) {
      empresas = empresas.filter(e => {
        const cod = (e.codigo_interno || '').toLowerCase();
        const nome = (e.nome_fantasia || '').toLowerCase();
        const razao = (e.razao_social || '').toLowerCase();
        const cnpjNum = (e.cnpj || '').replace(/\D/g, '');

        // 1. Busca direta por Código Interno, Nome Fantasia ou Razão Social
        if (cod.includes(t) || nome.includes(t) || razao.includes(t)) return true;

        // 2. Busca por CNPJ ativada com 5+ dígitos numéricos ou caracteres de formatação
        if (tNumerico.length >= 5 || t.includes('.') || t.includes('/')) {
          if (cnpjNum.includes(tNumerico) || (e.cnpj || '').toLowerCase().includes(t)) return true;
        }

        return false;
      });
    }

    let html = `
      <div
        onclick="ZGestorApp.selecionarEmpresaFiltro('TODOS')"
        class="px-3 py-2 cursor-pointer flex items-center justify-between transition ${fCliente === 'TODOS' ? 'bg-indigo-50/80 font-bold text-indigo-900' : 'hover:bg-slate-50 text-slate-700'}">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full ${fCliente === 'TODOS' ? 'bg-indigo-600' : 'bg-slate-300'}"></span>
          <span>🌐 <strong>Todas as Empresas</strong> (Visão Consolidada)</span>
        </div>
        ${fCliente === 'TODOS' ? '<span class="text-xs text-indigo-600 font-bold">✓ Selecionada</span>' : ''}
      </div>
    `;

    if (empresas.length === 0) {
      html += `
        <div class="p-3 text-center text-slate-400">
          <p class="font-medium">Nenhuma empresa encontrada para "${termo}"</p>
          <p class="text-[10px] text-slate-400 mt-0.5">Tente buscar por outro código ou razão social</p>
        </div>
      `;
    } else {
      html += empresas.map(e => {
        const selecionada = fCliente === e.id;
        return `
          <div
            onclick="ZGestorApp.selecionarEmpresaFiltro('${e.id}')"
            class="px-3 py-2 cursor-pointer transition ${selecionada ? 'bg-indigo-50 font-bold text-indigo-950 border-l-4 border-indigo-600' : 'hover:bg-slate-50 text-slate-800'}">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 truncate">
                ${e.codigo_interno ? `<span class="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">${escapeHtml(String(e.codigo_interno).replace(/^#+/, ''))}</span>` : ''}
                <span class="font-bold truncate">${escapeHtml(e.razao_social || e.nome_fantasia)}</span>
              </div>
              <span class="text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${e.regime_tributario === 'Simples Nacional' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}">
                ${e.regime_tributario}
              </span>
            </div>
            <div class="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500 font-normal truncate">
              <span class="truncate">Fantasia: ${escapeHtml(e.nome_fantasia || '—')}</span>
              <span class="shrink-0">• CNPJ: ${e.cnpj}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    listaEl.innerHTML = html;
  },

  selecionarEmpresaFiltro(empresaId) {
    this.state.filtroTarefaCliente = empresaId;
    this.fecharDropdownEmpresaFiltro();
    this.renderContentOnly();
  },

  aoTeclarFiltroEmpresa(e) {
    if (e.key === 'Escape') {
      this.fecharDropdownEmpresaFiltro();
      return;
    }
    if (e.key === 'Enter') {
      const input = document.getElementById('input-filtro-empresa');
      const termo = (input ? input.value : '').toLowerCase().trim();
      const db = window.zgestorDB;
      if (!termo || termo === 'todas as empresas' || termo === 'todos') {
        this.selecionarEmpresaFiltro('TODOS');
        return;
      }
      const encontrada = db.data.empresas.find(emp =>
        emp.codigo_interno.toLowerCase() === termo ||
        emp.nome_fantasia.toLowerCase().includes(termo) ||
        emp.razao_social.toLowerCase().includes(termo) ||
        (emp.cnpj || '').includes(termo)
      );
      if (encontrada) {
        this.selecionarEmpresaFiltro(encontrada.id);
      }
    }
  },

  openModalEncerramentoExercicio(empresaId, ano) {
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empresaId);
    if (!emp) return;
    const enc = db.getEncerramentoExercicio(empresaId, ano) || {
      status: 'PENDENTE',
      data_encerramento: `${ano}-12-31`,
      responsavel_nome: db.getCurrentUser().nome,
      observacoes: ''
    };
    const isEncerrado = enc.status === 'ENCERRADO';

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-purple-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-purple-700">Setor Contábil — Balanço & DRE Anual</span>
              <h3 class="text-base font-bold text-slate-900">
                Encerramento do Exercício ${ano} — ${emp.nome_fantasia}
              </h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitEncerramentoExercicio(event, '${empresaId}', ${ano})" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-950">
              <div class="font-bold text-xs">${emp.razao_social}</div>
              <div class="text-[11px] text-purple-800 mt-0.5">CNPJ: ${emp.cnpj} • Regime: <strong>${emp.regime_tributario}</strong></div>
              <div class="text-[11px] text-purple-700 mt-1">O encerramento do exercício formaliza o zeramento das contas de resultado (Receitas x Despesas), apuração do lucro líquido/prejuízo e consolidação do Balanço Patrimonial e DRE para ECD/ECF e IRPJ.</div>
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-2">Situação do Exercício Contábil ${ano} *</label>
              <div class="grid grid-cols-2 gap-3">
                <label class="cursor-pointer">
                  <input type="radio" name="f-enc-st" value="PENDENTE" ${!isEncerrado ? 'checked' : ''} class="sr-only peer" />
                  <div class="p-3 rounded-xl border-2 text-center transition peer-checked:border-amber-500 peer-checked:bg-amber-50 border-slate-200">
                    <div class="font-extrabold text-amber-900 text-xs">⏳ Em Aberto / Pendente</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Ajustes e conciliações pendentes</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-enc-st" value="ENCERRADO" ${isEncerrado ? 'checked' : ''} class="sr-only peer" />
                  <div class="p-3 rounded-xl border-2 text-center transition peer-checked:border-emerald-600 peer-checked:bg-emerald-50 border-slate-200">
                    <div class="font-extrabold text-emerald-900 text-xs">✅ Exercício Oficialmente Encerrado</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Balanço e DRE auditados e fechados</div>
                  </div>
                </label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">Data do Encerramento do Balanço *</label>
                <input id="f-enc-data" type="date" required value="${enc.data_encerramento || `${ano}-12-31`}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold text-slate-900" />
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">Responsável Técnico / Contador</label>
                <input id="f-enc-resp" type="text" value="${enc.responsavel_nome || db.getCurrentUser().nome}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-1">Termo / Observações do Encerramento Contábil</label>
              <textarea
                id="f-enc-obs"
                rows="3"
                placeholder="Ex: Livro Diário nº 05 emitido; Lucro Líquido apurado distribuído aos sócios conforme ata; Demonstrações assinadas com certificado ICP-Brasil."
                class="w-full rounded-xl border border-slate-300 px-3 py-2 font-medium">${enc.observacoes || ''}</textarea>
            </div>

            <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold shadow">
                Salvar Encerramento do Exercício ${ano}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitEncerramentoExercicio(e, empresaId, ano) {
    e.preventDefault();
    try {
      const radio = document.querySelector('input[name="f-enc-st"]:checked');
      const status = radio ? radio.value : 'PENDENTE';
      const dataEnc = document.getElementById('f-enc-data').value;
      const resp = document.getElementById('f-enc-resp').value.trim();
      const obs = document.getElementById('f-enc-obs').value.trim();

      window.zgestorDB.salvarEncerramentoExercicio({
        empresa_id: empresaId,
        ano: Number(ano),
        status,
        data_encerramento: dataEnc,
        responsavel_nome: resp,
        observacoes: obs
      });
      this.closeModal();
      this.showToast(status === 'ENCERRADO' ? `Exercício ${ano} oficialmente encerrado com sucesso!` : `Status do exercício ${ano} salvo como Em Aberto/Pendente.`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  reabrirTarefa(id) {
    try {
      window.zgestorDB.reabrirTarefa(id);
      this.showToast('Tarefa alterada para Em Andamento.', 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirTarefa(id) {
    try {
      window.zgestorDB.excluirTarefa(id);
      this.showToast('Tarefa removida.', 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // CONTROLE DE ENVIO DE GUIAS DE IMPOSTOS
  // ===========================================================================
  openModalGuiaImposto(guiaId = null) {
    const db = window.zgestorDB;
    const comp = this.state.competencia || '10/2026';
    const sub = db.obterMesSubsequente(comp);
    const user = db.getCurrentUser();
    const existente = guiaId ? (db.data.guias_impostos || []).find(g => g.id === guiaId) : null;
    const modelosRaw = ((window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.tiposGuiasImpostos) || [
      { sigla: 'DAS - Simples Nacional', departamento: 'FISCAL', dia_vencimento_padrao: 20 },
      { sigla: 'DAS - SIMEI (MEI)', departamento: 'FISCAL', dia_vencimento_padrao: 20 },
      { sigla: 'DAE / DARE - ICMS (Antecipação / DIFAL / ST)', departamento: 'FISCAL', dia_vencimento_padrao: 20 },
      { sigla: 'DARF - DCTFWeb / INSS / IRRF (Pró-Labore / Folha)', departamento: 'PESSOAL', dia_vencimento_padrao: 20 },
      { sigla: 'FGTS Digital - Guia Mensal (Funcionários CLT)', departamento: 'PESSOAL', dia_vencimento_padrao: 20 },
      { sigla: 'DARF - PIS / COFINS', departamento: 'FISCAL', dia_vencimento_padrao: 25 },
      { sigla: 'DARF - IRPJ / CSLL', departamento: 'FISCAL', dia_vencimento_padrao: 30 },
      { sigla: 'DAM / Guia ISS Municipal', departamento: 'FISCAL', dia_vencimento_padrao: 15 }
    ]);
    const tiposGuias = modelosRaw.map(tg =>
      typeof tg === 'string' ? { sigla: tg, departamento: 'FISCAL', dia_vencimento_padrao: 20 } : tg
    );
    if (!tiposGuias.some(tg => tg.sigla.includes('MEI') || tg.sigla.includes('SIMEI'))) {
      tiposGuias.push({ sigla: 'DAS - SIMEI (MEI)', departamento: 'FISCAL', dia_vencimento_padrao: 20 });
    }

    const empInicialId = (this.state.filtroTarefaCliente && this.state.filtroTarefaCliente !== 'TODOS')
      ? this.state.filtroTarefaCliente
      : (this.state.empresaCentralId || (db.data.empresas[0] ? db.data.empresas[0].id : ''));

    const empInicial = db.data.empresas.find(e => e.id === empInicialId);
    let defaultTipo = 'DAS - Simples Nacional';
    let defaultDept = 'FISCAL';
    if (empInicial && empInicial.regime_tributario === 'MEI') {
      defaultTipo = 'DAS - SIMEI (MEI)';
    } else if (empInicial && (empInicial.regime_tributario === 'Lucro Presumido' || empInicial.regime_tributario === 'Lucro Real')) {
      defaultTipo = 'DARF - PIS / COFINS';
    }

    const g = existente || {
      id: '',
      empresa_id: empInicialId,
      competencia: comp,
      tipo_guia: defaultTipo,
      departamento: defaultDept,
      data_vencimento: db.calcularDataMesSubsequente(comp, 20),
      valor: 0,
      status_envio: 'GERADA_AGUARDANDO_ENVIO',
      data_geracao: new Date().toISOString().slice(0, 10),
      data_envio: '',
      canal_envio: 'WhatsApp + E-mail',
      responsavel_nome: user.nome,
      observacoes: ''
    };

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">${g.id ? 'Editar Guia de Imposto' : 'Lançar Controle de Envio de Guia de Imposto'}</h3>
              <p class="text-[11px] text-emerald-700 font-semibold">Ex: DAS Simples Nacional, DAS-SIMEI (MEI), DAE ICMS, DARF PIS/COFINS, FGTS Digital (${comp} → Venc. ${sub.label})</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFormGuiaImposto(event)" class="space-y-4 mt-4 text-xs">
            <input type="hidden" id="f-gi-id" value="${g.id || ''}" />

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Empresa Cliente *</label>
                ${window.ZGestorViews.renderSeletorEmpresaBusca({
                  uid: 'modal-gi-emp',
                  inputId: 'f-gi-emp',
                  selectedId: g.empresa_id,
                  placeholder: 'Digite código, razão social ou CNPJ...',
                  onChangeFn: 'ZGestorApp.aoMudarEmpresaModalGuia(val)'
                })}
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Competência *</label>
                <input id="f-gi-comp" type="text" required value="${g.competencia}" placeholder="MM/AAAA (ex: 10/2026)" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Tipo de Guia / Imposto *</label>
              <select id="f-gi-tipo-sel" onchange="ZGestorApp.aoMudarTipoGuiaPreset(this.value)" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold">
                ${tiposGuias.map(tg => `<option value="${tg.sigla}" ${tg.sigla === g.tipo_guia ? 'selected' : ''}>${tg.sigla}</option>`).join('')}
                <option value="OUTRA" ${!tiposGuias.some(tg => tg.sigla === g.tipo_guia) ? 'selected' : ''}>Outra Guia Específica (Digitar nome)</option>
              </select>
              <input id="f-gi-tipo" type="text" required value="${g.tipo_guia}" placeholder="Ex: DAS - Simples Nacional, DAS - SIMEI (MEI), DAE ICMS Antecipação..." class="w-full rounded-xl border border-slate-300 px-3 py-2 mt-2 font-bold text-slate-900" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Setor</label>
                <select id="f-gi-dept" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  <option value="FISCAL" ${g.departamento === 'FISCAL' ? 'selected' : ''}>Fiscal</option>
                  <option value="PESSOAL" ${g.departamento === 'PESSOAL' ? 'selected' : ''}>Pessoal (DP)</option>
                  <option value="FINANCEIRO" ${g.departamento === 'FINANCEIRO' ? 'selected' : ''}>Financeiro</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Vencimento (${sub.label}) *</label>
                <input id="f-gi-venc" type="date" required value="${g.data_vencimento}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor da Guia (R$)</label>
                <input id="f-gi-valor" type="number" step="0.01" value="${g.valor || 0}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div>
                <label class="block font-bold text-emerald-950 mb-1">Status do Controle de Envio *</label>
                <select id="f-gi-status" class="w-full rounded-xl border border-emerald-300 px-3 py-2 bg-white font-semibold">
                  <option value="PENDENTE_GERACAO" ${g.status_envio === 'PENDENTE_GERACAO' ? 'selected' : ''}>1. Pendente de Geração</option>
                  <option value="GERADA_AGUARDANDO_ENVIO" ${g.status_envio === 'GERADA_AGUARDANDO_ENVIO' ? 'selected' : ''}>2. Guia Gerada (Falta Enviar)</option>
                  <option value="ENVIADA_CLIENTE" ${g.status_envio === 'ENVIADA_CLIENTE' ? 'selected' : ''}>3. Enviada ao Cliente</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-emerald-950 mb-1">Data de Envio ao Cliente</label>
                <input id="f-gi-data-envio" type="date" value="${g.data_envio || ''}" class="w-full rounded-xl border border-emerald-300 px-3 py-2 bg-white" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Canal de Envio</label>
                <select id="f-gi-canal" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  <option value="WhatsApp + E-mail" ${g.canal_envio === 'WhatsApp + E-mail' ? 'selected' : ''}>WhatsApp + E-mail</option>
                  <option value="E-mail" ${g.canal_envio === 'E-mail' ? 'selected' : ''}>E-mail</option>
                  <option value="WhatsApp" ${g.canal_envio === 'WhatsApp' ? 'selected' : ''}>WhatsApp</option>
                  <option value="Portal do Cliente / Impresso" ${g.canal_envio === 'Portal do Cliente / Impresso' ? 'selected' : ''}>Portal do Cliente / Impresso</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Responsável pelo Envio</label>
                <select id="f-gi-resp" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  ${(db.data.profiles || []).map(p => `<option value="${p.nome}" ${p.nome === g.responsavel_nome ? 'selected' : ''}>${p.nome} (${p.departamento})</option>`).join('')}
                </select>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações / Protocolo</label>
              <input id="f-gi-obs" type="text" value="${g.observacoes || ''}" placeholder="Ex: DAS e extrato enviados para o financeiro do cliente..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow">Salvar Controle de Guia</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  aoMudarEmpresaModalGuia(empId) {
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empId);
    if (!emp) return;
    const tipoInput = document.getElementById('f-gi-tipo');
    const tipoSel = document.getElementById('f-gi-tipo-sel');
    const deptSel = document.getElementById('f-gi-dept');
    const comp = document.getElementById('f-gi-comp')?.value || this.state.competencia || '10/2026';
    if (!tipoInput || !tipoSel) return;

    if (emp.regime_tributario === 'MEI') {
      tipoInput.value = 'DAS - SIMEI (MEI)';
      tipoSel.value = 'DAS - SIMEI (MEI)';
      if (deptSel) deptSel.value = 'FISCAL';
      document.getElementById('f-gi-venc').value = db.calcularDataMesSubsequente(comp, 20);
    } else if (emp.regime_tributario === 'Simples Nacional') {
      tipoInput.value = 'DAS - Simples Nacional';
      tipoSel.value = 'DAS - Simples Nacional';
      if (deptSel) deptSel.value = 'FISCAL';
      document.getElementById('f-gi-venc').value = db.calcularDataMesSubsequente(comp, 20);
    } else if (emp.regime_tributario === 'Lucro Presumido' || emp.regime_tributario === 'Lucro Real') {
      tipoInput.value = 'DARF - PIS / COFINS';
      tipoSel.value = 'DARF - PIS / COFINS';
      if (deptSel) deptSel.value = 'FISCAL';
      document.getElementById('f-gi-venc').value = db.calcularDataMesSubsequente(comp, 25);
    }
  },

  aoMudarTipoGuiaPreset(val) {
    if (val === 'OUTRA') {
      document.getElementById('f-gi-tipo').value = '';
      document.getElementById('f-gi-tipo').focus();
      return;
    }
    document.getElementById('f-gi-tipo').value = val;
    const modelosRaw = ((window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.tiposGuiasImpostos) || []);
    const tiposGuias = modelosRaw.map(tg =>
      typeof tg === 'string' ? { sigla: tg, departamento: 'FISCAL', dia_vencimento_padrao: 20 } : tg
    );
    const tg = tiposGuias.find(item => item.sigla === val);
    if (tg) {
      document.getElementById('f-gi-dept').value = tg.departamento;
      const comp = document.getElementById('f-gi-comp').value || this.state.competencia;
      document.getElementById('f-gi-venc').value = window.zgestorDB.calcularDataMesSubsequente(comp, tg.dia_vencimento_padrao);
    }
  },

  submitFormGuiaImposto(e) {
    e.preventDefault();
    const status = document.getElementById('f-gi-status').value;
    const dataEnvioInput = document.getElementById('f-gi-data-envio').value;
    const hoje = new Date().toISOString().slice(0, 10);
    const compInput = document.getElementById('f-gi-comp').value.trim();
    const compNorm = window.zgestorDB.normalizarCompetencia(compInput);

    window.zgestorDB.salvarGuiaImposto({
      id: document.getElementById('f-gi-id').value || null,
      empresa_id: document.getElementById('f-gi-emp').value,
      competencia: compNorm,
      tipo_guia: document.getElementById('f-gi-tipo').value.trim(),
      departamento: document.getElementById('f-gi-dept').value,
      data_vencimento: document.getElementById('f-gi-venc').value,
      valor: Number(document.getElementById('f-gi-valor').value || 0),
      status_envio: status,
      data_envio: status === 'ENVIADA_CLIENTE' ? (dataEnvioInput || hoje) : (dataEnvioInput || null),
      canal_envio: document.getElementById('f-gi-canal').value,
      responsavel_nome: document.getElementById('f-gi-resp').value,
      observacoes: document.getElementById('f-gi-obs').value.trim()
    });
    this.state.subTabTarefas = 'guias_impostos';
    if (compNorm && compNorm !== this.state.competencia) {
      this.state.competencia = compNorm;
    }
    this.closeModal();
    this.showToast('Controle de guia de imposto salvo com sucesso!', 'success');
    this.renderAll();
  },

  openModalEnvioGuiaImposto(guiaId) {
    const db = window.zgestorDB;
    const g = (db.data.guias_impostos || []).find(item => item.id === guiaId);
    if (!g) return;
    const emp = db.data.empresas.find(e => e.id === g.empresa_id);
    const hoje = new Date().toISOString().slice(0, 10);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-bold text-slate-900">Confirmar Envio de Guia ao Cliente</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>
          <form onsubmit="ZGestorApp.confirmarEnvioGuiaImposto(event, '${g.id}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div class="font-bold text-emerald-950 text-sm">${g.tipo_guia}</div>
              <div class="text-slate-600 mt-0.5">Empresa: <strong>${emp ? emp.nome_fantasia : '—'}</strong> • Venc.: <strong>${window.ZGestorViews.formatDate(g.data_vencimento)}</strong></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor Apurado na Guia (R$)</label>
                <input id="f-envgi-val" type="number" step="0.01" value="${g.valor || 0}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Data do Envio *</label>
                <input id="f-envgi-data" type="date" required value="${g.data_envio || hoje}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Canal Utilizado</label>
              <select id="f-envgi-canal" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                <option value="WhatsApp + E-mail">WhatsApp + E-mail</option>
                <option value="E-mail">E-mail</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Impresso / Protocolo">Impresso / Protocolo</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Observação / Confirmação</label>
              <input id="f-envgi-obs" type="text" value="${g.observacoes || ''}" placeholder="Ex: Recebido pelo cliente via WhatsApp..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow">Confirmar Envio</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  confirmarEnvioGuiaImposto(e, guiaId) {
    e.preventDefault();
    const val = document.getElementById('f-envgi-val').value;
    const dt = document.getElementById('f-envgi-data').value;
    const canal = document.getElementById('f-envgi-canal').value;
    const obs = document.getElementById('f-envgi-obs').value.trim();
    window.zgestorDB.marcarGuiaImpostoEnviada(guiaId, dt, canal, val, obs);
    this.closeModal();
    this.showToast('Envio da guia ao cliente registrado com sucesso!', 'success');
    this.renderAll();
  },

  excluirGuiaImposto(guiaId) {
    window.zgestorDB.excluirGuiaImposto(guiaId);
    this.showToast('Guia de imposto removida.', 'info');
    this.renderAll();
  },

  // ===========================================================================
  // MODAL DE EMPRESAS E ONBOARDING
  // ===========================================================================
  openModalEmpresa(empresaId = null, forcarOnboarding = false, tipoPessoaInicial = null) {
    const db = window.zgestorDB;
    const emp = empresaId ? db.data.empresas.find(e => e.id === empresaId) : null;
    const isPFDefault = emp
      ? (emp.tipo_pessoa === 'PF' || emp.regime_tributario === 'Pessoa Física (Doméstica)' || String(emp.cnpj || '').replace(/\D/g, '').length === 11)
      : (tipoPessoaInicial === 'PF');

    const d = emp || {
      id: '',
      tipo_pessoa: isPFDefault ? 'PF' : 'PJ',
      codigo_interno: String(db.data.empresas.length + 1).padStart(3, '0'),
      razao_social: '',
      nome_fantasia: '',
      cnpj: '',
      municipio_uf: '',
      validade_certificado: '',
      competencia_inicial: this.state.competencia || '10/2026',
      modelo_onboarding: 'ABERTURA_EMPRESA',
      regime_tributario: isPFDefault ? 'Pessoa Física (Doméstica)' : 'Simples Nacional',
      inscricao_estadual: 'Isento',
      inscricao_municipal: '',
      responsavel_legal: '',
      telefone: '',
      email: '',
      status: forcarOnboarding ? 'EM_ONBOARDING' : (isPFDefault ? 'ATIVA' : 'EM_ONBOARDING'),
      valor_honorario_padrao: isPFDefault ? 250.00 : 1500.00,
      dia_vencimento_honorario: 10,
      canal_pagamento_padrao: 'PIX_PRINCIPAL',
      possui_pro_labore: !isPFDefault,
      possui_funcionarios: isPFDefault,
      observacoes: ''
    };

    const ehPF = isPFDefault;
    const temProLabore = ehPF ? Boolean(d.possui_pro_labore) : (d.possui_pro_labore !== false);
    const temFuncionarios = d.possui_funcionarios !== undefined ? Boolean(d.possui_funcionarios) : ehPF;
    const listaRegimes = Array.from(new Set([...(window.ZGESTOR_MODELS.regimesTributarios || []), 'Pessoa Física (Doméstica)']));

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-bold text-slate-900">${d.id ? 'Editar Cadastro do Cliente' : (ehPF ? 'Cadastrar Pessoa Física / Empregador Doméstico' : 'Cadastrar Nova Empresa / Cliente')}</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>
          <form onsubmit="ZGestorApp.submitFormEmpresa(event)" class="space-y-4 mt-4 text-xs">
            <input type="hidden" id="f-emp-id" value="${d.id || ''}" />
            <input type="hidden" id="f-emp-tipo-pessoa" value="${ehPF ? 'PF' : 'PJ'}" />

            <!-- SELETOR PESSOA JURÍDICA (CNPJ) vs PESSOA FÍSICA / DOMÉSTICA (CPF) -->
            <div class="grid grid-cols-2 gap-2.5 p-1.5 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                id="btn-tipo-pj"
                onclick="ZGestorApp.alternarTipoPessoaModalEmpresa('PJ')"
                class="py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${!ehPF ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}">
                🏢 Empresa (CNPJ)
              </button>
              <button
                type="button"
                id="btn-tipo-pf"
                onclick="ZGestorApp.alternarTipoPessoaModalEmpresa('PF')"
                class="py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${ehPF ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}">
                🏠 Pessoa Física / Doméstica (CPF)
              </button>
            </div>

            <!-- 1. TOPO: CÓDIGO INTERNO + CNPJ / CPF * -->
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Código Interno</label>
                <input id="f-emp-cod" type="text" value="${d.codigo_interno || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs font-bold" />
              </div>
              <div class="sm:col-span-3">
                <label id="lbl-emp-doc" class="block font-bold text-slate-700 mb-1">${ehPF ? 'CPF do Empregador (ou CAEPF) *' : 'CNPJ *'}</label>
                <div class="flex gap-2">
                  <input id="f-emp-cnpj" type="text" required value="${d.cnpj}" placeholder="${ehPF ? '000.000.000-00' : '00.000.000/0001-00'}" class="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono font-semibold text-slate-800 text-xs focus:ring-2 focus:ring-indigo-500" />
                  <button type="button" onclick="ZGestorApp.buscarDadosCNPJ()" id="btn-busca-cnpj" class="${ehPF ? 'hidden' : 'flex'} px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs items-center gap-1.5 shadow-sm whitespace-nowrap transition cursor-pointer">
                    <i data-lucide="search" class="w-3.5 h-3.5"></i>
                    <span>Buscar CNPJ</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- 2. RAZÃO SOCIAL / NOME COMPLETO E NOME FANTASIA / APELIDO -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label id="lbl-emp-razao" class="block font-bold text-slate-700 mb-1">${ehPF ? 'Nome Completo (Pessoa Física) *' : 'Razão Social *'}</label>
                <input id="f-emp-razao" type="text" required value="${d.razao_social}" placeholder="${ehPF ? 'Ex: Maria Aparecida da Silva' : 'Ex: Alfa Comércio e Serviços Ltda'}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label id="lbl-emp-fantasia" class="block font-bold text-slate-700 mb-1">${ehPF ? 'Identificação / Apelido (opcional)' : 'Nome Fantasia'}</label>
                <input id="f-emp-fantasia" type="text" value="${d.nome_fantasia}" placeholder="${ehPF ? 'Se vazio, usa o Nome Completo' : 'Ex: Alfa Soluções'}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <!-- 3. MUNICÍPIO/UF, INSCRIÇÃO ESTADUAL E INSCRIÇÃO MUNICIPAL -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Município / UF</label>
                <input id="f-emp-municipio-uf" type="text" value="${d.municipio_uf || ''}" placeholder="Ex: Mutum/MG" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Inscrição Estadual</label>
                <input id="f-emp-ie" type="text" value="${d.inscricao_estadual || ''}" placeholder="Ex: Isento ou 000.000.000" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label id="lbl-emp-im" class="block font-bold text-slate-700 mb-1">${ehPF ? 'CAEPF / Matrícula eSocial (opcional)' : 'Inscrição Municipal'}</label>
                <input id="f-emp-im" type="text" value="${d.inscricao_municipal || ''}" placeholder="Ex: 000000-0" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <!-- 4. REGIME TRIBUTÁRIO, RESPONSÁVEL E CONTATO -->
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Regime / Enquadramento *</label>
                <select id="f-emp-regime" onchange="ZGestorApp.aoMudarRegimeModalEmpresa(this.value)" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  ${listaRegimes.map(r => `<option value="${r}" ${r === d.regime_tributario ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Responsável Legal</label>
                <input id="f-emp-resp" type="text" value="${d.responsavel_legal || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Telefone / WhatsApp</label>
                <input id="f-emp-tel" type="text" value="${d.telefone || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">E-mail</label>
                <input id="f-emp-email" type="email" value="${d.email || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <!-- 5. PARÂMETROS FINANCEIROS, COMPETÊNCIA INICIAL, CERTIFICADO DIGITAL E STATUS AMPLIADO -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label class="block font-bold text-slate-800 mb-1">Honorário Mensal (R$) *</label>
                  <input id="f-emp-hon" type="number" step="0.01" required value="${d.valor_honorario_padrao}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white" />
                </div>
                <div>
                  <label class="block font-bold text-slate-800 mb-1">Dia Vencimento *</label>
                  <input id="f-emp-venc" type="number" min="1" max="31" required value="${d.dia_vencimento_honorario}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white" />
                </div>
                <div>
                  <label class="block font-bold text-slate-800 mb-1">Competência Inicial *</label>
                  <input id="f-emp-comp-inicial" type="text" placeholder="MM/AAAA (ex: 11/2026)" value="${db.normalizarCompetencia(d.competencia_inicial || '11/2026')}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-mono" title="Mês e ano a partir do qual o sistema gera honorários e rotinas" />
                </div>
                <div>
                  <label class="block font-bold text-slate-800 mb-1 whitespace-nowrap">Validade Certificado (e-CNPJ)</label>
                  <input id="f-emp-val-cert" type="date" value="${d.validade_certificado || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs" />
                </div>
              </div>

              <!-- STATUS INICIAL COM LARGURA AMPLIADA E ESCOLHA DE MODELO DE CHECKLIST / BAIXA -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-slate-200/80">
                <div>
                  <label class="block font-bold text-slate-800 mb-1">Status / Situação da Empresa *</label>
                  <select id="f-emp-status" onchange="ZGestorApp.aoMudarStatusInicialEmpresa(this.value)" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs font-semibold focus:ring-2 focus:ring-indigo-500">
                    <option value="EM_ONBOARDING" ${d.status === 'EM_ONBOARDING' ? 'selected' : ''}>Em Onboarding (Novo Cliente)</option>
                    <option value="ATIVA" ${d.status === 'ATIVA' ? 'selected' : ''}>Ativa na Carteira</option>
                    <option value="SUSPENSA" ${d.status === 'SUSPENSA' ? 'selected' : ''}>Suspensa / Inativa</option>
                    <option value="BAIXADA" ${d.status === 'BAIXADA' ? 'selected' : ''}>Baixada (CNPJ Encerrado)</option>
                    <option value="CONTRATO_ENCERRADO" ${d.status === 'CONTRATO_ENCERRADO' ? 'selected' : ''}>Encerrou Contrato com o Escritório</option>
                  </select>
                </div>
                <div id="box-modelo-onboarding" class="${d.status === 'EM_ONBOARDING' ? '' : 'hidden'}">
                  <label class="block font-bold text-amber-900 mb-1">Modelo de Checklist de Onboarding *</label>
                  <select id="f-emp-modelo-onboarding" class="w-full rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-xs font-bold text-amber-950 focus:ring-2 focus:ring-amber-500">
                    <option value="ABERTURA_EMPRESA" ${d.modelo_onboarding === 'ABERTURA_EMPRESA' ? 'selected' : ''}>🚀 Abertura de Empresa (Viabilidade, Junta, CNPJ, Inscrições)</option>
                    <option value="TROCA_CONTABILIDADE" ${d.modelo_onboarding === 'TROCA_CONTABILIDADE' ? 'selected' : ''}>🔄 Troca de Contabilidade (CRCTransf, Procurações, Balancete)</option>
                  </select>
                </div>
              </div>

              <!-- BLOCO DE BAIXA / ENCERRAMENTO DE CONTRATO -->
              <div id="box-baixa-encerramento" class="${['BAIXADA', 'CONTRATO_ENCERRADO', 'SUSPENSA'].includes(d.status) ? '' : 'hidden'} p-3.5 rounded-xl bg-rose-50/50 border border-rose-200 space-y-2.5">
                <div class="text-[11px] font-bold text-rose-800">
                  Encerramento / Inativação na Carteira — A partir da data informada a empresa fica inativa e não gera mais tarefas, guias, parcelamentos ou honorários.
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block font-bold text-slate-800 mb-1">Data da Baixa / Encerramento *</label>
                    <input id="f-emp-data-baixa" type="date" value="${d.data_baixa || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs font-semibold" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-800 mb-1">Motivo / Observação (Opcional)</label>
                    <input id="f-emp-motivo-baixa" type="text" value="${escapeHtml(d.motivo_baixa || '')}" placeholder="Ex: Baixa na RFB / Distrato / Troca de contador" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs" />
                  </div>
                </div>
              </div>

              <!-- DESTINO DO PAGAMENTO / CANAL PIX (PRINCIPAL, SECUNDÁRIO, AUTÔNOMO) -->
              <div class="pt-2.5 border-t border-slate-200/80">
                <label class="block font-bold text-slate-800 mb-1">Conta / Destino do Pagamento de Honorários (Chave PIX) *</label>
                <select id="f-emp-canal-pix" class="w-full rounded-xl border border-emerald-400 bg-emerald-50/50 px-3 py-2 text-xs font-bold text-emerald-950 focus:ring-2 focus:ring-emerald-500">
                  <option value="PIX_PRINCIPAL" ${(d.canal_pagamento_padrao || 'PIX_PRINCIPAL') === 'PIX_PRINCIPAL' ? 'selected' : ''}>🏢 PIX Principal do Escritório (CNPJ Principal)</option>
                  <option value="PIX_SECUNDARIO" ${d.canal_pagamento_padrao === 'PIX_SECUNDARIO' ? 'selected' : ''}>🏦 PIX do CNPJ Secundário / Filial</option>
                  <option value="PIX_AUTONOMO" ${d.canal_pagamento_padrao === 'PIX_AUTONOMO' ? 'selected' : ''}>👤 PIX Autônomo / Sócio (Pessoa Física - CPF)</option>
                  <option value="DINHEIRO" ${d.canal_pagamento_padrao === 'DINHEIRO' ? 'selected' : ''}>💵 Dinheiro / Caixa Espécie</option>
                </select>
                <p class="text-[10px] text-slate-500 mt-0.5">Define automaticamente qual chave PIX e QR Code oficial saem impressos no recibo de cobrança desta empresa.</p>
              </div>
            </div>

            <!-- SEPARAÇÃO DE PRÓ-LABORE (PADRÃO) E FUNCIONÁRIOS CLT (FGTS) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label class="flex items-start gap-2.5 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 cursor-pointer hover:border-indigo-400">
                <input id="f-emp-prolabore" type="checkbox" ${temProLabore ? 'checked' : ''} class="mt-0.5 w-4 h-4 rounded text-indigo-600" />
                <div>
                  <span class="font-bold text-indigo-950 block">1. Possui Pró-Labore dos Sócios (Padrão)</span>
                  <span class="text-[11px] text-indigo-800 block mt-0.5">
                    Marcado como padrão. Gera automaticamente a rotina de <strong>Pró-Labore, DCTFWeb e DARF de INSS / IRRF</strong>.
                  </span>
                </div>
              </label>

              <label class="flex items-start gap-2.5 p-3.5 rounded-xl bg-purple-50/70 border border-purple-200 cursor-pointer hover:border-purple-400">
                <input id="f-emp-func" type="checkbox" ${temFuncionarios ? 'checked' : ''} class="mt-0.5 w-4 h-4 rounded text-purple-600" />
                <div>
                  <span id="lbl-emp-func-tit" class="font-bold text-purple-950 block">${ehPF ? '2. Possui Empregada Doméstica (eSocial Doméstico)' : '2. Possui Funcionários CLT Registrados'}</span>
                  <span id="lbl-emp-func-desc" class="text-[11px] text-purple-800 block mt-0.5">
                    ${ehPF
                      ? 'Gera mensalmente a rotina de <strong>Folha Doméstica (eSocial) e Guia DAE</strong>.'
                      : 'Marque somente quando a empresa tiver empregados. Gera a <strong>Folha CLT e a Guia de FGTS Digital</strong>.'}
                  </span>
                </div>
              </label>
            </div>

            <label class="flex items-start gap-2.5 p-3.5 rounded-xl bg-cyan-50/80 border border-cyan-300 cursor-pointer hover:border-cyan-500">
              <input id="f-emp-sittax" type="checkbox" ${d.apuracao_sittax ? 'checked' : ''} class="mt-0.5 w-4 h-4 rounded text-cyan-600" />
              <div>
                <span class="font-bold text-cyan-950 block">⚡ Apuração do Simples Nacional feita no Sittax</span>
                <span class="text-[11px] text-cyan-800 block mt-0.5">
                  Exibe o card destacado <strong>⚡ Sittax</strong> nos painéis da empresa e nas tarefas para identificar facilmente quem apura pelo Sittax.
                </span>
              </div>
            </label>

            <!-- CARTEIRA OPCIONAL POR SETOR / COLABORADOR -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div>
                <span class="font-bold text-slate-800 block">👥 Carteira por Setor (Opcional)</span>
                <span class="text-[11px] text-slate-500">Defina quem cuida desta empresa em cada setor (ex.: Cibele ou Luis Filipe). Todos continuam podendo visualizar e alterar se precisarem.</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                ${[
                  { id: 'FISCAL', label: 'Fiscal' },
                  { id: 'CONTABIL', label: 'Contábil' },
                  { id: 'PESSOAL', label: 'Pessoal (DP)' },
                  { id: 'FINANCEIRO', label: 'Financeiro' },
                  { id: 'SOCIETARIO', label: 'Societário' }
                ].map(dep => {
                  const colabs = (db.data.profiles || []).filter(p => p.ativo && p.cargo !== 'CLIENTE');
                  const atualId = d.carteira_setores && d.carteira_setores[dep.id] ? d.carteira_setores[dep.id] : '';
                  return `
                    <div>
                      <label class="block text-[11px] font-bold text-slate-700 mb-1">${dep.label}</label>
                      <select id="f-emp-carteira-${dep.id}" class="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800">
                        <option value="">Sem carteira definida</option>
                        ${colabs.map(p => `<option value="${p.id}" ${atualId === p.id ? 'selected' : ''}>${escapeHtml(p.nome)}</option>`).join('')}
                      </select>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Particularidades / Observações Fiscais e Contábeis</label>
              <textarea id="f-emp-obs" rows="2" class="w-full rounded-xl border border-slate-300 px-3 py-2">${d.observacoes || ''}</textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow cursor-pointer">Salvar Cadastro</button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  alternarTipoPessoaModalEmpresa(tipo) {
    const ehPF = tipo === 'PF';
    const hiddenTipo = document.getElementById('f-emp-tipo-pessoa');
    if (hiddenTipo) hiddenTipo.value = ehPF ? 'PF' : 'PJ';

    const btnPj = document.getElementById('btn-tipo-pj');
    const btnPf = document.getElementById('btn-tipo-pf');
    if (btnPj) {
      btnPj.className = `py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${!ehPF ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`;
    }
    if (btnPf) {
      btnPf.className = `py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${ehPF ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`;
    }

    const lblDoc = document.getElementById('lbl-emp-doc');
    const inpDoc = document.getElementById('f-emp-cnpj');
    const btnBusca = document.getElementById('btn-busca-cnpj');
    const lblRazao = document.getElementById('lbl-emp-razao');
    const inpRazao = document.getElementById('f-emp-razao');
    const lblFantasia = document.getElementById('lbl-emp-fantasia');
    const inpFantasia = document.getElementById('f-emp-fantasia');
    const lblIm = document.getElementById('lbl-emp-im');
    const selRegime = document.getElementById('f-emp-regime');
    const chkPro = document.getElementById('f-emp-prolabore');
    const chkFunc = document.getElementById('f-emp-func');
    const lblFuncTit = document.getElementById('lbl-emp-func-tit');
    const lblFuncDesc = document.getElementById('lbl-emp-func-desc');
    const inpIe = document.getElementById('f-emp-ie');
    const selStatus = document.getElementById('f-emp-status');
    const isNovo = !document.getElementById('f-emp-id')?.value;

    if (lblDoc) lblDoc.textContent = ehPF ? 'CPF do Empregador (ou CAEPF) *' : 'CNPJ *';
    if (inpDoc) inpDoc.placeholder = ehPF ? '000.000.000-00' : '00.000.000/0001-00';
    if (btnBusca) {
      if (ehPF) {
        btnBusca.classList.add('hidden');
        btnBusca.classList.remove('flex');
      } else {
        btnBusca.classList.remove('hidden');
        btnBusca.classList.add('flex');
      }
    }
    if (lblRazao) lblRazao.textContent = ehPF ? 'Nome Completo (Pessoa Física) *' : 'Razão Social *';
    if (inpRazao) inpRazao.placeholder = ehPF ? 'Ex: Maria Aparecida da Silva' : 'Ex: Alfa Comércio e Serviços Ltda';
    if (lblFantasia) lblFantasia.textContent = ehPF ? 'Identificação / Apelido (opcional)' : 'Nome Fantasia';
    if (inpFantasia) inpFantasia.placeholder = ehPF ? 'Se vazio, usa o Nome Completo' : 'Ex: Alfa Soluções';
    if (lblIm) lblIm.textContent = ehPF ? 'CAEPF / Matrícula eSocial (opcional)' : 'Inscrição Municipal';

    if (ehPF) {
      if (selRegime) selRegime.value = 'Pessoa Física (Doméstica)';
      if (inpIe && !inpIe.value) inpIe.value = 'Isento';
      if (isNovo) {
        if (chkPro) chkPro.checked = false;
        if (chkFunc) chkFunc.checked = true;
        if (selStatus) {
          selStatus.value = 'ATIVA';
          this.aoMudarStatusInicialEmpresa('ATIVA');
        }
      }
    } else if (selRegime && selRegime.value === 'Pessoa Física (Doméstica)') {
      selRegime.value = 'Simples Nacional';
      if (isNovo && chkPro) chkPro.checked = true;
    }

    if (lblFuncTit) {
      lblFuncTit.textContent = ehPF ? '2. Possui Empregada Doméstica (eSocial Doméstico)' : '2. Possui Funcionários CLT Registrados';
    }
    if (lblFuncDesc) {
      lblFuncDesc.innerHTML = ehPF
        ? 'Gera mensalmente a rotina de <strong>Folha Doméstica (eSocial) e Guia DAE</strong>.'
        : 'Marque somente quando a empresa tiver empregados. Gera a <strong>Folha CLT e a Guia de FGTS Digital</strong>.';
    }
  },

  aoMudarRegimeModalEmpresa(regime) {
    if (regime === 'Pessoa Física (Doméstica)') {
      this.alternarTipoPessoaModalEmpresa('PF');
    } else if (document.getElementById('f-emp-tipo-pessoa')?.value === 'PF') {
      this.alternarTipoPessoaModalEmpresa('PJ');
      const selRegime = document.getElementById('f-emp-regime');
      if (selRegime) selRegime.value = regime;
    }
  },

  aoMudarStatusInicialEmpresa(status) {
    const box = document.getElementById('box-modelo-onboarding');
    if (box) {
      if (status === 'EM_ONBOARDING') {
        box.classList.remove('hidden');
      } else {
        box.classList.add('hidden');
      }
    }
    const boxBaixa = document.getElementById('box-baixa-encerramento');
    if (boxBaixa) {
      if (['BAIXADA', 'CONTRATO_ENCERRADO', 'SUSPENSA'].includes(status)) {
        boxBaixa.classList.remove('hidden');
      } else {
        boxBaixa.classList.add('hidden');
      }
    }
  },

  async buscarDadosCNPJ() {
    const inputCnpj = document.getElementById('f-emp-cnpj');
    const btn = document.getElementById('btn-busca-cnpj');
    if (!inputCnpj) return;
    const cnpjPuro = inputCnpj.value.replace(/\D/g, '');
    if (cnpjPuro.length !== 14) {
      this.showToast('Por favor, informe um CNPJ com 14 dígitos para consultar na Receita Federal.', 'error');
      inputCnpj.focus();
      return;
    }

    const textoOriginal = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader" class="w-3.5 h-3.5 animate-spin"></i> <span>Buscando...</span>`;
      if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
    }

    try {
      let data = null;
      // 1. Tenta consulta via BrasilAPI pública
      try {
        const resp = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpjPuro}`);
        if (resp.ok) {
          data = await resp.json();
        }
      } catch (errApi) {
        console.warn('BrasilAPI não respondeu, tentando serviço alternativo...', errApi);
      }

      // 2. Se não conseguiu pela BrasilAPI, tenta MinhaReceita
      if (!data) {
        try {
          const respFallback = await fetch(`https://minhareceita.org/${cnpjPuro}`);
          if (respFallback.ok) {
            data = await respFallback.json();
          }
        } catch (_) {}
      }

      if (data && (data.razao_social || data.nome_fantasia)) {
        const razaoInput = document.getElementById('f-emp-razao');
        const fantasiaInput = document.getElementById('f-emp-fantasia');
        const munInput = document.getElementById('f-emp-municipio-uf');
        const telInput = document.getElementById('f-emp-tel');
        const emailInput = document.getElementById('f-emp-email');

        if (razaoInput) razaoInput.value = data.razao_social || '';
        if (fantasiaInput) fantasiaInput.value = data.nome_fantasia || data.razao_social || '';

        const cidade = data.municipio || data.cidade || '';
        const uf = data.uf || data.estado || '';
        if (munInput && (cidade || uf)) {
          munInput.value = `${cidade}/${uf}`;
        }

        if (telInput && !telInput.value && (data.ddd_telefone_1 || data.telefone)) {
          telInput.value = data.ddd_telefone_1 || data.telefone || '';
        }
        if (emailInput && !emailInput.value && data.email) {
          emailInput.value = String(data.email).toLowerCase();
        }

        // Aplica máscara formatada de CNPJ no campo
        inputCnpj.value = cnpjPuro.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

        this.showToast(`Dados da empresa "${data.razao_social || 'CNPJ'}" obtidos com sucesso!`, 'success');
      } else {
        this.showToast('CNPJ não localizado na base pública da Receita Federal. Preencha os campos manualmente.', 'warning');
      }
    } catch (e) {
      console.error(e);
      this.showToast('Não foi possível consultar a API pública no momento. Preencha os dados manualmente.', 'warning');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = textoOriginal;
        if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
      }
    }
  },

  submitFormEmpresa(e) {
    e.preventDefault();
    const razaoVal = document.getElementById('f-emp-razao').value.trim();
    const fantasiaVal = document.getElementById('f-emp-fantasia').value.trim() || razaoVal;
    let docRaw = document.getElementById('f-emp-cnpj').value.trim();
    const docDigitos = docRaw.replace(/\D/g, '');
    if (docDigitos.length === 11) {
      docRaw = docDigitos.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
    } else if (docDigitos.length === 14) {
      docRaw = docDigitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    }
    const regimeVal = document.getElementById('f-emp-regime').value;
    const tipoPessoaVal = (document.getElementById('f-emp-tipo-pessoa')?.value === 'PF' || regimeVal === 'Pessoa Física (Doméstica)' || docDigitos.length === 11) ? 'PF' : 'PJ';

    const dados = {
      id: document.getElementById('f-emp-id').value || null,
      tipo_pessoa: tipoPessoaVal,
      codigo_interno: document.getElementById('f-emp-cod').value.trim(),
      razao_social: razaoVal,
      nome_fantasia: fantasiaVal,
      cnpj: docRaw,
      municipio_uf: (document.getElementById('f-emp-municipio-uf')?.value || '').trim(),
      regime_tributario: regimeVal,
      inscricao_estadual: document.getElementById('f-emp-ie').value.trim() || 'Isento',
      inscricao_municipal: document.getElementById('f-emp-im').value.trim(),
      responsavel_legal: document.getElementById('f-emp-resp').value.trim() || (tipoPessoaVal === 'PF' ? razaoVal : ''),
      telefone: document.getElementById('f-emp-tel').value.trim(),
      email: document.getElementById('f-emp-email').value.trim(),
      valor_honorario_padrao: Number(document.getElementById('f-emp-hon').value || 0),
      dia_vencimento_honorario: Number(document.getElementById('f-emp-venc').value || 10),
      competencia_inicial: window.zgestorDB.normalizarCompetencia(document.getElementById('f-emp-comp-inicial')?.value || '11/2026'),
      validade_certificado: (document.getElementById('f-emp-val-cert')?.value || '').trim(),
      canal_pagamento_padrao: document.getElementById('f-emp-canal-pix')?.value || 'PIX_PRINCIPAL',
      status: document.getElementById('f-emp-status').value,
      data_baixa: ['BAIXADA', 'CONTRATO_ENCERRADO', 'SUSPENSA'].includes(document.getElementById('f-emp-status').value)
        ? (document.getElementById('f-emp-data-baixa')?.value || '').trim()
        : '',
      motivo_baixa: ['BAIXADA', 'CONTRATO_ENCERRADO', 'SUSPENSA'].includes(document.getElementById('f-emp-status').value)
        ? (document.getElementById('f-emp-motivo-baixa')?.value || '').trim()
        : '',
      modelo_onboarding: document.getElementById('f-emp-modelo-onboarding')?.value || 'ABERTURA_EMPRESA',
      possui_pro_labore: document.getElementById('f-emp-prolabore').checked,
      possui_funcionarios: document.getElementById('f-emp-func').checked,
      apuracao_sittax: Boolean(document.getElementById('f-emp-sittax')?.checked),
      carteira_setores: {
        FISCAL: document.getElementById('f-emp-carteira-FISCAL')?.value || '',
        CONTABIL: document.getElementById('f-emp-carteira-CONTABIL')?.value || '',
        PESSOAL: document.getElementById('f-emp-carteira-PESSOAL')?.value || '',
        FINANCEIRO: document.getElementById('f-emp-carteira-FINANCEIRO')?.value || '',
        SOCIETARIO: document.getElementById('f-emp-carteira-SOCIETARIO')?.value || ''
      },
      observacoes: document.getElementById('f-emp-obs').value.trim()
    };
    if ((dados.status === 'BAIXADA' || dados.status === 'CONTRATO_ENCERRADO') && !dados.data_baixa) {
      this.showToast('Informe a data da baixa ou encerramento do contrato.', 'warning');
      return;
    }
    if (dados.email) {
      const chk = window.zgestorDB.validarEmailReal(dados.email);
      if (!chk.valido) {
        this.showToast(chk.erro, 'error');
        return;
      }
      dados.email = chk.email;
    }
    const salva = window.zgestorDB.salvarEmpresa(dados, true);
    this.state.empresaOnboardingId = salva.id;
    this.state.empresaCentralId = salva.id;
    this.closeModal();
    this.showToast(`Empresa ${salva.nome_fantasia} salva com sucesso!`, 'success');
    this.renderAll();
  },

  alternarSittaxEmpresa(empresaId) {
    const novo = window.zgestorDB.alternarSittaxEmpresa(empresaId);
    if (novo === null) return;
    const emp = window.zgestorDB.data.empresas.find(e => e.id === empresaId);
    const nome = emp ? (emp.nome_fantasia || emp.razao_social) : 'Empresa';
    this.showToast(
      novo ? `${nome}: marcada com card ⚡ Sittax!` : `${nome}: marcação Sittax removida.`,
      novo ? 'success' : 'info'
    );
    this.renderContentOnly();
  },

  alterarCarteiraEmpresaSetor(empresaId, departamento, responsavelId) {
    const res = window.zgestorDB.definirCarteiraSetorEmLote([empresaId], departamento, responsavelId || '');
    if (res.atualizadas > 0) {
      const prof = responsavelId ? window.zgestorDB.data.profiles.find(p => p.id === responsavelId) : null;
      this.showToast(
        prof ? `Carteira ${departamento} definida para ${prof.nome}.` : `Carteira ${departamento} deixada sem responsável fixo.`,
        'success'
      );
      this.renderContentOnly();
    }
  },

  _atualizarListaGerenciarCarteiras() {
    const st = this._carteirasModalState;
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    if (!st || !db || !V) return;

    const listaEl = document.getElementById('carteiras-empresas-lista');
    if (!listaEl) return;
    const colabs = (db.data.profiles || []).filter(p => p.ativo && p.cargo !== 'CLIENTE');
    const empresasAtivas = (db.data.empresas || [])
      .filter(e => e.status === 'ATIVA' || e.status === 'EM_ONBOARDING')
      .sort((a, b) => String(V.codLimpo(a.codigo_interno) || '').localeCompare(String(V.codLimpo(b.codigo_interno) || ''), 'pt-BR', { numeric: true }) || (a.nome_fantasia || '').localeCompare(b.nome_fantasia || ''));
    const q = (st.busca || '').toLowerCase().trim();
    const fResp = st.filtroResp || 'TODOS';
    const fReg = st.filtroRegime || 'TODOS';
    const filtradas = empresasAtivas.filter(e => {
      if (q && !`${e.codigo_interno || ''} ${e.nome_fantasia || ''} ${e.razao_social || ''} ${e.cnpj || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      if (fReg !== 'TODOS' && (e.regime_tributario || '') !== fReg) {
        return false;
      }
      if (fResp !== 'TODOS') {
        const resp = db.obterResponsavelCarteiraEmpresa(e.id, st.departamento);
        if (fResp === 'SEM_CARTEIRA') return !resp;
        return Boolean(resp && resp.id === fResp);
      }
      return true;
    });
    st._ultimasFiltradasIds = filtradas.map(e => e.id);
    const selSet = new Set(st.empresaIds || []);

    listaEl.innerHTML = filtradas.length === 0
      ? '<div class="text-center py-4 text-slate-400">Nenhuma empresa encontrada.</div>'
      : filtradas.map(e => {
          const checked = selSet.has(e.id);
          const cod = V.codLimpo(e.codigo_interno);
          const respAtual = db.obterResponsavelCarteiraEmpresa(e.id, st.departamento);
          const respId = respAtual ? respAtual.id : '';
          return `
            <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border transition ${checked ? 'bg-indigo-50 border-indigo-300 text-indigo-950' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'}">
              <label class="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                <input type="checkbox" ${checked ? 'checked' : ''} onchange="ZGestorApp.toggleEmpresaCarteiraModal('${e.id}', this.checked)" class="rounded border-slate-300 text-indigo-600 shrink-0" />
                <span class="truncate font-semibold">${cod ? `<span class="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-100 text-slate-700 mr-1">${V.escapeHtml(cod)}</span>` : ''}${V.escapeHtml(e.nome_fantasia || e.razao_social)}</span>
                <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0 hidden sm:inline">${V.escapeHtml(e.regime_tributario || '')}</span>
              </label>
              <select
                onchange="ZGestorApp.alterarCarteiraIndividualModal('${e.id}', this.value)"
                class="w-44 shrink-0 rounded-lg border px-2 py-1 text-[11px] font-bold cursor-pointer ${respId ? 'bg-indigo-50 border-indigo-300 text-indigo-900' : 'bg-slate-50 border-slate-300 text-slate-600'}">
                <option value="">Sem carteira</option>
                ${colabs.map(p => `<option value="${p.id}" ${respId === p.id ? 'selected' : ''}>${V.escapeHtml(p.nome)}</option>`).join('')}
              </select>
            </div>
          `;
        }).join('');

    const countEl = document.getElementById('carteiras-sel-count');
    if (countEl) countEl.textContent = `${selSet.size} selecionada(s) • ${filtradas.length} exibida(s)`;
  },

  alterarCarteiraIndividualModal(empresaId, responsavelId) {
    const st = this._carteirasModalState;
    if (!st) return;
    window.zgestorDB.definirCarteiraSetorEmLote([empresaId], st.departamento, responsavelId || '');
    this._atualizarListaGerenciarCarteiras();
    this.renderContentOnly();
  },

  toggleEmpresaCarteiraModal(empresaId, marcada) {
    const st = this._carteirasModalState;
    if (!st) return;
    const set = new Set(st.empresaIds || []);
    if (marcada) set.add(empresaId);
    else set.delete(empresaId);
    st.empresaIds = [...set];
    this._atualizarListaGerenciarCarteiras();
  },

  aplicarCarteiraEmLoteModal() {
    const st = this._carteirasModalState;
    if (!st) return;
    if (!st.empresaIds || st.empresaIds.length === 0) {
      this.showToast('Selecione ao menos uma empresa para atribuir a carteira.', 'warning');
      return;
    }
    const respId = document.getElementById('f-carteira-modal-resp')?.value || '';
    const res = window.zgestorDB.definirCarteiraSetorEmLote(st.empresaIds, st.departamento, respId);
    this.closeModal();
    this._carteirasModalState = null;
    this.showToast(`Carteira de ${st.departamento} atualizada em ${res.atualizadas} empresa(s)!`, 'success');
    this.renderAll();
  },

  openModalGerenciarCarteiras(deptInicial = null) {
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const modal = document.getElementById('modal-root');
    if (!db || !V || !modal) return;

    const deptPadrao = (deptInicial && deptInicial !== 'TODOS')
      ? deptInicial
      : (this.state.filtroTarefaDept && this.state.filtroTarefaDept !== 'TODOS' ? this.state.filtroTarefaDept : 'CONTABIL');
    this._carteirasModalState = {
      departamento: deptPadrao,
      busca: '',
      filtroResp: 'TODOS',
      filtroRegime: 'TODOS',
      empresaIds: []
    };

    const todosRegimes = (window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.regimesTributarios) || [
      'Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'MEI', 'Pessoa Física (Doméstica)', 'Imune/Isenta'
    ];

    const colabs = (db.data.profiles || []).filter(p => p.ativo && p.cargo !== 'CLIENTE');
    const depts = [
      { id: 'FISCAL', label: 'Fiscal' },
      { id: 'CONTABIL', label: 'Contábil' },
      { id: 'PESSOAL', label: 'Pessoal (DP)' },
      { id: 'FINANCEIRO', label: 'Financeiro' },
      { id: 'SOCIETARIO', label: 'Societário' }
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">👥 Separar Empresas por Carteira (Opcional)</h3>
              <p class="text-xs text-slate-500">Organize quais empresas pertencem a cada colaborador no setor escolhido. Todos continuam podendo visualizar e alterar qualquer empresa.</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">1. Setor</label>
              <select
                onchange="ZGestorApp._carteirasModalState.departamento = this.value; ZGestorApp._atualizarListaGerenciarCarteiras();"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800">
                ${depts.map(d => `<option value="${d.id}" ${deptPadrao === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">2. Atribuir Carteira para</label>
              <select id="f-carteira-modal-resp" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800">
                <option value="">Sem carteira definida (Todos)</option>
                ${colabs.map(p => `<option value="${p.id}">${V.escapeHtml(p.nome)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="space-y-2 text-xs">
            <div class="flex items-center justify-between gap-2">
              <span id="carteiras-sel-count" class="font-bold text-indigo-700">0 empresa(s) selecionada(s)</span>
              <div class="flex items-center gap-2 text-[11px]">
                <button type="button" onclick="ZGestorApp._carteirasModalState.empresaIds = [...new Set([...(ZGestorApp._carteirasModalState.empresaIds || []), ...(ZGestorApp._carteirasModalState._ultimasFiltradasIds || [])])]; ZGestorApp._atualizarListaGerenciarCarteiras();" class="font-bold text-indigo-600 hover:underline cursor-pointer">Selecionar exibidas</button>
                <span class="text-slate-300">|</span>
                <button type="button" onclick="ZGestorApp._carteirasModalState.empresaIds = []; ZGestorApp._atualizarListaGerenciarCarteiras();" class="font-semibold text-slate-500 hover:underline cursor-pointer">Limpar seleção</button>
              </div>
            </div>
            <input
              type="text"
              placeholder="Buscar empresa por código, nome ou CNPJ..."
              oninput="ZGestorApp._carteirasModalState.busca = this.value; ZGestorApp._atualizarListaGerenciarCarteiras();"
              class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
            />
            <div class="flex flex-wrap items-center gap-2">
              <select
                onchange="ZGestorApp._carteirasModalState.filtroResp = this.value; ZGestorApp._atualizarListaGerenciarCarteiras();"
                class="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                <option value="TODOS">Mostrar: Todas as empresas</option>
                <option value="SEM_CARTEIRA">Mostrar: Somente sem carteira</option>
                ${colabs.map(p => `<option value="${p.id}">Mostrar: Carteira de ${V.escapeHtml(p.nome)}</option>`).join('')}
              </select>
              <select
                onchange="ZGestorApp._carteirasModalState.filtroRegime = this.value; ZGestorApp._atualizarListaGerenciarCarteiras();"
                class="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                <option value="TODOS">Tributação: Todos os Regimes</option>
                ${todosRegimes.map(r => `<option value="${V.escapeHtml(r)}">${V.escapeHtml(r)}</option>`).join('')}
              </select>
            </div>
            <div id="carteiras-empresas-lista" class="max-h-64 overflow-y-auto space-y-1 pr-1 border border-slate-200 rounded-xl p-2 bg-slate-50"></div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer">Cancelar</button>
            <button type="button" onclick="ZGestorApp.aplicarCarteiraEmLoteModal()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm cursor-pointer">Salvar Carteira nas Selecionadas</button>
          </div>
        </div>
      </div>
    `;

    this._atualizarListaGerenciarCarteiras();
  },

  verOnboardingEmpresa(empresaId) {
    window.zgestorDB.gerarChecklistPadraoEmpresa(empresaId);
    const prog = window.zgestorDB.obterProgressoOnboarding(empresaId);
    if (prog.completo) {
      this.state.filtroOnboardingSomentePendentes = false;
    }
    this.state.empresaOnboardingId = empresaId;
    this.navigate('onboarding');
  },

  selecionarEmpresaOnboarding(empresaId) {
    this.state.empresaOnboardingId = empresaId;
    this.renderContentOnly();
  },

  gerarChecklistEmpresa(empresaId, tipoModelo = 'ABERTURA_EMPRESA', forcarRecriar = false) {
    window.zgestorDB.gerarChecklistPadraoEmpresa(empresaId, tipoModelo, forcarRecriar);
    const modNome = tipoModelo === 'TROCA_CONTABILIDADE' ? 'Troca de Contabilidade' : 'Abertura de Empresa';
    this.showToast(`Checklist do modelo "${modNome}" gerado com sucesso!`, 'success');
    this.renderContentOnly();
  },

  abrirModalTrocarModeloOnboarding(empresaId) {
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empresaId);
    if (!emp) return;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-bold text-slate-900">Modelo de Checklist de Onboarding</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>
          <div class="space-y-4 mt-4 text-xs">
            <p class="text-slate-600">
              Selecione o modelo de checklist desejado para a implantação de <strong>${emp.nome_fantasia}</strong>:
            </p>
            <div class="space-y-2">
              <button onclick="ZGestorApp.aplicarNovoModeloOnboarding('${emp.id}', 'ABERTURA_EMPRESA')" class="w-full p-3 rounded-xl border border-indigo-200 hover:bg-indigo-50/80 text-left transition flex items-start gap-3 cursor-pointer">
                <span class="text-xl">🚀</span>
                <div>
                  <div class="font-bold text-slate-900 text-sm">1. Abertura de Empresa</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Viabilidade, Junta Comercial, DBE/CNPJ, Inscrições e Certificado Digital.</div>
                </div>
              </button>
              <button onclick="ZGestorApp.aplicarNovoModeloOnboarding('${emp.id}', 'TROCA_CONTABILIDADE')" class="w-full p-3 rounded-xl border border-purple-200 hover:bg-purple-50/80 text-left transition flex items-start gap-3 cursor-pointer">
                <span class="text-xl">🔄</span>
                <div>
                  <div class="font-bold text-slate-900 text-sm">2. Troca de Contabilidade</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Termo de transferência (CRCTransf), procurações e-CAC/SEFAZ, importação de balancete e histórico fiscal.</div>
                </div>
              </button>
            </div>
            <div class="flex justify-end pt-2">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Fechar</button>
            </div>
          </div>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  aplicarNovoModeloOnboarding(empresaId, tipoModelo) {
    window.zgestorDB.gerarChecklistPadraoEmpresa(empresaId, tipoModelo, true);
    this.closeModal();
    const modNome = tipoModelo === 'TROCA_CONTABILIDADE' ? 'Troca de Contabilidade' : 'Abertura de Empresa';
    this.showToast(`Modelo de checklist "${modNome}" aplicado com sucesso!`, 'success');
    this.renderAll();
  },

  toggleItemOnboarding(itemId, checked) {
    try {
      const res = window.zgestorDB.alternarItemOnboarding(itemId, checked);
      if (res && res.progresso && res.progresso.completo) {
        this.showToast('🎉 Onboarding atingiu 100%! Empresa alterada automaticamente para "Ativa" e rotinas mensais liberadas na carteira!', 'success');
      } else {
        this.showToast(checked ? 'Etapa de Onboarding concluída!' : 'Etapa reaberta.', 'success');
      }
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
      this.renderContentOnly();
    }
  },

  openModalItemOnboarding(empresaId) {
    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <h3 class="text-base font-bold text-slate-900 pb-3 border-b border-slate-200">Adicionar Item ao Checklist de Onboarding</h3>
          <form onsubmit="ZGestorApp.submitItemOnboarding(event, '${empresaId}')" class="space-y-4 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Fase do Onboarding</label>
              <select id="f-onb-etapa" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                ${window.ZGESTOR_MODELS.etapasOnboarding.map(e => `<option value="${e.id}">${e.titulo}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Departamento Responsável</label>
              <select id="f-onb-dept" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                <option value="SOCIETARIO">Societário</option>
                <option value="FISCAL">Fiscal</option>
                <option value="PESSOAL">Pessoal (DP)</option>
                <option value="CONTABIL">Contábil</option>
                <option value="FINANCEIRO">Financeiro</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Descrição da Etapa *</label>
              <input id="f-onb-titulo" type="text" required placeholder="Ex: Cadastro no Portal de Licitações / Alvará Sanitário" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Observação</label>
              <input id="f-onb-obs" type="text" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">Adicionar</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitItemOnboarding(e, empresaId) {
    e.preventDefault();
    const etapa = document.getElementById('f-onb-etapa').value;
    const dept = document.getElementById('f-onb-dept').value;
    const titulo = document.getElementById('f-onb-titulo').value.trim();
    const obs = document.getElementById('f-onb-obs').value.trim();
    window.zgestorDB.adicionarItemOnboardingCustomizado(empresaId, etapa, titulo, dept, obs);
    this.closeModal();
    this.showToast('Item adicionado ao Onboarding!', 'success');
    this.renderAll();
  },

  finalizarOnboarding(empresaId) {
    window.zgestorDB.concluirOnboardingEmpresa(empresaId, this.state.competencia);
    this.showToast('🎉 Onboarding concluído com 100%! Empresa alterada para "Ativa" e rotinas mensais liberadas na carteira.', 'success');
    this.renderAll();
  },

  // ===========================================================================
  // MODAL E AÇÕES DE PARCELAMENTOS ATIVOS
  // - APENAS EMITIDA E ENVIADA NAS GUIAS
  // - SELETOR DE STATUS DO PARCELAMENTO:
  //   ATIVO, ATIVO EM ATRASO, ENCERRADO POR FALTA DE PAGAMENTO, ENCERRADO POR OPÇÃO
  // ===========================================================================
  alterarStatusParcelamentoRapido(parcelamentoId, novoStatus) {
    window.zgestorDB.atualizarStatusParcelamento(parcelamentoId, novoStatus);
    window.zgestorDB.sincronizarPendenciasParcelamento(this.state.competencia);
    const label = window.ZGestorViews.statusParcelamentoLabel(novoStatus).label;
    this.showToast(`Status do parcelamento atualizado para: ${label}!`, 'success');
    this.renderAll();
  },

  openModalParcelamento(parcelamentoId = null, dadosEmRevisao = null) {
    const db = window.zgestorDB;
    const existente = parcelamentoId ? db.data.parcelamentos.find(p => p.id === parcelamentoId) : null;
    const p = dadosEmRevisao || existente || {
      id: '',
      empresa_id: db.data.empresas[0] ? db.data.empresas[0].id : '',
      cliente_avulso: false,
      nome_cliente: '',
      documento: '',
      orgao: 'Simples Nacional / Receita Federal',
      modalidade: '',
      numero_processo: '',
      total_parcelas: 60,
      parcelas_pagas: 0,
      valor_consolidado: 0.00,
      valor_parcela_estimado: 500.00,
      dia_vencimento: 28,
      status: 'ATIVO',
      observacoes: ''
    };

    const isAvulso = Boolean(p.cliente_avulso);

    const orgaosPadrao = [
      'Simples Nacional / Receita Federal',
      'PGFN / Regularize (Dívida Ativa)',
      'Receita Federal (e-CAC / Previdenciário)',
      'SEFAZ Estadual (ICMS)',
      'Prefeitura Municipal (ISS)',
      'FGTS / Caixa Econômica'
    ];
    const orgaoCustom = p.orgao && !orgaosPadrao.includes(p.orgao);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                ${p.id ? 'Editar Parcelamento Cadastrado' : 'Cadastrar Novo Parcelamento Ativo'}
              </h3>
              ${p.id ? `<p class="text-[11px] text-amber-700 font-semibold">⚠️ A edição de acordo já cadastrado exigirá uma 2ª confirmação ao salvar.</p>` : ''}
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>
          <form onsubmit="ZGestorApp.submitFormParcelamento(event)" class="space-y-4 mt-4 text-xs">
            <input type="hidden" id="f-parc-id" value="${p.id || ''}" />

            <!-- Vínculo do Cliente: Empresa da Carteira vs Cliente Avulso -->
            <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <label class="block font-bold text-slate-700 mb-1.5">Vínculo do Cliente *</label>
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs ${!isAvulso ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-bold' : 'bg-white border-slate-200 text-slate-700'}">
                  <input type="radio" name="parc_tipo_cliente" value="carteira" ${!isAvulso ? 'checked' : ''} onchange="ZGestorApp.toggleTipoClienteParcelamento('carteira')" class="accent-indigo-600">
                  <span>Empresa da Carteira</span>
                </label>
                <label class="flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs ${isAvulso ? 'bg-purple-50 border-purple-300 text-purple-950 font-bold' : 'bg-white border-slate-200 text-slate-700'}">
                  <input type="radio" name="parc_tipo_cliente" value="avulso" ${isAvulso ? 'checked' : ''} onchange="ZGestorApp.toggleTipoClienteParcelamento('avulso')" class="accent-purple-600">
                  <span>Cliente Avulso</span>
                </label>
              </div>

              <!-- Empresa Cadastrada -->
              <div id="wrapper-parc-carteira" class="${isAvulso ? 'hidden' : 'block'} mt-2.5">
                <label class="block font-bold text-slate-700 mb-1">Empresa Cliente *</label>
                ${window.ZGestorViews.renderSeletorEmpresaBusca({
                  uid: 'modal-parc-emp',
                  inputId: 'f-parc-emp',
                  selectedId: p.empresa_id,
                  placeholder: 'Digite parte da razão social, código de chamada ou CNPJ...'
                })}
              </div>

              <!-- Cliente Avulso -->
              <div id="wrapper-parc-avulso" class="${isAvulso ? 'block' : 'hidden'} mt-2.5 space-y-2">
                <div class="text-[11px] text-purple-800 bg-purple-50 p-2 rounded-lg border border-purple-200">
                  💡 <strong>Cliente Avulso:</strong> Não cria cadastro na base de empresas recorrentes nem gera rotinas mensais.
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Nome / Razão Social *</label>
                    <input id="f-parc-avulso-nome" type="text" value="${p.nome_cliente || ''}" placeholder="Nome ou Razão Social" class="w-full rounded-xl border border-purple-300 px-3 py-2 bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">CPF ou CNPJ *</label>
                    <input id="f-parc-avulso-doc" type="text" value="${p.documento || ''}" placeholder="000.000.000-00 ou CNPJ" class="w-full rounded-xl border border-purple-300 px-3 py-2 bg-white font-mono" />
                  </div>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Órgão Credor *</label>
                <select id="f-parc-orgao" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  ${orgaosPadrao.map(o => `<option value="${o}" ${o === p.orgao ? 'selected' : ''}>${o}</option>`).join('')}
                  ${orgaoCustom ? `<option value="${p.orgao}" selected>${p.orgao}</option>` : ''}
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Modalidade *</label>
                <input id="f-parc-mod" type="text" required value="${p.modalidade || ''}" placeholder="Ex: Ordinário / RELP / Transação" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Nº Processo / Recibo</label>
                <input id="f-parc-proc" type="text" value="${p.numero_processo || ''}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Total de Parcelas *</label>
                <input id="f-parc-total" type="number" min="1" required value="${p.total_parcelas}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Parcelas Já Pagas *</label>
                <input id="f-parc-pagas" type="number" min="0" required value="${p.parcelas_pagas}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Dívida Consolidada (R$)</label>
                <input id="f-parc-cons" type="number" step="0.01" value="${p.valor_consolidado}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor Guia Mensal (R$) *</label>
                <input id="f-parc-val" type="number" step="0.01" required value="${p.valor_parcela_estimado}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Dia Vencimento</label>
                <input id="f-parc-dia" type="number" min="1" max="31" value="${p.dia_vencimento}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Status do Parcelamento *</label>
              <select id="f-parc-status" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold">
                <option value="ATIVO" ${p.status === 'ATIVO' ? 'selected' : ''}>🟢 Ativo (Em Dia)</option>
                <option value="EM_ATRASO" ${p.status === 'EM_ATRASO' ? 'selected' : ''}>🔴 Ativo em Atraso</option>
                <option value="ENCERRADO_FALTA_PAGAMENTO" ${p.status === 'ENCERRADO_FALTA_PAGAMENTO' ? 'selected' : ''}>⚠️ Encerrado por Falta de Pagamento</option>
                <option value="ENCERRADO_OPCAO" ${p.status === 'ENCERRADO_OPCAO' ? 'selected' : ''}>⚪ Encerrado por Opção / Quitação</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações de Emissão</label>
              <input id="f-parc-obs" type="text" value="${p.observacoes || ''}" placeholder="Ex: Emitir todo dia 20 no portal e-CAC..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl ${p.id ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white font-bold shadow">
                ${p.id ? 'Avançar para 2ª Confirmação →' : 'Salvar Parcelamento'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  toggleTipoClienteParcelamento(tipo) {
    const wCarteira = document.getElementById('wrapper-parc-carteira');
    const wAvulso = document.getElementById('wrapper-parc-avulso');
    if (wCarteira && wAvulso) {
      if (tipo === 'avulso') {
        wCarteira.classList.add('hidden');
        wCarteira.classList.remove('block');
        wAvulso.classList.remove('hidden');
        wAvulso.classList.add('block');
      } else {
        wCarteira.classList.remove('hidden');
        wCarteira.classList.add('block');
        wAvulso.classList.add('hidden');
        wAvulso.classList.remove('block');
      }
    }
  },

  submitFormParcelamento(e) {
    e.preventDefault();
    const idExistente = document.getElementById('f-parc-id').value || null;
    const tipoCliente = document.querySelector('input[name="parc_tipo_cliente"]:checked')?.value || 'carteira';
    const isAvulso = tipoCliente === 'avulso';

    let empresaId = null;
    let nomeAvulso = '';
    let docAvulso = '';

    if (isAvulso) {
      nomeAvulso = (document.getElementById('f-parc-avulso-nome')?.value || '').trim();
      docAvulso = (document.getElementById('f-parc-avulso-doc')?.value || '').trim();
      if (!nomeAvulso) {
        this.showToast('Informe o Nome ou Razão Social do cliente avulso.', 'error');
        return;
      }
    } else {
      const empSelect = document.getElementById('f-parc-emp');
      empresaId = empSelect ? empSelect.value : null;
    }

    const dados = {
      id: idExistente,
      cliente_avulso: isAvulso,
      nome_cliente: isAvulso ? nomeAvulso : '',
      documento: isAvulso ? docAvulso : '',
      empresa_id: isAvulso ? null : empresaId,
      orgao: document.getElementById('f-parc-orgao').value,
      modalidade: document.getElementById('f-parc-mod').value.trim(),
      numero_processo: document.getElementById('f-parc-proc').value.trim(),
      total_parcelas: Number(document.getElementById('f-parc-total').value || 60),
      parcelas_pagas: Number(document.getElementById('f-parc-pagas').value || 0),
      valor_consolidado: Number(document.getElementById('f-parc-cons').value || 0),
      valor_parcela_estimado: Number(document.getElementById('f-parc-val').value || 0),
      dia_vencimento: Number(document.getElementById('f-parc-dia').value || 28),
      status: document.getElementById('f-parc-status').value,
      observacoes: document.getElementById('f-parc-obs').value.trim()
    };

    if (idExistente) {
      this.state.parcelamentoPendenteEdicao = dados;
      this.abrirSegundaConfirmacaoParcelamento(dados);
      return;
    }

    window.zgestorDB.salvarParcelamento(dados, this.state.competencia);
    this.closeModal();
    this.showToast('Novo parcelamento cadastrado e guia da competência gerada!', 'success');
    this.renderAll();
  },

  abrirSegundaConfirmacaoParcelamento(dados) {
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const emp = dados.cliente_avulso ? null : db.data.empresas.find(e => e.id === dados.empresa_id);
    const original = db.data.parcelamentos.find(p => p.id === dados.id);
    const nomeEmpresa = dados.cliente_avulso ? `${dados.nome_cliente} (Cliente Avulso)` : (emp ? (emp.razao_social || emp.nome_fantasia) : '—');

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-amber-500">
          <div class="flex items-center gap-3 pb-3 border-b border-slate-200">
            <div class="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <i data-lucide="shield-alert" class="w-6 h-6"></i>
            </div>
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">2ª Confirmação Obrigatória de Segurança</span>
              <h3 class="text-base font-bold text-slate-900">Confirmar Alteração de Parcelamento Já Cadastrado?</h3>
            </div>
          </div>

          <div class="mt-4 space-y-3 text-xs">
            <p class="text-slate-600">
              Você está alterando os dados de um parcelamento já cadastrado para <strong>${nomeEmpresa}</strong>. Revise os novos dados:
            </p>

            <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
              <div><strong>Órgão / Modalidade:</strong> ${dados.orgao} — ${dados.modalidade}</div>
              <div><strong>Nº Processo:</strong> ${dados.numero_processo || '—'}</div>
              <div>
                <strong>Andamento das Parcelas:</strong>
                ${original ? `<span class="line-through text-slate-400 mr-1">${original.parcelas_pagas}/${original.total_parcelas}</span> →` : ''}
                <strong class="text-indigo-800">${dados.parcelas_pagas}/${dados.total_parcelas}</strong>
              </div>
              <div>
                <strong>Valor da Guia Mensal:</strong>
                ${original ? `<span class="line-through text-slate-400 mr-1">${V.formatCurrency(original.valor_parcela_estimado)}</span> →` : ''}
                <strong class="text-emerald-800">${V.formatCurrency(dados.valor_parcela_estimado)}</strong> (Venc. dia ${dados.dia_vencimento})
              </div>
              <div><strong>Status:</strong> <span class="font-bold">${V.statusParcelamentoLabel(dados.status).label}</span></div>
            </div>
          </div>

          <div class="flex justify-end gap-2 mt-5 pt-3 border-t border-slate-200 text-xs">
            <button type="button" onclick="ZGestorApp.voltarEdicaoParcelamento()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              ← Voltar e Revisar
            </button>
            <button type="button" onclick="ZGestorApp.confirmarSegundaEtapaParcelamento()" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow">
              ✓ Sim, Confirmar e Salvar (2ª Confirmação)
            </button>
          </div>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  voltarEdicaoParcelamento() {
    const pendente = this.state.parcelamentoPendenteEdicao;
    if (!pendente) {
      this.closeModal();
      return;
    }
    this.openModalParcelamento(pendente.id, pendente);
  },

  confirmarSegundaEtapaParcelamento() {
    const dados = this.state.parcelamentoPendenteEdicao;
    if (!dados) return;
    window.zgestorDB.salvarParcelamento(dados, this.state.competencia);
    this.state.parcelamentoPendenteEdicao = null;
    this.closeModal();
    this.showToast('Alterações do parcelamento confirmadas em 2 etapas e salvas com sucesso!', 'success');
    this.renderAll();
  },

  excluirCadastroParcelamento(parcelamentoId) {
    window.zgestorDB.excluirParcelamento(parcelamentoId);
    this.showToast('Cadastro de parcelamento removido.', 'info');
    this.renderAll();
  },

  avancarGuiaParcelamento(guiaId, novoStatus) {
    window.zgestorDB.atualizarStatusGuiaParcelamento(guiaId, novoStatus);
    window.zgestorDB.sincronizarPendenciasParcelamento(this.state.competencia);
    const label = novoStatus === 'ENVIADA_CLIENTE' ? 'Enviada ao Cliente' : 'Guia Emitida';
    this.showToast(`Guia marcada como: ${label}!`, 'success');
    this.renderAll();
  },

  toggleSelecionarGuiaParcelamento(guiaId, marcada) {
    const atual = new Set(Array.isArray(this.state.parcelamentoGuiasSelecionadas) ? this.state.parcelamentoGuiasSelecionadas : []);
    if (marcada) atual.add(guiaId);
    else atual.delete(guiaId);
    this.state.parcelamentoGuiasSelecionadas = [...atual];
    this.renderContentOnly();
  },

  toggleSelecionarTodasGuiasParcelamento(marcada, idsVisiveis = []) {
    const atual = new Set(Array.isArray(this.state.parcelamentoGuiasSelecionadas) ? this.state.parcelamentoGuiasSelecionadas : []);
    (Array.isArray(idsVisiveis) ? idsVisiveis : []).forEach(id => {
      if (marcada) atual.add(id);
      else atual.delete(id);
    });
    this.state.parcelamentoGuiasSelecionadas = [...atual];
    this.renderContentOnly();
  },

  limparSelecaoGuiasParcelamento() {
    this.state.parcelamentoGuiasSelecionadas = [];
    this.renderContentOnly();
  },

  abrirModalExcluirGuiasParcelamento(guiaIds = null) {
    const idsBrutos = Array.isArray(guiaIds) && guiaIds.length > 0
      ? guiaIds
      : (Array.isArray(this.state.parcelamentoGuiasSelecionadas) ? this.state.parcelamentoGuiasSelecionadas : []);
    const ids = [...new Set(idsBrutos.filter(Boolean))];
    if (ids.length === 0) {
      this.showToast('Selecione ao menos uma guia de parcelamento para apagar.', 'info');
      return;
    }
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const modal = document.getElementById('modal-root');
    if (!db || !V || !modal) return;

    const idSet = new Set(ids);
    const guiasSel = (db.data.parcelamento_guias || []).filter(g => idSet.has(g.id));
    if (guiasSel.length === 0) {
      this.state.parcelamentoGuiasSelecionadas = [];
      this.showToast('Nenhuma guia encontrada para exclusão.', 'info');
      return;
    }

    this._excluirGuiasParcIds = guiasSel.map(g => g.id);
    const amostra = guiasSel.slice(0, 8);
    const restantes = Math.max(0, guiasSel.length - amostra.length);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-rose-200 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                1ª Confirmação • Guias de Parcelamento
              </span>
              <h3 class="text-base font-bold text-slate-900 mt-1">
                Apagar ${guiasSel.length} guia(s) de parcelamento?
              </h3>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div id="excluir-guias-parc-etapa-1" class="space-y-3 text-xs">
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-medium">
              Esta ação apaga apenas a(s) guia(s) do mês selecionada(s) (o cadastro do acordo de parcelamento é mantido).
            </div>
            <div class="max-h-44 overflow-y-auto space-y-1 pr-1 border border-slate-200 rounded-xl p-2 bg-slate-50">
              ${amostra.map(g => {
                const emp = g.empresa_id ? db.obterEmpresaSegura(g.empresa_id, g) : null;
                const parc = (db.data.parcelamentos || []).find(p => p.id === g.parcelamento_id);
                const nome = emp ? (emp.nome_fantasia || emp.razao_social) : ((parc && parc.nome_cliente) || g.nome_cliente || 'Cliente');
                const orgao = parc ? `${parc.orgao || ''} ${parc.modalidade || ''}`.trim() : 'Parcelamento';
                return `
                  <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-slate-200">
                    <span class="truncate font-semibold text-slate-800">${V.escapeHtml(nome)} — ${V.escapeHtml(orgao)}</span>
                    <span class="text-[10px] font-bold text-slate-500 shrink-0">${V.escapeHtml(g.competencia)} • ${V.formatCurrency(g.valor_guia || 0)}</span>
                  </div>
                `;
              }).join('')}
              ${restantes > 0 ? `<div class="text-center text-[11px] font-bold text-slate-500 py-1">... e mais ${restantes} guia(s) selecionada(s).</div>` : ''}
            </div>
            <label class="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 cursor-pointer font-semibold text-rose-950">
              <input
                type="checkbox"
                onchange="document.getElementById('btn-excluir-guias-parc-avancar').disabled = !this.checked"
                class="mt-0.5 rounded border-rose-300 text-rose-600"
              />
              <span>Confirmo que revisei a(s) <strong>${guiasSel.length}</strong> guia(s) e quero avançar para a 2ª confirmação.</span>
            </label>
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button
                id="btn-excluir-guias-parc-avancar"
                type="button"
                disabled
                onclick="ZGestorApp.avancarSegundaConfirmacaoExcluirGuiasParc()"
                class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold cursor-pointer">
                Continuar (2ª Confirmação) →
              </button>
            </div>
          </div>

          <div id="excluir-guias-parc-etapa-2" class="hidden space-y-3 text-xs">
            <div class="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-1">
              <div class="font-extrabold text-sm">2ª Confirmação Obrigatória — Ação Irreversível</div>
              <div>Você está prestes a apagar definitivamente <strong>${guiasSel.length}</strong> guia(s) de parcelamento.</div>
            </div>
            <div>
              <label for="inp-excluir-guias-parc-palavra" class="block font-bold text-slate-800 mb-1">
                Digite <span class="font-mono px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">EXCLUIR</span> para confirmar:
              </label>
              <input
                id="inp-excluir-guias-parc-palavra"
                type="text"
                autocomplete="off"
                placeholder="EXCLUIR"
                oninput="document.getElementById('btn-excluir-guias-parc-final').disabled = (this.value.trim().toUpperCase() !== 'EXCLUIR')"
                class="w-full rounded-xl border border-rose-300 px-3 py-2 font-mono font-bold text-rose-900 focus:outline-none focus:border-rose-600"
              />
            </div>
            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button
                id="btn-excluir-guias-parc-final"
                type="button"
                disabled
                onclick="ZGestorApp.confirmarExclusaoGuiasParcelamento()"
                class="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white font-extrabold shadow cursor-pointer">
                Confirmar Exclusão Definitiva
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  avancarSegundaConfirmacaoExcluirGuiasParc() {
    const e1 = document.getElementById('excluir-guias-parc-etapa-1');
    const e2 = document.getElementById('excluir-guias-parc-etapa-2');
    if (e1) e1.classList.add('hidden');
    if (e2) e2.classList.remove('hidden');
    const inp = document.getElementById('inp-excluir-guias-parc-palavra');
    if (inp && typeof inp.focus === 'function') inp.focus();
  },

  confirmarExclusaoGuiasParcelamento() {
    try {
      const ids = Array.isArray(this._excluirGuiasParcIds) ? this._excluirGuiasParcIds : [];
      const inp = document.getElementById('inp-excluir-guias-parc-palavra');
      if (!inp || inp.value.trim().toUpperCase() !== 'EXCLUIR') {
        this.showToast('Digite EXCLUIR para concluir a 2ª confirmação.', 'error');
        return;
      }
      const res = window.zgestorDB.excluirGuiasParcelamentoEmLote(ids);
      this.state.parcelamentoGuiasSelecionadas = (this.state.parcelamentoGuiasSelecionadas || []).filter(id => !ids.includes(id));
      this._excluirGuiasParcIds = [];
      this.closeModal();
      this.showToast(`${res.excluidas} guia(s) de parcelamento apagada(s)!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // CONTROLE DE CNDs (CERTIDÕES NEGATIVAS DE DÉBITOS)
  // ===========================================================================
  gerarGradeCNDs() {
    this.abrirModalGerarGradeCNDs();
  },

  abrirModalGerarGradeCNDs() {
    const db = window.zgestorDB;
    const empresas = db.data.empresas.filter(e => !e.cadastro_excluido);
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Gerar Grade Padrão de CNDs</h3>
              <p class="text-xs text-slate-500">Selecione as empresas para criar as certidões pendentes (sem datas fictícias)</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.confirmarGerarGradeCNDs(event)" class="flex flex-col flex-1 min-h-0 mt-3 space-y-3 text-xs">
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
              As certidões faltantes (Federal, FGTS, Trabalhista, Estadual e Municipal) serão geradas como <strong>Pendente de Emissão</strong>, sem datas fictícias, para você anexar o PDF e definir emissão e validade depois.
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                id="f-grade-cnd-busca"
                oninput="ZGestorApp.filtrarEmpresasGradeCND(this.value)"
                placeholder="Buscar empresa por nome, código ou CNPJ..."
                class="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
              />
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="ZGestorApp.marcarTodasEmpresasGradeCND(true)" class="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold border border-teal-200 cursor-pointer">Marcar Todas</button>
                <button type="button" onclick="ZGestorApp.marcarTodasEmpresasGradeCND(false)" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border border-slate-200 cursor-pointer">Limpar</button>
              </div>
            </div>

            <div id="lista-empresas-grade-cnd" class="flex-1 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[45vh]">
              ${empresas.map(e => `
                <label class="item-emp-grade-cnd flex items-center gap-3 p-2.5 hover:bg-slate-50 cursor-pointer" data-search="${escapeHtml(((e.codigo_interno || '') + ' ' + (e.razao_social || '') + ' ' + (e.nome_fantasia || '') + ' ' + (e.cnpj || '')).toLowerCase())}">
                  <input type="checkbox" name="grade-cnd-emp" value="${e.id}" class="w-4 h-4 rounded text-teal-600 cursor-pointer shrink-0" />
                  <div class="min-w-0 flex-1">
                    <div class="font-bold text-slate-900 truncate">${e.codigo_interno ? escapeHtml(String(e.codigo_interno).replace(/^#+/, '')) + ' — ' : ''}${escapeHtml(e.razao_social || e.nome_fantasia)}</div>
                    <div class="text-[11px] text-slate-500 font-mono">${e.cnpj} • ${e.regime_tributario}</div>
                  </div>
                </label>
              `).join('')}
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow cursor-pointer">Gerar Grade Selecionada</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  filtrarEmpresasGradeCND(termo) {
    const q = (termo || '').trim().toLowerCase();
    document.querySelectorAll('.item-emp-grade-cnd').forEach(el => {
      const txt = el.getAttribute('data-search') || '';
      el.style.display = (!q || txt.includes(q)) ? 'flex' : 'none';
    });
  },

  marcarTodasEmpresasGradeCND(marcar) {
    document.querySelectorAll('.item-emp-grade-cnd').forEach(el => {
      if (el.style.display !== 'none') {
        const cb = el.querySelector('input[type="checkbox"]');
        if (cb) cb.checked = Boolean(marcar);
      }
    });
  },

  confirmarGerarGradeCNDs(e) {
    if (e && e.preventDefault) e.preventDefault();
    const selecionadas = Array.from(document.querySelectorAll('input[name="grade-cnd-emp"]:checked')).map(el => el.value);
    if (selecionadas.length === 0) {
      this.showToast('Selecione pelo menos uma empresa para gerar a grade de CNDs.', 'warning');
      return;
    }
    const qtd = window.zgestorDB.gerarGradePadraoCNDs(selecionadas);
    this.closeModal();
    if (qtd > 0) {
      this.showToast(`${qtd} certidão(ões) pendente(s) criada(s) para ${selecionadas.length} empresa(s)!`, 'success');
    } else {
      this.showToast('As empresas selecionadas já possuem todas as certidões da grade padrão.', 'info');
    }
    this.renderAll();
  },

  openModalCND(cndId = null) {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const hoje = new Date().toISOString().slice(0, 10);
    const daqui180 = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const existente = cndId ? db.getCNDs().find(c => c.id === cndId) : null;
    const tiposCNDRaw = window.ZGESTOR_MODELS.tiposCND || [
      'CND Federal / PGFN (RFB / PGFN / INSS)',
      'CRF - Regularidade do FGTS (Caixa Econômica)',
      'CNDT - Certidão Trabalhista (TST)',
      'CND Estadual (SEFAZ MG / SEFAZ ES)',
      'CND Municipal (Prefeitura ISS MG / ES)'
    ];
    const tiposCND = tiposCNDRaw.map(t => typeof t === 'string' ? t : t.nome);

    const c = existente || {
      id: '',
      empresa_id: db.data.empresas[0] ? db.data.empresas[0].id : '',
      orgao: tiposCND[0],
      situacao: 'NEGATIVA',
      numero_controle: '',
      data_emissao: hoje,
      data_vencimento: daqui180,
      responsavel_nome: user.nome,
      observacoes: ''
    };

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">${c.id ? 'Renovar / Editar Certidão (CND)' : 'Cadastrar Nova Certidão Negativa (CND)'}</h3>
              <p class="text-xs text-slate-500">Informe a emissão e a validade para o cálculo automático de vigência</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFormCND(event)" class="space-y-4 mt-4 text-xs">
            <input type="hidden" id="f-cnd-id" value="${c.id || ''}" />

            <div>
              <label class="block font-bold text-slate-700 mb-1">Empresa Cliente *</label>
              ${window.ZGestorViews.renderSeletorEmpresaBusca({
                uid: 'modal-cnd-emp',
                inputId: 'f-cnd-emp',
                selectedId: c.empresa_id,
                placeholder: 'Digite código, razão social ou CNPJ...'
              })}
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Órgão / Tipo de Certidão *</label>
              <select id="f-cnd-orgao" required class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold">
                ${tiposCND.map(tc => `<option value="${tc}" ${tc === c.orgao ? 'selected' : ''}>${tc}</option>`).join('')}
              </select>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Resultado da Certidão *</label>
                <select id="f-cnd-sit" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold">
                  <option value="NEGATIVA" ${c.situacao === 'NEGATIVA' ? 'selected' : ''}>🟢 Certidão Negativa</option>
                  <option value="POSITIVA_EFEITO_NEGATIVA" ${c.situacao === 'POSITIVA_EFEITO_NEGATIVA' ? 'selected' : ''}>🔵 Positiva com Efeito de Negativa</option>
                  <option value="POSITIVA_COM_PENDENCIA" ${c.situacao === 'POSITIVA_COM_PENDENCIA' ? 'selected' : ''}>🔴 Positiva / Com Pendência</option>
                  <option value="PENDENTE" ${c.situacao === 'PENDENTE' ? 'selected' : ''}>⏳ Pendente de Emissão</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Código de Controle / Autenticação</label>
                <input id="f-cnd-num" type="text" value="${c.numero_controle || ''}" placeholder="Ex: 8F92.A104.C329.7711" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-teal-50/70 border border-teal-200">
              <div>
                <label class="block font-bold text-teal-950 mb-1">Data de Emissão *</label>
                <input id="f-cnd-emis" type="date" required value="${c.data_emissao}" class="w-full rounded-xl border border-teal-300 px-3 py-2 bg-white font-semibold" />
              </div>
              <div>
                <label class="block font-bold text-teal-950 mb-1">Data de Vencimento / Validade *</label>
                <input id="f-cnd-venc" type="date" required value="${c.data_vencimento}" class="w-full rounded-xl border border-teal-300 px-3 py-2 bg-white font-bold" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Responsável pela Emissão</label>
                <select id="f-cnd-resp" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  ${(db.data.profiles || []).map(p => `<option value="${p.nome}" ${p.nome === c.responsavel_nome ? 'selected' : ''}>${p.nome}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Observações / Pendência</label>
                <input id="f-cnd-obs" type="text" value="${c.observacoes || ''}" placeholder="Ex: Necessária para licitação..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <!-- ÁREA DE ANEXAR CERTIDÃO -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <label class="block font-bold text-slate-800 mb-1 flex items-center justify-between">
                <span>Anexo da Certidão (PDF, XML, Planilha ou Imagem)</span>
                <span class="text-[11px] font-semibold text-indigo-700">Até 15 MB</span>
              </label>
              <div class="flex items-center gap-2 mt-1.5">
                <input id="f-cnd-pdf-file" type="file" accept=".pdf,.xml,.xlsx,.xls,.csv,.png,.jpg,.jpeg" onchange="ZGestorApp.handleCNDPDFSelected(event)" class="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer" />
              </div>
              <div id="f-cnd-pdf-status" class="mt-1 text-[11px] text-slate-600">
                ${c.arquivo_pdf_nome ? `<span class="text-emerald-700 font-semibold">✓ Arquivo atual: ${c.arquivo_pdf_nome}</span>` : '<span class="text-slate-400">Nenhum arquivo anexado ainda</span>'}
              </div>
              <input type="hidden" id="f-cnd-pdf-nome" value="${c.arquivo_pdf_nome || ''}" />
              <input type="hidden" id="f-cnd-pdf-base64" value="${c.arquivo_pdf_base64 || ''}" />
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow">Salvar CND</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async importarPDFCadastro(modulo) {
    try {
      const { abrirImportacao } = await import('./lib/importarDocumento.mjs?v=1.5.37');
      abrirImportacao(modulo);
    } catch (err) {
      this.showToast('Não foi possível abrir o leitor de PDFs. Recarregue a página e tente novamente.', 'error');
    }
  },

  handleCNDPDFSelected(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const permitidos = ['.pdf', '.xml', '.xlsx', '.xls', '.csv', '.png', '.jpg', '.jpeg'];
    const val = this.validarArquivoUpload(file, permitidos, 15);
    if (!val.valido) {
      this.showToast(val.erro, 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const b64 = evt.target.result;
      const nomeInput = document.getElementById('f-cnd-pdf-nome');
      const b64Input = document.getElementById('f-cnd-pdf-base64');
      const statusSpan = document.getElementById('f-cnd-pdf-status');
      if (nomeInput) nomeInput.value = file.name;
      if (b64Input) b64Input.value = b64;
      if (statusSpan) statusSpan.innerHTML = `<span class="text-emerald-700 font-bold">✓ Arquivo Selecionado: ${file.name} (${(file.size / 1024).toFixed(1)} KB)</span>`;
      this.showToast(`Arquivo "${file.name}" anexado à CND com sucesso!`, 'info');
    };
    reader.readAsDataURL(file);
  },

  submitFormCND(e) {
    e.preventDefault();
    const nomePdf = document.getElementById('f-cnd-pdf-nome')?.value || '';
    const base64Pdf = document.getElementById('f-cnd-pdf-base64')?.value || '';
    window.zgestorDB.salvarCND({
      id: document.getElementById('f-cnd-id').value || null,
      empresa_id: document.getElementById('f-cnd-emp').value,
      orgao: document.getElementById('f-cnd-orgao').value,
      situacao: document.getElementById('f-cnd-sit').value,
      numero_controle: document.getElementById('f-cnd-num').value.trim(),
      data_emissao: document.getElementById('f-cnd-emis').value,
      data_vencimento: document.getElementById('f-cnd-venc').value,
      responsavel_nome: document.getElementById('f-cnd-resp').value,
      observacoes: document.getElementById('f-cnd-obs').value.trim(),
      arquivo_pdf_nome: nomePdf,
      arquivo_pdf_base64: base64Pdf,
      origem_emissao: nomePdf ? 'MANUAL_PDF' : 'MANUAL'
    });
    this.closeModal();
    this.showToast('Certidão (CND) salva e validade recalculada!', 'success');
    this.renderAll();
  },

  excluirCND(cndId) {
    window.zgestorDB.excluirCND(cndId);
    this.showToast('Certidão removida do controle.', 'info');
    this.renderAll();
  },

  clicarRenovarCND(cndId) {
    const db = window.zgestorDB;
    const cnd = (db.data.cnds || []).find(c => c.id === cndId);
    if (!cnd) return;
    const cfg = db.getEscritorioConfig();
    const isApiAtiva = Boolean(cfg.api_integra_contador && cfg.api_integra_contador.ativo);

    if (isApiAtiva) {
      this.abrirModalRenovacaoCND(cndId);
    } else {
      this.abrirModalAnexarPDFCND(cndId);
    }
  },

  abrirModalRenovacaoCND(cndId) {
    const db = window.zgestorDB;
    const cnd = (db.data.cnds || []).find(c => c.id === cndId);
    if (!cnd) return;
    const emp = db.data.empresas.find(e => e.id === cnd.empresa_id);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <div class="flex items-center gap-1.5 text-teal-700 text-xs font-bold uppercase tracking-wider">
                <span class="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
                <span>API Integra Contador (SERPRO / RFB) Ativa</span>
              </div>
              <h3 class="text-base font-bold text-slate-900 mt-0.5">Renovação de Certidão (CND)</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 mt-4 space-y-1 text-xs">
            <div class="font-bold text-slate-900 text-sm">${emp ? emp.nome_fantasia : 'Empresa Cliente'}</div>
            <div class="text-slate-600">CNPJ: <span class="font-mono font-bold">${emp ? emp.cnpj : ''}</span></div>
            <div class="text-indigo-900 font-semibold">${cnd.orgao}</div>
            <div class="text-slate-500">Validade Atual: <strong class="text-slate-700">${cnd.data_vencimento || cnd.data_validade || '—'}</strong></div>
          </div>

          <div class="mt-5 space-y-3">
            <div class="p-4 rounded-xl border-2 border-teal-500 bg-teal-50/50 hover:bg-teal-50 transition cursor-pointer" onclick="ZGestorApp.executarRenovacaoAPI('${cnd.id}')">
              <div class="flex items-start gap-3">
                <div class="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-base shadow-sm shrink-0">
                  ⚡
                </div>
                <div class="flex-1">
                  <div class="flex items-center justify-between">
                    <span class="text-sm font-bold text-teal-950">Renovar Automaticamente via API</span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-teal-200 text-teal-800 font-bold uppercase">Recomendado</span>
                  </div>
                  <p class="text-xs text-teal-800 mt-1 leading-relaxed">
                    Consulta a base oficial em tempo real (SERPRO/Receita/Caixa), gera novo protocolo autenticado e estende a vigência sem necessidade de upload manual.
                  </p>
                  <div class="mt-2.5">
                    <button type="button" class="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer">
                      ⚡ Executar Consulta & Renovar Agora
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition cursor-pointer" onclick="ZGestorApp.abrirModalAnexarPDFCND('${cnd.id}')">
              <div class="flex items-start gap-3">
                <div class="w-9 h-9 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-base shrink-0">
                  📄
                </div>
                <div class="flex-1">
                  <span class="text-sm font-bold text-slate-800 block">Anexar Nova Certidão em PDF</span>
                  <p class="text-xs text-slate-500 mt-1 leading-relaxed">
                    Caso tenha emitido o PDF diretamente pelo portal do órgão ou prefeitura e queira arquivar o arquivo com nova data de validade.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div class="flex justify-end pt-4 mt-4 border-t border-slate-200">
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs cursor-pointer">Cancelar</button>
          </div>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  executarRenovacaoAPI(cndId) {
    try {
      const db = window.zgestorDB;
      const cnd = db.renovarCNDViaAPIIntegraContador(cndId);
      this.closeModal();
      this.showToast(`Certidão "${cnd.orgao}" renovada com sucesso via API Integra Contador! Nova validade: ${cnd.data_validade} (Protocolo: ${cnd.numero_controle})`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(`Integração com API indisponível: ${err.message}`, 'error');
    }
  },

  sincronizarTodasCNDsAPI() {
    const db = window.zgestorDB;
    const cfg = db.getEscritorioConfig();
    if (!cfg.api_integra_contador || !cfg.api_integra_contador.ativo) {
      this.showToast('A API Integra Contador não está ativada. Ative na tela "Dados do Escritório" para sincronização automática.', 'warning');
      return;
    }
    const cnds = db.getCNDs();
    let count = 0;
    let falhas = 0;
    cnds.forEach(c => {
      const dias = db.calcularDiasRestantes(c.data_vencimento || c.data_validade);
      if (dias <= 45) {
        try {
          db.renovarCNDViaAPIIntegraContador(c.id);
          count++;
        } catch (e) {
          falhas++;
        }
      }
    });
    if (falhas > 0 && count === 0) {
      this.showToast(`Sincronização via API indisponível: o serviço oficial do Integra Contador não respondeu (${falhas} certidões mantidas intactas).`, 'warning');
    } else if (falhas > 0) {
      this.showToast(`Sincronização parcial: ${count} certidões renovadas, ${falhas} indisponíveis no momento.`, 'info');
    } else {
      this.showToast(`Sincronização em Lote concluída! ${count} certidões com vigência próxima foram renovadas e atualizadas via API SERPRO / RFB.`, 'success');
    }
    this.renderAll();
  },

  abrirModalAnexarPDFCND(cndId) {
    const db = window.zgestorDB;
    const cnd = (db.data.cnds || []).find(c => c.id === cndId);
    if (!cnd) return;
    const emp = db.data.empresas.find(e => e.id === cnd.empresa_id);
    const hoje = new Date().toISOString().slice(0, 10);

    let dias = 180;
    const esf = (cnd.esfera || '').toUpperCase();
    if (esf === 'FGTS') dias = 30;
    else if (esf === 'ESTADUAL' || esf === 'MUNICIPAL') dias = 90;
    const dataVencSugerida = new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    this.state.cndAnexoTemp = {
      nome: cnd.arquivo_pdf_nome || '',
      base64: cnd.arquivo_pdf_base64 || ''
    };

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Controle de Certidões Negativas</span>
              <h3 class="text-base font-bold text-slate-900">Anexar Arquivo PDF da Certidão (CND)</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitAnexarPDFCND(event, '${cnd.id}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div class="font-bold text-slate-900 text-sm">${emp ? emp.nome_fantasia : 'Cliente'} (${emp ? emp.cnpj : ''})</div>
              <div class="font-semibold text-indigo-900">${cnd.orgao}</div>
              <div class="text-slate-500">Validade anterior: ${cnd.data_vencimento || cnd.data_validade || '—'}</div>
            </div>

            <div class="p-4 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/40 text-center">
              <input id="f-cnd-modal-file" type="file" accept=".pdf,.xml,.xlsx,.xls,.csv,.png,.jpg,.jpeg" onchange="ZGestorApp.handleCNDModalPDFSelected(event)" class="hidden" />
              <label for="f-cnd-modal-file" class="cursor-pointer block">
                <div class="w-12 h-12 mx-auto rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-lg mb-2">
                  📎
                </div>
                <span class="font-bold text-indigo-950 block text-sm">Clique para selecionar o arquivo da Certidão</span>
                <span class="text-slate-500 text-[11px] block mt-0.5">Formatos suportados: PDF, XML, Planilha ou Imagem (até 15 MB)</span>
              </label>
              <div id="cnd-modal-pdf-preview" class="mt-2.5 font-bold text-xs text-indigo-900">
                ${cnd.arquivo_pdf_nome ? `📄 Arquivo Atual Arquivado: ${cnd.arquivo_pdf_nome}` : 'Nenhum novo arquivo selecionado'}
              </div>
              <div class="mt-1.5 text-[10.5px] text-emerald-800 font-semibold">
                ☁️ Arquivamento Seguro no Cofre Digital ZGestor (Nuvem Supabase + IndexedDB, sem limite de cache do navegador)
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Data de Emissão da Nova CND *</label>
                <input id="f-cnd-anexo-emis" type="date" required value="${hoje}" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Nova Data de Validade / Vencimento *</label>
                <input id="f-cnd-anexo-venc" type="date" required value="${dataVencSugerida}" class="w-full rounded-xl border border-indigo-400 px-3 py-2 bg-white font-bold text-indigo-900" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Resultado da Certidão *</label>
                <select id="f-cnd-anexo-sit" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold bg-white">
                  <option value="NEGATIVA" ${(cnd.situacao === 'NEGATIVA' || cnd.situacao === 'PENDENTE') ? 'selected' : ''}>🟢 Certidão Negativa</option>
                  <option value="POSITIVA_EFEITO_NEGATIVA" ${cnd.situacao === 'POSITIVA_EFEITO_NEGATIVA' ? 'selected' : ''}>🔵 Positiva com Efeito de Negativa</option>
                  <option value="POSITIVA_COM_PENDENCIA" ${cnd.situacao === 'POSITIVA_COM_PENDENCIA' ? 'selected' : ''}>🔴 Positiva / Com Pendência</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Código de Controle / Autenticação (opcional)</label>
                <input id="f-cnd-anexo-cod" type="text" value="${cnd.numero_controle || ''}" placeholder="Ex: 8F92.A104.C329.7711" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono" />
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow cursor-pointer">Salvar Certidão & Anexo</button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  handleCNDModalPDFSelected(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const permitidos = ['.pdf', '.xml', '.xlsx', '.xls', '.csv', '.png', '.jpg', '.jpeg'];
    const val = this.validarArquivoUpload(file, permitidos, 15);
    if (!val.valido) {
      this.showToast(val.erro, 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      this.state.cndAnexoTemp = {
        nome: file.name,
        base64: evt.target.result
      };
      const preview = document.getElementById('cnd-modal-pdf-preview');
      if (preview) {
        preview.innerHTML = `<span class="text-emerald-700 font-bold">✓ Arquivo Selecionado: ${file.name} (${(file.size / 1024).toFixed(1)} KB)</span>`;
      }
      this.showToast(`Arquivo "${file.name}" carregado com sucesso!`, 'info');
    };
    reader.readAsDataURL(file);
  },

  submitAnexarPDFCND(e, cndId) {
    e.preventDefault();
    const dataEmis = document.getElementById('f-cnd-anexo-emis').value;
    const dataVenc = document.getElementById('f-cnd-anexo-venc').value;
    const numCod = document.getElementById('f-cnd-anexo-cod').value.trim();
    const sit = document.getElementById('f-cnd-anexo-sit')?.value || null;
    const anexo = this.state.cndAnexoTemp || {};

    const nome = anexo.nome || 'Certidao_Negativa.pdf';
    const b64 = anexo.base64 || '';

    window.zgestorDB.anexarPDFCND(cndId, nome, b64, dataEmis, dataVenc, numCod, sit);
    this.closeModal();
    this.showToast(`Certidão renovada e arquivo PDF "${nome}" anexado com sucesso!`, 'success');
    this.renderAll();
  },

  visualizarOuBaixarPDFCND(cndId) {
    const db = window.zgestorDB;
    const cnd = (db.data.cnds || []).find(c => c.id === cndId);
    if (!cnd) return;
    const emp = db.data.empresas.find(e => e.id === cnd.empresa_id);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div class="flex items-center gap-2">
              <span class="text-xl">📄</span>
              <div>
                <h3 class="text-base font-bold text-slate-900">Visualização de Certidão Negativa (CND)</h3>
                <p class="text-xs text-slate-500">${cnd.arquivo_pdf_nome || 'Certidao.pdf'}</p>
              </div>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="mt-4 p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div class="border-2 border-slate-300 rounded-xl p-5 bg-white shadow-xs">
              <div class="text-center pb-3 border-b border-slate-200">
                <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">República Federativa do Brasil</span>
                <h4 class="text-sm font-extrabold text-slate-900 uppercase mt-0.5">${cnd.orgao}</h4>
                <div class="inline-block px-3 py-1 rounded-full text-xs font-bold mt-2 ${cnd.situacao === 'NEGATIVA' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-blue-100 text-blue-800 border border-blue-300'}">
                  ${cnd.situacao === 'NEGATIVA' ? '✓ CERTIDÃO NEGATIVA DE DÉBITOS' : '✓ POSITIVA COM EFEITO DE NEGATIVA'}
                </div>
              </div>

              <div class="pt-4 space-y-2 text-xs">
                <div><span class="text-slate-500">Razão Social:</span> <strong class="text-slate-900">${emp ? emp.razao_social : '—'}</strong></div>
                <div><span class="text-slate-500">Nome Fantasia:</span> <strong class="text-slate-900">${emp ? emp.nome_fantasia : '—'}</strong></div>
                <div><span class="text-slate-500">CNPJ:</span> <span class="font-mono font-bold text-slate-800">${emp ? emp.cnpj : '—'}</span></div>
                <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div><span class="text-slate-500">Emissão:</span> <strong class="text-slate-800">${cnd.data_emissao || '—'}</strong></div>
                  <div><span class="text-slate-500">Validade:</span> <strong class="text-emerald-700">${cnd.data_vencimento || cnd.data_validade || '—'}</strong></div>
                </div>
                <div class="pt-1"><span class="text-slate-500">Código de Controle / Autenticação:</span> <code class="bg-slate-100 px-2 py-0.5 rounded font-mono text-[11px] text-slate-800">${cnd.numero_controle || cnd.codigo_controle || 'IC-VALID-2026'}</code></div>
                <div class="pt-1 text-[11px] text-slate-500 italic">Origem: ${cnd.origem_emissao === 'API_INTEGRA_CONTADOR' ? 'Emissão Automática via API Integra Contador (SERPRO / RFB)' : 'Documento anexado manualmente em formato PDF'}</div>
              </div>
            </div>
          </div>

          <div class="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 pt-4 mt-4 border-t border-slate-200">
            <span class="text-xs text-slate-500">Arquivo pronto para download ou visualização</span>
            <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button type="button" onclick="ZGestorApp.visualizarPDFCNDNavegador('${cnd.id}')" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center gap-1.5 border border-indigo-200 cursor-pointer">
                <i data-lucide="eye" class="w-4 h-4"></i> Visualizar no Navegador
              </button>
              <button type="button" onclick="ZGestorApp.baixarPDFCND('${cnd.id}')" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer">
                <i data-lucide="download" class="w-4 h-4"></i> Baixar Arquivo
              </button>
              <button type="button" onclick="ZGestorApp.closeModal()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer">Fechar</button>
            </div>
          </div>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  _criarBlobUrlDeDataUrl(dataUrl, fallbackMime = 'application/pdf') {
    const parts = String(dataUrl || '').split(';base64,');
    if (parts.length < 2) return null;
    let contentType = fallbackMime;
    if (parts[0] && parts[0].includes(':')) {
      contentType = parts[0].split(':')[1];
    }
    const b64Data = parts[1] || '';
    const binStr = atob(b64Data);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: contentType });
    return URL.createObjectURL(blob);
  },

  _abrirVisualizacaoDocumento({ base64, url }, msgSucesso = 'Visualização aberta em nova aba!') {
    if (base64) {
      try {
        const blobUrl = this._criarBlobUrlDeDataUrl(base64);
        if (blobUrl) {
          window.open(blobUrl, '_blank');
          this.showToast(msgSucesso, 'info');
          return true;
        }
      } catch (_) {}
      window.open(base64, '_blank');
      this.showToast(msgSucesso, 'info');
      return true;
    }
    if (url) {
      window.open(url, '_blank');
      this.showToast(msgSucesso, 'info');
      return true;
    }
    return false;
  },

  _dispararDownloadDocumento({ base64, url, nomeArquivo }, usarHrefDiretoPequeno = false) {
    const nome = nomeArquivo || 'documento.pdf';
    if (base64) {
      // Para arquivos pequenos ou ambiente de teste unitário, usa data URL direto; para PDFs grandes (> 500 KB), usa Blob URL
      if (usarHrefDiretoPequeno && base64.length < 500000) {
        const a = document.createElement('a');
        a.href = base64;
        a.download = nome;
        if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(a);
        a.click();
        if (document.body && typeof document.body.removeChild === 'function') document.body.removeChild(a);
        return true;
      }
      try {
        const blobUrl = this._criarBlobUrlDeDataUrl(base64);
        if (blobUrl) {
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = nome;
          if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(a);
          a.click();
          if (document.body && typeof document.body.removeChild === 'function') document.body.removeChild(a);
          setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (_) {} }, 15000);
          return true;
        }
      } catch (_) {}
      const aFallback = document.createElement('a');
      aFallback.href = base64;
      aFallback.download = nome;
      if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(aFallback);
      aFallback.click();
      if (document.body && typeof document.body.removeChild === 'function') document.body.removeChild(aFallback);
      return true;
    }
    if (url) {
      const a = document.createElement('a');
      a.href = url;
      a.download = nome;
      a.target = '_blank';
      if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(a);
      a.click();
      if (document.body && typeof document.body.removeChild === 'function') document.body.removeChild(a);
      return true;
    }
    return false;
  },

  async visualizarPDFCNDNavegador(cndId) {
    const db = window.zgestorDB;
    const cnd = (db.data.cnds || []).find(c => c.id === cndId);
    if (!cnd) return;
    const doc = await db.obterDocumentoSeguro({
      cofreId: cnd.arquivo_cofre_id || `cofre-cnd-${cnd.id}`,
      inlineBase64: cnd.arquivo_pdf_base64,
      storageUrl: cnd.arquivo_pdf_url
    });
    if (!doc.ok) {
      this.showToast('Nenhum arquivo digital disponível para pré-visualização.', 'warning');
      return;
    }
    this._abrirVisualizacaoDocumento(doc, 'Visualização da certidão aberta em nova aba!');
  },

  async baixarPDFCND(cndId) {
    const db = window.zgestorDB;
    const cnd = (db.data.cnds || []).find(c => c.id === cndId);
    if (!cnd) return;
    const nome = cnd.arquivo_pdf_nome || 'Certidao_Negativa.pdf';
    const doc = await db.obterDocumentoSeguro({
      cofreId: cnd.arquivo_cofre_id || `cofre-cnd-${cnd.id}`,
      inlineBase64: cnd.arquivo_pdf_base64,
      storageUrl: cnd.arquivo_pdf_url
    });
    if (!doc.ok) {
      this.showToast('O arquivo PDF desta certidão ainda não foi anexado.', 'warning');
      return;
    }
    this._dispararDownloadDocumento({ ...doc, nomeArquivo: nome }, false);
    this.showToast(`Download da certidão "${nome}" iniciado!`, 'success');
  },

  // ===========================================================================
  // PORTAL DO CLIENTE (ARQUIVOS DA EMPRESA, GUIAS E SOLICITAÇÕES P/ CONTABILIDADE)
  // ===========================================================================
  selecionarEmpresaCentral(empresaId) {
    this.state.empresaCentralId = empresaId;
    this.renderContentOnly();
  },

  openModalArquivoPortal(empresaId, pastaPadrao = 'CONSTITUTIVOS') {
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empresaId) || db.data.empresas[0];
    const comp = this.state.competencia;
    const pastasRaw = (window.ZGESTOR_MODELS && window.ZGESTOR_MODELS.pastasPortalCliente) || [
      { id: 'CONSTITUTIVOS', label: '1. Documentos Constitutivos & Societários' },
      { id: 'GUIAS_IMPOSTOS', label: '2. Guias de Impostos Mensais & Parcelamentos' },
      { id: 'CONTABIL_FOLHA', label: '3. Balancetes, Demonstrações & Folha/Pró-Labore' },
      { id: 'CERTIDOES_CND', label: '4. Certidões Negativas (CNDs)' }
    ];
    const pastas = pastasRaw.map(p => ({
      ...p,
      label: p.label || p.nome || p.id
    }));

    this.state.arquivoPortalLeituraTemp = null;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Cofre Digital — Portal do Cliente</span>
              <h3 class="text-base font-bold text-slate-900">Disponibilizar Arquivo ou Guia no Portal do Cliente</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFormArquivoPortal(event)" class="space-y-4 mt-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Empresa Cliente *</label>
                ${window.ZGestorViews.renderSeletorEmpresaBusca({
                  uid: 'modal-ap-emp',
                  inputId: 'f-ap-emp',
                  selectedId: emp ? emp.id : '',
                  placeholder: 'Digite código, razão social ou CNPJ...'
                })}
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Competência</label>
                <input id="f-ap-comp" type="text" value="${pastaPadrao === 'CONSTITUTIVOS' ? 'Permanente' : comp}" placeholder="10/2026 ou Permanente" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Pasta de Destino no Portal do Cliente *</label>
              <select id="f-ap-pasta" onchange="if(this.value==='CONSTITUTIVOS'){document.getElementById('f-ap-comp').value='Permanente';}else{document.getElementById('f-ap-comp').value='${comp}';}" class="w-full rounded-xl border border-indigo-300 bg-indigo-50/40 px-3 py-2 font-bold text-indigo-950">
                ${pastas.map(p => `<option value="${p.id}" ${p.id === pastaPadrao ? 'selected' : ''}>${p.label}</option>`).join('')}
              </select>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block font-bold text-slate-700">Selecionar Arquivo *</label>
                <span class="text-[10px] text-emerald-700 font-bold">PDF, XML, XLSX, CSV, Imagens (até 15 MB)</span>
              </div>
              <input
                type="file"
                id="f-ap-file-input"
                accept=".pdf,.xml,.xlsx,.xls,.csv,.png,.jpg,.jpeg"
                onchange="ZGestorApp.aoSelecionarArquivoInputPortal(this)"
                class="w-full rounded-xl border border-dashed border-emerald-400 bg-emerald-50/40 px-3 py-2.5 text-xs cursor-pointer"
              />
              <p class="text-[10px] text-slate-500 mt-1">Ao escolher um arquivo do seu computador ou celular, o nome, extensão e tamanho são preenchidos automaticamente.</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Título do Documento / Guia no Portal *</label>
                <input id="f-ap-titulo" type="text" required placeholder="Ex: Contrato Social Consolidado / Guia DAS 10/2026 / Balancete" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Nome do Arquivo *</label>
                <input id="f-ap-nome-arq" type="text" required placeholder="Documento.pdf" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Data de Vencimento (Se for Guia ou CND)</label>
                <input id="f-ap-venc" type="date" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor da Guia (R$ - Opcional)</label>
                <input id="f-ap-valor" type="number" step="0.01" placeholder="0,00" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-bold" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações / Instruções para o Cliente</label>
              <textarea id="f-ap-obs" rows="2" placeholder="Ex: Documento constitutivo autenticado pela Junta Comercial / Pagar até a data de vencimento..." class="w-full rounded-xl border border-slate-300 px-3 py-2"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow">
                Publicar no Portal do Cliente
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  aoSelecionarArquivoInputPortal(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;

    // Validação de formato e tamanho máximo (até 15 MB)
    const permitidos = ['.pdf', '.xml', '.xlsx', '.xls', '.csv', '.png', '.jpg', '.jpeg'];
    const val = this.validarArquivoUpload(file, permitidos, 15);
    if (!val.valido) {
      this.showToast(val.erro, 'error');
      input.value = '';
      return;
    }

    const nomeInput = document.getElementById('f-ap-nome-arq');
    const tituloInput = document.getElementById('f-ap-titulo');
    if (nomeInput) nomeInput.value = file.name;
    if (tituloInput && !tituloInput.value.trim()) {
      tituloInput.value = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
    }
    const kb = Math.max(1, Math.round(file.size / 1024));
    const tamanhoStr = kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;

    const reader = new FileReader();
    reader.onload = (ev) => {
      this.state.arquivoPortalLeituraTemp = {
        nome: file.name,
        tamanho: tamanhoStr,
        tipo_mime: file.type || 'application/octet-stream',
        dataUrl: ev.target.result
      };
      this.showToast(`Arquivo "${file.name}" (${tamanhoStr}) pronto para envio!`, 'info');
    };
    reader.readAsDataURL(file);
  },

  submitFormArquivoPortal(e) {
    e.preventDefault();
    const empId = document.getElementById('f-ap-emp').value;
    const pasta = document.getElementById('f-ap-pasta').value;
    const temp = this.state.arquivoPortalLeituraTemp;

    window.zgestorDB.salvarArquivoPortalCliente({
      empresa_id: empId,
      pasta,
      competencia: document.getElementById('f-ap-comp').value.trim() || 'Permanente',
      titulo: document.getElementById('f-ap-titulo').value.trim(),
      nome_arquivo: document.getElementById('f-ap-nome-arq').value.trim(),
      tamanho: temp ? temp.tamanho : '215 KB',
      data_vencimento: document.getElementById('f-ap-venc').value || null,
      valor: Number(document.getElementById('f-ap-valor').value || 0),
      observacoes: document.getElementById('f-ap-obs').value.trim(),
      conteudo_base64: temp ? temp.dataUrl : null
    });

    this.state.arquivoPortalLeituraTemp = null;
    this.state.empresaCentralId = empId;
    this.state.subTabCentralCliente = 'arquivos_portal';
    this.closeModal();
    this.showToast('Arquivo publicado com sucesso no Portal do Cliente!', 'success');
    this.renderAll();
  },

  openModalUploadLoteGuias() {
    this.state.loteGuiasPendentes = [];
    this.renderModalUploadLoteGuias();
  },

  renderModalUploadLoteGuias() {
    const db = window.zgestorDB;
    const items = this.state.loteGuiasPendentes || [];
    const validos = items.filter(i => i.empresa_id);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Automação Inteligente de Guias</span>
              <h3 class="text-base font-bold text-slate-900">Upload Inteligente em Lote de Guias (PDFs)</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <div class="space-y-4 mt-4 text-xs">
            <!-- Dropzone -->
            <input type="file" id="f-lote-guias-input" multiple accept=".pdf,.xml,.xlsx,.xls,.csv,.png,.jpg,.jpeg" class="hidden" onchange="ZGestorApp.handleLoteGuiasSelected(this.files)" />
            <div
              ondragover="event.preventDefault(); this.classList.add('border-indigo-600', 'bg-indigo-50')"
              ondragleave="this.classList.remove('border-indigo-600', 'bg-indigo-50')"
              ondrop="event.preventDefault(); this.classList.remove('border-indigo-600', 'bg-indigo-50'); ZGestorApp.handleLoteGuiasSelected(event.dataTransfer.files)"
              onclick="document.getElementById('f-lote-guias-input').click()"
              class="border-2 border-dashed border-indigo-300 hover:border-indigo-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50/60 transition group">
              <div class="w-12 h-12 mx-auto rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3 group-hover:scale-105 transition shadow-xs">
                <i data-lucide="cloud-upload" class="w-6 h-6"></i>
              </div>
              <strong class="block text-sm font-bold text-slate-800">Arraste múltiplos arquivos (.PDF, .XML, Planilhas ou Imagens) aqui ou clique para selecionar</strong>
              <p class="text-slate-500 text-xs mt-1 max-w-md mx-auto">
                O sistema aceita arquivos até <strong>15 MB</strong> e lê automaticamente o <strong>CNPJ</strong>, o <strong>mês/ano de competência</strong> e o <strong>tipo de guia (DAS, DAE ICMS, DARF, FGTS)</strong> para vincular cada guia à empresa correspondente.
              </p>
            </div>

            <!-- Lista de Arquivos Processados / Reconhecidos -->
            ${items.length > 0 ? `
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-slate-700">Arquivos Reconhecidos (${items.length}):</span>
                  <span class="text-[11px] font-bold text-emerald-700">${validos.length} prontos para vinculação automática</span>
                </div>
                <div class="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-60 overflow-y-auto">
                  ${items.map((it, idx) => `
                    <div class="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50">
                      <div class="min-w-0 flex-1">
                        <div class="font-bold text-slate-900 truncate flex items-center gap-1.5">
                          <i data-lucide="file-text" class="w-3.5 h-3.5 text-indigo-600 shrink-0"></i>
                          <span class="truncate">${it.nome_arquivo}</span>
                          <span class="text-[10px] text-slate-400">(${it.tamanho})</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-2 mt-1">
                          <select onchange="ZGestorApp.atualizarItemLoteGuias(${idx}, 'empresa_id', this.value)" class="text-[11px] font-bold rounded-lg border ${it.empresa_id ? 'border-emerald-300 bg-emerald-50/40 text-emerald-950' : 'border-rose-300 bg-rose-50 text-rose-800'} px-2 py-0.5">
                            <option value="">-- Selecione a Empresa --</option>
                            ${db.data.empresas.map(e => `<option value="${e.id}" ${e.id === it.empresa_id ? 'selected' : ''}>${e.nome_fantasia} (${e.cnpj})</option>`).join('')}
                          </select>
                          <input type="text" value="${it.competencia}" placeholder="10/2026" onchange="ZGestorApp.atualizarItemLoteGuias(${idx}, 'competencia', this.value)" class="w-20 text-[11px] font-bold px-1.5 py-0.5 rounded-lg border border-slate-300 text-center" />
                          <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">${it.tipo_guia}</span>
                        </div>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        ${it.empresa_id ? `
                          <span class="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                            <i data-lucide="check-circle" class="w-3.5 h-3.5"></i> Identificado
                          </span>
                        ` : `
                          <span class="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                            <i data-lucide="alert-circle" class="w-3.5 h-3.5"></i> Pendente Empresa
                          </span>
                        `}
                        <button type="button" onclick="ZGestorApp.removerArquivoLoteGuias(${idx})" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Remover">
                          <i data-lucide="x" class="w-3.5 h-3.5"></i>
                        </button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button
                type="button"
                ${validos.length === 0 ? 'disabled' : ''}
                onclick="ZGestorApp.confirmarPublicacaoLoteGuias()"
                class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold shadow flex items-center gap-1.5">
                <i data-lucide="send" class="w-4 h-4"></i>
                Vincular & Publicar ${validos.length} Guia(s) nos Portais
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    this.renderContentOnly();
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  handleLoteGuiasSelected(files) {
    if (!files || files.length === 0) return;
    const db = window.zgestorDB;
    const empresas = db.data.empresas.filter(e => !e.cadastro_excluido);
    const compPadrao = this.state.competencia || (db.data && db.data.competencia_ativa) || '10/2026';
    const permitidos = ['.pdf', '.xml', '.xlsx', '.xls', '.csv', '.png', '.jpg', '.jpeg'];

    const fileList = Array.from(files);
    this.state.loteGuiasPendentes = this.state.loteGuiasPendentes || [];

    fileList.forEach(file => {
      const val = this.validarArquivoUpload(file, permitidos, 15);
      if (!val.valido) {
        this.showToast(val.erro, 'warning');
        return;
      }

      const nome = file.name;
      const nomeLower = nome.toLowerCase();
      const kb = Math.max(1, Math.round(file.size / 1024));
      const tamanhoStr = kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
      const cleanDigits = nome.replace(/\D/g, '');

      // 1. Identificar Empresa pelo CNPJ (14 dígitos) com prioridade máxima
      let matchedEmp = null;

      // P1: Match exato dos 14 dígitos do CNPJ contra a sequência de dígitos do nome
      for (const emp of empresas) {
        const empCnpjDigitos = (emp.cnpj || '').replace(/\D/g, '');
        if (empCnpjDigitos.length === 14 && cleanDigits.includes(empCnpjDigitos)) {
          matchedEmp = emp;
          break;
        }
      }

      // P2: Se não bateu CNPJ por dígitos contínuos, tenta Razão Social ou Nome Fantasia completo
      if (!matchedEmp) {
        for (const emp of empresas) {
          const nomeLimpo = (emp.nome_fantasia || '').toLowerCase().trim();
          if (nomeLimpo.length >= 4 && nomeLower.includes(nomeLimpo)) {
            matchedEmp = emp;
            break;
          }
          const razaoLimpa = (emp.razao_social || '').toLowerCase().trim();
          if (razaoLimpa.length >= 4 && nomeLower.includes(razaoLimpa)) {
            matchedEmp = emp;
            break;
          }
        }
      }

      // P3: Código interno como identificador tokenizado (ex: #01, #001, emp_01)
      if (!matchedEmp) {
        for (const emp of empresas) {
          if (emp.codigo_interno) {
            const cod = emp.codigo_interno.toLowerCase().trim();
            const regexCod = new RegExp(`(?:^|[^0-9a-zA-Z])(?:emp[-_]?)?#?0*${cod}(?:[^0-9a-zA-Z]|$)`, 'i');
            if (regexCod.test(nome)) {
              matchedEmp = emp;
              break;
            }
          }
        }
      }

      // Fallback seguro: somente usa empresaCentralId se NÃO houver dígitos de CNPJ no arquivo
      if (!matchedEmp && !/\d{14}/.test(cleanDigits) && this.state.empresaCentralId) {
        matchedEmp = empresas.find(e => e.id === this.state.empresaCentralId) || null;
      }

      // 2. Identificar Competência (ex: 10_2026, 10-2026, 10/2026, 2026-10, 102026)
      let matchedComp = compPadrao;
      const compRegex1 = /(0[1-9]|1[0-2])[-_./](20\d{2})/;
      const compRegex2 = /(20\d{2})[-_./](0[1-9]|1[0-2])/;
      const compRegexCompacta = /(?:^|[^0-9])(0[1-9]|1[0-2])(20\d{2})(?:[^0-9]|$)/;

      const m1 = nome.match(compRegex1);
      const m2 = nome.match(compRegex2);
      const m3 = nome.match(compRegexCompacta);

      if (m1) {
        matchedComp = `${m1[1]}/${m1[2]}`;
      } else if (m2) {
        matchedComp = `${m2[2]}/${m2[1]}`;
      } else if (m3) {
        matchedComp = `${m3[1]}/${m3[2]}`;
      }

      // 3. Identificar Tipo de Guia
      let tipoGuia = 'Guia de Imposto Mensal';
      let pasta = 'GUIAS_IMPOSTOS';
      const isMEI = (matchedEmp && matchedEmp.regime_tributario === 'MEI') ||
                    nomeLower.includes('pgmei') ||
                    nomeLower.includes('simei');

      if (isMEI && (nomeLower.includes('das') || nomeLower.includes('pgmei') || nomeLower.includes('simei') || nomeLower.includes('mei'))) {
        tipoGuia = 'DAS - SIMEI (MEI)';
      } else if (nomeLower.includes('pgdas') || (nomeLower.includes('das') && !isMEI) || nomeLower.includes('simples')) {
        tipoGuia = 'DAS - Simples Nacional';
      } else if (nomeLower.includes('icms') || nomeLower.includes('dae') || nomeLower.includes('dare')) {
        tipoGuia = 'DAE / DARE - ICMS (Antecipação / DIFAL / ST)';
      } else if (nomeLower.includes('fgts') || nomeLower.includes('digital')) {
        tipoGuia = 'FGTS Digital - Guia Mensal (Funcionários CLT)';
      } else if (nomeLower.includes('darf') || nomeLower.includes('inss') || nomeLower.includes('irrf') || nomeLower.includes('pro-labore') || nomeLower.includes('pro_labore')) {
        tipoGuia = 'DARF - DCTFWeb / INSS / IRRF (Pró-Labore / Folha)';
      } else if (nomeLower.includes('parcela') || nomeLower.includes('parc')) {
        tipoGuia = 'Guia de Parcelamento Fiscal';
      } else if (nomeLower.includes('balancete') || nomeLower.includes('dre')) {
        tipoGuia = 'Balancete Contábil Assinado';
        pasta = 'CONTABIL_BALANCETES';
      }

      let vencimentoEstimado = db.calcularDataMesSubsequente(matchedComp, 20);
      if (pasta !== 'GUIAS_IMPOSTOS') {
        vencimentoEstimado = null;
      }

      const reader = new FileReader();
      const novoItem = {
        id: 'lote-arq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        nome_arquivo: file.name,
        titulo: `${tipoGuia} — Comp. ${matchedComp}`,
        tamanho: tamanhoStr,
        empresa_id: matchedEmp ? matchedEmp.id : '',
        competencia: matchedComp,
        tipo_guia: tipoGuia,
        pasta,
        valor: 0,
        data_vencimento: vencimentoEstimado,
        dataUrl: null
      };

      reader.onload = (ev) => {
        novoItem.dataUrl = ev.target.result;
      };
      reader.readAsDataURL(file);

      this.state.loteGuiasPendentes.push(novoItem);
    });

    this.renderModalUploadLoteGuias();
  },

  removerArquivoLoteGuias(index) {
    if (!this.state.loteGuiasPendentes) return;
    this.state.loteGuiasPendentes.splice(index, 1);
    this.renderModalUploadLoteGuias();
  },

  atualizarItemLoteGuias(index, campo, valor) {
    if (!this.state.loteGuiasPendentes || !this.state.loteGuiasPendentes[index]) return;
    this.state.loteGuiasPendentes[index][campo] = valor;
    this.renderModalUploadLoteGuias();
  },

  confirmarPublicacaoLoteGuias() {
    const db = window.zgestorDB;
    const todosItens = this.state.loteGuiasPendentes || [];
    const validos = todosItens.filter(i => i.empresa_id);
    const pendentesSemEmpresa = todosItens.filter(i => !i.empresa_id);

    if (validos.length === 0) {
      this.showToast('Nenhuma guia pronta para vinculação (selecione as empresas).', 'error');
      return;
    }

    const hoje = new Date().toISOString().slice(0, 10);
    const user = db.getCurrentUser() || { nome: 'Escritório', cargo: 'ADMIN' };
    let count = 0;
    const itensFalha = [];

    for (const it of validos) {
      try {
        // 1. Salva arquivo no Portal do Cliente correspondente
        db.salvarArquivoPortalCliente({
          empresa_id: it.empresa_id,
          pasta: it.pasta,
          competencia: it.competencia,
          titulo: it.titulo,
          nome_arquivo: it.nome_arquivo,
          tamanho: it.tamanho,
          data_vencimento: it.data_vencimento,
          valor: it.valor,
          data_upload: hoje,
          enviado_por: user.nome,
          observacoes: 'Guia importada e vinculada automaticamente via Upload Inteligente em Lote.',
          conteudo_base64: it.dataUrl
        });

        // 2. Atualiza ou cria na rotina de guias_impostos
        if (it.pasta === 'GUIAS_IMPOSTOS') {
          if (!Array.isArray(db.data.guias_impostos)) db.data.guias_impostos = [];

          let guiaMatch = db.data.guias_impostos.find(g =>
            g.empresa_id === it.empresa_id &&
            g.competencia === it.competencia &&
            (g.tipo_guia === it.tipo_guia ||
             (it.tipo_guia && it.tipo_guia.includes('DAS') && g.tipo_guia && g.tipo_guia.includes('DAS')) ||
             (it.tipo_guia && it.tipo_guia.includes('ICMS') && g.tipo_guia && g.tipo_guia.includes('ICMS')) ||
             (it.tipo_guia && it.tipo_guia.includes('FGTS') && g.tipo_guia && g.tipo_guia.includes('FGTS')) ||
             (it.tipo_guia && it.tipo_guia.includes('DARF') && g.tipo_guia && g.tipo_guia.includes('DARF')))
          );

          if (!guiaMatch) {
            db.salvarGuiaImposto({
              empresa_id: it.empresa_id,
              competencia: it.competencia,
              tipo_guia: it.tipo_guia,
              departamento: (it.tipo_guia && (it.tipo_guia.includes('FGTS') || it.tipo_guia.includes('DARF'))) ? 'PESSOAL' : 'FISCAL',
              data_vencimento: it.data_vencimento || db.calcularDataMesSubsequente(it.competencia, 20),
              valor: it.valor || 0,
              status_envio: 'ENVIADA_CLIENTE',
              data_envio: hoje,
              canal_envio: 'Portal do Cliente (Upload Inteligente em Lote)',
              responsavel_nome: user.nome || 'Escritório',
              observacoes: `Guia vinculada via Upload em Lote (${it.nome_arquivo})`
            });
          } else {
            guiaMatch.status_envio = 'ENVIADA_CLIENTE';
            guiaMatch.data_envio = hoje;
            guiaMatch.canal_envio = 'Portal do Cliente (Upload Inteligente em Lote)';
            guiaMatch.responsavel_nome = user.nome || 'Escritório';
            if (it.valor) guiaMatch.valor = it.valor;
            if (it.tipo_guia) guiaMatch.tipo_guia = it.tipo_guia;
            db.salvarGuiaImposto(guiaMatch);
          }
        }

        count++;
        // Remove com sucesso da fila imediatamente
        this.state.loteGuiasPendentes = (this.state.loteGuiasPendentes || []).filter(p => p !== it);
      } catch (err) {
        console.warn(`Erro ao publicar ${it.nome_arquivo} no lote:`, err);
        it.erro = err.message || 'Falha ao salvar no armazenamento local.';
        itensFalha.push(it);
      }
    }

    if (count > 0) {
      db.registrarLog('UPLOAD_LOTE_GUIAS', 'Central do Cliente', `${count} guias foram processadas, vinculadas aos CNPJs e disponibilizadas nos Portais dos Clientes.`);
    }

    this.state.loteGuiasPendentes = [...pendentesSemEmpresa, ...itensFalha];

    if (itensFalha.length > 0) {
      this.showToast(`${count} guia(s) vinculada(s). ${itensFalha.length} arquivo(s) falharam na gravação e continuam pendentes.`, 'warning');
      this.renderModalUploadLoteGuias();
    } else if (pendentesSemEmpresa.length > 0) {
      this.showToast(`${count} guia(s) vinculada(s). ${pendentesSemEmpresa.length} arquivo(s) permanecem na fila sem empresa vinculada.`, 'info');
      this.renderModalUploadLoteGuias();
    } else {
      this.closeModal();
      this.showToast(`${count} guias vinculadas e disponibilizadas com sucesso nos Portais dos Clientes!`, 'success');
    }
    this.renderAll();
  },

  visualizarOuBaixarArquivoPortal(arquivoId) {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    if (!user) {
      throw new Error('Acesso negado: sessão obrigatória.');
    }
    const isSimulacao = Boolean(this.state.modoSimulacaoCliente);
    const item = (db.data.portal_arquivos || []).find(a => a.id === arquivoId);
    if (!item) return;

    if (user.cargo === 'CLIENTE' && !isSimulacao) {
      if (item.empresa_id !== user.empresa_id) {
        throw new Error('Acesso não autorizado para visualizar arquivo de outra empresa.');
      }
    }

    const arq = db.marcarArquivoPortalVisualizado(arquivoId);
    if (!arq) return;
    const emp = db.data.empresas.find(e => e.id === arq.empresa_id);
    const V = window.ZGestorViews;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Visualizador do Portal do Cliente</span>
              <h3 class="text-base font-bold text-slate-900">${arq.titulo}</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <!-- Comprovante de Leitura / Baixa Registrado -->
          ${(arq.visualizado && arq.cliente_confirmou_leitura) ? `
            <div class="mt-3 p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs flex items-start gap-2.5">
              <i data-lucide="shield-check" class="w-5 h-5 text-teal-600 shrink-0 mt-0.5"></i>
              <div>
                <strong class="block text-teal-950 font-bold">Protocolo 100% Confirmado — Visualizado pelo Cliente</strong>
                <span class="text-[11px] text-teal-800">
                  Acesso confirmado em <strong>${arq.visualizado_em_fmt || 'agora'}</strong> por <strong>${arq.visualizado_por || 'Cliente'}</strong> (${arq.visualizado_email || 'Portal do Cliente'}). Baixa automática registrada no escritório.
                </span>
              </div>
            </div>
          ` : `
            <div class="mt-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <i data-lucide="clock" class="w-5 h-5 text-amber-600 shrink-0 mt-0.5"></i>
              <div>
                <strong class="block text-amber-950 font-bold">Pendente de Leitura do Cliente</strong>
                <span class="text-[11px] text-amber-800">
                  Documento disponibilizado no Portal em <strong>${V.formatDate(arq.data_upload || new Date().toISOString().slice(0, 10))}</strong> por <strong>${arq.enviado_por || 'Escritório'}</strong>. O protocolo de confirmação de leitura 100% será emitido automaticamente assim que o cliente acessar o documento.
                </span>
              </div>
            </div>
          `}

          <div class="mt-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Empresa:</span>
              <strong class="text-slate-900">${emp ? `${emp.razao_social} (${emp.cnpj})` : '—'}</strong>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Nome do Arquivo:</span>
              <span class="font-mono font-bold text-indigo-700">${arq.nome_arquivo} (${arq.tamanho || '180 KB'})</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Data em que foi Anexado:</span>
              <strong class="text-slate-800">${V.formatDate(arq.data_upload || new Date().toISOString().slice(0, 10))}</strong>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Competência / Referência:</span>
              <strong class="text-slate-800">${arq.competencia || 'Permanente'}</strong>
            </div>
            ${arq.data_vencimento ? `
              <div class="flex items-center justify-between">
                <span class="text-slate-500">Data de Vencimento:</span>
                <strong class="text-rose-600">${V.formatDate(arq.data_vencimento)}</strong>
              </div>
            ` : ''}
            ${Number(arq.valor) > 0 ? `
              <div class="flex items-center justify-between">
                <span class="text-slate-500">Valor do Documento / Guia:</span>
                <strong class="text-emerald-700 text-sm">${V.formatCurrency(arq.valor)}</strong>
              </div>
            ` : ''}
            <div class="pt-2 border-t border-slate-200 text-slate-700">
              <strong class="block text-[10px] uppercase text-slate-500 mb-0.5">Descrição / Observações do Arquivo:</strong>
              ${arq.observacoes || 'Documento oficial disponibilizado pelo escritório contábil no Portal do Cliente.'}
            </div>
          </div>

          <div class="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-5 pt-3 border-t border-slate-200 text-xs">
            <button type="button" onclick="ZGestorApp.closeModal()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Fechar</button>
            <button type="button" onclick="ZGestorApp.visualizarArquivoNavegador('${arq.id}')" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center gap-1.5 border border-indigo-200 cursor-pointer">
              <i data-lucide="eye" class="w-4 h-4"></i> Visualizar no Navegador
            </button>
            <button type="button" onclick="ZGestorApp.baixarConteudoArquivoPortal('${arq.id}')" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow flex items-center justify-center gap-1.5 cursor-pointer">
              <i data-lucide="download" class="w-4 h-4"></i> Baixar Arquivo
            </button>
          </div>
        </div>
      </div>
    `;
    this.renderContentOnly();
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  visualizarArquivoNavegador(arquivoId) {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    if (!user) {
      throw new Error('Acesso negado: sessão obrigatória para visualizar documentos.');
    }
    const isSimulacao = Boolean(this.state.modoSimulacaoCliente);
    const arq = (db.data.portal_arquivos || []).find(a => a.id === arquivoId);
    if (!arq) return;

    if (user.cargo === 'CLIENTE' && !isSimulacao) {
      if (arq.empresa_id !== user.empresa_id) {
        this.showToast('Acesso não autorizado para visualizar documento de outra empresa.', 'error');
        throw new Error('Acesso não autorizado ao arquivo de outra empresa.');
      }
    }

    const sincB64 = db.obterDocumentoSincrono(arq.conteudo_cofre_id || `cofre-portal-${arq.id}`, arq.conteudo_base64);
    if (sincB64) {
      this._abrirVisualizacaoDocumento({ base64: sincB64, url: arq.conteudo_url }, 'Visualização aberta em nova aba do navegador!');
      return;
    }

    db.obterDocumentoSeguro({
      cofreId: arq.conteudo_cofre_id || `cofre-portal-${arq.id}`,
      inlineBase64: arq.conteudo_base64,
      storageUrl: arq.conteudo_url
    }).then(doc => {
      if (!doc.ok) {
        this.showToast('Conteúdo do arquivo não disponível para pré-visualização no navegador.', 'warning');
        return;
      }
      this._abrirVisualizacaoDocumento(doc, 'Visualização aberta em nova aba do navegador!');
    });
  },

  baixarConteudoArquivoPortal(arquivoId) {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    if (!user) {
      throw new Error('Acesso negado: sessão obrigatória para download de documentos.');
    }
    const isSimulacao = Boolean(this.state.modoSimulacaoCliente);
    const arq = (db.data.portal_arquivos || []).find(a => a.id === arquivoId);
    if (!arq) return;

    if (user.cargo === 'CLIENTE' && !isSimulacao) {
      if (arq.empresa_id !== user.empresa_id) {
        this.showToast('Acesso não autorizado para baixar documento de outra empresa.', 'error');
        throw new Error('Acesso não autorizado ao arquivo de outra empresa.');
      }
    }

    const nomeArq = arq.nome_arquivo || `${(arq.titulo || 'documento').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    const sincB64 = db.obterDocumentoSincrono(arq.conteudo_cofre_id || `cofre-portal-${arq.id}`, arq.conteudo_base64);
    if (sincB64) {
      this._dispararDownloadDocumento({ base64: sincB64, nomeArquivo: nomeArq }, true);
      this.showToast(`Download de ${arq.nome_arquivo || arq.titulo} concluído!`, 'success');
      return;
    }

    db.obterDocumentoSeguro({
      cofreId: arq.conteudo_cofre_id || `cofre-portal-${arq.id}`,
      inlineBase64: arq.conteudo_base64,
      storageUrl: arq.conteudo_url
    }).then(doc => {
      if (doc.ok) {
        this._dispararDownloadDocumento({ ...doc, nomeArquivo: nomeArq }, true);
        this.showToast(`Download de ${arq.nome_arquivo || arq.titulo} concluído!`, 'success');
      } else {
        this.showToast('O arquivo PDF deste documento não foi localizado na base e precisa ser reenviado pelo escritório.', 'warning');
      }
    });
  },

  excluirArquivoPortal(arquivoId) {
    window.zgestorDB.excluirArquivoPortalCliente(arquivoId);
    this.showToast('Arquivo removido do Portal do Cliente.', 'info');
    this.renderContentOnly();
  },

  openModalSolicitacaoPortal(empresaId, registroId = null) {
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const isCliente = user.role === 'CLIENTE' || Boolean(this.state.modoSimulacaoCliente);
    const hoje = new Date().toISOString().slice(0, 10);
    const defaultPrazo = db.calcularDataMesSubsequente(this.state.competencia, 15);
    const existente = registroId ? db.getRegistrosCentralCliente().find(r => r.id === registroId) : null;
    const emp = db.data.empresas.find(e => e.id === (empresaId || this.state.empresaCentralId)) || db.data.empresas[0];

    const r = existente || {
      id: '',
      empresa_id: emp ? emp.id : '',
      data_registro: hoje,
      categoria: 'SOLICITACAO',
      titulo: '',
      descricao: '',
      departamento: 'CONTABIL',
      responsavel_nome: user.nome,
      solicitante_cliente: isCliente ? user.nome : (emp ? `${emp.responsavel_legal || emp.nome_fantasia} (Portal do Cliente)` : 'Cliente via Portal'),
      prazo_desejado: defaultPrazo,
      canal: 'Portal do Cliente',
      status: 'PENDENTE',
      resposta_contabilidade: '',
      anexo_nome: null,
      anexo_tamanho: null,
      anexo_base64: null
    };

    this.state.solicitacaoAnexoTemp = r.anexo_base64 ? {
      nome: r.anexo_nome,
      tamanho: r.anexo_tamanho,
      base64: r.anexo_base64
    } : null;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-amber-600">Canal Direto Cliente ↔ Contabilidade</span>
              <h3 class="text-base font-bold text-slate-900">
                ${r.id ? 'Editar Solicitação do Portal' : 'Nova Solicitação do Cliente para a Contabilidade'}
              </h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFormSolicitacaoPortal(event)" class="space-y-4 mt-4 text-xs">
            <input type="hidden" id="f-cc-id" value="${r.id || ''}" />

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Empresa Cliente *</label>
                ${isCliente ? `
                  <div class="w-full rounded-xl bg-slate-100 border border-slate-300 px-3 py-2 font-bold text-slate-800">
                    ${emp ? emp.nome_fantasia : 'Sua Empresa'} (${emp ? emp.cnpj : ''})
                  </div>
                  <input type="hidden" id="f-cc-emp" value="${emp ? emp.id : ''}" />
                ` : `
                  ${window.ZGestorViews.renderSeletorEmpresaBusca({
                    uid: 'modal-cc-emp',
                    inputId: 'f-cc-emp',
                    selectedId: r.empresa_id,
                    placeholder: 'Digite código, razão social ou CNPJ...'
                  })}
                `}
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Data do Pedido *</label>
                <input id="f-cc-data" type="date" required value="${r.data_registro}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Setor da Contabilidade Destino *</label>
                <select id="f-cc-dept" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold">
                  <option value="CONTABIL" ${r.departamento === 'CONTABIL' ? 'selected' : ''}>Contábil (Balancete / Faturamento / IRPJ)</option>
                  <option value="FISCAL" ${r.departamento === 'FISCAL' ? 'selected' : ''}>Fiscal (Guias / Notas Fiscais / ICMS / DAS)</option>
                  <option value="PESSOAL" ${r.departamento === 'PESSOAL' ? 'selected' : ''}>Pessoal / DP (Admissão / Férias / Pró-Labore / FGTS)</option>
                  <option value="SOCIETARIO" ${r.departamento === 'SOCIETARIO' ? 'selected' : ''}>Societário (Contrato Social / CNPJ / Alvará / CND)</option>
                  <option value="FINANCEIRO" ${r.departamento === 'FINANCEIRO' ? 'selected' : ''}>Financeiro (Honorários / Recibos)</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Prazo Desejado para Retorno</label>
                <input id="f-cc-prazo" type="date" value="${r.prazo_desejado || defaultPrazo}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Nome do Solicitante na Empresa Cliente *</label>
              <input id="f-cc-solicitante" type="text" required value="${r.solicitante_cliente || ''}" placeholder="Ex: Sócio Henrique / Financeiro da Empresa" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Assunto da Solicitação *</label>
              <input id="f-cc-titulo" type="text" required value="${escapeHtml(r.titulo)}" placeholder="Ex: Solicitação de Relação de Faturamento Assinada / Admissão de Funcionário / 2ª Via de Guia" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Detalhamento do Pedido para a Contabilidade *</label>
              <textarea id="f-cc-desc" rows="3" required class="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="Descreva os dados e o que o cliente precisa que a contabilidade providencie...">${escapeHtml(r.descricao || '')}</textarea>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block font-bold text-slate-700">Anexo do Chamado / Documento (Opcional)</label>
                <span class="text-[10px] text-indigo-700 font-bold">PDF, XML, XLSX, CSV, Imagens (até 15 MB)</span>
              </div>
              <input
                type="file"
                id="f-cc-anexo-file"
                accept=".pdf,.xml,.xlsx,.xls,.csv,.png,.jpg,.jpeg"
                onchange="ZGestorApp.handleAnexoSolicitacao(event)"
                class="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs cursor-pointer"
              />
              <div id="f-cc-anexo-preview" class="text-[11px] text-slate-500 mt-1">
                ${r.anexo_nome ? `<span class="text-emerald-700 font-bold">✓ Anexo atual: ${escapeHtml(r.anexo_nome)} (${r.anexo_tamanho || ''})</span>` : 'Nenhum arquivo anexado'}
              </div>
            </div>

            ${!isCliente ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
                <div>
                  <label class="block font-bold text-indigo-950 mb-1">Delegar p/ Colaborador do Escritório</label>
                  <select id="f-cc-resp" class="w-full rounded-xl border border-indigo-300 px-3 py-2 bg-white font-bold">
                    ${(db.data.profiles || []).map(p => `<option value="${p.nome}" ${p.nome === r.responsavel_nome ? 'selected' : ''}>${p.nome} (${p.departamento})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block font-bold text-indigo-950 mb-1">Situação do Chamado</label>
                  <select id="f-cc-status" class="w-full rounded-xl border border-indigo-300 px-3 py-2 bg-white font-bold">
                    <option value="PENDENTE" ${r.status === 'PENDENTE' ? 'selected' : ''}>⏳ Aguardando Atendimento</option>
                    <option value="EM_ANDAMENTO" ${r.status === 'EM_ANDAMENTO' ? 'selected' : ''}>🔄 Em Andamento</option>
                    <option value="CONCLUIDO" ${r.status === 'CONCLUIDO' ? 'selected' : ''}>✓ Atendida / Concluída</option>
                  </select>
                </div>
              </div>
            ` : `
              <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 flex items-center gap-2.5">
                <i data-lucide="sparkles" class="w-4 h-4 text-indigo-600 shrink-0"></i>
                <span class="text-xs">
                  Sua solicitação é integrada instantaneamente às Tarefas do setor responsável e monitorada pelo time contábil até a conclusão.
                </span>
              </div>
            `}

            ${(!r.id && !isCliente) ? `
              <label class="inline-flex items-center gap-2 cursor-pointer bg-amber-50 px-3 py-2 rounded-xl border border-amber-200 w-full">
                <input type="checkbox" id="f-cc-gerar-tarefa" checked class="w-4 h-4 rounded text-amber-600" />
                <span class="font-bold text-amber-950">Criar automaticamente como Solicitação Avulsa na aba de Tarefas para a equipe executar</span>
              </label>
            ` : ''}

            <div class="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow cursor-pointer">
                Enviar Solicitação para a Contabilidade
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  openModalRegistroCentral(empresaId, registroId = null) {
    this.openModalSolicitacaoPortal(empresaId, registroId);
  },

  handleAnexoSolicitacao(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const permitidos = ['.pdf', '.xml', '.xlsx', '.xls', '.csv', '.png', '.jpg', '.jpeg'];
    const val = this.validarArquivoUpload(file, permitidos, 15);
    if (!val.valido) {
      this.showToast(val.erro, 'error');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const b64 = e.target.result;
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      const kb = Math.round(file.size / 1024);
      const tamFormatado = file.size >= 1024 * 1024 ? `${mb} MB` : `${kb} KB`;
      this.state.solicitacaoAnexoTemp = {
        nome: file.name,
        tamanho: tamFormatado,
        base64: b64
      };
      const preview = document.getElementById('f-cc-anexo-preview');
      if (preview) {
        preview.innerHTML = `<span class="text-emerald-700 font-bold">✓ Arquivo anexado: ${escapeHtml(file.name)} (${tamFormatado})</span>`;
      }
      this.showToast(`Arquivo "${file.name}" anexado com sucesso!`, 'success');
    };
    reader.readAsDataURL(file);
  },

  baixarAnexoSolicitacao(registroId) {
    const db = window.zgestorDB;
    const r = (db.getRegistrosCentralCliente() || []).find(item => item.id === registroId);
    if (!r || !r.anexo_base64) {
      this.showToast('Nenhum anexo disponível para este chamado.', 'warning');
      return;
    }

    try {
      const a = document.createElement('a');
      a.href = r.anexo_base64;
      a.download = r.anexo_nome || 'anexo_solicitacao';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast(`Download de "${r.anexo_nome}" iniciado!`, 'success');
    } catch (err) {
      window.open(r.anexo_base64, '_blank');
    }
  },

  submitFormSolicitacaoPortal(e) {
    e.preventDefault();
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const isCliente = user.role === 'CLIENTE' || Boolean(this.state.modoSimulacaoCliente);
    const empId = document.getElementById('f-cc-emp').value;
    const gerarTarEl = document.getElementById('f-cc-gerar-tarefa');
    const criarTarefa = isCliente ? true : (gerarTarEl ? gerarTarEl.checked : true);
    const respEl = document.getElementById('f-cc-resp');
    const statusEl = document.getElementById('f-cc-status');
    const anexoTemp = this.state.solicitacaoAnexoTemp;
    const idExistente = document.getElementById('f-cc-id').value || null;
    const existente = idExistente ? (db.getRegistrosCentralCliente() || []).find(x => x.id === idExistente) : null;

    window.zgestorDB.salvarRegistroCentralCliente({
      id: idExistente,
      empresa_id: empId,
      data_registro: document.getElementById('f-cc-data').value,
      categoria: 'SOLICITACAO',
      departamento: document.getElementById('f-cc-dept').value,
      prazo_desejado: document.getElementById('f-cc-prazo').value,
      solicitante_cliente: document.getElementById('f-cc-solicitante').value.trim(),
      canal: 'Portal do Cliente',
      titulo: document.getElementById('f-cc-titulo').value.trim(),
      descricao: document.getElementById('f-cc-desc').value.trim(),
      responsavel_nome: respEl ? respEl.value : '',
      status: statusEl ? statusEl.value : 'PENDENTE',
      criar_tarefa_avulsa: criarTarefa,
      competencia: this.state.competencia || '10/2026',
      anexo_nome: anexoTemp ? anexoTemp.nome : (existente ? existente.anexo_nome : null),
      anexo_tamanho: anexoTemp ? anexoTemp.tamanho : (existente ? existente.anexo_tamanho : null),
      anexo_base64: anexoTemp ? anexoTemp.base64 : (existente ? existente.anexo_base64 : null)
    }, criarTarefa);
    this.state.solicitacaoAnexoTemp = null;
    this.state.empresaCentralId = empId;
    this.state.subTabCentralCliente = 'solicitacoes_portal';
    this.closeModal();
    this.showToast(criarTarefa ? 'Solicitação aberta e gerada automaticamente como Tarefa da equipe contábil!' : 'Solicitação salva no Portal do Cliente!', 'success');
    this.renderAll();
  },

  openModalResponderSolicitacaoPortal(registroId) {
    const db = window.zgestorDB;
    const r = db.getRegistrosCentralCliente().find(item => item.id === registroId);
    if (!r) return;
    const emp = db.data.empresas.find(e => e.id === r.empresa_id);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Retorno da Contabilidade no Portal do Cliente</span>
              <h3 class="text-base font-bold text-slate-900">Responder Solicitação do Cliente</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitRespostaSolicitacaoPortal(event, '${r.id}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div class="font-bold text-slate-900 text-sm">${escapeHtml(r.titulo)}</div>
              <div class="text-slate-600">${escapeHtml(r.descricao || '')}</div>
              <div class="text-[11px] text-indigo-700 font-semibold pt-1">
                Cliente: ${emp ? escapeHtml(emp.nome_fantasia) : '—'} • Solicitante: ${escapeHtml(r.solicitante_cliente || '—')}
              </div>
              ${r.anexo_nome ? `
                <div class="pt-2 mt-1 border-t border-slate-200 flex items-center justify-between">
                  <span class="text-[11px] text-slate-600 font-bold flex items-center gap-1">
                    <i data-lucide="paperclip" class="w-3.5 h-3.5 text-indigo-600"></i>
                    ${escapeHtml(r.anexo_nome)} (${r.anexo_tamanho || 'Anexo'})
                  </span>
                  <button
                    type="button"
                    onclick="ZGestorApp.baixarAnexoSolicitacao('${r.id}')"
                    class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] border border-indigo-200 cursor-pointer">
                    Baixar Anexo
                  </button>
                </div>
              ` : ''}
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-1">Atualizar Status da Solicitação *</label>
              <select id="f-resp-status" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold">
                <option value="PENDENTE" ${r.status === 'PENDENTE' ? 'selected' : ''}>⏳ Pendente (Aguardando análise/documentos)</option>
                <option value="EM_ANDAMENTO" ${r.status === 'EM_ANDAMENTO' ? 'selected' : ''}>🔄 Em Andamento na Contabilidade</option>
                <option value="CONCLUIDO" ${r.status === 'CONCLUIDO' ? 'selected' : ''}>✅ Concluída / Atendida (Disponível no Portal)</option>
              </select>
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-1">Resposta / Orientação da Contabilidade para o Cliente *</label>
              <textarea
                id="f-resp-texto"
                rows="3"
                required
                placeholder="Ex: Solicitação atendida! O documento/guia já foi publicado na pasta correspondente do seu Portal do Cliente..."
                class="w-full rounded-xl border border-indigo-300 px-3 py-2 font-medium">${r.resposta_contabilidade || ''}</textarea>
            </div>

            <div class="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow cursor-pointer">
                Salvar Resposta & Atualizar Status
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitRespostaSolicitacaoPortal(e, registroId) {
    e.preventDefault();
    const status = document.getElementById('f-resp-status').value;
    const resposta = document.getElementById('f-resp-texto').value.trim();
    window.zgestorDB.alterarStatusRegistroCentral(registroId, status, resposta);
    this.closeModal();
    this.showToast('Resposta da contabilidade registrada e sincronizada!', 'success');
    this.renderAll();
  },

  alterarStatusRegistroCentral(registroId, novoStatus) {
    window.zgestorDB.alterarStatusRegistroCentral(registroId, novoStatus);
    this.showToast('Status da solicitação atualizado!', 'info');
    this.renderContentOnly();
  },

  excluirRegistroCentral(registroId) {
    window.zgestorDB.excluirRegistroCentralCliente(registroId);
    this.showToast('Solicitação removida do Portal.', 'info');
    this.renderContentOnly();
  },

  // ===========================================================================
  // MODAIS DE HONORÁRIOS E CONFIGURAÇÃO DE CHAVE PIX
  // ===========================================================================
  acionarInputArquivo(inputId) {
    const el = document.getElementById(inputId);
    if (el && typeof el.click === 'function') {
      el.value = '';
      el.click();
    }
  },

  _validarImagemQRCodeOuLogo(file, maxMb = 15) {
    if (!file) return { valido: false, erro: 'Nenhum arquivo selecionado.' };
    const maxBytes = maxMb * 1024 * 1024;
    if (file.size > maxBytes) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      return { valido: false, erro: `A imagem possui ${mb} MB e ultrapassa o limite de ${maxMb} MB.` };
    }
    const mime = String(file.type || '').toLowerCase();
    const ext = '.' + String(file.name || '').split('.').pop().toLowerCase();
    const extsImagem = ['.png', '.jpg', '.jpeg', '.jfif', '.webp', '.svg', '.bmp', '.gif'];
    if (mime.startsWith('image/') || extsImagem.includes(ext)) {
      return { valido: true };
    }
    return { valido: false, erro: 'Selecione um arquivo de imagem válido (PNG, JPG, JPEG, WebP ou SVG).' };
  },

  _otimizarDataUrlQRCode(dataUrl, callback) {
    if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.startsWith('data:image/svg') || typeof Image === 'undefined' || typeof document === 'undefined') {
      callback(dataUrl);
      return;
    }
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 520;
          let w = img.naturalWidth || img.width || 300;
          let h = img.naturalHeight || img.height || 300;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(120, Math.round(w * ratio));
            h = Math.max(120, Math.round(h * ratio));
          }
          const canvas = document.createElement('canvas');
          if (!canvas || typeof canvas.getContext !== 'function') {
            callback(dataUrl);
            return;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx2d = canvas.getContext('2d');
          if (!ctx2d) {
            callback(dataUrl);
            return;
          }
          ctx2d.fillStyle = '#FFFFFF';
          ctx2d.fillRect(0, 0, w, h);
          ctx2d.imageSmoothingEnabled = false;
          ctx2d.drawImage(img, 0, 0, w, h);
          const otimizada = canvas.toDataURL('image/png');
          callback(otimizada && otimizada.startsWith('data:image/') ? otimizada : dataUrl);
        } catch (_) {
          callback(dataUrl);
        }
      };
      img.onerror = () => callback(dataUrl);
      img.src = dataUrl;
    } catch (_) {
      callback(dataUrl);
    }
  },

  openModalConfigPix(contaFoco = 'pix_principal') {
    const esc = window.zgestorDB.getEscritorioConfig();
    const modal = document.getElementById('modal-root');
    if (!modal) return;
    this._contaAtivaPasteQR = contaFoco || 'pix_principal';

    const p1 = esc.pix_principal || {
      nome: 'Conta PJ Principal (CNPJ Principal)',
      banco: esc.banco_pix || 'Banco Inter / Itaú',
      tipo_chave: esc.tipo_chave_pix || 'CNPJ',
      chave_pix: esc.chave_pix || esc.cnpj_escritorio || '',
      favorecido: esc.favorecido_pix || esc.nome_escritorio || '',
      qrcode_img: esc.qrcode_img || ''
    };
    const p2 = esc.pix_secundario || {
      nome: 'Conta PJ Secundária',
      banco: '',
      tipo_chave: 'CNPJ',
      chave_pix: '',
      favorecido: '',
      qrcode_img: ''
    };
    const p3 = esc.pix_autonomo || {
      nome: 'Conta Autônomo / Sócio',
      banco: '',
      tipo_chave: 'CPF',
      chave_pix: '',
      favorecido: '',
      qrcode_img: ''
    };

    const renderCardContaModal = (chaveConta, tituloBadge, corCls, dados, prefixo) => {
      const qrAtual = dados.qrcode_img || (chaveConta === 'pix_principal' ? (esc.qrcode_img || '') : '');
      return `
        <div
          onclick="ZGestorApp._contaAtivaPasteQR = '${chaveConta}'"
          ondragover="event.preventDefault(); this.classList.add('ring-2','ring-emerald-500');"
          ondragleave="this.classList.remove('ring-2','ring-emerald-500');"
          ondrop="ZGestorApp.handleQRCodeDrop('${chaveConta}', event); this.classList.remove('ring-2','ring-emerald-500');"
          class="p-3.5 rounded-2xl border ${chaveConta === 'pix_principal' ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'} space-y-2.5 flex flex-col justify-between">
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="px-2 py-0.5 rounded font-extrabold text-[10px] uppercase ${corCls}">${tituloBadge}</span>
              ${qrAtual ? '<span class="text-[10px] font-extrabold text-emerald-700">✓ QR Anexado</span>' : '<span class="text-[10px] text-slate-400">Sem QR</span>'}
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-0.5 text-[11px]">Identificação</label>
              <input id="${prefixo}-nome" type="text" value="${escapeHtml(dados.nome || '')}" class="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white font-semibold text-xs" />
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <div>
                <label class="block font-bold text-slate-700 mb-0.5 text-[11px]">Tipo</label>
                <select id="${prefixo}-tipo" class="w-full rounded-lg border border-slate-300 px-1.5 py-1.5 bg-white font-semibold text-xs">
                  <option value="CNPJ" ${dados.tipo_chave === 'CNPJ' ? 'selected' : ''}>CNPJ</option>
                  <option value="CPF" ${dados.tipo_chave === 'CPF' ? 'selected' : ''}>CPF</option>
                  <option value="E-mail" ${dados.tipo_chave === 'E-mail' ? 'selected' : ''}>E-mail</option>
                  <option value="Celular" ${(dados.tipo_chave === 'Celular' || dados.tipo_chave === 'Telefone') ? 'selected' : ''}>Celular</option>
                  <option value="Aleatória" ${dados.tipo_chave === 'Aleatória' ? 'selected' : ''}>Aleatória</option>
                </select>
              </div>
              <div class="col-span-2">
                <label class="block font-bold text-slate-700 mb-0.5 text-[11px]">Chave PIX</label>
                <input id="${prefixo}-chave" type="text" value="${escapeHtml(dados.chave_pix || '')}" class="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white font-mono font-bold text-xs text-slate-900" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <div>
                <label class="block font-bold text-slate-700 mb-0.5 text-[11px]">Favorecido</label>
                <input id="${prefixo}-fav" type="text" value="${escapeHtml(dados.favorecido || '')}" class="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white text-xs" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-0.5 text-[11px]">Banco</label>
                <input id="${prefixo}-banco" type="text" value="${escapeHtml(dados.banco || '')}" class="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white text-xs" />
              </div>
            </div>
          </div>

          <!-- Bloco de Anexo Direto do QR Code PIX -->
          <div class="pt-2.5 border-t border-slate-200/80">
            <label class="block font-extrabold text-slate-800 text-[11px] mb-1.5">QR Code PIX Oficial nos Recibos</label>
            <div class="flex items-center gap-2.5">
              <div id="modal-preview-box-${chaveConta}" class="w-20 h-20 rounded-xl bg-white border-2 border-dashed border-slate-300 flex items-center justify-center p-1 overflow-hidden shrink-0">
                ${qrAtual ? `
                  <img src="${qrAtual}" style="image-rendering:crisp-edges;image-rendering:pixelated;" class="w-full h-full object-contain" alt="QR Code ${tituloBadge}" />
                ` : `
                  <span class="text-[9.5px] text-slate-400 text-center leading-tight px-1">Sem QR<br/>anexado</span>
                `}
              </div>
              <div class="flex-1 space-y-1.5">
                <button
                  type="button"
                  onclick="ZGestorApp.acionarInputArquivo('input-qr-modal-${chaveConta}')"
                  class="w-full px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[11px] shadow-xs cursor-pointer transition">
                  📎 ${qrAtual ? 'Trocar QR Code' : 'Selecionar QR Code'}
                </button>
                <input
                  id="input-qr-modal-${chaveConta}"
                  type="file"
                  accept="image/*"
                  onchange="ZGestorApp.handleQRCodeUpload('${chaveConta}', event, true)"
                  style="position:fixed;left:-9999px;width:1px;height:1px;opacity:0;"
                />
                ${qrAtual ? `
                  <button
                    type="button"
                    onclick="ZGestorApp.removerQRCodePix('${chaveConta}', true)"
                    class="w-full px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[10px] border border-rose-200 cursor-pointer">
                    Remover QR Code
                  </button>
                ` : `
                  <div class="text-[9.5px] text-slate-500 leading-snug">
                    Clique acima, arraste a imagem aqui ou clique no card e aperte <strong>Ctrl+V</strong>.
                  </div>
                `}
              </div>
            </div>
          </div>
        </div>
      `;
    };

    modal.innerHTML = `
      <div
        onpaste="ZGestorApp.handleQRCodePasteModal(event)"
        class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
        <div class="bg-white rounded-2xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[94vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Recibos de Honorários em PDF / Impressão</span>
              <h3 class="text-base font-bold text-slate-900">Configurar Contas PIX & Anexar QR Codes Oficiais</h3>
              <p class="text-xs text-slate-500">Selecione a imagem PNG/JPG do QR Code (ou cole com <strong>Ctrl + V</strong>) — o salvamento da imagem é imediato!</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form id="form-modal-config-pix" onsubmit="ZGestorApp.submitConfigPix(event)" class="space-y-4 mt-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Nome / Razão Social do Escritório *</label>
                <input id="f-pix-esc" type="text" required value="${escapeHtml(esc.nome_escritorio || '')}" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 bg-white font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">CNPJ do Escritório *</label>
                <input id="f-pix-cnpj" type="text" required value="${escapeHtml(esc.cnpj_escritorio || '')}" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 bg-white font-mono" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Telefone / WhatsApp</label>
                <input id="f-pix-tel" type="text" value="${escapeHtml(esc.telefone_escritorio || '')}" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 bg-white" />
              </div>
              <input id="f-pix-crc" type="hidden" value="${escapeHtml(esc.crc_escritorio || '')}" />
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Rua / Logradouro</label>
                <input id="f-pix-logradouro" type="text" value="${escapeHtml(esc.logradouro || esc.endereco_escritorio || '')}" placeholder="Ex: Rua Olegário Maciel" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 bg-white" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Número</label>
                <input id="f-pix-numero" type="text" value="${escapeHtml(esc.numero || '')}" placeholder="Ex: 150" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 bg-white font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Bairro / Cidade-UF</label>
                <div class="grid grid-cols-2 gap-1.5">
                  <input id="f-pix-bairro" type="text" value="${escapeHtml(esc.bairro || '')}" placeholder="Bairro" class="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input id="f-pix-cid" type="text" value="${escapeHtml(esc.cidade_uf || '')}" placeholder="Mutum/MG" class="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 bg-white" />
                </div>
              </div>
              <div class="sm:col-span-4">
                <label class="block font-bold text-slate-700 mb-1">Instrução / Mensagem no Recibo</label>
                <input id="f-pix-msg" type="text" value="${escapeHtml(esc.mensagem_recibo || '')}" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 bg-white" />
              </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
              ${renderCardContaModal('pix_principal', 'Conta 1: PIX Principal', 'bg-emerald-100 text-emerald-900', p1, 'f-mp1')}
              ${renderCardContaModal('pix_secundario', 'Conta 2: PIX Secundário', 'bg-blue-100 text-blue-900', p2, 'f-mp2')}
              ${renderCardContaModal('pix_autonomo', 'Conta 3: Autônomo / Sócio', 'bg-purple-100 text-purple-900', p3, 'f-mp3')}
            </div>

            <div class="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <span class="text-[11px] text-slate-500">Dica: cada empresa usa o QR Code do canal PIX selecionado no cadastro/honorário dela.</span>
              <div class="flex items-center gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Fechar</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow cursor-pointer">Salvar Dados PIX</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  _coletarCamposAbertosModalPix(atual) {
    if (!document.getElementById('form-modal-config-pix')) return {};
    const logr = (document.getElementById('f-pix-logradouro')?.value ?? atual.logradouro ?? atual.endereco_escritorio ?? '').trim();
    const num = (document.getElementById('f-pix-numero')?.value ?? atual.numero ?? '').trim();
    const bairro = (document.getElementById('f-pix-bairro')?.value ?? atual.bairro ?? '').trim();
    return {
      nome_escritorio: (document.getElementById('f-pix-esc')?.value || atual.nome_escritorio || '').trim(),
      cnpj_escritorio: (document.getElementById('f-pix-cnpj')?.value || atual.cnpj_escritorio || '').trim(),
      crc_escritorio: (document.getElementById('f-pix-crc')?.value || atual.crc_escritorio || '').trim(),
      telefone_escritorio: (document.getElementById('f-pix-tel')?.value || atual.telefone_escritorio || '').trim(),
      logradouro: logr,
      numero: num,
      bairro,
      endereco_escritorio: [logr, num ? `nº ${num}` : '', bairro].filter(Boolean).join(', '),
      cidade_uf: (document.getElementById('f-pix-cid')?.value || atual.cidade_uf || '').trim(),
      mensagem_recibo: (document.getElementById('f-pix-msg')?.value || atual.mensagem_recibo || '').trim(),
      pix_principal: {
        ...(atual.pix_principal || {}),
        nome: (document.getElementById('f-mp1-nome')?.value ?? atual.pix_principal?.nome ?? '').trim(),
        tipo_chave: document.getElementById('f-mp1-tipo')?.value || atual.pix_principal?.tipo_chave || 'CNPJ',
        chave_pix: (document.getElementById('f-mp1-chave')?.value ?? atual.pix_principal?.chave_pix ?? '').trim(),
        favorecido: (document.getElementById('f-mp1-fav')?.value ?? atual.pix_principal?.favorecido ?? '').trim(),
        banco: (document.getElementById('f-mp1-banco')?.value ?? atual.pix_principal?.banco ?? '').trim()
      },
      pix_secundario: {
        ...(atual.pix_secundario || {}),
        nome: (document.getElementById('f-mp2-nome')?.value ?? atual.pix_secundario?.nome ?? '').trim(),
        tipo_chave: document.getElementById('f-mp2-tipo')?.value || atual.pix_secundario?.tipo_chave || 'CNPJ',
        chave_pix: (document.getElementById('f-mp2-chave')?.value ?? atual.pix_secundario?.chave_pix ?? '').trim(),
        favorecido: (document.getElementById('f-mp2-fav')?.value ?? atual.pix_secundario?.favorecido ?? '').trim(),
        banco: (document.getElementById('f-mp2-banco')?.value ?? atual.pix_secundario?.banco ?? '').trim()
      },
      pix_autonomo: {
        ...(atual.pix_autonomo || {}),
        nome: (document.getElementById('f-mp3-nome')?.value ?? atual.pix_autonomo?.nome ?? '').trim(),
        tipo_chave: document.getElementById('f-mp3-tipo')?.value || atual.pix_autonomo?.tipo_chave || 'CPF',
        chave_pix: (document.getElementById('f-mp3-chave')?.value ?? atual.pix_autonomo?.chave_pix ?? '').trim(),
        favorecido: (document.getElementById('f-mp3-fav')?.value ?? atual.pix_autonomo?.favorecido ?? '').trim(),
        banco: (document.getElementById('f-mp3-banco')?.value ?? atual.pix_autonomo?.banco ?? '').trim()
      }
    };
  },

  submitConfigPix(e) {
    e.preventDefault();
    const db = window.zgestorDB;
    const atual = db.getEscritorioConfig();
    const coletados = this._coletarCamposAbertosModalPix(atual);
    db.salvarEscritorioConfig(coletados);
    this.closeModal();
    this.showToast('Contas PIX e QR Codes salvos com sucesso!', 'success');
    this.renderAll();
  },

  salvarDadosEscritorio(e) {
    if (e) e.preventDefault();
    const db = window.zgestorDB;
    const atual = db.getEscritorioConfig();

    const campoEditado = id => {
      const campo = document.getElementById(id);
      if (!campo) return undefined;
      const inicial = campo.tagName === 'SELECT'
        ? Array.from(campo.options).find(opcao => opcao.defaultSelected)?.value ?? campo.options[0]?.value
        : campo.defaultValue;
      return campo.value !== inicial ? campo.value : undefined;
    };
    const dadosAtualizados = {
      ...atual,
      marca_titulo: (campoEditado('f-esc-marca-titulo') ?? atual.marca_titulo ?? 'ZIOTO').trim(),
      marca_subtitulo: (campoEditado('f-esc-marca-subtitulo') ?? atual.marca_subtitulo ?? 'CONTABILIDADE').trim(),
      razao_social: (campoEditado('f-esc-razao') ?? atual.razao_social ?? atual.nome_escritorio ?? '').trim(),
      nome_escritorio: (campoEditado('f-esc-razao') ?? atual.razao_social ?? atual.nome_escritorio ?? '').trim(),
      nome_fantasia: (campoEditado('f-esc-fantasia') ?? atual.nome_fantasia ?? '').trim(),
      cnpj_escritorio: (campoEditado('f-esc-cnpj') ?? atual.cnpj_escritorio ?? '').trim(),
      crc_escritorio: (campoEditado('f-esc-crc') ?? atual.crc_escritorio ?? '').trim(),
      cep: (campoEditado('f-esc-cep') ?? atual.cep ?? '').trim(),
      logradouro: (campoEditado('f-esc-logradouro') ?? atual.logradouro ?? '').trim(),
      endereco_escritorio: [
        (campoEditado('f-esc-logradouro') ?? atual.logradouro ?? atual.endereco_escritorio ?? '').trim(),
        (campoEditado('f-esc-numero') ?? atual.numero ?? '').trim() ? `nº ${(campoEditado('f-esc-numero') ?? atual.numero ?? '').trim()}` : '',
        (campoEditado('f-esc-comp') ?? atual.complemento ?? '').trim(),
        (campoEditado('f-esc-bairro') ?? atual.bairro ?? '').trim()
      ].filter(Boolean).join(', '),
      numero: (campoEditado('f-esc-numero') ?? atual.numero ?? '').trim(),
      complemento: (campoEditado('f-esc-comp') ?? atual.complemento ?? '').trim(),
      bairro: (campoEditado('f-esc-bairro') ?? atual.bairro ?? '').trim(),
      municipio: (campoEditado('f-esc-municipio') ?? atual.municipio ?? '').trim(),
      uf: (campoEditado('f-esc-uf') ?? atual.uf ?? '').trim().toUpperCase(),
      cidade_uf: `${campoEditado('f-esc-municipio') ?? atual.municipio ?? ''}/${campoEditado('f-esc-uf') ?? atual.uf ?? ''}`,
      telefone_escritorio: (campoEditado('f-esc-tel') ?? atual.telefone_escritorio ?? '').trim(),
      whatsapp_escritorio: (campoEditado('f-esc-whatsapp') ?? atual.whatsapp_escritorio ?? '').trim(),
      email_escritorio: (campoEditado('f-esc-email') ?? atual.email_escritorio ?? '').trim(),
      email_financeiro: (campoEditado('f-esc-email-fin') ?? atual.email_financeiro ?? '').trim(),
      mensagem_recibo: (campoEditado('f-esc-msg') ?? atual.mensagem_recibo ?? '').trim(),
      
      pix_principal: {
        ...(atual.pix_principal || {}),
        nome: (campoEditado('f-p1-nome') ?? atual.pix_principal?.nome ?? 'Conta PJ Principal').trim(),
        banco: (campoEditado('f-p1-banco') ?? atual.pix_principal?.banco ?? '').trim(),
        tipo_chave: campoEditado('f-p1-tipo') ?? atual.pix_principal?.tipo_chave ?? 'CNPJ',
        chave_pix: (campoEditado('f-p1-chave') ?? atual.pix_principal?.chave_pix ?? '').trim(),
        favorecido: (campoEditado('f-p1-fav') ?? atual.pix_principal?.favorecido ?? '').trim(),
        qrcode_img: atual.pix_principal?.qrcode_img || ''
      },
      pix_secundario: {
        ...(atual.pix_secundario || {}),
        nome: (campoEditado('f-p2-nome') ?? atual.pix_secundario?.nome ?? 'Conta PJ Secundária').trim(),
        banco: (campoEditado('f-p2-banco') ?? atual.pix_secundario?.banco ?? '').trim(),
        tipo_chave: campoEditado('f-p2-tipo') ?? atual.pix_secundario?.tipo_chave ?? 'CNPJ',
        chave_pix: (campoEditado('f-p2-chave') ?? atual.pix_secundario?.chave_pix ?? '').trim(),
        favorecido: (campoEditado('f-p2-fav') ?? atual.pix_secundario?.favorecido ?? '').trim(),
        qrcode_img: atual.pix_secundario?.qrcode_img || ''
      },
      pix_autonomo: {
        ...(atual.pix_autonomo || {}),
        nome: (campoEditado('f-p3-nome') ?? atual.pix_autonomo?.nome ?? 'Conta Autônomo / Sócio').trim(),
        banco: (campoEditado('f-p3-banco') ?? atual.pix_autonomo?.banco ?? '').trim(),
        tipo_chave: campoEditado('f-p3-tipo') ?? atual.pix_autonomo?.tipo_chave ?? 'CPF',
        chave_pix: (campoEditado('f-p3-chave') ?? atual.pix_autonomo?.chave_pix ?? '').trim(),
        favorecido: (campoEditado('f-p3-fav') ?? atual.pix_autonomo?.favorecido ?? '').trim(),
        qrcode_img: atual.pix_autonomo?.qrcode_img || ''
      },
      api_integra_contador: {
        ...(atual.api_integra_contador || {}),
        ativo: (campoEditado('f-api-ativo') ?? String(atual.api_integra_contador?.ativo || false)) === 'true',
        client_id: (campoEditado('f-api-client') ?? atual.api_integra_contador?.client_id ?? '').trim(),
        endpoint: (campoEditado('f-api-endpoint') ?? atual.api_integra_contador?.endpoint ?? '').trim()
      }
    };

    dadosAtualizados.chave_pix = dadosAtualizados.pix_principal.chave_pix;
    dadosAtualizados.banco_pix = dadosAtualizados.pix_principal.banco;
    dadosAtualizados.favorecido_pix = dadosAtualizados.pix_principal.favorecido;

    db.salvarEscritorioConfig(dadosAtualizados);
    this.showToast('Cadastro atualizado. Confira o status da gravação na nuvem.', 'success');
    this.renderAll();
  },

  _processarArquivoQRCode(tipoConta, file, dentroDoModal = false) {
    if (!file) return;
    const val = this._validarImagemQRCodeOuLogo(file, 15);
    if (!val.valido) {
      this.showToast(val.erro, 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      this._otimizarDataUrlQRCode(rawDataUrl, (dataUrlFinal) => {
        const db = window.zgestorDB;
        const atual = db.getEscritorioConfig();
        const parciaisModal = dentroDoModal ? this._coletarCamposAbertosModalPix(atual) : {};
        const contaExist = (parciaisModal[tipoConta] || atual[tipoConta] || {});

        const payload = {
          ...parciaisModal,
          [tipoConta]: {
            ...contaExist,
            qrcode_img: dataUrlFinal
          }
        };
        if (tipoConta === 'pix_principal') {
          payload.qrcode_img = dataUrlFinal;
        }
        db.salvarEscritorioConfig(payload);

        this.showToast('QR Code anexado. Confira o status da gravação na nuvem.', 'success');

        if (dentroDoModal && document.getElementById('form-modal-config-pix')) {
          this.openModalConfigPix(tipoConta);
        } else if (document.getElementById('form-cadastro-escritorio')) {
          const previewBox = document.getElementById(`preview-box-${tipoConta}`);
          if (previewBox) {
            previewBox.innerHTML = `<img src="${dataUrlFinal}" class="w-full h-full object-contain" alt="QR Code ${tipoConta}" />`;
          }
        } else {
          this.renderContentOnly();
        }
      });
    };
    reader.onerror = () => {
      this.showToast('Não foi possível ler o arquivo de imagem selecionado.', 'error');
    };
    reader.readAsDataURL(file);
  },

  handleQRCodeUpload(tipoConta, event, dentroDoModal = false) {
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;
    this._processarArquivoQRCode(tipoConta, file, dentroDoModal);
  },

  handleQRCodeDrop(tipoConta, event) {
    if (event && event.preventDefault) event.preventDefault();
    const files = event && event.dataTransfer ? event.dataTransfer.files : null;
    if (files && files.length > 0) {
      this._processarArquivoQRCode(tipoConta, files[0], Boolean(document.getElementById('form-modal-config-pix')));
    }
  },

  handleQRCodePasteModal(event) {
    const items = event && event.clipboardData ? event.clipboardData.items : null;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.startsWith('image/')) {
        if (event.preventDefault) event.preventDefault();
        const file = items[i].getAsFile();
        const contaAlvo = this._contaAtivaPasteQR || 'pix_principal';
        this._processarArquivoQRCode(contaAlvo, file, true);
        return;
      }
    }
  },

  handleLogoUpload(event) {
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;

    const val = this._validarImagemQRCodeOuLogo(file, 15);
    if (!val.valido) {
      this.showToast(val.erro, 'error');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const db = window.zgestorDB;
      db.salvarEscritorioConfig({ logo_customizada: dataUrl });

      const previewBox = document.getElementById('preview-box-logo');
      if (previewBox) {
        previewBox.innerHTML = `<img src="${dataUrl}" class="max-w-full max-h-full object-contain" alt="Logo Escritório" />`;
      }
      this.showToast('Logotipo oficial do escritório atualizado com sucesso!', 'success');
      this.renderSidebar();
    };
    reader.readAsDataURL(file);
  },

  removerLogoEscritorio() {
    const db = window.zgestorDB;
    db.salvarEscritorioConfig({ logo_customizada: '' });
    this.showToast('Logotipo do escritório restaurado para a marca padrão.', 'info');
    this.renderAll();
  },

  removerQRCodePix(tipoConta, dentroDoModal = false) {
    const db = window.zgestorDB;
    const atual = db.getEscritorioConfig();
    const parciaisModal = dentroDoModal ? this._coletarCamposAbertosModalPix(atual) : {};
    const payload = {
      ...parciaisModal,
      [tipoConta]: {
        ...(parciaisModal[tipoConta] || atual[tipoConta] || {}),
        qrcode_img: ''
      }
    };
    if (tipoConta === 'pix_principal') {
      payload.qrcode_img = '';
    }
    db.salvarEscritorioConfig(payload);
    this.showToast('QR Code customizado removido.', 'info');
    if (dentroDoModal && document.getElementById('form-modal-config-pix')) {
      this.openModalConfigPix(tipoConta);
    } else {
      this.renderAll();
    }
  },

  testarConexaoAPIIntegraContador() {
    const db = window.zgestorDB;
    const cfg = db.getEscritorioConfig();
    const isAtivo = document.getElementById('f-api-ativo')?.value === 'true' || cfg.api_integra_contador?.ativo;
    if (!isAtivo) {
      this.showToast('A API Integra Contador está inativa no momento. Altere o status para "Ativo" e teste novamente.', 'warning');
      return;
    }
    const endpoint = (cfg.api_integra_contador && cfg.api_integra_contador.endpoint) || 'https://indisponivel.example.test';
    this.showToast('Conectando ao gateway SERPRO / Receita Federal...', 'info');

    try {
      if (typeof fetch === 'function') {
        const promise = fetch(endpoint, { method: 'HEAD' });
        if (promise && typeof promise.then === 'function') {
          promise.then(res => {
            if (res && res.ok) {
              const contentType = (res.headers && typeof res.headers.get === 'function') ? (res.headers.get('content-type') || '') : '';
              if (contentType.toLowerCase().includes('application/json')) {
                this.showToast('✓ Conexão com o serviço da API Integra Contador validada com sucesso!', 'success');
              } else {
                this.showToast('Disponibilidade do endereço confirmada (HTTP 200 na rede). Serviço oficial da API não validado.', 'info');
              }
            } else {
              this.showToast(`Falha na resposta da API Integra Contador: ${res ? res.status : 'Erro de comunicação'}`, 'error');
            }
          }).catch(err => {
            this.showToast(`Falha ao conectar com o endpoint da API Integra Contador: ${err.message}`, 'error');
          });
          return;
        }
      }
      this.showToast('Ambiente sem suporte a chamadas de rede para validar endpoint da API.', 'warning');
    } catch (err) {
      this.showToast(`Falha ao conectar com o endpoint da API Integra Contador: ${err.message}`, 'error');
    }
  },

  openModalPagamentoHonorario(honorarioId) {
    const db = window.zgestorDB;
    const hon = db.data.honorarios.find(h => h.id === honorarioId);
    if (!hon) return;
    const emp = db.data.empresas.find(e => e.id === hon.empresa_id);
    const hoje = new Date().toISOString().slice(0, 10);
    const V = window.ZGestorViews;
    const saldoAnt = Number(hon.saldo_anterior || 0);
    const totalMes = Math.max(0, Number(hon.valor_mensal) + saldoAnt + Number(hon.parcela_decimo?.valor || 0) + Number(hon.servicos_extras) - Number(hon.desconto));

    const canalBase = hon.canal_pagamento || (emp && emp.canal_pagamento_padrao) || 'PIX_PRINCIPAL';
    let contaSugerida = 'Conta PJ Principal';
    let formaSugerida = 'PIX';
    if (canalBase === 'PIX_SECUNDARIO') contaSugerida = 'Conta PJ Secundária';
    else if (canalBase === 'PIX_AUTONOMO') contaSugerida = 'Conta Autônomo / Sócio';
    else if (canalBase === 'DINHEIRO') {
      contaSugerida = 'Dinheiro / Espécie';
      formaSugerida = 'Dinheiro';
    }

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-bold text-slate-900">Informar Pagamento de Honorário (${hon.competencia})</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>
          <form onsubmit="ZGestorApp.submitPagamentoHonorario(event, '${hon.id}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div class="font-bold text-slate-900 text-sm">${emp ? emp.nome_fantasia : escapeHtml(hon.nome_cliente || 'Cliente')}</div>
              <div class="flex justify-between text-slate-600">
                <span>Valor Mensal (${hon.competencia}):</span>
                <strong>${V.formatCurrency(hon.valor_mensal)}</strong>
              </div>
              ${saldoAnt > 0 ? `
                <div class="flex justify-between text-amber-800">
                  <span>(+) Saldo Anterior (${hon.competencia_saldo_anterior || 'Mês Ant.'}):</span>
                  <strong>+ ${V.formatCurrency(saldoAnt)}</strong>
                </div>
              ` : ''}
              <div class="flex justify-between text-slate-800 pt-1 border-t border-slate-200">
                <span>Total c/ Complemento:</span>
                <strong>${V.formatCurrency(totalMes)}</strong>
              </div>
              <div class="flex justify-between text-emerald-700">
                <span>Já Pago durante o mês:</span>
                <strong>${V.formatCurrency(hon.valor_pago)}</strong>
              </div>
              <div class="flex justify-between text-rose-600 pt-1 border-t border-slate-200 text-sm">
                <span class="font-bold">Saldo Atual em Aberto:</span>
                <strong class="font-extrabold">${V.formatCurrency(hon.saldo_aberto)}</strong>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">Valor Pago Agora (R$) *</label>
                <input id="f-pag-valor" type="number" step="0.01" min="0.01" required value="${Number(hon.saldo_aberto).toFixed(2)}" oninput="ZGestorApp.atualizarPreviaSaldo('${hon.saldo_aberto}', this.value)" class="w-full rounded-xl border border-emerald-400 px-3 py-2 text-sm font-bold text-emerald-800" />
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">Data do Pagamento *</label>
                <input id="f-pag-data" type="date" required value="${hoje}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <span class="font-semibold text-amber-900">Valor que ficará em aberto (passa p/ próx. mês):</span>
              <span id="previa-saldo-aberto" class="font-extrabold text-sm text-amber-900">R$ 0,00</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Forma de Pagamento *</label>
                <select id="f-pag-forma" onchange="ZGestorApp.aoMudarFormaPagamentoHonorario(this.value)" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-medium">
                  <option value="PIX" ${formaSugerida === 'PIX' ? 'selected' : ''}>PIX (Chave do Escritório)</option>
                  <option value="Transferência" ${formaSugerida === 'Transferência' ? 'selected' : ''}>TED / Transferência</option>
                  <option value="Dinheiro" ${formaSugerida === 'Dinheiro' ? 'selected' : ''}>Espécie / Dinheiro</option>
                  <option value="Boleto" ${formaSugerida === 'Boleto' ? 'selected' : ''}>Boleto Bancário</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Conta / Destino do Recebimento *</label>
                <select id="f-pag-conta" class="w-full rounded-xl border border-indigo-300 px-3 py-2 font-semibold bg-white text-indigo-950">
                  <option value="Conta PJ Principal" ${contaSugerida === 'Conta PJ Principal' ? 'selected' : ''}>Conta PJ Principal</option>
                  <option value="Conta PJ Secundária" ${contaSugerida === 'Conta PJ Secundária' ? 'selected' : ''}>Conta PJ Secundária</option>
                  <option value="Conta Autônomo / Sócio" ${contaSugerida === 'Conta Autônomo / Sócio' ? 'selected' : ''}>Conta Autônomo / Sócio</option>
                  <option value="Dinheiro / Espécie" ${contaSugerida === 'Dinheiro / Espécie' ? 'selected' : ''}>Dinheiro / Espécie</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observação do Recebimento</label>
              <input id="f-pag-obs" type="text" placeholder="Ex: Comprovante PIX enviado via WhatsApp..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow">Salvar Pagamento & Saldo</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  atualizarPreviaSaldo(saldoAtual, valorDigitado) {
    const el = document.getElementById('previa-saldo-aberto');
    if (!el) return;
    const rest = Math.max(0, Number(saldoAtual || 0) - Number(valorDigitado || 0));
    el.textContent = window.ZGestorViews.formatCurrency(rest);
  },

  submitPagamentoHonorario(e, honorarioId) {
    e.preventDefault();
    try {
      const val = document.getElementById('f-pag-valor').value;
      const data = document.getElementById('f-pag-data').value;
      const forma = document.getElementById('f-pag-forma').value;
      const conta = document.getElementById('f-pag-conta') ? document.getElementById('f-pag-conta').value : 'Conta PJ Principal';
      const obs = document.getElementById('f-pag-obs').value.trim();
      const hon = window.zgestorDB.registrarPagamentoHonorario(honorarioId, val, data, forma, obs, conta);
      this.closeModal();
      this.showToast(`Pagamento registrado na ${conta}! Valor em aberto salvo: ${window.ZGestorViews.formatCurrency(hon.saldo_aberto)}.`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  estornarPagamento(pagId) {
    window.zgestorDB.excluirPagamentoHonorario(pagId);
    this.showToast('Pagamento estornado e saldos recalculados.', 'info');
    this.renderAll();
  },

  openModalEditarHonorario(honorarioId) {
    const hon = window.zgestorDB.data.honorarios.find(h => h.id === honorarioId);
    if (!hon) return;
    const emp = window.zgestorDB.data.empresas.find(e => e.id === hon.empresa_id);
    const compAnt = hon.competencia_saldo_anterior || window.zgestorDB.obterCompetenciaAnterior(hon.competencia);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-bold text-slate-900">Ajustar Honorário Mensal (${emp ? emp.nome_fantasia : ''})</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>
          <form onsubmit="ZGestorApp.submitEditarHonorario(event, '${hon.id}')" class="space-y-4 mt-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor Mensal que o Cliente Paga (R$) *</label>
                <input id="f-hon-mensal" type="number" step="0.01" required value="${hon.valor_mensal}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Vencimento (Mês Seguinte) *</label>
                <input id="f-hon-venc" type="date" required value="${hon.data_vencimento}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <label class="block font-bold text-amber-900 mb-1">Saldo em Aberto do Mês Anterior (${compAnt}) (R$)</label>
              <input id="f-hon-saldo-ant" type="number" step="0.01" value="${Number(hon.saldo_anterior || 0)}" class="w-full rounded-xl border border-amber-300 px-3 py-2 bg-white font-bold text-amber-900" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Serviços Extras no Mês (R$)</label>
                <input id="f-hon-extras" type="number" step="0.01" value="${hon.servicos_extras}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Desconto Concedido (R$)</label>
                <input id="f-hon-desc" type="number" step="0.01" value="${hon.desconto}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Canal PIX / Conta para este Cliente</label>
              <div class="flex items-center gap-2">
                <select id="f-hon-canal-pix" class="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-semibold bg-white">
                  <option value="PIX_PRINCIPAL" ${(emp?.canal_pagamento_padrao || 'PIX_PRINCIPAL') === 'PIX_PRINCIPAL' ? 'selected' : ''}>Conta 1: PIX Principal (Conta PJ)</option>
                  <option value="PIX_SECUNDARIO" ${emp?.canal_pagamento_padrao === 'PIX_SECUNDARIO' ? 'selected' : ''}>Conta 2: PIX Secundário</option>
                  <option value="PIX_AUTONOMO" ${emp?.canal_pagamento_padrao === 'PIX_AUTONOMO' ? 'selected' : ''}>Conta 3: PIX Autônomo / Sócio</option>
                  <option value="DINHEIRO" ${emp?.canal_pagamento_padrao === 'DINHEIRO' ? 'selected' : ''}>Dinheiro</option>
                </select>
                <button type="button" onclick="ZGestorApp.openModalConfigPix()" class="px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold whitespace-nowrap cursor-pointer">
                  QR Codes PIX
                </button>
              </div>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações do Honorário (Sai no Recibo PIX)</label>
              <input id="f-hon-obs" type="text" value="${escapeHtml(hon.observacoes || '')}" class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Salvar Alterações</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitEditarHonorario(e, honorarioId) {
    e.preventDefault();
    const db = window.zgestorDB;
    const hon = db.data.honorarios.find(h => h.id === honorarioId);
    const canalSel = document.getElementById('f-hon-canal-pix')?.value;
    if (hon && canalSel) {
      const emp = db.data.empresas.find(x => x.id === hon.empresa_id);
      if (emp && emp.canal_pagamento_padrao !== canalSel) {
        emp.canal_pagamento_padrao = canalSel;
      }
    }
    db.salvarHonorario({
      id: honorarioId,
      valor_mensal: document.getElementById('f-hon-mensal').value,
      saldo_anterior: document.getElementById('f-hon-saldo-ant').value,
      data_vencimento: document.getElementById('f-hon-venc').value,
      servicos_extras: document.getElementById('f-hon-extras').value,
      desconto: document.getElementById('f-hon-desc').value,
      observacoes: document.getElementById('f-hon-obs').value.trim()
    });
    this.closeModal();
    this.showToast('Valores e canal PIX do honorário atualizados!', 'success');
    this.renderAll();
  },

  // ===========================================================================
  // COBRANÇA / RECIBO AVULSO (EMPRESAS PENDENTES, CARTEIRA OU NÃO CLIENTES)
  // ===========================================================================
  openModalHonorarioAvulso() {
    const db = window.zgestorDB;
    if (!db.canAccessModule('honorarios')) {
      this.showToast('Acesso restrito ao setor Financeiro e Administradores.', 'error');
      return;
    }
    const comp = this.state.competencia || '10/2026';
    const vencPadrao = db.calcularVencimentoHonorarioUtil(comp, 10);
    const empInicial = (db.data.empresas || [])[0] || null;
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[94vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Lançamento Manual & Avulso no Controle</span>
              <h3 class="text-base font-bold text-slate-900">Nova Cobrança / Recibo Avulso</h3>
              <p class="text-xs text-slate-500">Lance recibos pendentes/retroativos de empresas da carteira ou cobrança avulsa para não clientes</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitHonorarioAvulso(event, false)" class="space-y-4 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-800 mb-1.5">Tipo de Pagador *</label>
              <div class="grid grid-cols-2 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="f-av-vinculo" value="CARTEIRA" checked onchange="ZGestorApp.alternarVinculoHonorarioAvulso(this.value)" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 border-slate-200 text-center font-bold transition peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-950">
                    🏢 Empresa Cadastrada / Pendente
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-av-vinculo" value="AVULSO" onchange="ZGestorApp.alternarVinculoHonorarioAvulso(this.value)" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 border-slate-200 text-center font-bold transition peer-checked:border-amber-600 peer-checked:bg-amber-50 peer-checked:text-amber-950">
                    👤 Cliente Avulso / Não Cliente
                  </div>
                </label>
              </div>
            </div>

            <!-- Bloco 1: Empresa da Carteira -->
            <div id="box-hon-av-carteira" class="space-y-2">
              <label class="block font-bold text-slate-700">Empresa / Cliente (inclui Ativas, Onboarding e Pendentes) *</label>
              ${window.ZGestorViews.renderSeletorEmpresaBusca({
                uid: 'hon-avulso-emp',
                inputId: 'f-av-empresa-id',
                selectedId: empInicial ? empInicial.id : '',
                placeholder: 'Digite código de chamada, razão social ou CNPJ...',
                onChangeFn: 'aoSelecionarEmpresaHonorarioAvulso'
              })}
            </div>

            <!-- Bloco 2: Cliente Avulso / Não Cadastrado -->
            <div id="box-hon-av-externo" class="hidden space-y-3 p-3.5 rounded-xl bg-amber-50/60 border border-amber-200">
              <div>
                <label class="block font-bold text-slate-800 mb-1">Nome Completo / Razão Social do Pagador *</label>
                <input id="f-av-nome" type="text" placeholder="Ex: João da Silva ou Empresa XYZ Ltda" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-bold" />
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block font-bold text-slate-800 mb-1">CPF ou CNPJ (sai no recibo)</label>
                  <input id="f-av-doc" type="text" placeholder="000.000.000-00 ou 00.000.000/0001-00" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-mono" />
                </div>
                <div>
                  <label class="block font-bold text-slate-800 mb-1">Contato Interno (WhatsApp / E-mail)</label>
                  <input id="f-av-contato" type="text" placeholder="Visível só p/ operadores" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white" />
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Controlar na Competência *</label>
                <input id="f-av-comp-controle" type="text" required value="${escapeHtml(comp)}" placeholder="MM/AAAA (ex: 10/2026)" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold" />
                <span class="text-[10px] text-slate-400">Aba de mês onde este lançamento aparecerá</span>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Competência Impressa no Recibo *</label>
                <input id="f-av-comp-recibo" type="text" required value="${escapeHtml(comp)}" placeholder="Ex: 09/2026 se retroativo" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold text-indigo-900" />
                <span class="text-[10px] text-slate-400">Altere caso seja recibo pendente de mês anterior</span>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Descrição Impressa no Recibo *</label>
              <input
                id="f-av-descricao"
                type="text"
                list="lista-descricoes-recibo-avulso"
                required
                value="HONORÁRIO MENSAL"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold text-slate-900"
              />
              <datalist id="lista-descricoes-recibo-avulso">
                <option value="HONORÁRIO MENSAL"></option>
                <option value="HONORÁRIO CONTÁBIL PENDENTE"></option>
                <option value="ABERTURA DE EMPRESA"></option>
                <option value="ALTERAÇÃO CONTRATUAL"></option>
                <option value="BAIXA / ENCERRAMENTO DE EMPRESA"></option>
                <option value="DECLARAÇÃO DE IMPOSTO DE RENDA (IRPF)"></option>
                <option value="DECLARAÇÃO ITR / CCIR"></option>
                <option value="SERVIÇO CONTÁBIL / FISCAL AVULSO"></option>
              </datalist>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor a Cobrar (R$) *</label>
                <input id="f-av-valor" type="number" step="0.01" min="0.01" required value="${empInicial && empInicial.valor_honorario_padrao ? empInicial.valor_honorario_padrao : ''}" placeholder="0,00" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-extrabold text-slate-900" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Vencimento *</label>
                <input id="f-av-venc" type="date" required value="${vencPadrao}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Conta / Canal PIX</label>
                <select id="f-av-canal" class="w-full rounded-xl border border-slate-300 px-2.5 py-2 bg-white font-semibold">
                  <option value="PIX_PRINCIPAL" ${(empInicial?.canal_pagamento_padrao || 'PIX_PRINCIPAL') === 'PIX_PRINCIPAL' ? 'selected' : ''}>PIX Principal (Conta 1)</option>
                  <option value="PIX_SECUNDARIO" ${empInicial?.canal_pagamento_padrao === 'PIX_SECUNDARIO' ? 'selected' : ''}>PIX Secundário (Conta 2)</option>
                  <option value="PIX_AUTONOMO" ${empInicial?.canal_pagamento_padrao === 'PIX_AUTONOMO' ? 'selected' : ''}>PIX Autônomo (Conta 3)</option>
                  <option value="DINHEIRO" ${empInicial?.canal_pagamento_padrao === 'DINHEIRO' ? 'selected' : ''}>Dinheiro</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações no Recibo (Opcional)</label>
              <input id="f-av-obs" type="text" placeholder="Ex: Referente a abertura empresarial / honorário pendente..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow cursor-pointer">
                Salvar no Controle
              </button>
              <button type="button" onclick="ZGestorApp.submitHonorarioAvulso(null, true)" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow cursor-pointer">
                🖨️ Salvar e Imprimir Recibo PIX
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  alternarVinculoHonorarioAvulso(tipo) {
    const boxCart = document.getElementById('box-hon-av-carteira');
    const boxExt = document.getElementById('box-hon-av-externo');
    if (tipo === 'AVULSO') {
      if (boxCart) boxCart.classList.add('hidden');
      if (boxExt) boxExt.classList.remove('hidden');
      const desc = document.getElementById('f-av-descricao');
      if (desc && desc.value === 'HONORÁRIO MENSAL') desc.value = 'SERVIÇO CONTÁBIL / FISCAL AVULSO';
    } else {
      if (boxCart) boxCart.classList.remove('hidden');
      if (boxExt) boxExt.classList.add('hidden');
    }
  },

  aoSelecionarEmpresaHonorarioAvulso(empresaId) {
    const emp = window.zgestorDB.obterEmpresaSegura(empresaId);
    if (!emp) return;
    const valEl = document.getElementById('f-av-valor');
    const canalEl = document.getElementById('f-av-canal');
    const vencEl = document.getElementById('f-av-venc');
    const compCtrl = document.getElementById('f-av-comp-controle')?.value || this.state.competencia;
    if (valEl && Number(emp.valor_honorario_padrao) > 0) {
      valEl.value = emp.valor_honorario_padrao;
    }
    if (canalEl && emp.canal_pagamento_padrao) {
      canalEl.value = emp.canal_pagamento_padrao;
    }
    if (vencEl && emp.dia_vencimento_honorario) {
      vencEl.value = window.zgestorDB.calcularVencimentoHonorarioUtil(compCtrl, emp.dia_vencimento_honorario);
    }
  },

  submitHonorarioAvulso(e, imprimirImediato = false) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const vinculo = document.querySelector('input[name="f-av-vinculo"]:checked')?.value || 'CARTEIRA';
      const isAvulso = vinculo === 'AVULSO';
      const novo = window.zgestorDB.lancarHonorarioAvulso({
        cliente_avulso: isAvulso,
        empresa_id: isAvulso ? null : document.getElementById('f-av-empresa-id')?.value,
        nome_cliente: isAvulso ? document.getElementById('f-av-nome')?.value : '',
        documento_cliente: isAvulso ? document.getElementById('f-av-doc')?.value : '',
        contato_cliente: isAvulso ? document.getElementById('f-av-contato')?.value : '',
        competencia: document.getElementById('f-av-comp-controle')?.value,
        competencia_referencia: document.getElementById('f-av-comp-recibo')?.value,
        descricao_cobranca: document.getElementById('f-av-descricao')?.value,
        valor_mensal: document.getElementById('f-av-valor')?.value,
        data_vencimento: document.getElementById('f-av-venc')?.value,
        canal_pagamento: document.getElementById('f-av-canal')?.value,
        observacoes: document.getElementById('f-av-obs')?.value
      });
      this.state.competencia = novo.competencia;
      this.closeModal();
      this.showToast('Cobrança avulsa lançada com sucesso no controle!', 'success');
      this.renderAll();
      if (imprimirImediato && window.ZGestorReports) {
        window.ZGestorReports.imprimirReciboHonorarioPix(novo.id);
      }
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirHonorarioConfirmado(honorarioId) {
    if (!confirm('Deseja realmente excluir este lançamento de honorário?')) return;
    try {
      window.zgestorDB.excluirHonorarioLancamento(honorarioId);
      this.showToast('Lançamento removido.', 'info');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // 13º HONORÁRIO EM DUAS PARCELAS (1ª EM DEZEMBRO E 2ª EM JANEIRO)
  // ===========================================================================
  openModalHonorario13() {
    const db = window.zgestorDB;
    if (!db.canAccessModule('honorarios')) {
      this.showToast('Acesso restrito ao setor Financeiro e Administradores.', 'error');
      return;
    }
    const partesComp = String(this.state.competencia || '10/2026').split('/');
    const anoBase = parseInt(partesComp[1], 10) || 2026;
    const empresasComHon = (db.data.empresas || []).filter(e => e && (e.status === 'ATIVA' || e.status === 'EM_ONBOARDING'));

    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[94vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">Cobrança Anual em 2 Parcelas (Dezembro e Janeiro)</span>
              <h3 class="text-base font-bold text-slate-900">Gerar / Lançar 13º Honorário</h3>
              <p class="text-xs text-slate-500">1ª Parcela (50%) vence em <strong>Dezembro</strong> (Comp. 11) • 2ª Parcela (50%) vence em <strong>Janeiro</strong> (Comp. 12)</p>
              <p class="text-xs font-semibold text-indigo-700 mt-1">Cada parcela entra no honorário mensal da empresa, com o mesmo vencimento. Se o mensal ainda não existir, ele será criado.</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitHonorario13(event)" class="space-y-4 mt-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-rose-50/60 border border-rose-200">
              <div>
                <label class="block font-bold text-rose-950 mb-1">Ano Base do 13º *</label>
                <input id="f-13-ano" type="number" min="2024" max="2035" required value="${anoBase}" class="w-full rounded-xl border border-rose-300 px-3 py-2 bg-white font-extrabold text-rose-950" />
              </div>
              <div class="sm:col-span-2">
                <label class="block font-bold text-rose-950 mb-1">Parcelas a Lançar *</label>
                <select id="f-13-modo" onchange="ZGestorApp.aoMudarModoModal13(this.value)" class="w-full rounded-xl border border-rose-300 px-3 py-2 bg-white font-bold text-slate-900">
                  <option value="AMBAS">✅ Ambas: 1ª em Dezembro/${anoBase} (50%) + 2ª em Janeiro/${anoBase + 1} (50%)</option>
                  <option value="SOMENTE_1_DEZ">Somente 1ª Parcela — Vence em Dezembro/${anoBase} (Comp. 11/${anoBase})</option>
                  <option value="SOMENTE_2_JAN">Somente 2ª Parcela — Vence em Janeiro/${anoBase + 1} (Comp. 12/${anoBase})</option>
                  <option value="UNICA_DEZ">Parcela Única (100%) — Vence em Dezembro/${anoBase}</option>
                </select>
              </div>

              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor Total 13º (se 1 cliente)</label>
                <input id="f-13-valor-custom" type="number" step="0.01" min="0" placeholder="Automático (mensal)" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-semibold" />
              </div>
            </div>

            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="font-bold text-slate-800">Selecione as Empresas que terão 13º Honorário:</label>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button type="button" onclick="ZGestorApp.selecionarLoteEmpresasModal13('TODAS')" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer">Todas</button>
                  <button type="button" onclick="ZGestorApp.selecionarLoteEmpresasModal13('COM_HON')" class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold cursor-pointer">Todas c/ Valor</button>
                  <button type="button" onclick="ZGestorApp.selecionarLoteEmpresasModal13('COM_PRIMEIRA')" class="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 font-bold cursor-pointer">Somente c/ 1ª Parc.</button>
                  <button type="button" onclick="ZGestorApp.selecionarLoteEmpresasModal13('EXCETO_MEI')" class="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-bold cursor-pointer">Exceto MEI</button>
                  <button type="button" onclick="ZGestorApp.selecionarLoteEmpresasModal13('NENHUMA')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold cursor-pointer">Limpar</button>
                </div>
              </div>

              <input
                type="text"
                placeholder="Filtrar empresa na lista por código, razão social ou regime..."
                oninput="ZGestorApp.filtrarEmpresasModal13(this.value)"
                class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
              />

              <div id="lista-empresas-modal-13" class="max-h-60 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                ${empresasComHon.map(emp => {
                  let valM = Number(emp.valor_honorario_padrao || 0);
                  if (valM <= 0) {
                    const honRef = (db.data.honorarios || []).find(h =>
                      h.empresa_id === emp.id &&
                      (h.competencia === `11/${anoBase}` || h.competencia === `12/${anoBase}`) &&
                      !h.cliente_avulso && (!h.tipo_lancamento || h.tipo_lancamento === 'MENSAL') &&
                      Number(h.valor_mensal || 0) > 0
                    );
                    if (honRef) valM = Number(honRef.valor_mensal || 0);
                  }
                  const metade = (valM / 2).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                  const cod = String(emp.codigo_interno || '').replace(/^#+/, '').trim();
                  const textoFiltro = `${cod} ${emp.razao_social || ''} ${emp.nome_fantasia || ''} ${emp.cnpj || ''} ${emp.regime_tributario || ''}`.toLowerCase();
                  const sit13 = db.obterSituacaoDecimoTerceiroEmpresa ? db.obterSituacaoDecimoTerceiroEmpresa(emp.id, anoBase) : { temParcelaUnica: false, temParcela1: false, temParcela2: false };
                  const badgeSit13 = sit13.temParcelaUnica
                    ? '<span class="px-1.5 py-0.2 rounded bg-purple-100 text-purple-900 border border-purple-300 text-[9.5px] font-bold shrink-0">🔒 Única OK</span>'
                    : sit13.temParcela1 && sit13.temParcela2
                      ? '<span class="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 text-[9.5px] font-bold shrink-0">1ª e 2ª OK</span>'
                      : sit13.temParcela1
                        ? '<span class="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9.5px] font-bold shrink-0">1ª Parc. OK</span>'
                        : '<span class="px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[9.5px] font-semibold shrink-0">Sem 1ª Parc.</span>';
                  return `
                    <label data-busca="${escapeHtml(textoFiltro)}" data-regime="${escapeHtml(emp.regime_tributario || '')}" data-val="${valM}" data-tem1="${sit13.temParcela1 ? '1' : '0'}" data-unica="${sit13.temParcelaUnica ? '1' : '0'}" class="item-emp-13 flex items-center justify-between gap-2 px-3 py-2 hover:bg-white cursor-pointer">
                      <div class="flex items-center gap-2 min-w-0">
                        <input type="checkbox" name="chk-emp-13" value="${escapeHtml(emp.id)}" ${valM > 0 && !sit13.temParcelaUnica ? 'checked' : ''} class="w-4 h-4 rounded text-rose-600" />
                        <span class="truncate font-semibold text-slate-900">${cod ? `<strong class="font-mono text-indigo-700">${escapeHtml(cod)}</strong> — ` : ''}${escapeHtml(emp.razao_social || emp.nome_fantasia)}</span>
                        <span class="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px] shrink-0">${escapeHtml(emp.regime_tributario || '')}</span>
                        ${badgeSit13}
                      </div>
                      <div class="text-right shrink-0 font-mono text-[11px]">
                        <span class="font-bold text-slate-800">${valM.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                        <span class="text-rose-700 text-[10px] ml-1">(2x ${metade})</span>
                      </div>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <span class="text-[11px] text-slate-500">Parcelas já lançadas para o mesmo cliente/ano são ignoradas automaticamente (sem duplicar).</span>
              <div class="flex items-center gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold shadow cursor-pointer">
                  Gerar Cobranças de 13º
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  filtrarEmpresasModal13(termo) {
    const q = String(termo || '').toLowerCase().trim();
    const rows = document.querySelectorAll('.item-emp-13');
    rows.forEach(r => {
      const b = r.getAttribute('data-busca') || '';
      if (!q || b.includes(q)) r.classList.remove('hidden');
      else r.classList.add('hidden');
    });
  },

  selecionarLoteEmpresasModal13(modo) {
    const rows = document.querySelectorAll('.item-emp-13');
    const temVisiveisFiltradas = Array.from(rows).some(r => r.classList.contains('hidden'));
    rows.forEach(r => {
      if (temVisiveisFiltradas && r.classList.contains('hidden') && modo !== 'NENHUMA') return;
      const chk = r.querySelector('input[type="checkbox"]');
      if (!chk) return;
      const val = Number(r.getAttribute('data-val') || 0);
      const reg = r.getAttribute('data-regime') || '';
      const tem1 = r.getAttribute('data-tem1') === '1';
      const unica = r.getAttribute('data-unica') === '1';
      if (modo === 'NENHUMA') chk.checked = false;
      else if (modo === 'TODAS') chk.checked = !unica;
      else if (modo === 'COM_HON') chk.checked = val > 0 && !unica;
      else if (modo === 'COM_PRIMEIRA') chk.checked = tem1 && !unica;
      else if (modo === 'EXCETO_MEI') chk.checked = val > 0 && reg !== 'MEI' && !unica;
    });
  },

  aoMudarModoModal13(modo) {
    if (modo === 'SOMENTE_2_JAN') {
      this.selecionarLoteEmpresasModal13('COM_PRIMEIRA');
      this.showToast('Marcadas apenas empresas que tiveram 1ª parcela em Novembro (sem Parcela Única).', 'info');
    } else if (modo === 'UNICA_DEZ') {
      this.selecionarLoteEmpresasModal13('COM_HON');
    }
  },

  excluirSomenteDecimoTerceiro(honorarioId) {
    if (!confirm('Deseja excluir SOMENTE o valor do 13º deste lançamento? O honorário mensal será mantido.')) return;
    try {
      const ok = window.zgestorDB.excluirParcelaDecimoHonorario(honorarioId);
      if (ok) {
        this.showToast('Valor do 13º removido mantendo o honorário mensal.', 'success');
        this.renderAll();
      }
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  submitHonorario13(e) {
    e.preventDefault();
    try {
      const ano = parseInt(document.getElementById('f-13-ano')?.value, 10) || 2026;
      const modoParcelas = document.getElementById('f-13-modo')?.value || 'AMBAS';
      const valCustom = document.getElementById('f-13-valor-custom')?.value || null;
      const selecionadas = Array.from(document.querySelectorAll('input[name="chk-emp-13"]:checked')).map(el => el.value);

      if (selecionadas.length === 0) {
        this.showToast('Selecione ao menos uma empresa para gerar o 13º Honorário.', 'error');
        return;
      }

      const res = window.zgestorDB.gerarHonorariosDecimoTerceiro({
        ano,
        empresaIds: selecionadas,
        modoParcelas,
        valorTotalCustom: valCustom
      });

      if (res.criadas1 === 0 && res.criadas2 === 0) {
        this.showToast(
          `Nenhuma parcela gerada (${res.ignoradas} ignorada(s)): verifique se já foi lançado 13º em ${ano} ou se o valor mensal está R$ 0,00.`,
          'warning'
        );
        return;
      }

      this.closeModal();
      if (modoParcelas === 'SOMENTE_2_JAN') {
        this.state.competencia = res.compParcela2;
      } else {
        this.state.competencia = res.compParcela1;
      }
      this.showToast(
        `13º Honorário (${ano}): ${res.criadas1} 1ª parcela(s) p/ Dezembro (${res.compParcela1}) e ${res.criadas2} 2ª parcela(s) p/ Janeiro (${res.compParcela2}) geradas!`,
        'success'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // USUÁRIOS, SEGURANÇA E MODELOS RECORRENTES (COM SELEÇÃO DE REGIME TRIBUTÁRIO)
  // ===========================================================================
  // =========================================================================
  // SISTEMA DE CONVITES, ATIVAÇÃO E EDIÇÃO DE PERMISSÕES GRANULARES
  // =========================================================================
  openModalUsuario() {
    this.openModalNovoConvite('COLABORADOR');
  },

  openModalNovoConvite(tipoInicial = 'COLABORADOR') {
    const db = window.zgestorDB;
    if (!db.isAdmin()) {
      this.showToast('Apenas Administradores podem gerar convites de acesso.', 'error');
      return;
    }
    const modal = document.getElementById('modal-root');
    const empresas = db.data.empresas.filter(e => !e.cadastro_excluido);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Segurança & Controle de Acesso</div>
              <h3 class="text-base font-bold text-slate-900">Novo Convite de Acesso</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-lg font-bold">✕</button>
          </div>

          <!-- Seletor de Tipo de Convite (Colaborador vs Cliente) -->
          <div class="grid grid-cols-2 gap-2 mt-4 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onclick="document.getElementById('sec-conv-colab').classList.remove('hidden'); document.getElementById('sec-conv-cliente').classList.add('hidden'); this.className='py-2 rounded-lg font-bold text-xs bg-white text-indigo-700 shadow-xs'; document.getElementById('btn-tab-cli').className='py-2 rounded-lg font-semibold text-xs text-slate-600 hover:text-slate-900';"
              class="${tipoInicial === 'COLABORADOR' ? 'py-2 rounded-lg font-bold text-xs bg-white text-indigo-700 shadow-xs' : 'py-2 rounded-lg font-semibold text-xs text-slate-600 hover:text-slate-900'}">
              👥 Colaborador da Equipe
            </button>
            <button
              id="btn-tab-cli"
              type="button"
              onclick="document.getElementById('sec-conv-colab').classList.add('hidden'); document.getElementById('sec-conv-cliente').classList.remove('hidden'); this.className='py-2 rounded-lg font-bold text-xs bg-white text-emerald-700 shadow-xs'; this.previousElementSibling.className='py-2 rounded-lg font-semibold text-xs text-slate-600 hover:text-slate-900';"
              class="${tipoInicial === 'CLIENTE' ? 'py-2 rounded-lg font-bold text-xs bg-white text-emerald-700 shadow-xs' : 'py-2 rounded-lg font-semibold text-xs text-slate-600 hover:text-slate-900'}">
              🏢 Cliente (Portal do Cliente)
            </button>
          </div>

          <!-- FORMULÁRIO 1: CONVITE PARA COLABORADOR -->
          <form id="sec-conv-colab" onsubmit="ZGestorApp.submitNovoConvite(event, 'COLABORADOR')" class="space-y-4 mt-4 text-xs ${tipoInicial === 'COLABORADOR' ? '' : 'hidden'}">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Nome Completo do Colaborador *</label>
              <input id="f-colab-nome" type="text" required placeholder="Ex: Rodrigo Mendonça (Analista Fiscal)" class="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">E-mail Profissional para Envio do Convite *</label>
              <input id="f-colab-email" type="email" required placeholder="rodrigo@zgestor.com.br" class="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Cargo *</label>
                <select id="f-colab-cargo" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white">
                  <option value="COLABORADOR">Colaborador / Analista</option>
                  <option value="SUPERVISOR">Supervisor de Setor</option>
                  <option value="ADMIN">Administrador / Sócio</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Departamento Principal *</label>
                <select id="f-colab-dept" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white">
                  <option value="FISCAL">Fiscal</option>
                  <option value="CONTABIL">Contábil</option>
                  <option value="PESSOAL">Pessoal (DP)</option>
                  <option value="FINANCEIRO">Financeiro</option>
                  <option value="SOCIETARIO">Societário</option>
                  <option value="TODOS">Todos os Setores</option>
                </select>
              </div>
            </div>

            <!-- Grade de Permissões Granulares -->
            <div class="pt-2">
              <label class="block font-bold text-slate-800 mb-1.5">Permissões de Acesso por Módulo:</label>
              <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-dashboard" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Visão Geral (Dashboard)</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-tarefas" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Tarefas & Fechamentos</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-parcelamentos" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Parcelamentos</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-cnds" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Controle de CNDs</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-empresas" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Minhas Empresas</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-central" checked class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Central do Cliente</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-onboarding" class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span>Onboarding Clientes</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input type="checkbox" id="perm-colab-honorarios" class="rounded text-indigo-600 focus:ring-indigo-500" />
                  <span class="text-indigo-900 font-bold">Honorários</span>
                </label>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 shadow-sm flex items-center gap-1.5">
                <i data-lucide="send" class="w-3.5 h-3.5"></i> Gerar Convite p/ Colaborador
              </button>
            </div>
          </form>

          <!-- FORMULÁRIO 2: CONVITE PARA CLIENTE (PORTAL COM RLS BLINDADO) -->
          <form id="sec-conv-cliente" onsubmit="ZGestorApp.submitNovoConvite(event, 'CLIENTE')" class="space-y-4 mt-4 text-xs ${tipoInicial === 'CLIENTE' ? '' : 'hidden'}">
            <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900">
              <div class="font-bold flex items-center gap-1.5">
                <i data-lucide="shield-check" class="w-4 h-4 text-emerald-600"></i>
                Isolamento Total de Dados (Row-Level Security)
              </div>
              <p class="text-[11px] text-emerald-800 mt-1">
                O cliente terá acesso <strong>exclusivamente</strong> às informações, guias, certidões e balancetes da empresa selecionada abaixo.
              </p>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Empresa Cliente Vinculada *</label>
              ${window.ZGestorViews.renderSeletorEmpresaBusca({
                uid: 'modal-conv-cli-emp',
                inputId: 'f-cli-empresa',
                selectedId: empresas[0] ? empresas[0].id : '',
                placeholder: 'Digite código, razão social ou CNPJ...'
              })}
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Nome do Contato / Sócio Responsável *</label>
              <input id="f-cli-nome" type="text" required placeholder="Ex: Henrique Moreira (Diretor Executivo)" class="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-emerald-500 focus:outline-none" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">E-mail de Acesso do Cliente *</label>
              <input id="f-cli-email" type="email" required placeholder="contato@empresa.com.br" class="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-emerald-500 focus:outline-none" />
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-sm flex items-center gap-1.5">
                <i data-lucide="shield-check" class="w-3.5 h-3.5"></i> Gerar Acesso Seguro do Cliente
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  async submitNovoConvite(e, tipo) {
    e.preventDefault();
    try {
      const db = window.zgestorDB;
      let dados;
      if (tipo === 'CLIENTE') {
        const empId = document.getElementById('f-cli-empresa').value;
        if (!empId) throw new Error('Selecione uma empresa para o cliente.');
        dados = {
          tipo: 'CLIENTE',
          empresa_id: empId,
          nome: document.getElementById('f-cli-nome').value.trim(),
          email: document.getElementById('f-cli-email').value.trim()
        };
      } else {
        dados = {
          tipo: 'COLABORADOR',
          nome: document.getElementById('f-colab-nome').value.trim(),
          email: document.getElementById('f-colab-email').value.trim(),
          cargo: document.getElementById('f-colab-cargo').value,
          departamento: document.getElementById('f-colab-dept').value,
          permissoes: {
            dashboard: document.getElementById('perm-colab-dashboard').checked,
            tarefas: document.getElementById('perm-colab-tarefas').checked,
            parcelamentos: document.getElementById('perm-colab-parcelamentos').checked,
            cnds: document.getElementById('perm-colab-cnds').checked,
            empresas: document.getElementById('perm-colab-empresas').checked,
            central_cliente: document.getElementById('perm-colab-central').checked,
            onboarding: document.getElementById('perm-colab-onboarding').checked,
            honorarios: document.getElementById('perm-colab-honorarios').checked,
            seguranca: false
          }
        };
      }

      const convite = db.gerarConvite(dados);
      if (db._salvarConviteNuvemImediato) {
        await db._salvarConviteNuvemImediato(convite);
      }
      this.state.subTabSeguranca = 'convites';
      this.renderAll();
      this.copiarLinkConvite(convite.token);
      this.abrirModalCompartilharConvite(convite, convite.token);
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  copiarLinkConvite(token) {
    if (!token || token === 'undefined') {
      this.showToast('Use o botão Copiar Link da linha do convite para gerar um link válido.', 'warning');
      return;
    }
    const link = window.location.origin + window.location.pathname + '?convite=' + encodeURIComponent(token);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).catch(() => {});
    }
    this.showToast('Link de ativação copiado para a área de transferência!', 'success');
  },

  async copiarLinkConvitePorId(conviteId) {
    try {
      const db = window.zgestorDB;
      const res = await db.obterOuRegerarTokenConvite(conviteId);
      this.copiarLinkConvite(res.token);
      this.abrirModalCompartilharConvite(res.convite, res.token);
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message || 'Erro ao copiar link do convite.', 'error');
    }
  },

  abrirModalCompartilharConvite(convite, rawToken) {
    const modal = document.getElementById('modal-root');
    if (!modal || !convite || !rawToken) return;
    const link = window.location.origin + window.location.pathname + '?convite=' + encodeURIComponent(rawToken);
    const msgWhats = `Olá, ${convite.nome}! Seu convite de acesso ao sistema ZGestor da Zioto Contabilidade está pronto.\n\nAcesse o link abaixo para cadastrar sua senha:\n${link}`;
    const urlWhats = `https://wa.me/?text=${encodeURIComponent(msgWhats)}`;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">✓ Sincronizado na Nuvem</span>
              <h3 class="text-base font-bold text-slate-900 mt-1">Link de Ativação Pronto para Envio</h3>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div><span class="text-slate-500">Colaborador / Destinatário:</span> <strong class="text-slate-900">${escapeHtml(convite.nome)}</strong></div>
            <div><span class="text-slate-500">E-mail de Login:</span> <strong class="font-mono text-indigo-800">${escapeHtml(convite.email)}</strong></div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Link Exclusivo de Cadastro de Senha:</label>
            <div class="flex gap-2">
              <input
                id="f-link-convite-gerado"
                type="text"
                readonly
                onclick="this.select()"
                value="${escapeHtml(link)}"
                class="flex-1 rounded-xl border border-indigo-300 bg-indigo-50/40 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800"
              />
              <button
                type="button"
                onclick="const el = document.getElementById('f-link-convite-gerado'); if(el){ el.select(); } ZGestorApp.copiarLinkConvite('${escapeHtml(rawToken)}');"
                class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold whitespace-nowrap cursor-pointer">
                📋 Copiar Link
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
            <a
              href="${escapeHtml(urlWhats)}"
              target="_blank"
              rel="noopener noreferrer"
              class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 shadow-sm">
              💬 Enviar Link no WhatsApp
            </a>
            <button
              type="button"
              onclick="ZGestorApp.closeModal()"
              class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer">
              Concluir
            </button>
          </div>
        </div>
      </div>
    `;
  },

  abrirAtivacaoConvitePorId(conviteId) {
    this.abrirTelaAtivacaoConta(conviteId);
  },

  async excluirConviteHistorico(conviteId) {
    try {
      await window.zgestorDB.excluirConvite(conviteId);
      this.showToast('Convite removido do histórico!', 'info');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message || 'Erro ao remover convite.', 'error');
    }
  },

  async processarLinkConviteURL(token) {
    if (!token) return;
    const db = window.zgestorDB;
    const modal = document.getElementById('modal-root');

    // Se ainda não consta na memória local (ex: colaborador abrindo em outro computador/celular), busca na nuvem primeiro!
    let conv = db.buscarConvitePorToken ? db.buscarConvitePorToken(token) : null;
    if (!conv && db.supabaseConnected && db.sincronizarConvitesDaNuvem) {
      if (modal) {
        modal.innerHTML = `
          <div class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div class="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center space-y-2">
              <div class="text-sm font-bold text-slate-900">Validando convite de acesso...</div>
              <p class="text-xs text-slate-500">Sincronizando dados seguros com a nuvem Zioto Contabilidade.</p>
            </div>
          </div>
        `;
      }
      await db.sincronizarConvitesDaNuvem();
    }
    await this.abrirTelaAtivacaoConta(token);
  },

  async abrirTelaAtivacaoConta(token) {
    const db = window.zgestorDB;
    let conv = db.buscarConvitePorToken ? db.buscarConvitePorToken(token) : (db.data.convites || []).find(c => c.token === token);
    if (!conv && token && token !== 'undefined' && db.supabaseConnected && db.sincronizarConvitesDaNuvem) {
      await db.sincronizarConvitesDaNuvem();
      conv = db.buscarConvitePorToken ? db.buscarConvitePorToken(token) : null;
    }
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    if (!conv) {
      modal.innerHTML = `
        <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center">
            <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3 border border-rose-200">
              <i data-lucide="alert-triangle" class="w-6 h-6"></i>
            </div>
            <h3 class="text-base font-bold text-slate-900 mb-1">Convite Não Encontrado</h3>
            <p class="text-xs text-slate-500 mb-5 leading-relaxed">
              O link de convite utilizado é inválido ou expirou. Solicite um novo link à Administração do escritório.
            </p>
            <button onclick="ZGestorApp.closeModal(); ZGestorApp.logout();" class="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition shadow-sm">
              Ir para Tela de Login
            </button>
          </div>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
      return;
    }

    if (conv.expira_em) {
      const expTime = new Date(conv.expira_em).getTime();
      if (!isNaN(expTime) && expTime < Date.now()) {
        modal.innerHTML = `
          <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center">
              <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3 border border-rose-200">
                <i data-lucide="alert-triangle" class="w-6 h-6"></i>
              </div>
              <h3 class="text-base font-bold text-slate-900 mb-1">Convite Expirado</h3>
              <p class="text-xs text-slate-500 mb-5 leading-relaxed">
                Este link de convite expirou. Solicite um novo link à Administração do escritório.
              </p>
              <button onclick="ZGestorApp.closeModal(); ZGestorApp.logout();" class="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition shadow-sm">
                Ir para Tela de Login
              </button>
            </div>
          </div>
        `;
        if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
        return;
      }
    }

    if (conv.status !== 'PENDENTE') {
      modal.innerHTML = `
        <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center">
            <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3 border border-amber-200">
              <i data-lucide="info" class="w-6 h-6"></i>
            </div>
            <h3 class="text-base font-bold text-slate-900 mb-1">Convite Já ${conv.status === 'ACEITO' ? 'Ativado' : 'Revogado'}</h3>
            <p class="text-xs text-slate-500 mb-5 leading-relaxed">
              ${conv.status === 'ACEITO'
                ? 'Este convite já foi utilizado e a senha já está cadastrada. Entre com seu e-mail e senha no sistema.'
                : 'Este convite de acesso foi cancelado pela Administração do escritório.'}
            </p>
            <button onclick="ZGestorApp.closeModal(); ZGestorApp.logout();" class="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition shadow-sm">
              Ir para Tela de Login
            </button>
          </div>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
      return;
    }

    const emp = conv.empresa_id ? db.data.empresas.find(e => e.id === conv.empresa_id) : null;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Ativação de Acesso & Nova Senha
              </div>
              <h3 class="text-base font-bold text-slate-900">Cadastre sua Senha no ZGestor</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-lg font-bold">✕</button>
          </div>

          <div class="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs text-slate-700">
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Destinatário:</span>
              <span class="font-bold text-slate-900">${conv.nome}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">E-mail de Login:</span>
              <span class="font-mono font-semibold text-slate-800">${conv.email}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Tipo de Acesso:</span>
              <span class="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200 text-[11px]">
                ${conv.tipo === 'CLIENTE' ? `Cliente: ${emp ? emp.nome_fantasia : 'Portal'}` : `Colaborador: ${conv.departamento}`}
              </span>
            </div>
          </div>

          <form onsubmit="ZGestorApp.submitAtivarConvite(event, '${encodeURIComponent(token)}')" class="space-y-3.5 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Confirmar Nome de Exibição *</label>
              <input id="f-ativ-nome" type="text" value="${conv.nome}" required class="w-full rounded-xl border border-slate-300 px-3 py-2 font-medium focus:border-indigo-600 focus:outline-none" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Crie sua Nova Senha *</label>
              <div class="relative">
                <input id="f-ativ-senha" type="password" required minlength="6" placeholder="Mínimo 6 caracteres" class="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 font-mono text-xs focus:border-indigo-600 focus:outline-none" />
                <button type="button" onclick="ZGestorApp.toggleVerInput('f-ativ-senha', 'icon-ativ-1')" class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600">
                  <i id="icon-ativ-1" data-lucide="eye" class="w-4 h-4"></i>
                </button>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Confirme a Nova Senha *</label>
              <div class="relative">
                <input id="f-ativ-senha2" type="password" required minlength="6" placeholder="Digite a mesma senha novamente" class="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 font-mono text-xs focus:border-indigo-600 focus:outline-none" />
                <button type="button" onclick="ZGestorApp.toggleVerInput('f-ativ-senha2', 'icon-ativ-2')" class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600">
                  <i id="icon-ativ-2" data-lucide="eye" class="w-4 h-4"></i>
                </button>
              </div>
              <span class="text-[10px] text-slate-400 mt-1 block">A senha deve ter no mínimo 6 caracteres.</span>
            </div>

            <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-md flex items-center gap-1.5">
                <i data-lucide="check" class="w-3.5 h-3.5"></i> Cadastrar Senha & Entrar
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  simularAtivacaoConvite(token) {
    this.abrirTelaAtivacaoConta(token);
  },

  abrirPromptAtivacao() {
    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Ativação de Cadastro</div>
              <h3 class="text-base font-bold text-slate-900">Inserir Código / Token do Convite</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-lg font-bold">✕</button>
          </div>
          <form onsubmit="event.preventDefault(); const t = document.getElementById('f-token-manual').value.trim(); if(t){ ZGestorApp.abrirTelaAtivacaoConta(t); }" class="space-y-4 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Cole o Token ou Código do Convite *</label>
              <input id="f-token-manual" type="text" required placeholder="Ex: tk_colab_..." class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-600 focus:outline-none" />
              <span class="text-[10px] text-slate-400 mt-1 block">Você também pode clicar diretamente no link completo de ativação que recebeu.</span>
            </div>
            <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 shadow-sm">Continuar Ativação</button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  toggleVerInput(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (icon) icon.setAttribute('data-lucide', 'eye-off');
    } else {
      input.type = 'password';
      if (icon) icon.setAttribute('data-lucide', 'eye');
    }
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  async submitAtivarConvite(e, token) {
    e.preventDefault();
    try {
      const db = window.zgestorDB;
      const nome = document.getElementById('f-ativ-nome').value.trim();
      const senha = document.getElementById('f-ativ-senha').value;
      const senha2 = document.getElementById('f-ativ-senha2').value;

      if (!nome) {
        throw new Error('Informe seu nome completo para ativação.');
      }
      if (!senha || senha.length < 6) {
        throw new Error('A senha deve conter no mínimo 6 caracteres.');
      }
      if (senha !== senha2) {
        throw new Error('As senhas digitadas não coincidem. Digite novamente.');
      }

      const adminEstavaLogado = Boolean(db.isAdmin && db.isAdmin());
      const cleanToken = decodeURIComponent(token);
      const novoUsr = db.aceitarConvite(cleanToken, { nome, senha });
      const convObj = (db.data.convites || []).find(
        c => c.id === novoUsr.convite_id || (c.email && c.email.toLowerCase() === novoUsr.email.toLowerCase())
      );
      if (db.persistirAtivacaoConviteNaNuvem && convObj) {
        await db.persistirAtivacaoConviteNaNuvem(novoUsr, convObj);
      }
      this.closeModal();

      // Limpa os parâmetros de convite da URL mantendo o histórico limpo
      if (window.history && window.history.replaceState) {
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }

      // Se foi o próprio Admin cadastrando a senha na tela de Equipe & Acessos, mantém o Admin logado!
      // Se foi o Colaborador/Cliente abrindo o link em seu navegador, faz login automático na nova conta!
      if (adminEstavaLogado) {
        this.showToast(`Conta de "${novoUsr.nome}" ativada e sincronizada com sucesso!`, 'success');
      } else {
        db.login(novoUsr.email, senha);
        this.state.activeSystem = novoUsr.cargo === 'CLIENTE' ? 'zgestor' : 'hub';
        this.state.currentTab = novoUsr.cargo === 'CLIENTE' ? 'central_cliente' : 'dashboard';
        this.showToast(`Conta ativada com sucesso! Bem-vindo(a) ao ZGestor, ${novoUsr.nome}!`, 'success');
      }
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalEditarPermissoes(userId) {
    const db = window.zgestorDB;
    if (!db.isAdmin()) {
      this.showToast('Apenas Administradores podem editar permissões.', 'error');
      return;
    }
    const prof = (db.data.profiles || []).find(p => p.id === userId);
    if (!prof) return;

    const modal = document.getElementById('modal-root');
    const empresas = db.data.empresas.filter(e => !e.cadastro_excluido);
    const isCliente = prof.cargo === 'CLIENTE';
    const perms = prof.permissoes || {};

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Governança & RLS</div>
              <h3 class="text-base font-bold text-slate-900">Editar Permissões: ${prof.nome}</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-lg font-bold">✕</button>
          </div>

          <form onsubmit="ZGestorApp.submitEditarPermissoes(event, '${prof.id}')" class="space-y-4 mt-4 text-xs">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Cargo / Função *</label>
                <select id="f-edit-cargo" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white">
                  <option value="COLABORADOR" ${prof.cargo === 'COLABORADOR' ? 'selected' : ''}>Colaborador</option>
                  <option value="SUPERVISOR" ${prof.cargo === 'SUPERVISOR' ? 'selected' : ''}>Supervisor</option>
                  <option value="ADMIN" ${prof.cargo === 'ADMIN' ? 'selected' : ''}>Administrador (Total)</option>
                  ${isCliente ? `<option value="CLIENTE" selected>Cliente do Portal</option>` : ''}
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Setor / Departamento *</label>
                <select id="f-edit-dept" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white">
                  <option value="FISCAL" ${prof.departamento === 'FISCAL' ? 'selected' : ''}>Fiscal</option>
                  <option value="CONTABIL" ${prof.departamento === 'CONTABIL' ? 'selected' : ''}>Contábil</option>
                  <option value="PESSOAL" ${prof.departamento === 'PESSOAL' ? 'selected' : ''}>Pessoal (DP)</option>
                  <option value="FINANCEIRO" ${prof.departamento === 'FINANCEIRO' ? 'selected' : ''}>Financeiro</option>
                  <option value="SOCIETARIO" ${prof.departamento === 'SOCIETARIO' ? 'selected' : ''}>Societário</option>
                  <option value="TODOS" ${prof.departamento === 'TODOS' ? 'selected' : ''}>Todos os Setores</option>
                  ${isCliente ? `<option value="CLIENTE" selected>Cliente do Portal</option>` : ''}
                </select>
              </div>
            </div>

            ${isCliente ? `
              <div>
                <label class="block font-bold text-slate-700 mb-1">Empresa Vinculada (Isolamento RLS) *</label>
                ${window.ZGestorViews.renderSeletorEmpresaBusca({
                  uid: 'modal-edit-usr-emp',
                  inputId: 'f-edit-empresa',
                  selectedId: prof.empresa_id || '',
                  placeholder: 'Digite código, razão social ou CNPJ...'
                })}
              </div>
            ` : `
              <div>
                <label class="block font-bold text-slate-800 mb-1.5">Módulos Liberados no Sistema:</label>
                <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-dashboard" ${perms.dashboard !== false ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Visão Geral (Dashboard)</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-tarefas" ${perms.tarefas !== false ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Tarefas & Fechamentos</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-parcelamentos" ${perms.parcelamentos ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Parcelamentos</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-cnds" ${perms.cnds !== false ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Controle de CNDs</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-empresas" ${perms.empresas ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Minhas Empresas</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-central" ${perms.central_cliente !== false ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Central do Cliente</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-onboarding" ${perms.onboarding ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span>Onboarding Clientes</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input type="checkbox" id="p-honorarios" ${perms.honorarios ? 'checked' : ''} class="rounded text-indigo-600" />
                    <span class="text-indigo-900 font-bold">Honorários</span>
                  </label>
                </div>
              </div>
            `}

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 shadow-sm">Salvar Alterações</button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  submitEditarPermissoes(e, userId) {
    e.preventDefault();
    try {
      const db = window.zgestorDB;
      const prof = (db.data.profiles || []).find(p => p.id === userId);
      const isCliente = prof && prof.cargo === 'CLIENTE';

      const cargo = document.getElementById('f-edit-cargo').value;
      const dept = document.getElementById('f-edit-dept').value;
      let empId = undefined;
      let perms = undefined;

      if (isCliente) {
        empId = document.getElementById('f-edit-empresa').value;
      } else {
        perms = {
          dashboard: document.getElementById('p-dashboard').checked,
          tarefas: document.getElementById('p-tarefas').checked,
          parcelamentos: document.getElementById('p-parcelamentos').checked,
          cnds: document.getElementById('p-cnds').checked,
          empresas: document.getElementById('p-empresas').checked,
          central_cliente: document.getElementById('p-central').checked,
          onboarding: document.getElementById('p-onboarding').checked,
          honorarios: document.getElementById('p-honorarios').checked,
          seguranca: cargo === 'ADMIN'
        };
      }

      db.atualizarPermissoesUsuario(userId, perms, cargo, dept, empId);
      this.closeModal();
      this.showToast('Permissões e perfil atualizados com sucesso!', 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  toggleStatusUsuario(userId) {
    try {
      const db = window.zgestorDB;
      const prof = db.toggleStatusUsuario(userId);
      this.showToast(`Usuário ${prof.nome} foi ${prof.ativo ? 'ativado' : 'desativado'}.`, 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  revogarConvite(conviteId) {
    try {
      const db = window.zgestorDB;
      db.revogarConvite(conviteId);
      this.showToast('Convite revogado com sucesso.', 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  async salvarConfigSupabase() {
    const url = document.getElementById('cfg-supa-url')?.value || '';
    const key = document.getElementById('cfg-supa-key')?.value || '';
    const ok = window.zgestorDB.saveSupabaseConfig(url, key, true);
    if (ok) {
      const sync = await window.zgestorDB.syncFromSupabase();
      this.showToast(sync.message, sync.ok ? 'success' : 'info');
    } else {
      this.showToast('Modo local ativo.', 'info');
    }
    this.renderAll();
  },

  async enviarTudoParaNuvem() {
    const db = window.zgestorDB;
    if (!db.supabaseConnected) {
      this.showToast('Configure e conecte o Supabase antes de enviar os dados.', 'warning');
      return;
    }
    this.showToast('Enviando todos os dados para a nuvem Supabase...', 'info');
    const res = await db.pushToSupabase();
    this.showToast(res.message, res.ok ? 'success' : 'error');
    this.renderAll();
  },

  async baixarTudoDaNuvem() {
    const db = window.zgestorDB;
    if (!db.supabaseConnected) {
      this.showToast('Configure e conecte o Supabase antes de baixar os dados.', 'warning');
      return;
    }
    this.showToast('Sincronizando dados da nuvem Supabase...', 'info');
    const res = await db.syncFromSupabase();
    this.showToast(res.message, res.ok ? 'success' : 'error');
    this.renderAll();
  },

  importarBackupJSON(e) {
    const file = e?.target?.files?.[0];
    if (!file) return;
    if (!window.zgestorDB.isAdmin()) {
      this.showToast('Apenas o Administrador Geral pode restaurar backups.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        const qtdEmp = Array.isArray(parsed.empresas) ? parsed.empresas.length : 0;
        if (!confirm(`Confirmar restauração do backup "${file.name}" (${qtdEmp} empresas)? Os dados atuais deste navegador serão substituídos pelos dados do arquivo.`)) {
          e.target.value = '';
          return;
        }
        const res = window.zgestorDB.restaurarBackupJSON(parsed);
        this.showToast(`Backup restaurado! ${res.empresas} empresas, ${res.tarefas} tarefas e ${res.cnds} CNDs carregadas.`, 'success');
        this.renderAll();
      } catch (err) {
        this.showToast('Erro ao restaurar backup: ' + err.message, 'error');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  },

  async abrirModalBackupsAutomaticos() {
    const db = window.zgestorDB;
    if (!db.isAdmin()) {
      this.showToast('Apenas Administradores podem consultar os pontos de restauração.', 'error');
      return;
    }
    const lista = await db.listarPontosRestauracaoAutomaticos();
    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-5 text-xs space-y-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">🛡️ Pontos de Restauração Automáticos (Cofre Local)</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">O sistema grava snapshots automáticos periódicos neste computador contra imprevistos.</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>
          ${lista.length === 0 ? `
            <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-center">
              Nenhum ponto automático gravado ainda neste navegador. Clique abaixo para criar um ponto agora.
            </div>
          ` : `
            <div class="space-y-2">
              ${lista.map(it => {
                const dtFmt = it.criado_em ? new Date(it.criado_em).toLocaleString('pt-BR') : it.id;
                const r = it.resumo || {};
                return `
                  <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div class="font-bold text-slate-900">${escapeHtml(dtFmt)} — <span class="text-teal-700">${escapeHtml(it.motivo || 'Snapshot')}</span></div>
                      <div class="text-[11px] text-slate-600 mt-0.5">
                        ${r.empresas || 0} empresas • ${r.tarefas || 0} tarefas • ${r.guias || 0} guias • ${r.cnds || 0} CNDs • ${r.honorarios || 0} honorários
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button type="button" onclick="ZGestorApp.baixarPontoAutomaticoJSON('${escapeHtml(it.id)}')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold cursor-pointer">
                        ⬇ Baixar .JSON
                      </button>
                      <button type="button" onclick="ZGestorApp.restaurarPontoAutomatico('${escapeHtml(it.id)}')" class="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer">
                        Restaurar
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
          <div class="flex items-center justify-between pt-3 border-t border-slate-200">
            <button type="button" onclick="window.zgestorDB.salvarPontoRestauracaoAutomatico('Ponto Manual de Segurança').then(()=>{ZGestorApp.showToast('Ponto de segurança gravado!','success');ZGestorApp.abrirModalBackupsAutomaticos();})" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
              + Gravar Ponto Agora
            </button>
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">
              Fechar
            </button>
          </div>
        </div>
      </div>
    `;
  },

  async baixarPontoAutomaticoJSON(snapId) {
    const snap = await window.zgestorDB.obterPontoRestauracaoAutomatico(snapId);
    if (!snap || !snap.dados_json) {
      this.showToast('Ponto de restauração não encontrado.', 'error');
      return;
    }
    const blob = new Blob([snap.dados_json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zgestor_ponto_${snapId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async restaurarPontoAutomatico(snapId) {
    const snap = await window.zgestorDB.obterPontoRestauracaoAutomatico(snapId);
    if (!snap || !snap.dados) {
      this.showToast('Ponto de restauração não encontrado.', 'error');
      return;
    }
    if (!confirm(`Confirmar restauração do ponto de ${new Date(snap.criado_em).toLocaleString('pt-BR')} (${(snap.dados.empresas || []).length} empresas)?`)) {
      return;
    }
    const res = window.zgestorDB.restaurarBackupJSON(snap.dados);
    this.closeModal();
    this.showToast(`Ponto restaurado com sucesso (${res.empresas} empresas, ${res.tarefas} tarefas, ${res.cnds} CNDs)!`, 'success');
    this.renderAll();
  },

  baixarModeloPlanilhaEmpresas() {
    const colunas = [
      'codigo_interno', 'razao_social', 'nome_fantasia', 'cnpj', 'inscricao_estadual',
      'regime_tributario', 'possui_folha', 'responsavel_legal', 'email', 'telefone',
      'valor_honorario_padrao', 'dia_vencimento_honorario', 'cidade', 'uf', 'status'
    ];
    const exemplo = {
      codigo_interno: '062',
      razao_social: 'EMPRESA EXEMPLO LTDA',
      nome_fantasia: 'EMPRESA EXEMPLO',
      cnpj: '12.345.678/0001-90',
      inscricao_estadual: '0012345670089',
      regime_tributario: 'Simples Nacional',
      possui_folha: 'SIM',
      responsavel_legal: 'João da Silva',
      email: 'contato@empresaexemplo.com.br',
      telefone: '(31) 99999-9999',
      valor_honorario_padrao: '1200.00',
      dia_vencimento_honorario: '10',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      status: 'ATIVA'
    };

    if (window.XLSX) {
      const ws = window.XLSX.utils.json_to_sheet([exemplo], { header: colunas });
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Empresas');
      window.XLSX.writeFile(wb, 'modelo_importacao_empresas_zgestor.xlsx');
      this.showToast('Planilha modelo (.xlsx) baixada com sucesso!', 'success');
      return;
    }

    const csv = [colunas.join(';'), colunas.map(c => exemplo[c]).join(';')].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_importacao_empresas_zgestor.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Modelo (.csv) baixado!', 'info');
  },

  lerPlanilhaEmpresasLote(e) {
    const file = e?.target?.files?.[0];
    if (!file) return;
    if (!window.XLSX) {
      this.showToast('Biblioteca Excel (SheetJS) ainda carregando. Aguarde 2 segundos e tente novamente.', 'warning');
      return;
    }
    const db = window.zgestorDB;
    const cnpjsAtuais = new Set((db.data.empresas || []).map(emp => (emp.cnpj || '').replace(/\D/g, '')));
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = window.XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = window.XLSX.utils.sheet_to_json(ws, { defval: '' });
        const normalizadas = rows.map(r => {
          const obj = {};
          Object.keys(r).forEach(k => {
            obj[String(k).trim().toLowerCase()] = r[k];
          });
          const razao = String(obj.razao_social || '').trim();
          const cnpjLimpo = String(obj.cnpj || '').replace(/\D/g, '');
          return {
            ...obj,
            _valida: Boolean(razao && cnpjLimpo),
            _existe: Boolean(cnpjLimpo && cnpjsAtuais.has(cnpjLimpo))
          };
        });
        this.state.importacaoEmpresasPreview = {
          nomeArquivo: file.name,
          linhas: normalizadas,
          novas: normalizadas.filter(l => l._valida && !l._existe).length,
          existentes: normalizadas.filter(l => l._valida && l._existe).length
        };
        this.renderContentOnly();
      } catch (err) {
        this.showToast('Erro ao ler planilha Excel: ' + err.message, 'error');
      }
      e.target.value = '';
    };
    reader.readAsArrayBuffer(file);
  },

  limparPreviewImportacaoEmpresas() {
    this.state.importacaoEmpresasPreview = null;
    this.renderContentOnly();
  },

  confirmarImportacaoEmpresasLote() {
    const prev = this.state.importacaoEmpresasPreview;
    if (!prev || !Array.isArray(prev.linhas) || prev.linhas.length === 0) {
      this.showToast('Nenhuma planilha carregada para importar.', 'warning');
      return;
    }
    const atualizar = this.state.importacaoEmpresasAtualizar !== false;
    const ehArquivoMei = /mei/i.test(String(prev.nomeArquivo || ''));
    const res = window.zgestorDB.importarEmpresasEmLote(prev.linhas, atualizar, {
      regimePadrao: ehArquivoMei ? 'MEI' : 'Simples Nacional'
    });
    this.state.importacaoEmpresasPreview = null;
    this.state.subTabEmpresas = 'lista';
    this.showToast(`Importação concluída: ${res.inseridas} nova(s), ${res.atualizadas} atualizada(s), ${res.ignoradas} ignorada(s).`, 'success');
    this.renderAll();
  },

  exportarBackupJSON() {
    const db = window.zgestorDB;
    if (!db.isAdmin()) {
      this.showToast('Apenas o Administrador pode exportar backups de dados.', 'error');
      throw new Error('Acesso não autorizado para exportação de dados.');
    }
    const exportData = JSON.parse(JSON.stringify(db.data));
    if (Array.isArray(exportData.profiles)) {
      exportData.profiles.forEach(p => {
        delete p.senha;
        delete p.senha_hash;
        delete p.senha_salt;
      });
    }
    if (Array.isArray(exportData.convites)) {
      exportData.convites.forEach(c => {
        delete c.token;
        delete c.token_hash;
      });
    }
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zgestor_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Backup do banco de dados exportado com sucesso (sem credenciais)!', 'success');
  },

  // ===========================================================================
  // MODELOS DE TAREFAS RECORRENTES COM SELETOR DE REGIME TRIBUTÁRIO DA EMPRESA
  // ===========================================================================
  openModalModelosTarefas(modeloEditarId = null) {
    const modelos = window.zgestorDB.getModelosTarefas();
    const V = window.ZGestorViews;
    const todosRegimes = window.ZGESTOR_MODELS.regimesTributarios || ['Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'MEI', 'Imune/Isenta'];
    const modEdit = modeloEditarId ? modelos.find(m => m.id === modeloEditarId) : null;

    const formValues = modEdit || {
      id: '',
      titulo: '',
      dia_prazo_padrao: 15,
      departamento: 'FISCAL',
      descricao: '',
      regimes_aplicaveis: ['Simples Nacional'],
      exige_funcionarios: false
    };

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Modelos de Rotinas e Obrigações Mensais Recorrentes</h3>
              <p class="text-xs text-slate-500">Selecione para quais <strong>Regimes Tributários</strong> cada obrigação se aplica (Ex: DeSTDA somente para Simples Nacional)</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitNovoModeloTarefa(event)" class="mt-4 space-y-3.5 text-xs">
            <input type="hidden" id="f-mod-id" value="${formValues.id || ''}" />
            <div class="flex items-center justify-between">
              <h4 class="font-bold text-slate-900 text-sm">
                ${formValues.id ? `✏️ Editando Modelo Recorrente: ${formValues.titulo}` : '+ Adicionar Novo Modelo de Obrigação Mensal'}
              </h4>
              ${formValues.id ? `
                <button type="button" onclick="ZGestorApp.openModalModelosTarefas()" class="text-xs text-slate-500 hover:text-slate-800 underline">
                  Cancelar edição e criar novo
                </button>
              ` : ''}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Nome da Obrigação / Tarefa *</label>
                <input id="f-mod-titulo" type="text" required value="${formValues.titulo}" placeholder="Ex: DeSTDA / SEDIF-SN, EFD-Reinf, Balancete..." class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Dia Limite no Mês Seguinte *</label>
                <input id="f-mod-dia" type="number" min="1" max="31" required value="${formValues.dia_prazo_padrao}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Periodicidade *</label>
                <select id="f-mod-periodicidade" onchange="document.getElementById('wrap-mod-mes-entrega').classList.toggle('hidden', this.value !== 'ANUAL')" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-semibold">
                  <option value="MENSAL" ${(formValues.periodicidade || 'MENSAL') === 'MENSAL' ? 'selected' : ''}>Mensal (Todos os meses)</option>
                  <option value="TRIMESTRAL" ${formValues.periodicidade === 'TRIMESTRAL' ? 'selected' : ''}>Trimestral (Mar / Jun / Set / Dez — ex: IRPJ/CSLL)</option>
                  <option value="ANUAL" ${formValues.periodicidade === 'ANUAL' ? 'selected' : ''}>Anual (Ex: ECD / ECF)</option>
                </select>
              </div>
              <div id="wrap-mod-mes-entrega" class="${formValues.periodicidade === 'ANUAL' ? '' : 'hidden'}">
                <label class="block font-bold text-slate-700 mb-1">Mês de Entrega (Anual)</label>
                <select id="f-mod-mes-entrega" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-semibold">
                  <option value="05" ${formValues.mes_entrega === '05' ? 'selected' : ''}>Maio (05)</option>
                  <option value="06" ${(formValues.mes_entrega || '06') === '06' ? 'selected' : ''}>Junho (06 - ECD)</option>
                  <option value="07" ${formValues.mes_entrega === '07' ? 'selected' : ''}>Julho (07 - ECF)</option>
                  <option value="03" ${formValues.mes_entrega === '03' ? 'selected' : ''}>Março (03 - DEFIS)</option>
                  <option value="12" ${formValues.mes_entrega === '12' ? 'selected' : ''}>Dezembro (12)</option>
                </select>
              </div>
            </div>

            <div class="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="font-bold text-indigo-950">Regime(s) Tributário(s) da Empresa para esta Rotina *</label>
                <div class="flex flex-wrap gap-1.5">
                  <button type="button" onclick="ZGestorApp.selecionarRegimesPreset(['Simples Nacional'])" class="px-2 py-0.5 rounded bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 text-[10px] font-bold">
                    Somente Simples Nacional
                  </button>
                  <button type="button" onclick="ZGestorApp.selecionarRegimesPreset(['Lucro Presumido', 'Lucro Real'])" class="px-2 py-0.5 rounded bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 text-[10px] font-bold">
                    Lucro Presumido + Real
                  </button>
                  <button type="button" onclick="ZGestorApp.selecionarRegimesPreset(['Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'MEI', 'Imune/Isenta'])" class="px-2 py-0.5 rounded bg-white hover:bg-indigo-100 text-slate-700 border border-slate-300 text-[10px] font-bold">
                    Marcar Todos
                  </button>
                </div>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                ${todosRegimes.map(reg => {
                  const checked = (formValues.regimes_aplicaveis || []).includes(reg);
                  return `
                    <label class="flex items-center gap-2 p-2 rounded-lg bg-white border border-indigo-200 cursor-pointer hover:border-indigo-400">
                      <input type="checkbox" name="f-mod-regime" value="${reg}" ${checked ? 'checked' : ''} class="w-4 h-4 rounded text-indigo-600" />
                      <span class="font-semibold text-slate-800 text-[11px]">${reg}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Departamento *</label>
                <select id="f-mod-dept" class="w-full rounded-xl border border-slate-300 px-3 py-2">
                  <option value="FISCAL" ${formValues.departamento === 'FISCAL' ? 'selected' : ''}>Fiscal</option>
                  <option value="CONTABIL" ${formValues.departamento === 'CONTABIL' ? 'selected' : ''}>Contábil</option>
                  <option value="PESSOAL" ${formValues.departamento === 'PESSOAL' ? 'selected' : ''}>Pessoal (DP)</option>
                  <option value="FINANCEIRO" ${formValues.departamento === 'FINANCEIRO' ? 'selected' : ''}>Financeiro</option>
                  <option value="SOCIETARIO" ${formValues.departamento === 'SOCIETARIO' ? 'selected' : ''}>Societário</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Descrição Curta</label>
                <input id="f-mod-desc" type="text" value="${formValues.descricao || ''}" placeholder="Instruções padrão da obrigação..." class="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <div class="flex items-center justify-between pt-2">
              <div class="flex flex-col gap-1.5">
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input id="f-mod-ie" type="checkbox" ${formValues.requer_ie ? 'checked' : ''} class="w-4 h-4 rounded text-amber-600" />
                  <span class="font-semibold text-slate-700">Gerar somente se a empresa possuir Inscrição Estadual (I.E.)</span>
                </label>
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input id="f-mod-antecipar-util" type="checkbox" ${formValues.antecipar_dia_util ? 'checked' : ''} class="w-4 h-4 rounded text-sky-600" />
                  <span class="font-semibold text-slate-700">Antecipar prazo para dia útil anterior se cair em fim de semana ou feriado</span>
                </label>
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input id="f-mod-func" type="checkbox" ${formValues.exige_funcionarios || formValues.requer_funcionarios ? 'checked' : ''} class="w-4 h-4 rounded text-indigo-600" />
                  <span class="font-semibold text-slate-700">Aplicar somente para empresas com Folha/Funcionários</span>
                </label>
              </div>

              <div class="flex gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Fechar</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow">
                  ${formValues.id ? 'Salvar Alterações do Modelo' : '+ Salvar Modelo Recorrente'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  selecionarRegimesPreset(listaRegimes) {
    const checkboxes = document.querySelectorAll('input[name="f-mod-regime"]');
    checkboxes.forEach(cb => {
      cb.checked = listaRegimes.includes(cb.value);
    });
  },

  submitNovoModeloTarefa(e) {
    e.preventDefault();
    const regimesSelecionados = Array.from(document.querySelectorAll('input[name="f-mod-regime"]:checked')).map(cb => cb.value);
    if (regimesSelecionados.length === 0) {
      this.showToast('Selecione pelo menos um Regime Tributário para o modelo recorrente!', 'error');
      return;
    }

    const idMod = document.getElementById('f-mod-id').value || null;
    window.zgestorDB.salvarModeloTarefa({
      id: idMod,
      titulo: document.getElementById('f-mod-titulo').value.trim(),
      dia_prazo_padrao: Number(document.getElementById('f-mod-dia').value || 15),
      departamento: document.getElementById('f-mod-dept').value,
      periodicidade: document.getElementById('f-mod-periodicidade')?.value || 'MENSAL',
      mes_entrega: document.getElementById('f-mod-mes-entrega')?.value || '06',
      descricao: document.getElementById('f-mod-desc').value.trim(),
      regimes_aplicaveis: regimesSelecionados,
      requer_ie: document.getElementById('f-mod-ie')?.checked || false,
      antecipar_dia_util: document.getElementById('f-mod-antecipar-util')?.checked || false,
      exige_funcionarios: document.getElementById('f-mod-func').checked
    });
    this.showToast(idMod ? 'Rotina atualizada com sucesso!' : 'Nova rotina adicionada com sucesso!', 'success');
    this.closeModal();
    this.renderContentOnly();
  },

  excluirModeloRecorrente(modId) {
    if (!confirm('Deseja realmente remover esta rotina recorrente?')) return;
    window.zgestorDB.excluirModeloTarefa(modId);
    this.showToast('Rotina removida.', 'info');
    this.closeModal();
    this.renderContentOnly();
  },

  // ===========================================================================
  // CONTROLE DE GUIAS EM LOTE, PROTOCOLO OFFICE BOY & ENVIO DIGITAL
  // ===========================================================================
  toggleSelecaoGuia(guiaId) {
    if (!Array.isArray(this.state.guiasSelecionadas)) this.state.guiasSelecionadas = [];
    const idx = this.state.guiasSelecionadas.indexOf(guiaId);
    if (idx === -1) this.state.guiasSelecionadas.push(guiaId);
    else this.state.guiasSelecionadas.splice(idx, 1);
    this.renderContentOnly();
  },

  selecionarTodasGuiasPendentes(listaIds) {
    if (!Array.isArray(listaIds)) return;
    const atuais = this.state.guiasSelecionadas || [];
    const todasMarcadas = listaIds.length > 0 && listaIds.every(id => atuais.includes(id));
    if (todasMarcadas) {
      this.state.guiasSelecionadas = [];
    } else {
      this.state.guiasSelecionadas = [...listaIds];
    }
    this.renderContentOnly();
  },

  gerarProtocoloOfficeBoySelecionadas(guiaIdUnico = null) {
    try {
      const ids = guiaIdUnico ? [guiaIdUnico] : (this.state.guiasSelecionadas || []);
      if (ids.length === 0) {
        this.showToast('Marque ao menos uma guia para gerar o protocolo do Office Boy.', 'error');
        return;
      }
      const prot = window.zgestorDB.gerarProtocoloLoteOfficeBoy(ids, this.state.competencia);
      this.state.guiasSelecionadas = [];
      this.showToast(`Protocolo ${prot.codigo} gerado com ${prot.guia_ids.length} guia(s) para o Office Boy!`, 'success');
      this.renderContentOnly();
      if (window.ZGestorReports && typeof window.ZGestorReports.imprimirProtocoloOfficeBoy === 'function') {
        window.ZGestorReports.imprimirProtocoloOfficeBoy(prot.id);
      }
      return prot;
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalApuracaoICMS(tarefaId, modo = 'EM_ANDAMENTO') {
    const db = window.zgestorDB;
    const t = (db.data.tarefas || []).find(item => item.id === tarefaId);
    if (!t) return;
    const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(t.empresa_id, t) : db.data.empresas.find(e => e.id === t.empresa_id);
    const ehPresumidoReal = Boolean(emp && ['Lucro Presumido', 'Lucro Real'].includes(emp.regime_tributario));
    const vencPadrao = t.icms_vencimento_previsto || (ehPresumidoReal
      ? db.calcularDataMesSubsequenteUtil(t.competencia, 8, true)
      : db.calcularDataSegundoMesSubsequente(t.competencia, 18));
    const tiposSalvos = Array.isArray(t.icms_apuracao_tipos) && t.icms_apuracao_tipos.length > 0
      ? t.icms_apuracao_tipos
      : (ehPresumidoReal && !t.icms_sem_movimento ? ['DAE / DARE - ICMS Mensal (Normal)'] : []);
    const ehModoAndamento = modo === 'EM_ANDAMENTO';
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    const opcoesIcms = ehPresumidoReal ? [
      { valor: 'DAE / DARE - ICMS Mensal (Normal)', desc: 'ICMS mensal apurado até dia 08 (vence dia 08 antecipando dia não útil)' },
      { valor: 'ICMS Antecipação ST', desc: 'Substituição Tributária nas entradas / operações' },
      { valor: 'ICMS DIFAL', desc: 'Diferencial de Alíquota interestadual' },
      { valor: 'ICMS Antecipação', desc: 'Recolhimento antecipado de entrada' }
    ] : [
      { valor: 'ICMS DIFAL', desc: 'Diferencial de Alíquota interestadual' },
      { valor: 'ICMS Antecipação', desc: 'Recolhimento antecipado de entrada' },
      { valor: 'ICMS Antecipação ST', desc: 'Substituição Tributária nas entradas' }
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                ${ehPresumidoReal
                  ? (ehModoAndamento ? 'Apuração Mensal de ICMS (Em Andamento)' : 'Concluir Apuração de ICMS e Gerar Protocolo')
                  : (ehModoAndamento ? 'Apuração DeSTDA / ICMS (Em Andamento)' : 'Transmitir DeSTDA / ICMS')}
              </h3>
              <p class="text-xs text-slate-500">${escapeHtml(emp ? (emp.razao_social || emp.nome_fantasia) : 'Cadastro não localizado')} • Comp. ${t.competencia}</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitApuracaoICMS(event, '${t.id}', '${modo}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl ${ehPresumidoReal ? 'bg-indigo-50 border border-indigo-200 text-indigo-950' : 'bg-amber-50 border border-amber-200 text-amber-900'} text-[11px]">
              ${ehPresumidoReal
                ? '<strong>Regra Lucro Presumido / Real:</strong> O ICMS mensal vence no <strong>dia 08 do mês subsequente</strong> (antecipado automaticamente caso caia em fim de semana ou feriado) e vai direto para o <strong>Protocolo</strong>.'
                : (ehModoAndamento
                  ? 'Informe os tipos de ICMS apurados (ou marque Sem Movimento). A tarefa ficará sinalizada em <strong>Em Andamento</strong> e <strong>só irá para o Protocolo após Transmitir</strong>.'
                  : 'Confirme os tipos de ICMS com movimento para concluir a transmissão e gerar as guias no Controle de Guias / Protocolo (vencimento no <strong>2º mês subsequente</strong>).')}
            </div>

            <div class="space-y-2">
              ${opcoesIcms.map(op => `
                <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:border-indigo-400 cursor-pointer bg-slate-50/50">
                  <input type="checkbox" name="f-icms-tipo" value="${escapeHtml(op.valor)}" ${tiposSalvos.includes(op.valor) ? 'checked' : ''} class="w-4 h-4 rounded text-indigo-600" />
                  <div>
                    <div class="font-bold text-slate-900">${escapeHtml(op.valor)}</div>
                    <div class="text-[10px] text-slate-500">${escapeHtml(op.desc)}</div>
                  </div>
                </label>
              `).join('')}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">
                  ${ehPresumidoReal ? 'Vencimento (Dia 08 útil no mês sub.)' : 'Vencimento (2º Mês Subsequente)'}
                </label>
                <input id="f-icms-venc" type="date" value="${vencPadrao}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Valor da Guia (R$ - Opcional)</label>
                <input id="f-icms-valor" type="number" step="0.01" min="0" placeholder="0,00" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onclick="ZGestorApp.concluirICMSSemMovimento('${t.id}', '${modo}')"
                class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer">
                ${ehModoAndamento ? 'Apurado Sem Movimento' : 'Sem Movimento (Sem Guia)'}
              </button>
              <button
                type="submit"
                class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm transition cursor-pointer">
                ${ehModoAndamento ? 'Salvar em Andamento' : 'Concluir e Gerar no Protocolo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  concluirICMSSemMovimento(tarefaId, modo = 'TRANSMITIR') {
    try {
      const venc = document.getElementById('f-icms-venc')?.value || null;
      if (modo === 'EM_ANDAMENTO') {
        window.zgestorDB.salvarApuracaoICMSEmAndamento(tarefaId, [], true, venc);
        this.closeModal();
        this.showToast('Apurado como Sem Movimento (em andamento).', 'info');
      } else {
        window.zgestorDB.registrarConclusaoApuracaoICMS(tarefaId, [], venc);
        this.closeModal();
        this.showToast('ICMS concluído Sem Movimento (nenhuma guia gerada).', 'info');
      }
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  submitApuracaoICMS(e, tarefaId, modo = 'TRANSMITIR') {
    e.preventDefault();
    try {
      const selecionados = Array.from(document.querySelectorAll('input[name="f-icms-tipo"]:checked')).map(cb => cb.value);
      const venc = document.getElementById('f-icms-venc')?.value || null;
      const valNum = Number(document.getElementById('f-icms-valor')?.value || 0);
      if (selecionados.length === 0) {
        this.showToast('Marque ao menos um tipo de ICMS ou clique no botão de Sem Movimento.', 'error');
        return;
      }
      const mapVal = {};
      if (valNum > 0 && selecionados[0]) mapVal[selecionados[0]] = valNum;

      if (modo === 'EM_ANDAMENTO') {
        window.zgestorDB.salvarApuracaoICMSEmAndamento(tarefaId, selecionados, false, venc);
        this.closeModal();
        this.showToast(`Apuração salva em andamento (${selecionados.join(', ')}).`, 'success');
      } else {
        const res = window.zgestorDB.registrarConclusaoApuracaoICMS(tarefaId, selecionados, venc, mapVal);
        this.closeModal();
        this.showToast(`ICMS concluído! ${res.guiasCriadas} guia(s) gerada(s) no Controle de Guias / Protocolo.`, 'success');
      }
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // MODAL DE APURAÇÃO MENSAL DE PIS E COFINS -> GERA DARFs NO PROTOCOLO
  // ===========================================================================
  openModalApuracaoPisCofins(tarefaId, modo = 'TRANSMITIR') {
    const db = window.zgestorDB;
    const t = (db.data.tarefas || []).find(item => item.id === tarefaId);
    if (!t) return;
    const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(t.empresa_id, t) : null;
    const vencPadrao = t.piscofins_vencimento_previsto || db.calcularDataMesSubsequenteUtil(t.competencia, 25, true);
    const tribSalvos = Array.isArray(t.piscofins_tributos) && t.piscofins_tributos.length > 0
      ? t.piscofins_tributos
      : (t.piscofins_sem_movimento ? [] : ['DARF - PIS', 'DARF - COFINS']);
    const valoresSalvos = t.piscofins_valores || {};
    const ehModoAndamento = modo === 'EM_ANDAMENTO';

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Lucro Presumido / Lucro Real</span>
              <h3 class="text-base font-bold text-slate-900">
                ${ehModoAndamento ? 'Apuração Mensal PIS / COFINS (Em Andamento)' : 'Concluir PIS / COFINS e Gerar no Protocolo'}
              </h3>
              <p class="text-xs text-slate-500">${escapeHtml(emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa')} • Comp. ${t.competencia}</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitApuracaoPisCofins(event, '${t.id}', '${modo}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-[11px]">
              Selecione as guias apuradas com valor a recolher. Ao concluir, elas serão lançadas automaticamente no <strong>Controle de Guias / Protocolo</strong> (vencimento padrão dia 25 antecipando se cair em dia não útil).
            </div>

            <div class="space-y-2.5">
              <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <label class="flex items-center gap-2.5 cursor-pointer flex-1">
                  <input type="checkbox" name="f-piscof-trib" value="DARF - PIS" ${tribSalvos.includes('DARF - PIS') ? 'checked' : ''} class="w-4 h-4 rounded text-indigo-600" />
                  <div>
                    <div class="font-bold text-slate-900">DARF - PIS</div>
                    <div class="text-[10px] text-slate-500">PIS/PASEP Faturamento Mensal</div>
                  </div>
                </label>
                <input id="f-val-pis" type="number" step="0.01" min="0" value="${valoresSalvos['DARF - PIS'] || ''}" placeholder="R$ (opcional)" class="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-right" />
              </div>

              <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <label class="flex items-center gap-2.5 cursor-pointer flex-1">
                  <input type="checkbox" name="f-piscof-trib" value="DARF - COFINS" ${tribSalvos.includes('DARF - COFINS') ? 'checked' : ''} class="w-4 h-4 rounded text-indigo-600" />
                  <div>
                    <div class="font-bold text-slate-900">DARF - COFINS</div>
                    <div class="text-[10px] text-slate-500">COFINS Faturamento Mensal</div>
                  </div>
                </label>
                <input id="f-val-cofins" type="number" step="0.01" min="0" value="${valoresSalvos['DARF - COFINS'] || ''}" placeholder="R$ (opcional)" class="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-right" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Data de Vencimento (Dia 25 — Antecipado se não útil) *</label>
              <input id="f-piscof-venc" type="date" required value="${vencPadrao}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onclick="ZGestorApp.concluirPisCofinsSemMovimento('${t.id}', '${modo}')"
                class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer">
                Sem Valor / Retido
              </button>
              <button
                type="submit"
                class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm transition cursor-pointer">
                ${ehModoAndamento ? 'Salvar em Andamento' : 'Concluir e Gerar no Protocolo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  concluirPisCofinsSemMovimento(tarefaId, modo = 'TRANSMITIR') {
    try {
      const venc = document.getElementById('f-piscof-venc')?.value || null;
      window.zgestorDB.salvarApuracaoPisCofins(tarefaId, { modo, semMovimento: true, dataVencimento: venc });
      this.closeModal();
      this.showToast(
        modo === 'EM_ANDAMENTO' ? 'PIS/COFINS salvo como Sem Valor (em andamento).' : 'PIS/COFINS concluído Sem Valor a Recolher.',
        'info'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  submitApuracaoPisCofins(e, tarefaId, modo = 'TRANSMITIR') {
    e.preventDefault();
    try {
      const selecionados = Array.from(document.querySelectorAll('input[name="f-piscof-trib"]:checked')).map(cb => cb.value);
      if (selecionados.length === 0) {
        this.showToast('Selecione PIS e/ou COFINS ou clique em "Sem Valor / Retido".', 'error');
        return;
      }
      const venc = document.getElementById('f-piscof-venc')?.value || null;
      const valores = {
        'DARF - PIS': Number(document.getElementById('f-val-pis')?.value || 0),
        'DARF - COFINS': Number(document.getElementById('f-val-cofins')?.value || 0)
      };
      const res = window.zgestorDB.salvarApuracaoPisCofins(tarefaId, {
        modo,
        semMovimento: false,
        tributos: selecionados,
        valores,
        dataVencimento: venc
      });
      this.closeModal();
      this.showToast(
        modo === 'EM_ANDAMENTO'
          ? `PIS/COFINS salvo em andamento (${selecionados.join(' + ')}).`
          : `PIS/COFINS concluído! ${res.guiasCriadas} guia(s) enviada(s) para o Protocolo.`,
        'success'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // MODAL DE APURAÇÃO MENSAL DE ISS MUNICIPAL (DIA 10 OU DIA 20 POR MUNICÍPIO)
  // ===========================================================================
  openModalApuracaoIss(tarefaId, modo = 'TRANSMITIR') {
    const db = window.zgestorDB;
    const t = (db.data.tarefas || []).find(item => item.id === tarefaId);
    if (!t) return;
    const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(t.empresa_id, t) : null;
    const municipioNome = (emp && emp.municipio_uf) ? emp.municipio_uf : 'Município da empresa';
    const diaSalvo = t.iss_dia_municipio || (db.obterDiaVencimentoIssEmpresa ? db.obterDiaVencimentoIssEmpresa(emp) : 10);
    const dataDia10 = db.calcularDataMesSubsequenteUtil(t.competencia, 10, true);
    const dataDia20 = db.calcularDataMesSubsequenteUtil(t.competencia, 20, true);
    const vencPadrao = t.iss_vencimento_previsto || (diaSalvo === 20 ? dataDia20 : dataDia10);

    const tribSalvos = Array.isArray(t.iss_tributos) && t.iss_tributos.length > 0
      ? t.iss_tributos
      : (t.iss_sem_movimento ? [] : ['DAM / Guia ISS Próprio (Serviços Prestados)']);
    const valoresSalvos = t.iss_valores || {};
    const ehModoAndamento = modo === 'EM_ANDAMENTO';
    const V = window.ZGestorViews;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-amber-700">Prefeitura • ${escapeHtml(municipioNome)}</span>
              <h3 class="text-base font-bold text-slate-900">
                ${ehModoAndamento ? 'Apuração Mensal de ISS (Em Andamento)' : 'Concluir Apuração de ISS e Gerar no Protocolo'}
              </h3>
              <p class="text-xs text-slate-500">${escapeHtml(emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa')} • Comp. ${t.competencia}</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitApuracaoIss(event, '${t.id}', '${modo}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <label class="block font-bold text-amber-950">Regra de Vencimento do Município (${escapeHtml(municipioNome)}) *</label>
              <div class="grid grid-cols-2 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="f-iss-dia-mun" value="10" ${diaSalvo !== 20 ? 'checked' : ''} onchange="ZGestorApp.selecionarDiaPresetIss(10, '${t.competencia}')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-amber-600 peer-checked:bg-white peer-checked:text-amber-950 border-amber-200/70 bg-amber-50/40 text-slate-600 font-bold">
                    <div>Dia 10</div>
                    <div class="text-[10px] font-normal text-slate-500">${V.formatDate(dataDia10)}</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="f-iss-dia-mun" value="20" ${diaSalvo === 20 ? 'checked' : ''} onchange="ZGestorApp.selecionarDiaPresetIss(20, '${t.competencia}')" class="sr-only peer" />
                  <div class="p-2.5 rounded-xl border-2 text-center transition peer-checked:border-amber-600 peer-checked:bg-white peer-checked:text-amber-950 border-amber-200/70 bg-amber-50/40 text-slate-600 font-bold">
                    <div>Dia 20</div>
                    <div class="text-[10px] font-normal text-slate-500">${V.formatDate(dataDia20)}</div>
                  </div>
                </label>
              </div>
              ${emp && emp.municipio_uf ? `
                <label class="inline-flex items-center gap-2 pt-1 text-[11px] text-amber-900 font-semibold cursor-pointer">
                  <input id="f-iss-lembrar-mun" type="checkbox" checked class="rounded text-amber-600" />
                  <span>Memorizar este dia (10 ou 20) para empresas de <strong>${escapeHtml(emp.municipio_uf)}</strong></span>
                </label>
              ` : ''}
            </div>

            <div class="space-y-2.5">
              <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <label class="flex items-center gap-2.5 cursor-pointer flex-1">
                  <input type="checkbox" name="f-iss-trib" value="DAM / Guia ISS Próprio (Serviços Prestados)" ${tribSalvos.includes('DAM / Guia ISS Próprio (Serviços Prestados)') ? 'checked' : ''} class="w-4 h-4 rounded text-amber-600" />
                  <div>
                    <div class="font-bold text-slate-900">ISS Próprio (Serviços Prestados)</div>
                    <div class="text-[10px] text-slate-500">Guia DAM de faturamento de serviços</div>
                  </div>
                </label>
                <input id="f-val-iss-proprio" type="number" step="0.01" min="0" value="${valoresSalvos['DAM / Guia ISS Próprio (Serviços Prestados)'] || ''}" placeholder="R$ (opcional)" class="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-right" />
              </div>

              <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <label class="flex items-center gap-2.5 cursor-pointer flex-1">
                  <input type="checkbox" name="f-iss-trib" value="DAM / Guia ISS Retido (Serviços Tomados)" ${tribSalvos.includes('DAM / Guia ISS Retido (Serviços Tomados)') ? 'checked' : ''} class="w-4 h-4 rounded text-amber-600" />
                  <div>
                    <div class="font-bold text-slate-900">ISS Retido (Serviços Tomados)</div>
                    <div class="text-[10px] text-slate-500">Retenção de notas de serviços tomados</div>
                  </div>
                </label>
                <input id="f-val-iss-retido" type="number" step="0.01" min="0" value="${valoresSalvos['DAM / Guia ISS Retido (Serviços Tomados)'] || ''}" placeholder="R$ (opcional)" class="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-right" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Data de Vencimento da Guia ISS *</label>
              <input id="f-iss-venc" type="date" required value="${vencPadrao}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onclick="ZGestorApp.concluirIssSemMovimento('${t.id}', '${modo}')"
                class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer">
                Sem Movimento
              </button>
              <button
                type="submit"
                class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-sm transition cursor-pointer">
                ${ehModoAndamento ? 'Salvar em Andamento' : 'Concluir e Gerar no Protocolo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  selecionarDiaPresetIss(dia, competencia) {
    const inputVenc = document.getElementById('f-iss-venc');
    if (!inputVenc) return;
    inputVenc.value = window.zgestorDB.calcularDataMesSubsequenteUtil(competencia, Number(dia) === 20 ? 20 : 10, true);
  },

  concluirIssSemMovimento(tarefaId, modo = 'TRANSMITIR') {
    try {
      const diaMun = parseInt(document.querySelector('input[name="f-iss-dia-mun"]:checked')?.value, 10) || 10;
      const lembrar = Boolean(document.getElementById('f-iss-lembrar-mun')?.checked);
      const venc = document.getElementById('f-iss-venc')?.value || null;
      window.zgestorDB.salvarApuracaoIssMunicipal(tarefaId, {
        modo,
        semMovimento: true,
        diaMunicipio: diaMun,
        lembrarMunicipio: lembrar,
        dataVencimento: venc
      });
      this.closeModal();
      this.showToast(
        modo === 'EM_ANDAMENTO' ? 'ISS salvo como Sem Movimento (em andamento).' : 'ISS Municipal concluído Sem Movimento.',
        'info'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  submitApuracaoIss(e, tarefaId, modo = 'TRANSMITIR') {
    e.preventDefault();
    try {
      const selecionados = Array.from(document.querySelectorAll('input[name="f-iss-trib"]:checked')).map(cb => cb.value);
      if (selecionados.length === 0) {
        this.showToast('Marque ISS Próprio e/ou ISS Retido, ou clique em "Sem Movimento".', 'error');
        return;
      }
      const diaMun = parseInt(document.querySelector('input[name="f-iss-dia-mun"]:checked')?.value, 10) || 10;
      const lembrar = Boolean(document.getElementById('f-iss-lembrar-mun')?.checked);
      const venc = document.getElementById('f-iss-venc')?.value || null;
      const valores = {
        'DAM / Guia ISS Próprio (Serviços Prestados)': Number(document.getElementById('f-val-iss-proprio')?.value || 0),
        'DAM / Guia ISS Retido (Serviços Tomados)': Number(document.getElementById('f-val-iss-retido')?.value || 0)
      };

      const res = window.zgestorDB.salvarApuracaoIssMunicipal(tarefaId, {
        modo,
        semMovimento: false,
        diaMunicipio: diaMun,
        lembrarMunicipio: lembrar,
        tributos: selecionados,
        valores,
        dataVencimento: venc
      });
      this.closeModal();
      this.showToast(
        modo === 'EM_ANDAMENTO'
          ? `ISS salvo em andamento (Dia ${diaMun}).`
          : `ISS concluído! ${res.guiasCriadas} guia(s) enviada(s) para o Protocolo.`,
        'success'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // MODAL DE APURAÇÃO TRIMESTRAL DE IRPJ E CSLL (ATÉ 3 QUOTAS -> PROTOCOLO)
  // ===========================================================================
  openModalApuracaoIrpjCsll(tarefaId = null, modo = 'TRANSMITIR') {
    const db = window.zgestorDB;
    const t = tarefaId ? (db.data.tarefas || []).find(item => item.id === tarefaId) : null;
    const empresasPR = (db.data.empresas || []).filter(e => ['Lucro Presumido', 'Lucro Real'].includes(e.regime_tributario));
    const empDefaultId = t ? t.empresa_id : (empresasPR[0]?.id || db.data.empresas[0]?.id || '');
    const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(empDefaultId) : null;

    // Detecta o trimestre inteligente: se vier da tarefa (ex: 09/2026 -> 3º Trim), usa o da tarefa;
    // se aberto avulso em Out/Nov (ex: 10/2026 -> pagando quotas do 3º Trim), sugere o trimestre anterior recém-fechado!
    let trimPadrao = 3;
    let anoPadrao = 2026;
    if (t && t.irpj_config) {
      trimPadrao = t.irpj_config.trimestre;
      anoPadrao = t.irpj_config.ano;
    } else if (t && t.competencia) {
      const info = db.obterTrimestreDeCompetencia(t.competencia);
      trimPadrao = info.trimestre;
      anoPadrao = info.ano;
    } else {
      const [mAt, aAt] = String(this.state.competencia || '10/2026').split('/').map(Number);
      anoPadrao = aAt || 2026;
      if ([3, 6, 9, 12].includes(mAt)) {
        trimPadrao = mAt / 3;
      } else {
        const trimAnt = Math.floor((mAt - 1) / 3);
        if (trimAnt >= 1) {
          trimPadrao = trimAnt;
        } else {
          trimPadrao = 4;
          anoPadrao = anoPadrao - 1;
        }
      }
    }

    const cfgSalva = (t && t.irpj_config) ? t.irpj_config : null;
    const qtdQuotasInicial = cfgSalva ? cfgSalva.qtdQuotas : 3;
    const tribSalvos = cfgSalva ? cfgSalva.tributos : ['IRPJ', 'CSLL'];
    const ehModoAndamento = modo === 'EM_ANDAMENTO' && Boolean(t);

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-teal-700">Lucro Presumido / Lucro Real — Apuração Trimestral</span>
              <h3 class="text-base font-bold text-slate-900">
                ${ehModoAndamento ? 'Apuração Trimestral IRPJ / CSLL (Em Andamento)' : 'Apurar IRPJ / CSLL e Gerar Quotas no Protocolo'}
              </h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitApuracaoIrpjCsll(event, '${t ? t.id : ''}', '${modo}')" class="space-y-4 mt-4 text-xs">
            ${t ? `
              <input type="hidden" id="f-irpj-emp" value="${escapeHtml(t.empresa_id)}" />
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div class="font-bold text-slate-900">${escapeHtml(emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa')}</div>
                <div class="text-[11px] text-slate-500 font-mono">${emp ? `${emp.cnpj} • ${emp.regime_tributario}` : ''}</div>
              </div>
            ` : `
              <div>
                <label class="block font-bold text-slate-700 mb-1">Empresa (Lucro Presumido / Real) *</label>
                ${window.ZGestorViews.renderSeletorEmpresaBusca({
                  uid: 'modal-irpj-emp',
                  inputId: 'f-irpj-emp',
                  selectedId: empDefaultId,
                  placeholder: 'Digite código, razão social ou CNPJ...'
                })}
              </div>
            `}

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Trimestre de Apuração *</label>
                <select id="f-irpj-trim" onchange="ZGestorApp.atualizarQuotasModalIrpj()" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold bg-white">
                  <option value="1" ${trimPadrao === 1 ? 'selected' : ''}>1º Trimestre (Jan–Mar → Quotas Abr/Mai/Jun)</option>
                  <option value="2" ${trimPadrao === 2 ? 'selected' : ''}>2º Trimestre (Abr–Jun → Quotas Jul/Ago/Set)</option>
                  <option value="3" ${trimPadrao === 3 ? 'selected' : ''}>3º Trimestre (Jul–Set → Quotas Out/Nov/Dez)</option>
                  <option value="4" ${trimPadrao === 4 ? 'selected' : ''}>4º Trimestre (Out–Dez → Quotas Jan/Fev/Mar)</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Ano *</label>
                <input id="f-irpj-ano" type="number" min="2024" max="2035" value="${anoPadrao}" onchange="ZGestorApp.atualizarQuotasModalIrpj()" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <label class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:border-teal-400">
                <input type="checkbox" name="f-irpj-trib" value="IRPJ" ${tribSalvos.includes('IRPJ') ? 'checked' : ''} class="w-4 h-4 rounded text-teal-600" />
                <div>
                  <div class="font-bold text-slate-900">DARF - IRPJ</div>
                  <div class="text-[10px] text-slate-500">Imposto de Renda PJ</div>
                </div>
              </label>
              <label class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:border-teal-400">
                <input type="checkbox" name="f-irpj-trib" value="CSLL" ${tribSalvos.includes('CSLL') ? 'checked' : ''} class="w-4 h-4 rounded text-teal-600" />
                <div>
                  <div class="font-bold text-slate-900">DARF - CSLL</div>
                  <div class="text-[10px] text-slate-500">Contribuição Social</div>
                </div>
              </label>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1.5">Divisão do Pagamento (Quotas Trimestrais) *</label>
              <div class="grid grid-cols-3 gap-2">
                ${[1, 2, 3].map(n => `
                  <label class="cursor-pointer">
                    <input type="radio" name="f-irpj-qtd-quotas" value="${n}" ${qtdQuotasInicial === n ? 'checked' : ''} onchange="ZGestorApp.atualizarQuotasModalIrpj()" class="sr-only peer" />
                    <div class="p-2.5 rounded-xl border-2 text-center font-bold transition peer-checked:border-teal-600 peer-checked:bg-teal-50 peer-checked:text-teal-950 border-slate-200 text-slate-600 hover:border-slate-300">
                      ${n === 1 ? 'Quota Única (1x)' : `${n} Quotas (${n}x)`}
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>

            <div class="p-3 rounded-xl bg-teal-50/60 border border-teal-200 space-y-2">
              <div class="text-[11px] font-bold text-teal-950">
                Vencimentos das Quotas (último dia útil bancário de cada mês subsequente):
              </div>
              <div id="irpj-quotas-container" class="space-y-2"></div>
              <p class="text-[10px] text-teal-800">
                Cada quota aparecerá automaticamente na aba de <strong>Protocolo</strong> da respectiva competência de entrega (ex.: 3º Trim → 30/10, 30/11 e 30/12).
              </p>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              ${t ? `
                <button
                  type="button"
                  onclick="ZGestorApp.concluirIrpjSemMovimento('${t.id}', '${modo}')"
                  class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer">
                  Sem Valor / Prejuízo
                </button>
              ` : '<div></div>'}
              <div class="flex items-center gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
                <button
                  type="submit"
                  class="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow-sm transition cursor-pointer">
                  ${ehModoAndamento ? 'Salvar em Andamento' : 'Gerar Quotas no Protocolo'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;

    this._irpjQuotasSalvasTemp = cfgSalva ? cfgSalva.quotasLista : null;
    this.atualizarQuotasModalIrpj();
  },

  atualizarQuotasModalIrpj() {
    const container = document.getElementById('irpj-quotas-container');
    if (!container) return;
    const trim = parseInt(document.getElementById('f-irpj-trim')?.value, 10) || 3;
    const ano = parseInt(document.getElementById('f-irpj-ano')?.value, 10) || 2026;
    const qtd = parseInt(document.querySelector('input[name="f-irpj-qtd-quotas"]:checked')?.value, 10) || 3;
    const quotasCalc = window.zgestorDB.calcularDatasQuotasTrimestre(trim, ano, qtd);
    const salvas = Array.isArray(this._irpjQuotasSalvasTemp) ? this._irpjQuotasSalvasTemp : [];
    this._irpjQuotasSalvasTemp = null;

    container.innerHTML = quotasCalc.map((q, idx) => {
      const sv = salvas[idx];
      const dtVal = (sv && sv.data_vencimento) ? sv.data_vencimento : q.data_vencimento;
      const ativa = sv && sv.ativa !== undefined ? Boolean(sv.ativa) : true;
      const vIrpj = sv && sv.valor_irpj ? sv.valor_irpj : '';
      const vCsll = sv && sv.valor_csll ? sv.valor_csll : '';
      return `
        <div class="p-2.5 rounded-xl bg-white border border-teal-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <label class="sm:col-span-4 flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
            <input type="checkbox" class="f-irpj-q-ativa w-4 h-4 rounded text-teal-600" data-idx="${idx}" ${ativa ? 'checked' : ''} />
            <span>${qtd === 1 ? 'Quota Única' : `${q.quota}ª Quota`}</span>
          </label>
          <div class="sm:col-span-4">
            <input type="date" class="f-irpj-q-venc w-full rounded-lg border border-slate-300 px-2 py-1 font-bold text-slate-800" data-idx="${idx}" value="${dtVal}" />
          </div>
          <div class="sm:col-span-2">
            <input type="number" step="0.01" min="0" placeholder="IRPJ R$" value="${vIrpj}" class="f-irpj-q-val-irpj w-full rounded-lg border border-slate-300 px-2 py-1 text-right font-semibold" data-idx="${idx}" />
          </div>
          <div class="sm:col-span-2">
            <input type="number" step="0.01" min="0" placeholder="CSLL R$" value="${vCsll}" class="f-irpj-q-val-csll w-full rounded-lg border border-slate-300 px-2 py-1 text-right font-semibold" data-idx="${idx}" />
          </div>
        </div>
      `;
    }).join('');
  },

  concluirIrpjSemMovimento(tarefaId, modo = 'TRANSMITIR') {
    try {
      const trim = parseInt(document.getElementById('f-irpj-trim')?.value, 10) || 3;
      const ano = parseInt(document.getElementById('f-irpj-ano')?.value, 10) || 2026;
      const empId = document.getElementById('f-irpj-emp')?.value || '';
      window.zgestorDB.salvarApuracaoIrpjCsllTrimestral({
        tarefaId,
        empresaId: empId,
        trimestre: trim,
        ano,
        qtdQuotas: 1,
        semMovimento: true,
        modo
      });
      this.closeModal();
      this.showToast('IRPJ/CSLL registrado Sem Valor a Recolher / Prejuízo.', 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  submitApuracaoIrpjCsll(e, tarefaId = '', modo = 'TRANSMITIR') {
    e.preventDefault();
    try {
      const empId = document.getElementById('f-irpj-emp')?.value || '';
      if (!empId) {
        this.showToast('Selecione a empresa para gerar as guias de IRPJ/CSLL.', 'error');
        return;
      }
      const trim = parseInt(document.getElementById('f-irpj-trim')?.value, 10) || 3;
      const ano = parseInt(document.getElementById('f-irpj-ano')?.value, 10) || 2026;
      const qtd = parseInt(document.querySelector('input[name="f-irpj-qtd-quotas"]:checked')?.value, 10) || 3;
      const tributos = Array.from(document.querySelectorAll('input[name="f-irpj-trib"]:checked')).map(cb => cb.value);
      if (tributos.length === 0) {
        this.showToast('Marque IRPJ e/ou CSLL para gerar as guias.', 'error');
        return;
      }

      const ativasEls = Array.from(document.querySelectorAll('.f-irpj-q-ativa'));
      const vencEls = Array.from(document.querySelectorAll('.f-irpj-q-venc'));
      const valIrpjEls = Array.from(document.querySelectorAll('.f-irpj-q-val-irpj'));
      const valCsllEls = Array.from(document.querySelectorAll('.f-irpj-q-val-csll'));

      const quotasConfig = vencEls.map((el, i) => ({
        quota: i + 1,
        ativa: ativasEls[i] ? ativasEls[i].checked : true,
        data_vencimento: el.value,
        valor_irpj: Number(valIrpjEls[i]?.value || 0),
        valor_csll: Number(valCsllEls[i]?.value || 0)
      }));

      if (!quotasConfig.some(q => q.ativa)) {
        this.showToast('Mantenha ao menos uma quota marcada para gerar no Protocolo.', 'error');
        return;
      }

      const res = window.zgestorDB.salvarApuracaoIrpjCsllTrimestral({
        tarefaId: tarefaId || null,
        empresaId: empId,
        trimestre: trim,
        ano,
        qtdQuotas: qtd,
        tributos,
        quotasConfig,
        semMovimento: false,
        modo
      });
      this.closeModal();
      this.showToast(
        modo === 'EM_ANDAMENTO'
          ? `Apuração do ${trim}º Trim/${ano} salva em andamento!`
          : `${res.guiasCriadas} guia(s) do ${trim}º Trim/${ano} gerada(s) no Controle de Guias / Protocolo!`,
        'success'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalEnvioDigitalGuias(canal = 'WHATSAPP', guiaIdUnico = null) {
    const ids = guiaIdUnico ? [guiaIdUnico] : (this.state.guiasSelecionadas || []);
    if (ids.length === 0) {
      this.showToast('Marque ao menos uma guia para registrar o envio.', 'error');
      return;
    }
    const db = window.zgestorDB;
    const user = db.getCurrentUser();
    const hoje = new Date().toISOString().slice(0, 10);
    const profiles = (db.data.profiles || []).filter(p => p.ativo);
    const nomeCanal = canal === 'EMAIL' ? 'E-mail' : 'WhatsApp';

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Registrar Envio via ${nomeCanal}</h3>
              <p class="text-xs text-slate-500">${ids.length} guia(s) selecionada(s)</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitEnvioDigitalGuias(event, '${canal}', '${guiaIdUnico || ''}')" class="space-y-3.5 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Quem enviou? *</label>
              <input
                id="f-env-dig-resp"
                type="text"
                required
                list="lista-usuarios-envio"
                value="${escapeHtml(user ? user.nome : '')}"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
              />
              <datalist id="lista-usuarios-envio">
                ${profiles.map(p => `<option value="${escapeHtml(p.nome)}">`).join('')}
              </datalist>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Data do Envio *</label>
              <input id="f-env-dig-data" type="date" required value="${hoje}" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold" />
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm cursor-pointer">
                Confirmar e Salvar Envio
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitEnvioDigitalGuias(e, canal, guiaIdUnico) {
    e.preventDefault();
    const resp = document.getElementById('f-env-dig-resp')?.value.trim();
    const dt = document.getElementById('f-env-dig-data')?.value;
    this.registrarEnvioDigitalSelecionadas(canal, guiaIdUnico || null, dt, resp);
    this.closeModal();
  },

  registrarEnvioDigitalSelecionadas(canal = 'WHATSAPP', guiaIdUnico = null, dataEnvio = null, responsavelNome = null) {
    try {
      const ids = guiaIdUnico ? [guiaIdUnico] : (this.state.guiasSelecionadas || []);
      if (ids.length === 0) {
        this.showToast('Marque ao menos uma guia para registrar o envio.', 'error');
        return;
      }
      const qtd = window.zgestorDB.registrarEnvioDigitalGuia(ids, canal, dataEnvio, responsavelNome);
      this.state.guiasSelecionadas = [];
      this.showToast(`${qtd} guia(s) registrada(s) como enviada(s) via ${canal === 'EMAIL' ? 'E-mail' : 'WhatsApp'}!`, 'success');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  arquivarProtocoloAssinado(protocoloId) {
    if (!confirm('Confirmar que o Office Boy retornou com este protocolo assinado e arquivar todas as guias do lote?')) return;
    try {
      const prot = window.zgestorDB.arquivarProtocoloAssinado(protocoloId);
      this.showToast(`Protocolo ${prot.codigo} arquivado como assinado!`, 'success');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalExcluirProtocolo(protocoloId) {
    const db = window.zgestorDB;
    const prot = (db.data.protocolos_guias || []).find(p => p.id === protocoloId);
    if (!prot) return;
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-rose-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div class="flex items-center gap-2 text-rose-700">
              <i data-lucide="alert-triangle" class="w-5 h-5"></i>
              <h3 class="text-base font-bold">Excluir Protocolo — ${prot.codigo}</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.confirmarExclusaoProtocolo(event, '${prot.id}')" class="space-y-4 mt-4 text-xs">
            <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
              <div class="font-bold">Atenção! Confirmação de Segurança Obrigatória:</div>
              <p>Este protocolo possui <strong>${(prot.guia_ids || []).length} guia(s)</strong> vinculada(s). Ao excluir, ele será removido do arquivo e as guias voltarão para o status <strong>Pendente de Envio</strong>.</p>
            </div>

            <label class="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <input id="f-conf-exc-prot" type="checkbox" required class="w-4 h-4 mt-0.5 rounded text-rose-600" />
              <span class="font-bold text-slate-800">Sim, tenho certeza de que desejo excluir o protocolo ${prot.codigo}.</span>
            </label>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-sm cursor-pointer">
                Confirmar Exclusão
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  confirmarExclusaoProtocolo(e, protocoloId) {
    e.preventDefault();
    const cb = document.getElementById('f-conf-exc-prot');
    if (!cb || !cb.checked) {
      this.showToast('Marque a caixa de confirmação para excluir o protocolo.', 'error');
      return;
    }
    try {
      const prot = window.zgestorDB.excluirProtocoloOfficeBoy(protocoloId);
      this.closeModal();
      this.showToast(`Protocolo ${prot.codigo} excluído com sucesso.`, 'info');
      this.renderContentOnly();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // MÓDULO INTELIGÊNCIA ARTIFICIAL & ASSISTENTE CONTÁBIL (Z-IA)
  // ===========================================================================
  setSubTabIA(tab) {
    this.state.subTabIA = tab;
    this.renderContentOnly();
  },

  toggleCardConfigIA() {
    const card = document.getElementById('card-config-ia');
    if (card) card.classList.toggle('hidden');
  },

  setProvedorIA(provedor) {
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    db.salvarEscritorioConfig({
      ia_config: {
        ...(esc.ia_config || {}),
        provedor
      }
    });
    this.showToast(`Provedor de IA ativo alterado para: ${provedor === 'openai' ? 'OpenAI (ChatGPT)' : 'Google Gemini'}`, 'info');
    this.renderContentOnly();
  },

  salvarChaveIA(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('f-ia-apikey');
    const modelo = document.getElementById('f-ia-modelo')?.value || 'gemini-2.5-flash';
    const chave = input ? input.value.trim() : '';
    if (!chave) {
      this.showToast('Informe uma chave de API Google Gemini válida para salvar.', 'error');
      return;
    }
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    db.salvarEscritorioConfig({
      ia_config: {
        ...(esc.ia_config || {}),
        gemini_api_key: chave,
        api_key: chave,
        gemini_modelo: modelo,
        ativo: true,
        atualizado_em: new Date().toISOString()
      }
    });
    this.showToast('Chave Google Gemini salva com sucesso!', 'success');
    this.renderContentOnly();
  },

  removerChaveIA() {
    if (!confirm('Deseja realmente remover a Chave de API Google Gemini?')) return;
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    db.salvarEscritorioConfig({
      ia_config: {
        ...(esc.ia_config || {}),
        gemini_api_key: '',
        api_key: '',
        atualizado_em: new Date().toISOString()
      }
    });
    this.showToast('Chave Google Gemini desvinculada.', 'info');
    this.renderContentOnly();
  },

  toggleVerChaveIA() {
    const input = document.getElementById('f-ia-apikey');
    if (input) input.type = input.type === 'password' ? 'text' : 'password';
  },

  salvarChaveOpenAI(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('f-ia-openaikey');
    const modelo = document.getElementById('f-ia-openai-modelo')?.value || 'gpt-4o-mini';
    const chave = input ? input.value.trim() : '';
    if (!chave) {
      this.showToast('Informe uma chave de API OpenAI válida (iniciando com sk-).', 'error');
      return;
    }
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    db.salvarEscritorioConfig({
      ia_config: {
        ...(esc.ia_config || {}),
        openai_api_key: chave,
        openai_modelo: modelo,
        ativo: true,
        atualizado_em: new Date().toISOString()
      }
    });
    this.showToast('Chave da OpenAI (ChatGPT) salva com sucesso!', 'success');
    this.renderContentOnly();
  },

  removerChaveOpenAI() {
    if (!confirm('Deseja realmente remover a Chave de API OpenAI?')) return;
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    db.salvarEscritorioConfig({
      ia_config: {
        ...(esc.ia_config || {}),
        openai_api_key: '',
        atualizado_em: new Date().toISOString()
      }
    });
    this.showToast('Chave OpenAI desvinculada.', 'info');
    this.renderContentOnly();
  },

  toggleVerChaveOpenAI() {
    const input = document.getElementById('f-ia-openaikey');
    if (input) input.type = input.type === 'password' ? 'text' : 'password';
  },

  async testarConexaoIA() {
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    const apiKey = (esc.ia_config && (esc.ia_config.gemini_api_key || esc.ia_config.api_key)) ? (esc.ia_config.gemini_api_key || esc.ia_config.api_key).trim() : '';
    if (!apiKey) {
      this.showToast('Cadastre uma chave de API Gemini antes de testar a conexão.', 'error');
      return;
    }
    const rawModelo = esc.ia_config?.gemini_modelo || 'gemini-2.5-flash';
    const modelo = rawModelo.startsWith('gemini-1.5-') ? 'gemini-2.5-flash' : rawModelo;
    this.showToast(`Testando conexão com a Google Gemini API (${modelo})...`, 'info');
    try {
      const tentarModelo = async (m) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Responda apenas: OK' }] }]
        })
      });
      let res = await tentarModelo(modelo);
      if (res.status === 404 && modelo !== 'gemini-2.0-flash') {
        res = await tentarModelo('gemini-2.0-flash');
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `Erro HTTP ${res.status}`);
      }
      this.showToast('Conexão com Google Gemini API realizada com sucesso! Z-IA 100% operacional.', 'success');
    } catch (err) {
      this.showToast(`Falha ao conectar com o Google Gemini: ${err.message}`, 'error');
    }
  },

  async testarConexaoOpenAI() {
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    const apiKey = (esc.ia_config && esc.ia_config.openai_api_key) ? esc.ia_config.openai_api_key.trim() : '';
    if (!apiKey) {
      this.showToast('Cadastre uma chave de API OpenAI antes de testar a conexão.', 'error');
      return;
    }
    const modelo = esc.ia_config.openai_modelo || 'gpt-4o-mini';
    this.showToast(`Testando conexão com a OpenAI API (${modelo})...`, 'info');
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: modelo,
          messages: [{ role: 'user', content: 'Responda apenas: OK' }],
          max_tokens: 10
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `Erro HTTP ${res.status}`);
      }
      this.showToast('Conexão com a OpenAI API (ChatGPT) realizada com sucesso!', 'success');
    } catch (err) {
      this.showToast(`Falha ao conectar com a OpenAI: ${err.message}`, 'error');
    }
  },

  async chamarGeminiAPI(prompt, systemInstruction = '') {
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    const apiKey = (esc.ia_config && (esc.ia_config.gemini_api_key || esc.ia_config.api_key)) ? (esc.ia_config.gemini_api_key || esc.ia_config.api_key).trim() : '';
    if (!apiKey) return null;
    const rawModelo = esc.ia_config?.gemini_modelo || 'gemini-2.5-flash';
    const modelo = rawModelo.startsWith('gemini-1.5-') ? 'gemini-2.5-flash' : rawModelo;

    try {
      const body = { contents: [{ parts: [{ text: prompt }] }] };
      if (systemInstruction) body.systemInstruction = { parts: [{ text: systemInstruction }] };
      const enviar = async (m) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      let res = await enviar(modelo);
      if (res.status === 404 && modelo !== 'gemini-2.0-flash') {
        res = await enviar('gemini-2.0-flash');
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${res.status}`);
      }
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
    } catch (e) {
      console.warn('Erro ao chamar Gemini API:', e);
      return null;
    }
  },

  async chamarOpenAIAPI(prompt, systemInstruction = '') {
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    const apiKey = (esc.ia_config && esc.ia_config.openai_api_key) ? esc.ia_config.openai_api_key.trim() : '';
    if (!apiKey) return null;
    const modelo = esc.ia_config.openai_modelo || 'gpt-4o-mini';

    try {
      const messages = [];
      if (systemInstruction) {
        messages.push({ role: 'system', content: systemInstruction });
      }
      messages.push({ role: 'user', content: prompt });

      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: modelo,
          messages,
          temperature: 0.7
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return data.choices?.[0]?.message?.content || null;
    } catch (e) {
      console.warn('Erro ao chamar OpenAI API:', e);
      return null;
    }
  },

  async chamarIA(prompt, systemInstruction = '') {
    const db = window.zgestorDB;
    const esc = db.getEscritorioConfig();
    const provedor = (esc.ia_config && esc.ia_config.provedor) || 'gemini';

    if (provedor === 'openai') {
      const resOpenAI = await this.chamarOpenAIAPI(prompt, systemInstruction);
      if (resOpenAI) return resOpenAI;
      const resGemini = await this.chamarGeminiAPI(prompt, systemInstruction);
      if (resGemini) return resGemini;
    } else {
      const resGemini = await this.chamarGeminiAPI(prompt, systemInstruction);
      if (resGemini) return resGemini;
      const resOpenAI = await this.chamarOpenAIAPI(prompt, systemInstruction);
      if (resOpenAI) return resOpenAI;
    }
    return null;
  },

  async gerarDiagnosticoIA() {
    const db = window.zgestorDB;
    const comp = this.state.competencia || '10/2026';
    const sub = db.obterMesSubsequente(comp);

    const tarefasComp = (db.data.tarefas || []).filter(t => t.competencia === comp);
    const pendentes = tarefasComp.filter(t => t.status !== 'CONCLUIDA' && !t.data_entrega);
    const cnds = db.getCNDs ? db.getCNDs() : [];
    const cndsAlertas = cnds.filter(c => {
      const st = db.calcularStatusValidadeCND(c).codigo;
      return st === 'VENCIDA' || st === 'PENDENCIA' || st === 'VENCENDO';
    });
    const alvaras = db.getAlvaras ? db.getAlvaras() : [];
    const alvarasAlertas = alvaras.filter(a => {
      const st = db.calcularStatusAlvara(a).codigo;
      return st === 'VENCIDO' || st === 'VENCENDO';
    });
    const honorariosAbertos = (db.data.honorarios || []).filter(h => Number(h.saldo_aberto) > 0);
    const totalAberto = honorariosAbertos.reduce((sum, h) => sum + Number(h.saldo_aberto || 0), 0);

    this.showToast('Gerando diagnóstico executivo com Inteligência Artificial...', 'info');

    let recomendacaoIA = '';
    const promptDiag = `Atue como Auditor Contábil e Financeiro Sênior da Zioto Contabilidade. Analise o seguinte panorama da carteira do escritório na competência ${comp} (${sub.label}):
- Tarefas Pendentes no Mês: ${pendentes.length} de ${tarefasComp.length} obrigações totais.
- CNDs com Alertas ou Vencidas: ${cndsAlertas.length} certidões.
- Alvarás / Licenças Vencendo ou Vencidos: ${alvarasAlertas.length} alvarás.
- Honorários em Aberto: R$ ${totalAberto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em ${honorariosAbertos.length} faturas.
Elabore um Plano de Ação Executivo com 3 prioridades operacionais imediatas e 2 recomendações tributárias/financeiras para a liderança. Seja direto, prático e profissional.`;

    const respostaIA = await this.chamarIA(promptDiag);
    if (respostaIA) {
      recomendacaoIA = respostaIA;
    } else {
      recomendacaoIA = `**PLANO DE AÇÃO EXECUTIVO DA CARTEIRA (${comp} - Vencimentos ${sub.label}):**\n\n` +
        `1. **Prioridade Fiscal Imediata**: Focar na transmissão das declarações de apuração do Simples Nacional (PGDAS-D) e emissão das guias DAS até o dia 20 para evitar multas de mora aos clientes.\n` +
        `2. **Regularidade de Certidões e Alvarás**: Identificadas ${cndsAlertas.length} CNDs e ${alvarasAlertas.length} alvarás/licenças que exigem protocolo imediato de renovação para evitar travamento da atividade econômica dos clientes.\n` +
        `3. **Gestão do Contas a Receber**: Existem R$ ${totalAberto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em honorários com saldo em aberto. Recomendamos envio preventivo dos recibos com Chave PIX e cobrança cordial aos clientes com mais de 10 dias de atraso.\n` +
        `4. **Conformidade Trabalhista**: Fechamento tempestivo do eSocial e DCTFWeb antes do dia 15 para emissão do DARF Previdenciário.`;
    }

    const esc = db.getEscritorioConfig();
    const viaApiReal = Boolean(
      (esc.ia_config?.gemini_api_key || esc.ia_config?.api_key || esc.ia_config?.openai_api_key) && respostaIA
    );
    const geradoEm = new Date().toLocaleString('pt-BR');

    const escHtml = (v) => window.ZGestorViews.escapeHtml(v);
    this.state.iaDiagnosticoResultado = `
      <div class="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-indigo-100">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${viaApiReal ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'}">
              ${viaApiReal ? 'Análise via API IA em Tempo Real' : 'Diagnóstico Inteligente Z-IA'}
            </span>
            <span class="text-[11px] font-bold text-slate-700">Competência ${escHtml(comp)} (${escHtml(sub.label)})</span>
          </div>
          <span class="text-[11px] text-slate-500">Gerado em ${escHtml(geradoEm)}</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-2 rounded-xl bg-white border border-slate-200">
            <div class="text-[10px] font-bold text-slate-500 uppercase">Tarefas Pendentes</div>
            <div class="text-sm font-black text-slate-900">${pendentes.length} / ${tarefasComp.length}</div>
          </div>
          <div class="p-2 rounded-xl bg-white border border-slate-200">
            <div class="text-[10px] font-bold text-slate-500 uppercase">CNDs em Alerta</div>
            <div class="text-sm font-black text-amber-700">${cndsAlertas.length}</div>
          </div>
          <div class="p-2 rounded-xl bg-white border border-slate-200">
            <div class="text-[10px] font-bold text-slate-500 uppercase">Alvarás em Alerta</div>
            <div class="text-sm font-black text-rose-700">${alvarasAlertas.length}</div>
          </div>
          <div class="p-2 rounded-xl bg-white border border-slate-200">
            <div class="text-[10px] font-bold text-slate-500 uppercase">Honorários Abertos</div>
            <div class="text-sm font-black text-indigo-700">R$ ${totalAberto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-white border border-slate-200 whitespace-pre-line leading-relaxed text-xs text-slate-800">${escHtml(recomendacaoIA)}</div>
      </div>
    `;

    this.showToast('Diagnóstico executivo gerado com sucesso!', 'success');
    this.renderContentOnly();
  },

  async enviarMensagemChatIA(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('f-chat-ia-input');
    const texto = input ? input.value.trim() : '';
    if (!texto) return;

    if (!Array.isArray(this.state.iaChatHistorico)) {
      this.state.iaChatHistorico = [];
    }

    this.state.iaChatHistorico.push({
      role: 'user',
      content: texto,
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    });
    if (input) input.value = '';
    this.renderContentOnly();
    const box = document.getElementById('chat-ia-mensagens');
    if (box) box.scrollTop = box.scrollHeight;

    let resposta = '';
    const respostaIA = await this.chamarIA(texto, 'Você é o Consultor Tributário e Contábil Inteligente da Zioto Contabilidade (Z-IA). Forneça orientações precisas, fundamentadas na legislação brasileira (Simples Nacional, Lucro Presumido, CLT, IRPJ/CSLL, DCTFWeb, eSocial, PGDAS e Licenciamento/Alvarás) com clareza executiva.');

    if (respostaIA) {
      resposta = respostaIA;
    } else {
      const t = texto.toLowerCase();
      if (t.includes('fator r')) {
        resposta = `**Fator R no Simples Nacional (Art. 18 da LC 123/2006):**\nO Fator R é a razão entre a folha de pagamento (incluindo pró-labore e encargos) dos últimos 12 meses e a receita bruta acumulada no mesmo período (Folha ÷ Receita Bruta).\n- **Se Fator R ≥ 28%**: A atividade tributa pelo **Anexo III** (alíquota inicial de 6%), resultando em grande economia tributária.\n- **Se Fator R < 28%**: A atividade tributa pelo **Anexo V** (alíquota inicial de 15,5%).\n*Dica ZGESTOR*: Recomendamos simular o aumento do Pró-Labore do sócio para atingir o índice de 28% quando a margem for próxima.`;
      } else if (t.includes('alvará') || t.includes('licença') || t.includes('pesca') || t.includes('sanitário')) {
        resposta = `**Gestão de Alvarás e Licenças Operacionais:**\n- **Alvará de Funcionamento**: Exigido para toda empresa com estabelecimento físico ou virtual, renovado anualmente pela Prefeitura Municipal.\n- **Vigilância Sanitária (VISA)**: Obrigatório para clínicas médicas, distribuidoras de alimentos, restaurantes e indústrias químicas.\n- **Certificado de Petrecho de Pesca**: Licença emitida pelo Ministério da Pesca / IBAMA para embarcações e armadores comerciais, com renovação vinculada a vistorias técnicas e pagamento de taxas anuais.\n*Controle no ZGESTOR*: Registre o protocolo de renovação na aba 'Alvarás & Licenças' para manter a empresa com status 'Em Renovação' e evitar multas.`;
      } else if (t.includes('mei') || t.includes('desenquadramento')) {
        resposta = `**Desenquadramento de MEI para ME (Microempresa):**\nOcorre quando o faturamento anual ultrapassa R$ 81.000,00 ou quando a empresa contrata mais de 1 funcionário ou inclui sócio.\n- **Até 20% de excesso (até R$ 97.200,00)**: O desenquadramento tem efeitos a partir de 1º de janeiro do ano seguinte.\n- **Acima de 20% (mais de R$ 97.200,00)**: O desenquadramento é retroativo a 1º de janeiro do ano do excesso, exigindo recalcular os tributos no Simples Nacional.`;
      } else if (t.includes('inadimplente') || t.includes('cobrança') || t.includes('honorário')) {
        resposta = `**Modelo de Notificação Cordial de Honorários:**\n"Prezado(a) [Nome do Cliente], esperamos que esteja bem!\nIdentificamos em nosso financeiro que a fatura de honorários contábeis ref. à competência [Mês/Ano] com vencimento em [Data] consta em aberto no valor de R$ [Valor].\nPara sua comodidade, você pode efetuar o pagamento diretamente via Chave PIX: [Chave PIX]. Caso já tenha realizado o pagamento, por favor desconsidere este aviso ou nos envie o comprovante. Permanecemos à disposição!\nAtenciosamente, Equipe Zioto Contabilidade."`;
      } else {
        resposta = `**Orientação Z-IA Contábil:**\nRecebemos sua consulta: "*${texto}*".\nPara esta operação, consulte a regularidade cadastral da empresa e certidões na Prefeitura, SEFAZ e e-CAC.\n*Dica*: Configure sua Chave de API da OpenAI (ChatGPT) ou Google Gemini para respostas em tempo real com raciocínio profundo.`;
      }
    }

    this.state.iaChatHistorico.push({
      role: 'assistant',
      content: resposta,
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    });
  },

  enviarPerguntaSugeridaIA(texto) {
    const input = document.getElementById('f-chat-ia-input');
    if (input) input.value = texto;
    this.enviarMensagemChatIA();
  },

  limparChatIA() {
    this.state.iaChatHistorico = [];
    this.renderContentOnly();
  },

  gerarComunicadoIA() {
    const tipo = document.getElementById('f-comunicado-tipo')?.value || 'COBRANCA';
    const tom = document.getElementById('f-comunicado-tom')?.value || 'CORDIAL';
    const empId = document.getElementById('f-comunicado-empresa')?.value || '';
    const canal = document.getElementById('f-comunicado-canal')?.value || 'WHATSAPP';
    const db = window.zgestorDB;
    const emp = db.data.empresas.find(e => e.id === empId) || db.data.empresas[0];
    const esc = db.getEscritorioConfig();
    const chavePix = esc.chave_pix_padrao || esc.email_financeiro || 'financeiro@ziotocontabilidade.com.br';

    let msg = '';
    const clienteNome = emp ? (emp.responsavel_legal || emp.nome_fantasia) : 'Cliente';
    const empresaNome = emp ? emp.nome_fantasia : 'Sua Empresa';

    if (tipo === 'COBRANCA') {
      const valorHon = emp ? Number(emp.valor_honorario_padrao || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00';
      msg = `Olá, ${clienteNome}! Tudo bem?\n\nPassando para lembrar que a fatura de honorários contábeis da *${empresaNome}* ref. a este mês já está disponível para pagamento no valor de *R$ ${valorHon}*.\n\nPara facilitar, você pode pagar direto via Chave PIX:\n🔑 *${chavePix}*\n\nQualquer dúvida estamos à disposição!\nEquipe ${esc.nome_escritorio}.`;
    } else if (tipo === 'GUIAS') {
      msg = `Prezado(a) ${clienteNome},\n\nInformamos que as guias de impostos (DAS / DARF / FGTS) da empresa *${empresaNome}* relativas à competência atual já foram apuradas e disponibilizadas.\n\nLembramos que o vencimento ocorre nos próximos dias. Evite juros e multas efetuando o pagamento até a data limite.\n\nAtenciosamente,\n${esc.nome_escritorio}`;
    } else if (tipo === 'CND') {
      msg = `Prezado(a) ${clienteNome},\n\nInformamos que realizamos a verificação e atualização das Certidões Negativas de Débitos (CNDs) da empresa *${empresaNome}*.\n\nCaso precise dos arquivos em PDF para licitações, bancos ou fornecedores, estamos à disposição para encaminhar imediatamente.\n\nAtenciosamente,\n${esc.nome_escritorio}`;
    } else {
      msg = `Olá, ${clienteNome}!\n\nEstamos realizando o fechamento contábil e fiscal do mês da *${empresaNome}*.\n\nPedimos a gentileza de nos enviar por aqui os extratos bancários (em formato .OFX ou .PDF), notas fiscais e comprovantes de pagamento do período.\n\nMuito obrigado pela colaboração!\nEquipe ${esc.nome_escritorio}`;
    }

    this.state.comunicadoIAGerado = {
      tipo,
      tom,
      canal,
      telefone: emp ? emp.telefone : '',
      texto: msg
    };
    this.renderContentOnly();
  },

  copiarTextoComunicadoIA() {
    const txtArea = document.getElementById('f-comunicado-resultado');
    const texto = (txtArea && txtArea.value.trim()) ? txtArea.value : (this.state.comunicadoIAGerado?.texto || '');
    if (!texto) {
      this.showToast('Nenhum comunicado gerado para copiar.', 'error');
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto);
    }
    this.showToast('Texto do comunicado copiado para a área de transferência!', 'success');
  },

  abrirWhatsAppComunicadoIA() {
    const txtArea = document.getElementById('f-comunicado-resultado');
    const texto = (txtArea && txtArea.value.trim()) ? txtArea.value : (this.state.comunicadoIAGerado?.texto || '');
    if (!texto) {
      this.showToast('Gere o comunicado antes de abrir no WhatsApp.', 'error');
      return;
    }
    const tel = (this.state.comunicadoIAGerado?.telefone || '').replace(/\D/g, '');
    const url = tel ? `https://wa.me/55${tel}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank');
  },

  gerarRespostaChamadoIA(registroId) {
    const db = window.zgestorDB;
    const r = (db.data.central_cliente_registros || []).find(x => x.id === registroId);
    if (!r) return;

    let sugestao = '';
    const desc = (r.descricao || '').toLowerCase();
    if (desc.includes('guia') || desc.includes('imposto') || desc.includes('das')) {
      sugestao = `Olá! A guia solicitada já foi verificada e disponibilizada na aba 'Guias de Impostos' do seu Portal com todos os códigos de barras e QR Code PIX para pagamento tempestivo.`;
    } else if (desc.includes('cnd') || desc.includes('certidão')) {
      sugestao = `Olá! Realizamos a emissão e validação da certidão negativa solicitada. O arquivo PDF oficial já se encontra anexado na aba 'Controle de CNDs' do seu Portal.`;
    } else if (desc.includes('alvará') || desc.includes('licença')) {
      sugestao = `Olá! A documentação do alvará solicitado foi localizada e anexada na aba 'Alvarás & Licenças' do seu Portal com a respectiva certidão de regularidade.`;
    } else {
      sugestao = `Prezado(a) cliente, confirmamos o recebimento de sua solicitação referente a "${r.titulo}". Nossa equipe técnica contábil já realizou a análise necessária e o procedimento foi concluído com sucesso.`;
    }

    r.resposta_contabilidade = sugestao;
    r.status = 'CONCLUIDO';
    db.saveLocalData();
    this.showToast('Resposta gerada pela IA aplicada com sucesso!', 'success');
    this.renderContentOnly();
  },

  // ===========================================================================
  // MÓDULO DE ALVARÁS & LICENÇAS OPERACIONAIS
  // ===========================================================================
  setFiltroAlvaraEmpresa(empId) {
    this.state.filtroAlvaraEmpresa = empId;
    this.renderContentOnly();
  },

  setFiltroAlvaraTipo(tipo) {
    this.state.filtroAlvaraTipo = tipo;
    this.renderContentOnly();
  },

  setFiltroAlvaraStatus(status) {
    this.state.filtroAlvaraStatus = status;
    this.renderContentOnly();
  },

  setFiltroAlvaraBusca(busca) {
    this.state.filtroAlvaraBusca = busca;
    this.renderContentOnly();
  },

  openModalNovoAlvara(alvaraId = null, empresaPre = null) {
    const db = window.zgestorDB;
    const empresas = db.data.empresas.filter(e => !e.cadastro_excluido);
    const alv = alvaraId ? (db.data.alvaras || []).find(a => a.id === alvaraId) : null;
    const empPadrao = empresaPre || (alv ? alv.empresa_id : (empresas[0]?.id || ''));

    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                ${alv ? 'Editar Alvará / Licença' : 'Cadastrar Novo Alvará ou Licença'}
              </h3>
              <p class="text-xs text-slate-500">Alvarás de funcionamento, vigilância sanitária, petrechos de pesca e licenças</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitFormAlvara(event)" class="space-y-3.5 mt-4 text-xs">
            <input type="hidden" id="f-alv-id" value="${alv ? alv.id : ''}" />

            <div>
              <label class="block font-bold text-slate-700 mb-1">Empresa Vinculada *</label>
              ${window.ZGestorViews.renderSeletorEmpresaBusca({
                uid: 'modal-alv-emp',
                inputId: 'f-alv-empresa',
                selectedId: empPadrao,
                placeholder: 'Digite código, razão social ou CNPJ...'
              })}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Tipo de Licença *</label>
                <select id="f-alv-tipo" onchange="ZGestorApp.aoTrocarTipoAlvara(this.value)" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-medium">
                  <option value="FUNCIONAMENTO" ${alv?.tipo === 'FUNCIONAMENTO' ? 'selected' : ''}>Alvará de Funcionamento (Prefeitura)</option>
                  <option value="SANITARIO" ${alv?.tipo === 'SANITARIO' ? 'selected' : ''}>Vigilância Sanitária (VISA)</option>
                  <option value="PESCA" ${alv?.tipo === 'PESCA' ? 'selected' : ''}>Certificado de Petrecho de Pesca</option>
                  <option value="BOMBEIROS" ${alv?.tipo === 'BOMBEIROS' ? 'selected' : ''}>Corpo de Bombeiros (AVCB / CLCB)</option>
                  <option value="AMBIENTAL" ${alv?.tipo === 'AMBIENTAL' ? 'selected' : ''}>Licença Ambiental</option>
                  <option value="OUTRO" ${alv?.tipo === 'OUTRO' || !alv ? 'selected' : ''}>Outra Licença Específica</option>
                </select>
              </div>

              <div>
                <label class="block font-bold text-slate-700 mb-1">Nome / Identificação do Alvará *</label>
                <input
                  id="f-alv-nome"
                  type="text"
                  required
                  value="${escapeHtml(alv ? alv.nome : 'Alvará de Licença e Funcionamento')}"
                  placeholder="Ex: Certificado de Petrecho de Pesca nº 402"
                  class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Órgão Emissor Competente *</label>
                <input
                  id="f-alv-orgao"
                  type="text"
                  required
                  value="${escapeHtml(alv ? alv.orgao_emissor : 'Prefeitura Municipal')}"
                  placeholder="Ex: Ministério da Pesca / IBAMA ou Vigilância Sanitária"
                  class="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label class="block font-bold text-slate-700 mb-1">Nº do Alvará / Inscrição / Processo</label>
                <input
                  id="f-alv-numero"
                  type="text"
                  value="${escapeHtml(alv?.numero_documento || '')}"
                  placeholder="Ex: 2026-ALV-9842"
                  class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Data de Emissão</label>
                <input
                  id="f-alv-emissao"
                  type="date"
                  value="${alv?.data_emissao || ''}"
                  class="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label class="block font-bold text-slate-700 mb-1">Data de Vencimento / Renovação</label>
                <input
                  id="f-alv-vencimento"
                  type="date"
                  value="${alv?.data_vencimento || ''}"
                  ${alv?.indeterminado ? 'disabled' : ''}
                  class="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                />
                <label class="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    id="f-alv-indeterminado"
                    type="checkbox"
                    ${alv?.indeterminado ? 'checked' : ''}
                    onchange="document.getElementById('f-alv-vencimento').disabled = this.checked;"
                    class="rounded text-indigo-600"
                  />
                  <span>Validade Indeterminada / Isento de Renovação Anual</span>
                </label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Status Operacional</label>
                <select id="f-alv-status" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white font-bold">
                  <option value="VIGENTE" ${alv?.status === 'VIGENTE' ? 'selected' : ''}>Vigente / Regular</option>
                  <option value="EM_RENOVACAO" ${alv?.status === 'EM_RENOVACAO' ? 'selected' : ''}>Em Processo de Renovação</option>
                  <option value="VENCENDO" ${alv?.status === 'VENCENDO' ? 'selected' : ''}>Vencendo em breve</option>
                  <option value="VENCIDO" ${alv?.status === 'VENCIDO' ? 'selected' : ''}>Vencido / Expirado</option>
                  <option value="DISPENSADO" ${alv?.status === 'DISPENSADO' ? 'selected' : ''}>Dispensado / Não Aplicável</option>
                </select>
              </div>

              <div>
                <label class="block font-bold text-slate-700 mb-1">Protocolo de Renovação (se houver)</label>
                <input
                  id="f-alv-protocolo"
                  type="text"
                  value="${escapeHtml(alv?.protocolo_renovacao || '')}"
                  placeholder="Ex: PROT-2026/89412"
                  class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-blue-700 font-bold"
                />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Anexar Documento do Alvará (PDF ou Imagem até 15MB)</label>
              <input
                id="f-alv-arquivo"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              />
              <div class="mt-1 text-[10.5px] text-emerald-800 font-semibold">
                ☁️ Arquivamento Seguro no Cofre Digital ZGestor (Nuvem Supabase + IndexedDB, sem limite de cache do navegador)
              </div>
              ${alv?.anexo_nome ? `
                <div class="mt-1 text-[11px] text-emerald-700 flex items-center gap-1 font-semibold">
                  ✓ Arquivo atual arquivado: ${escapeHtml(alv.anexo_nome)}
                </div>
              ` : ''}
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações e Exigências do Órgão</label>
              <textarea
                id="f-alv-obs"
                rows="2"
                placeholder="Ex: Vistoria anual agendada para novembro. Apresentar laudo técnico e taxa paga."
                class="w-full rounded-xl border border-slate-300 px-3 py-2"
              >${escapeHtml(alv?.observacoes || '')}</textarea>
            </div>

            <div class="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onclick="ZGestorApp.closeModal()"
                class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition cursor-pointer">
                Cancelar
              </button>
              <button
                type="submit"
                class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-600/20 flex items-center gap-1.5 transition cursor-pointer">
                <i data-lucide="save" class="w-4 h-4"></i>
                Salvar Alvará
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  aoTrocarTipoAlvara(tipo) {
    const nomeInput = document.getElementById('f-alv-nome');
    const orgaoInput = document.getElementById('f-alv-orgao');
    if (!nomeInput || !orgaoInput) return;

    if (tipo === 'FUNCIONAMENTO') {
      nomeInput.value = 'Alvará de Licença e Funcionamento';
      orgaoInput.value = 'Prefeitura Municipal';
    } else if (tipo === 'SANITARIO') {
      nomeInput.value = 'Alvará da Vigilância Sanitária (VISA)';
      orgaoInput.value = 'Vigilância Sanitária Municipal/Estadual';
    } else if (tipo === 'PESCA') {
      nomeInput.value = 'Certificado de Registro de Petrecho de Pesca';
      orgaoInput.value = 'Ministério da Pesca e Aquicultura / IBAMA';
    } else if (tipo === 'BOMBEIROS') {
      nomeInput.value = 'Auto de Vistoria do Corpo de Bombeiros (AVCB)';
      orgaoInput.value = 'Corpo de Bombeiros Militar';
    } else if (tipo === 'AMBIENTAL') {
      nomeInput.value = 'Licença Ambiental de Operação (LO)';
      orgaoInput.value = 'Órgão Ambiental Estadual / Municipal';
    }
  },

  async submitFormAlvara(e) {
    e.preventDefault();
    try {
      const db = window.zgestorDB;
      const id = document.getElementById('f-alv-id')?.value || null;
      const empresaId = document.getElementById('f-alv-empresa').value;
      const tipo = document.getElementById('f-alv-tipo').value;
      const nome = document.getElementById('f-alv-nome').value.trim();
      const orgao = document.getElementById('f-alv-orgao').value.trim();
      const numero = document.getElementById('f-alv-numero').value.trim();
      const emissao = document.getElementById('f-alv-emissao').value;
      const vencimento = document.getElementById('f-alv-vencimento').value;
      const indeterminado = document.getElementById('f-alv-indeterminado').checked;
      const status = document.getElementById('f-alv-status').value;
      const protocolo = document.getElementById('f-alv-protocolo').value.trim();
      const obs = document.getElementById('f-alv-obs').value.trim();

      const fileInput = document.getElementById('f-alv-arquivo');
      let anexoNome = null;
      let anexoTamanho = null;
      let anexoBase64 = null;

      if (fileInput && fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        const val = this.validarArquivoUpload(file, ['.pdf', '.png', '.jpg', '.jpeg'], 15);
        if (!val.valido) throw new Error(val.erro);
        anexoNome = file.name;
        anexoTamanho = file.size;
        anexoBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      const dados = {
        id,
        empresa_id: empresaId,
        tipo,
        nome,
        orgao_emissor: orgao,
        numero_documento: numero,
        data_emissao: emissao || null,
        data_vencimento: indeterminado ? null : (vencimento || null),
        indeterminado,
        status,
        protocolo_renovacao: protocolo,
        observacoes: obs
      };

      if (anexoBase64) {
        dados.anexo_nome = anexoNome;
        dados.anexo_tamanho = anexoTamanho;
        dados.anexo_base64 = anexoBase64;
      }

      db.salvarAlvara(dados);
      this.closeModal();
      this.showToast(`Alvará "${nome}" salvo com sucesso!`, 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirAlvara(alvaraId) {
    if (!confirm('Deseja realmente remover este alvará do sistema?')) return;
    window.zgestorDB.excluirAlvara(alvaraId);
    this.showToast('Alvará excluído com sucesso.', 'info');
    this.renderContentOnly();
  },

  abrirModalProtocoloAlvara(alvaraId) {
    const db = window.zgestorDB;
    const alv = (db.data.alvaras || []).find(a => a.id === alvaraId);
    if (!alv) return;

    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Registrar Protocolo de Renovação</h3>
              <p class="text-xs text-slate-500">${escapeHtml(alv.nome)}</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitProtocoloAlvara(event, '${alv.id}')" class="space-y-3.5 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Número do Protocolo do Pedido de Renovação *</label>
              <input
                id="f-prot-num"
                type="text"
                required
                value="${escapeHtml(alv.protocolo_renovacao || '')}"
                placeholder="Ex: 2026-PROT-109283"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold text-blue-700"
              />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Data do Protocolo *</label>
              <input
                id="f-prot-data"
                type="date"
                required
                value="${alv.data_protocolo || new Date().toISOString().slice(0, 10)}"
                class="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Observações da Renovação</label>
              <textarea
                id="f-prot-obs"
                rows="2"
                placeholder="Ex: Protocolo aberto na Prefeitura. Aguardando emissão da DAM."
                class="w-full rounded-xl border border-slate-300 px-3 py-2"
              ></textarea>
            </div>

            <div class="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-[11px]">
              Ao salvar o protocolo, o status do alvará mudará automaticamente para <strong>"Em Renovação"</strong>, resguardando o cliente em caso de fiscalização.
            </div>

            <div class="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onclick="ZGestorApp.closeModal()"
                class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition cursor-pointer">
                Cancelar
              </button>
              <button
                type="submit"
                class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 flex items-center gap-1.5 transition cursor-pointer">
                <i data-lucide="check" class="w-4 h-4"></i>
                Salvar Protocolo
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    this.agendarAtualizacaoRolagemHorizontal();
  },

  submitProtocoloAlvara(e, alvaraId) {
    e.preventDefault();
    const protocolo = document.getElementById('f-prot-num').value.trim();
    const dataProt = document.getElementById('f-prot-data').value;
    const obs = document.getElementById('f-prot-obs').value.trim();

    window.zgestorDB.registrarProtocoloAlvara(alvaraId, protocolo, dataProt, obs);
    this.closeModal();
    this.showToast('Protocolo de renovação gravado com sucesso!', 'success');
    this.renderContentOnly();
  },

  async visualizarArquivoAlvara(alvaraId) {
    const db = window.zgestorDB;
    const alv = (db.data.alvaras || []).find(a => a.id === alvaraId);
    if (!alv) return;
    const doc = await db.obterDocumentoSeguro({
      cofreId: alv.anexo_cofre_id || `cofre-alvara-${alv.id}`,
      inlineBase64: alv.anexo_base64,
      storageUrl: alv.anexo_url
    });
    if (!doc.ok) {
      this.showToast('Nenhum arquivo anexado a este alvará.', 'error');
      return;
    }
    this._abrirVisualizacaoDocumento(doc, `Alvará "${alv.anexo_nome || alv.nome}" aberto em nova aba!`);
  },

  async baixarArquivoAlvara(alvaraId) {
    const db = window.zgestorDB;
    const alv = (db.data.alvaras || []).find(a => a.id === alvaraId);
    if (!alv) return;
    const doc = await db.obterDocumentoSeguro({
      cofreId: alv.anexo_cofre_id || `cofre-alvara-${alv.id}`,
      inlineBase64: alv.anexo_base64,
      storageUrl: alv.anexo_url
    });
    if (!doc.ok) {
      this.showToast('Nenhum arquivo anexado a este alvará.', 'error');
      return;
    }
    const nome = alv.anexo_nome || `Alvara_${alv.tipo}.pdf`;
    this._dispararDownloadDocumento({ ...doc, nomeArquivo: nome }, false);
    this.showToast(`Download iniciado: ${nome}`, 'success');
  },

  // ===========================================================================
  // SELEÇÃO PERSONALIZADA DE RECIBOS PIX EM HONORÁRIOS (IMPRESSÃO EM LOTE)
  // ===========================================================================
  toggleSelecaoHonorario(honorarioId, marcado) {
    if (!honorarioId) return;
    const setSel = new Set(Array.isArray(this.state.honorariosSelecionados) ? this.state.honorariosSelecionados : []);
    if (marcado) setSel.add(honorarioId);
    else setSel.delete(honorarioId);
    this.state.honorariosSelecionados = Array.from(setSel);
    this.renderContentOnly();
  },

  _obterHonorariosVisiveisEmAberto() {
    const db = window.zgestorDB;
    const comp = this.state.competencia;
    const base = (db.data.honorarios || []).filter(h => h && h.competencia === comp);
    const fStatus = this.state.filtroHonorarioStatus || 'TODOS';
    const fTipo = this.state.filtroHonorarioTipo || 'TODOS';
    const fVenc = this.state.filtroHonorarioVencimento || 'TODOS';
    const fCanal = this.state.filtroHonorarioCanal || 'TODOS';
    const fPref = this.state.filtroHonorarioPreferencia || 'TODOS';
    const busca = (this.state.filtroHonorarioBusca || '').trim().toLowerCase();
    const buscaDigitos = busca.replace(/\D/g, '');

    return base.filter(h => {
      if (!h || Number(h.saldo_aberto) <= 0 || h.status === 'PAGO') return false;
      const emp = h.empresa_id ? (db.obterEmpresaSegura ? db.obterEmpresaSegura(h.empresa_id, h) : db.data.empresas.find(e => e.id === h.empresa_id)) : null;

      if (busca) {
        const cod = emp ? String(emp.codigo_interno || '').replace(/^#+/, '').toLowerCase() : '';
        const razao = emp ? (emp.razao_social || '').toLowerCase() : (h.nome_cliente || '').toLowerCase();
        const fantasia = emp ? (emp.nome_fantasia || '').toLowerCase() : '';
        const doc = (emp ? (emp.cnpj || '') : (h.documento_cliente || '')).toLowerCase();
        const docDigitos = doc.replace(/\D/g, '');
        const desc = (h.descricao_cobranca || '').toLowerCase();
        const bateTexto = cod.includes(busca) || razao.includes(busca) || fantasia.includes(busca) || doc.includes(busca) || desc.includes(busca);
        const bateDigitos = buscaDigitos.length >= 2 && (docDigitos.includes(buscaDigitos) || cod === buscaDigitos);
        if (!bateTexto && !bateDigitos) return false;
      }

      if (fTipo !== 'TODOS') {
        const tp = h.tipo_lancamento || 'MENSAL';
        if (tp !== fTipo && !(fTipo === 'DECIMO_TERCEIRO' && h.parcela_decimo)) return false;
      }

      if (fStatus === 'PENDENTES') {
        if (Number(h.saldo_aberto) <= 0 || h.status === 'PAGO') return false;
      } else if (fStatus === 'COM_SALDO_ANT') {
        if (Number(h.saldo_anterior || 0) <= 0) return false;
      } else if (fStatus !== 'TODOS' && h.status !== fStatus) {
        return false;
      }

      if (fVenc !== 'TODOS') {
        const diaBase = Number(h.dia_base_vencimento || (emp && emp.dia_vencimento_honorario) || Number(String(h.data_vencimento || '').slice(-2)));
        if (fVenc === 'DIA_10' && diaBase !== 10) return false;
        if (fVenc === 'DIA_20' && diaBase !== 20) return false;
        if (fVenc === 'OUTROS' && (diaBase === 10 || diaBase === 20)) return false;
      }

      if (fCanal !== 'TODOS') {
        const canalEfetivo = h.canal_pagamento || (emp && emp.canal_pagamento_padrao) || 'PIX_PRINCIPAL';
        if (canalEfetivo !== fCanal) return false;
      }

      if (fPref !== 'TODOS' && db.ehOperadorInterno && db.ehOperadorInterno()) {
        const prefObj = (emp && db.obterPreferenciaEnvioEmpresa) ? db.obterPreferenciaEnvioEmpresa(emp, comp) : null;
        const canalPref = (prefObj && prefObj.canal) ? prefObj.canal : 'NAO_DEFINIDO';
        if (canalPref !== fPref) return false;
      }
      return true;
    });
  },

  selecionarTodosHonorariosVisiveis(marcar = true) {
    const visiveis = this._obterHonorariosVisiveisEmAberto();
    const setSel = new Set(Array.isArray(this.state.honorariosSelecionados) ? this.state.honorariosSelecionados : []);
    if (marcar) {
      visiveis.forEach(h => setSel.add(h.id));
    } else {
      visiveis.forEach(h => setSel.delete(h.id));
    }
    this.state.honorariosSelecionados = Array.from(setSel);
    this.renderContentOnly();
  },

  limparSelecaoHonorarios() {
    this.state.honorariosSelecionados = [];
    this.renderContentOnly();
  },

  excluirEmpresaDaCarteira(id) {
    const db = window.zgestorDB;
    const empresa = db.data.empresas.find(e => e.id === id);
    if (!empresa || !window.confirm('Excluir ' + empresa.razao_social + ' da carteira e suspender as gerações automáticas? O histórico será preservado.')) return;
    try {
      db.excluirCadastroEmpresa(id);
      this.renderAll();
      this.showToast('Cadastro excluído da carteira.', 'success');
    } catch (err) { this.showToast(err.message, 'error'); }
  },

  excluirHonorariosSelecionados() {
    const db = window.zgestorDB;
    const selecionados = new Set(this.state.honorariosSelecionados);
    const ids = this._obterHonorariosVisiveisEmAberto().filter(h => selecionados.has(h.id)).map(h => h.id);
    if (!ids.length) return this.showToast('Selecione os honorários visíveis que deseja excluir.', 'info');
    if (!window.confirm('Excluir ' + ids.length + ' honorário(s) selecionado(s) e visível(is) de ' + this.state.competencia + '? Esta ação inclui as parcelas do 13º desses lançamentos.')) return;
    try {
      const total = db.excluirHonorariosEmLote(ids, this.state.competencia);
      this.state.honorariosSelecionados = [];
      this.renderAll();
      this.showToast(total + ' honorário(s) excluído(s).', 'success');
    } catch (err) { this.showToast(err.message, 'error'); }
  },

  imprimirHonorariosSelecionados() {
    const comp = this.state.competencia;
    const base = (window.zgestorDB.data.honorarios || []).filter(h => h && h.competencia === comp);
    const abertosSet = new Set(base.filter(h => Number(h.saldo_aberto) > 0 && h.status !== 'PAGO').map(h => h.id));
    const ids = (Array.isArray(this.state.honorariosSelecionados) ? this.state.honorariosSelecionados : []).filter(id => abertosSet.has(id));
    if (ids.length === 0) {
      this.showToast('Selecione ao menos um recibo com saldo em aberto para imprimir.', 'info');
      return;
    }
    window.ZGestorReports.imprimirLoteRecibosPixMes(comp, ids);
  },

  aoMudarFormaPagamentoHonorario(forma) {
    const selConta = document.getElementById('f-pag-conta');
    if (!selConta) return;
    if (forma === 'Dinheiro') {
      selConta.value = 'Dinheiro / Espécie';
    } else if (selConta.value === 'Dinheiro / Espécie') {
      selConta.value = 'Conta PJ Principal';
    }
  },

  // ===========================================================================
  // MODAL DE RELATÓRIO NFS-e SEPARADO POR CONTA + PLANILHA MODELO AUTOMÁTICA
  // Colunas exatas da Planilha Principal: CNPJ / CPF | Nome | Valor
  // ===========================================================================
  openModalRelatorioHonorarios() {
    try {
      const salvo = localStorage.getItem('zgestor_rel_hon_ordem_custom');
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) this.state.relatorioHonorarioOrdemManual = parsed;
      }
    } catch (_) {}
    this.state.relatorioHonorarioBuscaManual = '';
    this._renderModalRelatorioHonorarios();
  },

  setOrdemRelatorioHonorario(ordem) {
    this.state.relatorioHonorarioOrdem = ordem || 'ALFABETICA';
    this._renderModalRelatorioHonorarios();
  },

  setCriterioCustomRelatorioHonorario(criterio) {
    this.state.relatorioHonorarioCriterioCustom = criterio || 'SALDO_ABERTO_DESC';
    this._renderModalRelatorioHonorarios();
  },

  setBuscaManualRelatorioHonorario(valor) {
    this.state.relatorioHonorarioBuscaManual = valor || '';
    this._renderModalRelatorioHonorarios();
  },

  moverItemOrdemManualHonorario(chave, direcao) {
    const db = window.zgestorDB;
    const comp = this.state.competencia;
    const listaComp = (db.data.honorarios || []).filter(h => h.competencia === comp);
    const chavesAtuais = [...new Set(listaComp.map(h => h.empresa_id || h.id))];
    let ordem = Array.isArray(this.state.relatorioHonorarioOrdemManual) ? [...this.state.relatorioHonorarioOrdemManual] : [];
    ordem = ordem.filter(k => chavesAtuais.includes(k));
    chavesAtuais.forEach(k => { if (!ordem.includes(k)) ordem.push(k); });

    const idx = ordem.indexOf(chave);
    if (idx === -1) return;
    if (direcao === 'TOP' && idx > 0) {
      ordem.splice(idx, 1);
      ordem.unshift(chave);
    } else if (direcao === 'UP' && idx > 0) {
      [ordem[idx - 1], ordem[idx]] = [ordem[idx], ordem[idx - 1]];
    } else if (direcao === 'DOWN' && idx < ordem.length - 1) {
      [ordem[idx + 1], ordem[idx]] = [ordem[idx], ordem[idx + 1]];
    }
    this.state.relatorioHonorarioOrdemManual = ordem;
    try { localStorage.setItem('zgestor_rel_hon_ordem_custom', JSON.stringify(ordem)); } catch (_) {}
    this._renderModalRelatorioHonorarios();
  },

  emitirRelatorioHonorariosConfirmado() {
    this.closeModal();
    window.ZGestorReports.emitirRelatorioAba('honorarios', this.state);
  },

  _renderModalRelatorioHonorarios() {
    const modal = document.getElementById('modal-root');
    if (!modal) return;
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const comp = this.state.competencia;
    const ordem = this.state.relatorioHonorarioOrdem || 'ALFABETICA';
    const criterioCustom = this.state.relatorioHonorarioCriterioCustom || 'SALDO_ABERTO_DESC';
    const busca = (this.state.relatorioHonorarioBuscaManual || '').trim().toLowerCase();

    const listaComp = (db.data.honorarios || []).filter(h => h.competencia === comp);
    const chavesAtuais = [...new Set(listaComp.map(h => h.empresa_id || h.id))];
    let ordemManual = Array.isArray(this.state.relatorioHonorarioOrdemManual) ? [...this.state.relatorioHonorarioOrdemManual] : [];
    ordemManual = ordemManual.filter(k => chavesAtuais.includes(k));
    chavesAtuais.forEach(k => { if (!ordemManual.includes(k)) ordemManual.push(k); });
    this.state.relatorioHonorarioOrdemManual = ordemManual;

    const itensManual = ordemManual.map((chave, idx) => {
      const h = listaComp.find(x => (x.empresa_id || x.id) === chave);
      if (!h) return null;
      const emp = db.obterEmpresaSegura ? db.obterEmpresaSegura(h.empresa_id, h) : db.data.empresas.find(e => e.id === h.empresa_id);
      const nome = V.nomeEmp ? V.nomeEmp(emp, { comCodigo: true, fallbackObj: h }) : (emp ? emp.razao_social : (h.nome_cliente || '—'));
      return { chave, idx, nome };
    }).filter(Boolean).filter(it => !busca || it.nome.toLowerCase().includes(busca));

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 class="text-base font-bold text-slate-900">Emitir Relatório Financeiro de Honorários</h3>
              <p class="text-[11px] text-slate-500">Competência ${comp} • Escolha a ordenação de emissão do relatório</p>
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="space-y-2">
            <label class="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${ordem === 'ALFABETICA' ? 'bg-indigo-50 border-indigo-400' : 'bg-slate-50 border-slate-200 hover:border-indigo-300'}">
              <input type="radio" name="rel-hon-ordem" value="ALFABETICA" ${ordem === 'ALFABETICA' ? 'checked' : ''} onchange="ZGestorApp.setOrdemRelatorioHonorario('ALFABETICA')" class="mt-0.5 accent-indigo-600" />
              <div>
                <div class="font-bold text-slate-900">Ordem Alfabética (A → Z)</div>
                <div class="text-[11px] text-slate-500">Ordena pelo nome / razão social do cliente, ignorando o número do código na frente.</div>
              </div>
            </label>

            <label class="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${ordem === 'ID_CLIENTE' ? 'bg-indigo-50 border-indigo-400' : 'bg-slate-50 border-slate-200 hover:border-indigo-300'}">
              <input type="radio" name="rel-hon-ordem" value="ID_CLIENTE" ${ordem === 'ID_CLIENTE' ? 'checked' : ''} onchange="ZGestorApp.setOrdemRelatorioHonorario('ID_CLIENTE')" class="mt-0.5 accent-indigo-600" />
              <div>
                <div class="font-bold text-slate-900">Ordem por Nº de ID do Cliente (Crescente)</div>
                <div class="text-[11px] text-slate-500">Ordena numericamente pelo código interno do cliente (ex: 7, 30, 101, 111...).</div>
              </div>
            </label>

            <label class="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${ordem === 'PERSONALIZADA' ? 'bg-purple-50 border-purple-400' : 'bg-slate-50 border-slate-200 hover:border-purple-300'}">
              <input type="radio" name="rel-hon-ordem" value="PERSONALIZADA" ${ordem === 'PERSONALIZADA' ? 'checked' : ''} onchange="ZGestorApp.setOrdemRelatorioHonorario('PERSONALIZADA')" class="mt-0.5 accent-purple-600" />
              <div class="flex-1">
                <div class="font-bold text-slate-900">Ordem Personalizada</div>
                <div class="text-[11px] text-slate-500">Escolha um critério financeiro ou defina manualmente a sequência exata dos clientes.</div>
              </div>
            </label>
          </div>

          ${ordem === 'PERSONALIZADA' ? `
            <div class="p-3.5 rounded-xl bg-purple-50/50 border border-purple-200 space-y-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">Critério da Ordem Personalizada:</label>
                <select onchange="ZGestorApp.setCriterioCustomRelatorioHonorario(this.value)" class="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white text-xs font-semibold">
                  <option value="SALDO_ABERTO_DESC" ${criterioCustom === 'SALDO_ABERTO_DESC' ? 'selected' : ''}>Maior Saldo em Aberto / Atrasados primeiro</option>
                  <option value="VENCIMENTO_ASC" ${criterioCustom === 'VENCIMENTO_ASC' ? 'selected' : ''}>Data de Vencimento (mais próximo primeiro)</option>
                  <option value="VALOR_MENSAL_DESC" ${criterioCustom === 'VALOR_MENSAL_DESC' ? 'selected' : ''}>Maior Valor Mensal primeiro</option>
                  <option value="MANUAL" ${criterioCustom === 'MANUAL' ? 'selected' : ''}>Ordem Manual Personalizada (reordenar clientes)</option>
                </select>
              </div>

              ${criterioCustom === 'MANUAL' ? `
                <div class="space-y-2">
                  <input
                    type="text"
                    value="${escapeHtml(this.state.relatorioHonorarioBuscaManual || '')}"
                    oninput="ZGestorApp.setBuscaManualRelatorioHonorario(this.value)"
                    placeholder="Buscar cliente para mover..."
                    class="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <div class="max-h-52 overflow-y-auto divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                    ${itensManual.map(it => `
                      <div class="px-3 py-2 flex items-center justify-between gap-2">
                        <span class="truncate font-semibold text-slate-800"><span class="font-mono text-slate-400 mr-1">${it.idx + 1}.</span>${escapeHtml(it.nome)}</span>
                        <div class="inline-flex items-center gap-1 shrink-0">
                          <button type="button" onclick="ZGestorApp.moverItemOrdemManualHonorario('${it.chave}', 'TOP')" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-purple-100 text-[10px] font-bold cursor-pointer" title="Enviar para o topo">Topo</button>
                          <button type="button" onclick="ZGestorApp.moverItemOrdemManualHonorario('${it.chave}', 'UP')" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-purple-100 text-[10px] font-bold cursor-pointer" title="Subir">↑</button>
                          <button type="button" onclick="ZGestorApp.moverItemOrdemManualHonorario('${it.chave}', 'DOWN')" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-purple-100 text-[10px] font-bold cursor-pointer" title="Descer">↓</button>
                        </div>
                      </div>
                    `).join('') || '<div class="p-3 text-center text-slate-400">Nenhum cliente encontrado.</div>'}
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
            <button type="button" onclick="ZGestorApp.emitirRelatorioHonorariosConfirmado()" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer">
              Emitir Relatório Financeiro →
            </button>
          </div>
        </div>
      </div>
    `;
  },

  openModalRelatorioNFSe(competencia) {
    const comp = competencia || this.state.competencia;
    this._nfseModalState = {
      competencia: comp,
      abaAtiva: 'CONTA_PRINCIPAL',
      agruparPorCliente: true,
      somenteDigitosDoc: false,
      ordemEmissao: 'PADRAO'
    };
    this._renderModalRelatorioNFSe();
  },

  setOpcaoModalNFSe(chave, valor) {
    if (!this._nfseModalState) return;
    this._nfseModalState[chave] = valor;
    this._renderModalRelatorioNFSe();
  },

  _renderModalRelatorioNFSe() {
    const st = this._nfseModalState || { competencia: this.state.competencia, abaAtiva: 'CONTA_PRINCIPAL', agruparPorCliente: true, somenteDigitosDoc: false };
    const db = window.zgestorDB;
    const V = window.ZGestorViews;
    const dados = db.obterDadosRelatorioNFSe(st.competencia, {
      agruparPorCliente: st.agruparPorCliente,
      somenteDigitosDoc: st.somenteDigitosDoc
    });

    const modal = document.getElementById('modal-root');
    if (!modal) return;

    const renderTabelaAba = () => {
      if (st.abaAtiva === 'CONTA_PRINCIPAL') {
        if (dados.linhasPlanilhaPrincipal.length === 0) {
          return `
            <div class="py-8 px-4 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Nenhum pagamento recebido na <strong>Conta Principal</strong> na competência ${escapeHtml(st.competencia)}.
            </div>
          `;
        }
        return `
          <div class="rounded-xl border border-emerald-300 overflow-hidden shadow-2xs">
            <div class="bg-emerald-800 text-white px-3.5 py-2 flex items-center justify-between text-[11px] font-bold">
              <span>Prévia Exata da Planilha Modelo p/ Emissão Automática de NFS-e (Somente Conta Principal)</span>
              <span>${dados.linhasPlanilhaPrincipal.length} linha(s) • Total: ${V.formatCurrency(dados.totais.contaPrincipal)}</span>
            </div>
            <div class="max-h-72 overflow-y-auto">
              <table class="w-full text-xs border-collapse">
                <thead class="sticky top-0 bg-emerald-700 text-white text-left font-bold">
                  <tr>
                    <th class="py-2 px-3 border-r border-emerald-600 w-44">CNPJ / CPF</th>
                    <th class="py-2 px-3 border-r border-emerald-600">Nome</th>
                    <th class="py-2 px-3 text-right w-36">Valor</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 bg-white">
                  ${dados.linhasPlanilhaPrincipal.map(l => `
                    <tr class="hover:bg-emerald-50/40">
                      <td class="py-2 px-3 font-mono font-semibold text-slate-800 border-r border-slate-100">${escapeHtml(l['CNPJ / CPF'] || '—')}</td>
                      <td class="py-2 px-3 font-bold text-slate-900 border-r border-slate-100">${escapeHtml(l['Nome'])}</td>
                      <td class="py-2 px-3 text-right font-extrabold text-emerald-900">${V.formatCurrency(l['Valor'])}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }

      const itens = st.abaAtiva === 'DINHEIRO' ? dados.dinheiro : dados.outrasContas;
      const tituloAba = st.abaAtiva === 'DINHEIRO'
        ? 'Recebimentos em Dinheiro / Espécie (Não entram na planilha de emissão da Conta Principal)'
        : 'Recebimentos em Outras Contas — Secundária / PF / Autônomo (Não entram na planilha da Conta Principal)';

      if (itens.length === 0) {
        return `
          <div class="py-8 px-4 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
            Nenhum recebimento registrado nesta categoria na competência ${escapeHtml(st.competencia)}.
          </div>
        `;
      }

      return `
        <div class="rounded-xl border border-slate-200 overflow-hidden">
          <div class="bg-slate-100 text-slate-800 px-3.5 py-2 text-[11px] font-bold border-b border-slate-200">
            ${tituloAba}
          </div>
          <div class="max-h-72 overflow-y-auto">
            <table class="w-full text-xs border-collapse bg-white">
              <thead class="sticky top-0 bg-slate-50 text-slate-600 text-left text-[11px] font-bold border-b border-slate-200">
                <tr>
                  <th class="py-2 px-3">CNPJ / CPF</th>
                  <th class="py-2 px-3">Nome</th>
                  <th class="py-2 px-3 text-center">Data Pagto</th>
                  <th class="py-2 px-3">Conta / Forma</th>
                  <th class="py-2 px-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${itens.map(it => `
                  <tr class="hover:bg-slate-50">
                    <td class="py-2 px-3 font-mono text-[11px] text-slate-700">${escapeHtml(it.cnpj_cpf_exibicao)}</td>
                    <td class="py-2 px-3 font-bold text-slate-900">${escapeHtml(it.nome_tomador)}</td>
                    <td class="py-2 px-3 text-center text-slate-600">${V.formatDate(it.data_pagamento)}</td>
                    <td class="py-2 px-3 text-[11px] text-slate-700">${escapeHtml(it.conta_exibicao)} (${escapeHtml(it.forma_exibicao)})</td>
                    <td class="py-2 px-3 text-right font-extrabold text-slate-900">${V.formatCurrency(it.valor)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    };

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-purple-700">Faturamento & Emissão Automática de Notas</span>
              <h3 class="text-lg font-extrabold text-slate-900">Relatório para Emissão de NFS-e — Competência ${escapeHtml(st.competencia)}</h3>
              <p class="text-xs text-slate-500 mt-0.5">Recebimentos separados entre <strong>Conta Principal (Emitir NFS-e)</strong>, <strong>Dinheiro</strong> e <strong>Outras Contas</strong>.</p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-2xl font-bold leading-none cursor-pointer">×</button>
          </div>

          <!-- 3 Cards Separados + Total Geral -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onclick="ZGestorApp.setOpcaoModalNFSe('abaAtiva', 'CONTA_PRINCIPAL')"
              class="text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${st.abaAtiva === 'CONTA_PRINCIPAL' ? 'bg-purple-50 border-purple-600 ring-2 ring-purple-200' : 'bg-white border-purple-200 hover:border-purple-400'}">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-extrabold uppercase text-purple-800">1. Conta Principal</span>
                <span class="px-1.5 py-0.5 rounded bg-purple-700 text-white text-[9px] font-black uppercase">Emitir NFS-e</span>
              </div>
              <div class="text-xl font-black text-purple-950 mt-1">${V.formatCurrency(dados.totais.contaPrincipal)}</div>
              <div class="text-[11px] text-purple-700 font-semibold mt-0.5">${dados.totais.qtdContaPrincipal} pagto(s) • ${dados.totais.clientesContaPrincipal} cliente(s)</div>
            </button>

            <button
              type="button"
              onclick="ZGestorApp.setOpcaoModalNFSe('abaAtiva', 'DINHEIRO')"
              class="text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${st.abaAtiva === 'DINHEIRO' ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200' : 'bg-white border-amber-200 hover:border-amber-400'}">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-extrabold uppercase text-amber-900">2. Em Dinheiro</span>
                <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-bold">Separado</span>
              </div>
              <div class="text-xl font-black text-amber-950 mt-1">${V.formatCurrency(dados.totais.dinheiro)}</div>
              <div class="text-[11px] text-amber-800 mt-0.5">${dados.totais.qtdDinheiro} recebimento(s) em espécie</div>
            </button>

            <button
              type="button"
              onclick="ZGestorApp.setOpcaoModalNFSe('abaAtiva', 'OUTRAS_CONTAS')"
              class="text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${st.abaAtiva === 'OUTRAS_CONTAS' ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200' : 'bg-white border-sky-200 hover:border-sky-400'}">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-extrabold uppercase text-sky-900">3. Outras Contas</span>
                <span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 text-[9px] font-bold">Separado</span>
              </div>
              <div class="text-xl font-black text-sky-950 mt-1">${V.formatCurrency(dados.totais.outrasContas)}</div>
              <div class="text-[11px] text-sky-800 mt-0.5">${dados.totais.qtdOutrasContas} recebimento(s) (Secund./PF)</div>
            </button>

            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span class="text-[10px] font-bold uppercase text-slate-600">Total Recebido no Mês</span>
              <div class="text-xl font-black text-slate-900 mt-1">${V.formatCurrency(dados.totais.geral)}</div>
              <div class="text-[11px] text-slate-500 mt-0.5">${dados.totais.qtdGeral} baixa(s) na competência</div>
            </div>
          </div>

          <!-- Opções da Planilha Modelo -->
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div class="flex flex-wrap items-center gap-4">
              <label class="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  ${st.agruparPorCliente ? 'checked' : ''}
                  onchange="ZGestorApp.setOpcaoModalNFSe('agruparPorCliente', this.checked)"
                  class="w-4 h-4 rounded text-purple-700 cursor-pointer"
                />
                <span>Somar pagamentos parciais do mesmo cliente em uma única nota</span>
              </label>
              <label class="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  ${st.somenteDigitosDoc ? 'checked' : ''}
                  onchange="ZGestorApp.setOpcaoModalNFSe('somenteDigitosDoc', this.checked)"
                  class="w-4 h-4 rounded text-purple-700 cursor-pointer"
                />
                <span>CNPJ / CPF apenas números</span>
              </label>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span>Ordenação do Relatório PDF:</span>
                <select
                  onchange="ZGestorApp.setOpcaoModalNFSe('ordemEmissao', this.value)"
                  class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 cursor-pointer">
                  <option value="PADRAO" ${(st.ordemEmissao || 'PADRAO') === 'PADRAO' ? 'selected' : ''}>Padrão</option>
                  <option value="DATA_PAGAMENTO_ASC" ${st.ordemEmissao === 'DATA_PAGAMENTO_ASC' ? 'selected' : ''}>Ordem de Pagamento (Mais antigo → recente)</option>
                  <option value="DATA_PAGAMENTO_DESC" ${st.ordemEmissao === 'DATA_PAGAMENTO_DESC' ? 'selected' : ''}>Ordem de Pagamento (Mais recente → antigo)</option>
                </select>
              </label>
              <span class="text-[11px] font-bold text-emerald-800">Colunas da Planilha: CNPJ / CPF • Nome • Valor</span>
            </div>
          </div>

          <!-- Tabela da Aba Selecionada -->
          ${renderTabelaAba()}

          <!-- Rodapé de Exportação -->
          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onclick="ZGestorApp.closeModal()"
              class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer">
              Fechar
            </button>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onclick="ZGestorReports.emitirRelatorioNFSe('${escapeHtml(st.competencia)}', '${escapeHtml(st.ordemEmissao || 'PADRAO')}')"
                class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer">
                <span>🖨️ Imprimir Relatório Separado (PDF)</span>
              </button>
              <button
                type="button"
                onclick="ZGestorApp.baixarPlanilhaModeloNFSe('${escapeHtml(st.competencia)}', 'csv')"
                class="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs cursor-pointer">
                📄 Baixar .CSV
              </button>
              <button
                type="button"
                onclick="ZGestorApp.baixarPlanilhaModeloNFSe('${escapeHtml(st.competencia)}', 'xlsx')"
                class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-md cursor-pointer">
                <span>📊 Baixar Planilha Modelo NFS-e (.xlsx)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  baixarPlanilhaModeloNFSe(competencia, formato = 'xlsx') {
    const st = this._nfseModalState || {
      competencia: competencia || this.state.competencia,
      agruparPorCliente: true,
      somenteDigitosDoc: false
    };
    const comp = competencia || st.competencia || this.state.competencia;
    const dados = window.zgestorDB.obterDadosRelatorioNFSe(comp, {
      agruparPorCliente: st.agruparPorCliente,
      somenteDigitosDoc: st.somenteDigitosDoc
    });

    if (dados.linhasPlanilhaPrincipal.length === 0) {
      this.showToast(`Nenhum pagamento recebido na Conta Principal em ${comp} para gerar a planilha de NFS-e.`, 'info');
      return;
    }

    const compSafe = String(comp).replace('/', '-');

    if (formato === 'xlsx' && window.XLSX && window.XLSX.utils) {
      const wb = window.XLSX.utils.book_new();

      // Aba 1 (Principal): Exatamente as 3 colunas solicitadas pelo usuário (CNPJ / CPF | Nome | Valor)
      const wsPrincipal = window.XLSX.utils.json_to_sheet(dados.linhasPlanilhaPrincipal, {
        header: ['CNPJ / CPF', 'Nome', 'Valor']
      });
      wsPrincipal['!cols'] = [{ wch: 22 }, { wch: 48 }, { wch: 16 }];
      for (let r = 1; r <= dados.linhasPlanilhaPrincipal.length; r++) {
        const cellValor = wsPrincipal[window.XLSX.utils.encode_cell({ r, c: 2 })];
        if (cellValor && typeof cellValor.v === 'number') {
          cellValor.z = '#,##0.00';
        }
      }
      window.XLSX.utils.book_append_sheet(wb, wsPrincipal, 'Emissao_NFSe');

      // Aba 2 (Auxiliar): Conferência separada Conta Principal x Dinheiro x Outras Contas
      if (dados.linhasConferenciaCompleta.length > 0) {
        const wsConf = window.XLSX.utils.json_to_sheet(dados.linhasConferenciaCompleta);
        wsConf['!cols'] = [
          { wch: 22 },
          { wch: 24 },
          { wch: 22 },
          { wch: 44 },
          { wch: 15 },
          { wch: 16 },
          { wch: 14 },
          { wch: 34 }
        ];
        window.XLSX.utils.book_append_sheet(wb, wsConf, 'Conferencia_Contas');
      }

      window.XLSX.writeFile(wb, `Planilha_Modelo_NFSe_Conta_Principal_${compSafe}.xlsx`);
      this.showToast(`Planilha modelo (.xlsx) gerada com ${dados.linhasPlanilhaPrincipal.length} nota(s) da Conta Principal!`, 'success');
      return;
    }

    // Fallback CSV compatível com Excel PT-BR (separador ponto-e-vírgula + BOM UTF-8)
    const escaparCsv = (val) => {
      const str = String(val ?? '');
      if (str.includes(';') || str.includes('"') || str.includes('\n')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };
    const linhasCsv = ['CNPJ / CPF;Nome;Valor'];
    dados.linhasPlanilhaPrincipal.forEach(l => {
      const valorPtBr = Number(l['Valor'] || 0).toFixed(2).replace('.', ',');
      linhasCsv.push([escaparCsv(l['CNPJ / CPF']), escaparCsv(l['Nome']), valorPtBr].join(';'));
    });

    const blob = new Blob(['\uFEFF' + linhasCsv.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Planilha_Modelo_NFSe_Conta_Principal_${compSafe}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.showToast(`Planilha modelo (.csv) gerada com ${dados.linhasPlanilhaPrincipal.length} nota(s) da Conta Principal!`, 'success');
  },

  // ===========================================================================
  // MODAL DO CARD "🔄 RETIFICAR" EM TAREFAS / OBRIGAÇÕES DE TRANSMISSÃO
  // ===========================================================================
  abrirModalRetificarLoteSelecionadas() {
    const ids = Array.isArray(this.state.tarefasSelecionadas) ? this.state.tarefasSelecionadas.filter(Boolean) : [];
    if (ids.length === 0) {
      this.showToast('Selecione ao menos uma obrigação para adicionar o card Retificar.', 'info');
      return;
    }
    this.openModalRetificarTarefa(ids);
  },

  openModalRetificarTarefa(tarefaIdOuLista) {
    const db = window.zgestorDB;
    const ids = Array.isArray(tarefaIdOuLista) ? tarefaIdOuLista : [tarefaIdOuLista];
    const tarefasAlvo = (db.data.tarefas || []).filter(t => t && ids.includes(t.id));
    if (tarefasAlvo.length === 0) return;

    this._retificarModalIds = tarefasAlvo.map(t => t.id);
    const primeira = tarefasAlvo[0];
    const emp = tarefasAlvo.length === 1 ? db.obterEmpresaSegura(primeira.empresa_id, primeira) : null;
    const jaEntregue = tarefasAlvo.every(t => db.obterStatusSimplesTarefa(t) === 'ENTREGUE');
    const ehDestda = tarefasAlvo.some(t => db.ehTarefaDestda && db.ehTarefaDestda(t));

    let acaoSugerida = 'MANTER';
    if (!jaEntregue) {
      acaoSugerida = ehDestda ? 'SEM_MOVIMENTO' : 'SEM_MOVIMENTO';
    }

    const motivoInicial = tarefasAlvo.length === 1 && primeira.motivo_retificacao
      ? primeira.motivo_retificacao
      : (ehDestda
        ? 'Transmitida sem movimento para não perder o prazo — retificar assim que apurar o ICMS.'
        : '');

    const sugestoes = [
      'Transmitida sem movimento para não perder o prazo — retificar assim que apurar o ICMS.',
      'Transmitida provisoriamente p/ cumprir prazo — retificar após envio das notas pelo cliente.',
      'Retificar declaração após conferência fiscal / fechamento definitivo.',
      'Aguardando diferença de alíquota / ST / movimentação complementar p/ retificar.'
    ];

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border-2 border-amber-300 max-h-[92vh] overflow-y-auto">
          <div class="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-black uppercase tracking-wider">🔄 Card de Lembrete</span>
              <h3 class="text-base font-extrabold text-slate-900 mt-1">
                ${tarefasAlvo.length > 1 ? `Marcar ${tarefasAlvo.length} Obrigações p/ Retificar` : `Colocar Card "Retificar" na Obrigação`}
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">
                ${tarefasAlvo.length === 1
                  ? `${escapeHtml(emp ? (emp.razao_social || emp.nome_fantasia) : 'Empresa')} — <strong>${escapeHtml(primeira.titulo)}</strong> (${escapeHtml(primeira.competencia)})`
                  : `Competência ${escapeHtml(this.state.competencia)} — O card laranja "🔄 Retificar" ficará visível nas empresas selecionadas.`}
              </p>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>

          <form onsubmit="ZGestorApp.submitRetificarTarefa(event)" class="space-y-4 mt-4 text-xs">
            <div>
              <label class="block font-bold text-slate-800 mb-1.5">O que deseja fazer com a transmissão agora? *</label>
              <div class="space-y-2">
                <label class="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition hover:bg-amber-50/50 border-slate-200">
                  <input type="radio" name="f-retificar-acao" value="SEM_MOVIMENTO" ${acaoSugerida === 'SEM_MOVIMENTO' ? 'checked' : ''} class="mt-0.5 text-amber-600" />
                  <div>
                    <div class="font-extrabold text-slate-900">Transmitir SEM MOVIMENTO agora + colocar card "🔄 Retificar"</div>
                    <div class="text-[11px] text-slate-500">Ideal p/ não perder o prazo (ex: DeSTDA) e lembrar de retificar assim que apurar o imposto.</div>
                  </div>
                </label>

                <label class="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition hover:bg-emerald-50/50 border-slate-200">
                  <input type="radio" name="f-retificar-acao" value="ENTREGUE_NORMAL" ${acaoSugerida === 'ENTREGUE_NORMAL' ? 'checked' : ''} class="mt-0.5 text-emerald-600" />
                  <div>
                    <div class="font-extrabold text-slate-900">Transmitir NORMAL agora + colocar card "🔄 Retificar"</div>
                    <div class="text-[11px] text-slate-500">Conclui como entregue com movimento e mantém o card laranja de retificação pendente.</div>
                  </div>
                </label>

                <label class="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition hover:bg-slate-50 border-slate-200">
                  <input type="radio" name="f-retificar-acao" value="MANTER" ${acaoSugerida === 'MANTER' ? 'checked' : ''} class="mt-0.5 text-slate-700" />
                  <div>
                    <div class="font-extrabold text-slate-900">Manter status atual + apenas anexar/atualizar card "🔄 Retificar"</div>
                    <div class="text-[11px] text-slate-500">Adiciona ou edita a observação de retificação sem mudar a situação atual da tarefa.</div>
                  </div>
                </label>
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-800 mb-1">Observação do Card "Retificar" *</label>
              <textarea
                id="f-retificar-motivo"
                rows="3"
                required
                placeholder="Ex: Transmitida sem movimento para não perder o prazo, retificar assim que apurar o ICMS..."
                class="w-full rounded-xl border border-amber-400 bg-amber-50/30 p-3 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400">${escapeHtml(motivoInicial)}</textarea>

              <div class="mt-2 space-y-1">
                <span class="text-[10.5px] font-bold text-slate-500 block">Sugestões rápidas (clique para preencher):</span>
                <div class="flex flex-wrap gap-1.5">
                  ${sugestoes.map((sug, idx) => `
                    <button
                      type="button"
                      onclick="ZGestorApp.preencherSugestaoRetificar(${idx})"
                      class="text-left px-2 py-1 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-950 border border-slate-200 text-[10.5px] font-medium transition cursor-pointer">
                      + ${escapeHtml(sug)}
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div>
                ${tarefasAlvo.length === 1 && primeira.precisa_retificar ? `
                  <button
                    type="button"
                    onclick="ZGestorApp.removerCardRetificarTarefa('${primeira.id}')"
                    class="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer">
                    Remover Card
                  </button>
                ` : ''}
              </div>
              <div class="flex items-center gap-2">
                <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold shadow-md cursor-pointer">
                  🔄 Salvar Card "Retificar"
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
    this._sugestoesRetificar = sugestoes;
  },

  preencherSugestaoRetificar(idx) {
    const lista = this._sugestoesRetificar || [];
    const txt = lista[idx];
    const el = document.getElementById('f-retificar-motivo');
    if (el && txt) {
      el.value = txt;
      el.focus();
    }
  },

  submitRetificarTarefa(e) {
    e.preventDefault();
    try {
      const ids = Array.isArray(this._retificarModalIds) ? this._retificarModalIds : [];
      if (ids.length === 0) {
        this.closeModal();
        return;
      }
      const acaoTransmissao = document.querySelector('input[name="f-retificar-acao"]:checked')?.value || 'MANTER';
      const motivo = document.getElementById('f-retificar-motivo')?.value.trim() || '';
      if (!motivo) {
        this.showToast('Informe a observação para lembrar o motivo da retificação.', 'error');
        return;
      }

      if (ids.length === 1) {
        window.zgestorDB.marcarTarefaParaRetificar(ids[0], { motivo, acaoTransmissao });
      } else {
        window.zgestorDB.marcarTarefasEmLoteParaRetificar(ids, { motivo, acaoTransmissao });
        this.state.tarefasSelecionadas = (this.state.tarefasSelecionadas || []).filter(id => !ids.includes(id));
      }

      this._retificarModalIds = [];
      this.closeModal();
      this.showToast(
        ids.length > 1
          ? `Card "🔄 Retificar" adicionado em ${ids.length} obrigações!`
          : 'Card "🔄 Retificar" salvo com sucesso na obrigação!',
        'success'
      );
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  confirmarRetificacaoConcluida(tarefaId) {
    try {
      window.zgestorDB.concluirRetificacaoTarefa(tarefaId);
      if (this.state.filtroTarefaStatus === 'RETIFICAR') {
        const restantes = (window.zgestorDB.data.tarefas || []).filter(t => t && t.competencia === this.state.competencia && t.precisa_retificar);
        if (restantes.length === 0) {
          this.state.filtroTarefaStatus = 'TODOS';
        }
      }
      this.showToast('Retificação marcada como concluída!', 'success');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  removerCardRetificarTarefa(tarefaId) {
    try {
      window.zgestorDB.removerSinalizadorRetificarTarefa(tarefaId);
      this.closeModal();
      this.showToast('Card "Retificar" removido da obrigação.', 'info');
      this.renderAll();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ===========================================================================
  // ESCALA ADAPTATIVA PARA TELAS MENORES + BARRA FLUTUANTE DE ROLAGEM LATERAL
  // Elimina a necessidade de rolar até o fim da página para rolar para o lado
  // ===========================================================================
  initVisualizacaoTelasMenores() {
    if (this._visualizacaoTelasIniciada) return;
    this._visualizacaoTelasIniciada = true;

    let modoSalvo = 'AUTO';
    try {
      modoSalvo = localStorage.getItem('zgestor_escala_tela') || 'AUTO';
    } catch (_) {}
    this.state.escalaVisualizacao = ['AUTO', '100', '90', '82'].includes(modoSalvo) ? modoSalvo : 'AUTO';
    this.aplicarEscalaVisualizacao();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', () => {
        if ((this.state.escalaVisualizacao || 'AUTO') === 'AUTO') {
          this.aplicarEscalaVisualizacao();
        }
        this.agendarAtualizacaoRolagemHorizontal();
      }, { passive: true });

      window.addEventListener('scroll', () => {
        this.agendarAtualizacaoRolagemHorizontal();
      }, { passive: true });
    }

    const track = typeof document !== 'undefined' ? document.getElementById('zg-floating-hscroll-track') : null;
    if (track && typeof track.addEventListener === 'function') {
      track.addEventListener('scroll', () => {
        if (this._sincronizandoHScroll || !this._containerHScrollAtivo) return;
        const alvo = this._containerHScrollAtivo;
        const maxTrack = track.scrollWidth - track.clientWidth;
        const maxAlvo = alvo.scrollWidth - alvo.clientWidth;
        if (maxTrack <= 0 || maxAlvo <= 0) return;
        this._sincronizandoHScroll = true;
        alvo.scrollLeft = (track.scrollLeft / maxTrack) * maxAlvo;
        setTimeout(() => { this._sincronizandoHScroll = false; }, 16);
      }, { passive: true });
    }
  },

  obterRotuloEscalaVisualizacao() {
    const modo = this.state.escalaVisualizacao || 'AUTO';
    if (modo === 'AUTO') return 'Auto';
    return `${modo}%`;
  },

  ciclarEscalaVisualizacao() {
    const ordem = ['AUTO', '100', '90', '82'];
    const atual = this.state.escalaVisualizacao || 'AUTO';
    const prox = ordem[(ordem.indexOf(atual) + 1) % ordem.length];
    this.state.escalaVisualizacao = prox;
    try {
      localStorage.setItem('zgestor_escala_tela', prox);
    } catch (_) {}
    this.aplicarEscalaVisualizacao();
    if (this.state.activeSystem === 'hub') {
      this.atualizarTelaHubSeAtiva();
    } else {
      this.renderHeader();
    }
    this.agendarAtualizacaoRolagemHorizontal();

    const desc = {
      AUTO: 'Automática (ajusta sozinha ao tamanho do monitor/notebook)',
      '100': '100% (tamanho padrão)',
      '90': '90% (compacta p/ caber mais colunas)',
      '82': '82% (ultra compacta p/ telas menores)'
    };
    this.showToast(`Visualização da tela: ${desc[prox] || prox}`, 'info');
  },

  initTemaVisual() {
    let escuro = false;
    try {
      escuro = localStorage.getItem('zgestor_tema_v1') === 'dark';
    } catch (_) {}
    this.state.temaEscuro = escuro;
    this.aplicarTemaVisual();
  },

  aplicarTemaVisual() {
    const ativo = Boolean(this.state.temaEscuro);
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.classList.toggle('zg-dark', ativo);
      if (document.body) document.body.classList.toggle('zg-dark', ativo);
    }
  },

  alternarTemaVisual() {
    this.state.temaEscuro = !Boolean(this.state.temaEscuro);
    try {
      localStorage.setItem('zgestor_tema_v1', this.state.temaEscuro ? 'dark' : 'light');
    } catch (_) {}
    this.aplicarTemaVisual();
    this.renderHeader();
    this.showToast(this.state.temaEscuro ? 'Modo Escuro ativado.' : 'Modo Claro ativado.', 'info');
  },

  aplicarEscalaVisualizacao() {
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style) return;
    const modo = this.state.escalaVisualizacao || 'AUTO';
    const largura = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1600;

    let px = 16;
    if (modo === '100') {
      px = 16;
    } else if (modo === '90') {
      px = 14.4;
    } else if (modo === '82') {
      px = 13.2;
    } else {
      // Modo AUTO: mantém 100% em monitores amplos (>= 1520px) e reduz suavemente em telas menores
      if (largura >= 1520 || largura < 768) px = 16;
      else if (largura >= 1280) px = 14.5;
      else px = 13.6;
    }
    document.documentElement.style.fontSize = `${px}px`;
  },

  agendarAtualizacaoRolagemHorizontal() {
    if (this._timerHScroll) return;
    const disparar = () => {
      this._timerHScroll = null;
      this.atualizarRolagemHorizontalFlutuante();
    };
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      this._timerHScroll = window.requestAnimationFrame(disparar);
    } else {
      this._timerHScroll = setTimeout(disparar, 30);
    }
  },

  atualizarRolagemHorizontalFlutuante() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    const bar = document.getElementById('zg-floating-hscroll');
    const track = document.getElementById('zg-floating-hscroll-track');
    const spacer = document.getElementById('zg-floating-hscroll-spacer');
    const main = document.getElementById('main-view');
    if (!bar || !track || !spacer || !main || typeof main.querySelectorAll !== 'function') return;

    const modalRoot = document.getElementById('modal-root');
    const modalAberto = Boolean(modalRoot && modalRoot.innerHTML && modalRoot.innerHTML.trim() !== '');
    const authApp = document.getElementById('app-authenticated');
    const oculto = !authApp || authApp.hasAttribute('hidden') || (authApp.classList && authApp.classList.contains('hidden'));

    if (modalAberto || oculto) {
      bar.classList.remove('zg-visible');
      this._containerHScrollAtivo = null;
      return;
    }

    const viewportH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 800;
    const viewportW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1366;
    const candidatos = Array.from(main.querySelectorAll('.overflow-x-auto'));

    let melhor = null;
    for (let i = 0; i < candidatos.length; i++) {
      const el = candidatos[i];
      if (!el || el.scrollWidth <= el.clientWidth + 6) continue;
      if (typeof el.getBoundingClientRect !== 'function') continue;
      const rect = el.getBoundingClientRect();
      // Visível na tela, mas sua barra nativa inferior ainda está abaixo do fim da janela
      if (rect.height > 40 && rect.top < viewportH - 65 && rect.bottom > viewportH - 6) {
        melhor = { el, rect };
        break;
      }
    }

    if (!melhor) {
      bar.classList.remove('zg-visible');
      this._containerHScrollAtivo = null;
      return;
    }

    const alvo = melhor.el;
    if (this._containerHScrollAtivo !== alvo) {
      this._containerHScrollAtivo = alvo;
      if (!alvo._zgHScrollBound && typeof alvo.addEventListener === 'function') {
        alvo._zgHScrollBound = true;
        alvo.addEventListener('scroll', () => {
          if (this._sincronizandoHScroll || this._containerHScrollAtivo !== alvo) return;
          const maxAlvo = alvo.scrollWidth - alvo.clientWidth;
          const maxTrack = track.scrollWidth - track.clientWidth;
          if (maxAlvo <= 0 || maxTrack <= 0) return;
          this._sincronizandoHScroll = true;
          track.scrollLeft = (alvo.scrollLeft / maxAlvo) * maxTrack;
          setTimeout(() => { this._sincronizandoHScroll = false; }, 16);
        }, { passive: true });
      }
    }

    const larguraTrack = Math.min(420, Math.max(150, Math.round(alvo.clientWidth * 0.42)));
    track.style.width = `${larguraTrack}px`;
    const proporcao = alvo.scrollWidth / Math.max(1, alvo.clientWidth);
    spacer.style.width = `${Math.max(larguraTrack + 24, Math.round(larguraTrack * proporcao))}px`;

    // Centraliza horizontalmente sobre a área útil da tabela
    const centroTabela = melhor.rect.left + (melhor.rect.width / 2);
    bar.classList.add('zg-visible');
    const larguraBar = bar.offsetWidth || (larguraTrack + 160);
    const leftIdeal = Math.max(12, Math.min(viewportW - larguraBar - 12, Math.round(centroTabela - (larguraBar / 2))));
    bar.style.left = `${leftIdeal}px`;

    // Sincroniza posição inicial da barra
    const maxAlvo = alvo.scrollWidth - alvo.clientWidth;
    const maxTrack = track.scrollWidth - track.clientWidth;
    if (maxAlvo > 0 && maxTrack > 0 && !this._sincronizandoHScroll) {
      this._sincronizandoHScroll = true;
      track.scrollLeft = (alvo.scrollLeft / maxAlvo) * maxTrack;
      setTimeout(() => { this._sincronizandoHScroll = false; }, 16);
    }
  },

  rolarTabelaHorizontalAtiva(deltaPx) {
    const alvo = this._containerHScrollAtivo;
    if (!alvo) return;
    if (typeof alvo.scrollBy === 'function') {
      alvo.scrollBy({ left: Number(deltaPx || 0), behavior: 'smooth' });
    } else {
      alvo.scrollLeft += Number(deltaPx || 0);
    }
  },

  // ===========================================================================
  // CONTROLE DE SELEÇÃO DE SISTEMAS INDEPENDENTES NO HUB CENTRAL
  // ===========================================================================
  acessarSistema(sistemaId = 'zgestor') {
    if (sistemaId === 'zgestor') {
      this.state.activeSystem = 'zgestor';
      this.state.currentTab = 'dashboard'; // Abre sempre na Visão Geral original do Sistema de Gestão
      this.renderAll();
      return;
    }
    if (sistemaId === 'cerebro') {
      window.location.href = './cerebro/';
      return;
    }
    this.showToast('Este sistema será liberado assim que concluirmos sua implantação!', 'info');
  },

  voltarParaHub() {
    const user = window.zgestorDB.getCurrentUser();
    if (user && user.cargo === 'CLIENTE') return;
    this.state.activeSystem = 'hub';
    this.renderAll();
  },

  setFiltroHub(chave, valor) {
    this.state[chave] = valor;
    this.atualizarTelaHubSeAtiva();
  },

  atualizarTelaHubSeAtiva() {
    const hubScreen = document.getElementById('app-hub-screen');
    if (hubScreen && !hubScreen.hidden && this.state.activeSystem === 'hub') {
      hubScreen.innerHTML = window.ZGestorViews.renderHub(this.state);
      if (window.lucide) window.lucide.createIcons();
    } else {
      this.renderContentOnly();
    }
  },

  abrirTarefasFiltradasDoHub(statusFiltro = 'TODOS') {
    this.state.activeSystem = 'zgestor';
    this.state.subTabTarefas = 'obrigacoes';
    this.state.filtroTarefaStatus = statusFiltro;
    this.navigate('tarefas');
  },

  definirVisaoTarefasCalendario() {
    this.state.activeSystem = 'zgestor';
    this.state.subTabTarefas = 'obrigacoes';
    this.state.modoVisualizacaoTarefas = 'calendario';
    this.navigate('tarefas');
  },

  async abrirOuInstalarZiotoAuditoria() {
    let appAbriu = false;
    const marcarComoAberto = () => {
      appAbriu = true;
    };
    const aoMudarVisibilidade = () => {
      if (document.hidden) marcarComoAberto();
    };

    window.addEventListener('blur', marcarComoAberto, { once: true });
    document.addEventListener('visibilitychange', aoMudarVisibilidade, { once: true });

    window.location.href = 'zioto-auditoria://abrir';

    setTimeout(async () => {
      window.removeEventListener('blur', marcarComoAberto);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      if (appAbriu) return;

      this.showToast('Aplicativo não detectado. Buscando instalador mais recente do Zioto Auditoria...', 'info');
      try {
        const resp = await fetch('https://api.github.com/repos/Luissouza00/zioto-auditoria-releases/releases/latest');
        if (resp.ok) {
          const rel = await resp.json();
          const exe = (rel.assets || []).find(a =>
            String(a.name || '').toLowerCase().endsWith('.exe')
          );
          if (exe && exe.browser_download_url) {
            window.open(exe.browser_download_url, '_blank');
            return;
          }
        }
      } catch (_) {
        // Fallback para a página de releases
      }
      window.open('https://github.com/Luissouza00/zioto-auditoria-releases/releases/latest', '_blank');
    }, 1800);
  },

  openModalAjudaHub() {
    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-extrabold text-[#012147]">Sobre o Hub de Sistemas Zioto</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>
          <p class="text-slate-600 leading-relaxed">
            O <strong>Hub Zioto</strong> separa os diferentes sistemas independentes do escritório. O primeiro card (<strong>Zioto Gestor</strong>) abre o Sistema de Gestão completo exatamente como você já utiliza (começando pela aba <strong>Visão Geral</strong>), e os demais espaços receberão os próximos sistemas conforme ficarem prontos.
          </p>
          <div class="flex justify-end pt-2">
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-5 py-2 rounded-xl bg-[#012147] hover:bg-indigo-800 text-white font-bold cursor-pointer">Entendi</button>
          </div>
        </div>
      </div>
    `;
  },

  openModalMuralHub() {
    const db = window.zgestorDB;
    const isAdmin = db.isAdmin();
    const hub = db.getHubConfig();
    const avisos = hub.avisos || [];
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">Comunicação Interna</span>
              <h3 class="text-base font-extrabold text-slate-900">Mural de Avisos & Novidades do Escritório</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="space-y-2.5">
            ${avisos.length === 0 ? `
              <div class="py-6 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">Nenhum aviso publicado no momento.</div>
            ` : avisos.map((av, idx) => `
              <div class="p-4 rounded-2xl border ${idx === 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-slate-50 border-slate-200'} space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-black uppercase">${escapeHtml(av.tag || 'AVISO')}</span>
                  <div class="flex items-center gap-2">
                    <span class="text-[11px] text-slate-500 font-semibold">${escapeHtml(av.data || '')}</span>
                    ${isAdmin ? `
                      <button type="button" onclick="ZGestorApp.excluirAvisoHubUI('${av.id}')" class="text-rose-600 hover:text-rose-800 font-bold cursor-pointer" title="Excluir aviso">Excluir</button>
                    ` : ''}
                  </div>
                </div>
                <h4 class="text-sm font-extrabold text-slate-900">${escapeHtml(av.titulo)}</h4>
                <p class="text-slate-700 leading-relaxed">${escapeHtml(av.resumo || '')}</p>
              </div>
            `).join('')}
          </div>

          ${isAdmin ? `
            <form onsubmit="ZGestorApp.submitNovoAvisoHub(event)" class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div class="font-extrabold text-slate-800">+ Publicar Novo Aviso no Hub (Fica em 1º lugar no Mural)</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label class="block font-bold text-slate-600 mb-1">Etiqueta</label>
                  <input id="f-hub-aviso-tag" type="text" value="AVISO DA DIREÇÃO" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block font-bold text-slate-600 mb-1">Título do Comunicado *</label>
                  <input id="f-hub-aviso-titulo" type="text" required placeholder="Ex: Atenção ao fechamento antecipado de Dezembro..." class="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold" />
                </div>
              </div>
              <div>
                <label class="block font-bold text-slate-600 mb-1">Mensagem / Orientação *</label>
                <textarea id="f-hub-aviso-resumo" rows="2" required placeholder="Escreva o recado para aparecer no Hub de toda a equipe..." class="w-full rounded-xl border border-slate-300 bg-white p-2.5"></textarea>
              </div>
              <div class="flex justify-end">
                <button type="submit" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold shadow-xs cursor-pointer">Publicar no Mural</button>
              </div>
            </form>
          ` : ''}
        </div>
      </div>
    `;
  },

  submitNovoAvisoHub(e) {
    e.preventDefault();
    try {
      const tag = document.getElementById('f-hub-aviso-tag')?.value || 'COMUNICADO';
      const titulo = document.getElementById('f-hub-aviso-titulo')?.value || '';
      const resumo = document.getElementById('f-hub-aviso-resumo')?.value || '';
      window.zgestorDB.salvarAvisoHub({ tag, titulo, resumo });
      this.showToast('Novo aviso publicado no Hub!', 'success');
      this.openModalMuralHub();
      this.atualizarTelaHubSeAtiva();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirAvisoHubUI(avisoId) {
    try {
      window.zgestorDB.excluirAvisoHub(avisoId);
      this.openModalMuralHub();
      this.atualizarTelaHubSeAtiva();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalLerArtigoHub(artigoId) {
    const db = window.zgestorDB;
    const isAdmin = db.isAdmin();
    const hub = db.getHubConfig();
    const art = (hub.artigos || []).find(a => a.id === artigoId);
    if (!art) return;

    const modal = document.getElementById('modal-root');
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4 text-xs">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-extrabold uppercase">${escapeHtml(art.setor)}</span>
              <h3 class="text-base font-extrabold text-slate-900 mt-1.5">${escapeHtml(art.titulo)}</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed whitespace-pre-line font-medium">
            ${escapeHtml(art.conteudo)}
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-200">
            <div>
              ${isAdmin ? `
                <button type="button" onclick="ZGestorApp.openModalNovoArtigoHub('${art.id}')" class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold cursor-pointer mr-1.5">Editar</button>
                <button type="button" onclick="ZGestorApp.excluirArtigoHubUI('${art.id}')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold cursor-pointer">Excluir</button>
              ` : ''}
            </div>
            <button type="button" onclick="ZGestorApp.closeModal()" class="px-5 py-2 rounded-xl bg-[#012147] hover:bg-indigo-800 text-white font-bold cursor-pointer">Fechar</button>
          </div>
        </div>
      </div>
    `;
  },

  openModalNovoArtigoHub(artigoId = null) {
    const db = window.zgestorDB;
    const hub = db.getHubConfig();
    const existente = artigoId ? (hub.artigos || []).find(a => a.id === artigoId) : null;
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 class="text-base font-extrabold text-slate-900">${existente ? 'Editar Procedimento da Base' : 'Novo Procedimento na Base de Conhecimento'}</h3>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>
          <form onsubmit="ZGestorApp.submitArtigoHub(event, '${existente ? existente.id : ''}')" class="space-y-3.5">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Setor *</label>
                <select id="f-hub-art-setor" class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold">
                  ${['GERAL', 'FISCAL', 'CONTABIL', 'PESSOAL', 'SOCIETARIO'].map(s => `<option value="${s}" ${(existente?.setor || 'GERAL') === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-700 mb-1">Título da Orientação / POP *</label>
                <input id="f-hub-art-titulo" type="text" required value="${escapeHtml(existente?.titulo || '')}" placeholder="Ex: Como conferir notas fiscais de entrada..." class="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold" />
              </div>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Passo a Passo Detalhado *</label>
              <textarea id="f-hub-art-conteudo" rows="6" required placeholder="1. Acesse...\n2. Confira...\n3. Salve..." class="w-full rounded-xl border border-slate-300 p-3">${escapeHtml(existente?.conteudo || '')}</textarea>
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="ZGestorApp.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer">Cancelar</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold cursor-pointer">Salvar na Base</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  submitArtigoHub(e, artigoId = '') {
    e.preventDefault();
    try {
      const setor = document.getElementById('f-hub-art-setor')?.value || 'GERAL';
      const titulo = document.getElementById('f-hub-art-titulo')?.value || '';
      const conteudo = document.getElementById('f-hub-art-conteudo')?.value || '';
      window.zgestorDB.salvarArtigoBaseHub({ id: artigoId || undefined, setor, titulo, conteudo });
      this.closeModal();
      this.showToast('Procedimento salvo na Base de Conhecimento!', 'success');
      this.atualizarTelaHubSeAtiva();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirArtigoHubUI(artigoId) {
    try {
      window.zgestorDB.excluirArtigoBaseHub(artigoId);
      this.closeModal();
      this.showToast('Procedimento removido da Base de Conhecimento.', 'info');
      this.atualizarTelaHubSeAtiva();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  openModalLinksUteisHub() {
    const db = window.zgestorDB;
    const isAdmin = db.isAdmin();
    const hub = db.getHubConfig();
    const links = hub.links_uteis || [];
    const modal = document.getElementById('modal-root');
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">Atalhos Externos do Escritório</span>
              <h3 class="text-base font-extrabold text-slate-900">Portais Governamentais & Ferramentas</h3>
            </div>
            <button onclick="ZGestorApp.closeModal()" class="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">×</button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${links.map(l => `
              <div class="p-3.5 rounded-xl bg-slate-50 hover:bg-indigo-50/50 border border-slate-200 flex items-center justify-between gap-2">
                <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="flex-1 min-w-0">
                  <span class="text-[10px] font-bold uppercase text-indigo-600 block">${escapeHtml(l.categoria || 'Portal')}</span>
                  <span class="text-xs font-extrabold text-slate-900 hover:underline truncate block">${escapeHtml(l.nome)} ↗</span>
                </a>
                ${isAdmin ? `
                  <button type="button" onclick="ZGestorApp.excluirLinkHubUI('${l.id}')" class="text-slate-400 hover:text-rose-600 font-bold px-1.5 cursor-pointer" title="Remover link">×</button>
                ` : ''}
              </div>
            `).join('')}
          </div>

          ${isAdmin ? `
            <form onsubmit="ZGestorApp.submitNovoLinkHub(event)" class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="font-extrabold text-slate-800">+ Adicionar Novo Portal ou Sistema Externo</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input id="f-hub-link-cat" type="text" placeholder="Categoria (ex: Municipal)" class="rounded-xl border border-slate-300 bg-white px-3 py-1.5" />
                <input id="f-hub-link-nome" type="text" required placeholder="Nome (ex: NFS-e Prefeitura)" class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold" />
                <input id="f-hub-link-url" type="text" required placeholder="https://..." class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono" />
              </div>
              <div class="flex justify-end">
                <button type="submit" class="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">Adicionar Atalho</button>
              </div>
            </form>
          ` : ''}
        </div>
      </div>
    `;
  },

  submitNovoLinkHub(e) {
    e.preventDefault();
    try {
      const categoria = document.getElementById('f-hub-link-cat')?.value || 'Portal';
      const nome = document.getElementById('f-hub-link-nome')?.value || '';
      const url = document.getElementById('f-hub-link-url')?.value || '';
      window.zgestorDB.salvarLinkUtilHub({ categoria, nome, url });
      this.openModalLinksUteisHub();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  excluirLinkHubUI(linkId) {
    try {
      window.zgestorDB.excluirLinkUtilHub(linkId);
      this.openModalLinksUteisHub();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  window.ZGestorApp.init();
});
