const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const script = file => fs.readFileSync(path.join(root, file), 'utf8');
const storage = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) };
};

function createDbFixture() {
  const initial = {
    profiles: [{ id: 'admin', nome: 'Teste', email: 'admin@example.test', senha: 'Teste-47!', cargo: 'ADMIN', departamento: 'TODOS', ativo: true }],
    empresas: [
      { id: 'emp-1', razao_social: 'Empresa Um Ltda', nome_fantasia: 'Empresa Um', regime_tributario: 'Simples Nacional', status: 'ATIVA', possui_pro_labore: true, possui_funcionarios: false },
      { id: 'emp-2', razao_social: 'Empresa Dois Ltda', nome_fantasia: 'Empresa Dois', regime_tributario: 'Lucro Presumido', status: 'ATIVA', possui_pro_labore: true, possui_funcionarios: false }
    ],
    modelos_tarefas: [
      { id: 'mod-cont-1', titulo: 'Conciliação Bancária', departamento: 'CONTABIL', periodicidade: 'MENSAL', dia_prazo_padrao: 15, regimes_aplicaveis: ['Simples Nacional', 'Lucro Presumido'], ativo: true },
      { id: 'mod-cont-2', titulo: 'Fechamento Contábil', departamento: 'CONTABIL', periodicidade: 'MENSAL', dia_prazo_padrao: 20, regimes_aplicaveis: ['Simples Nacional', 'Lucro Presumido'], ativo: true },
      { id: 'mod-fisc-1', titulo: 'Apuração PGDAS', departamento: 'FISCAL', periodicidade: 'MENSAL', dia_prazo_padrao: 20, regimes_aplicaveis: ['Simples Nacional'], ativo: true },
      { id: 'mod-fisc-2', titulo: 'EFD-Contribuições', departamento: 'FISCAL', periodicidade: 'MENSAL', dia_prazo_padrao: 14, regimes_aplicaveis: ['Lucro Presumido'], ativo: true }
    ],
    tarefas: [],
    audit_logs: [],
    escritorio: {}
  };
  const ctx = vm.createContext({
    console,
    localStorage: storage(),
    sessionStorage: storage(),
    setTimeout: () => 1,
    clearTimeout() {},
    Uint8Array,
    crypto: require('node:crypto').webcrypto,
    document: { getElementById: () => null },
    location: { hostname: 'localhost', protocol: 'http:' },
    ZGESTOR_INITIAL_DB: initial,
    ZGESTOR_MODELS: { escritorioPadrao: {} }
  });
  ctx.window = ctx;
  vm.runInContext(script('src/lib/dbEngine.js'), ctx, { filename: 'src/lib/dbEngine.js' });
  const db = ctx.zgestorDB;
  db.login('admin@example.test', 'Teste-47!');
  return db;
}

test('gera somente rotinas contábeis de uma única empresa sem afetar outras empresas ou setores', () => {
  const db = createDbFixture();

  const previa = db.gerarTarefasCompetencia('01/2026', null, {
    empresaIds: ['emp-1'],
    departamentos: ['CONTABIL'],
    apenasPreview: true
  });
  assert.equal(previa, 2);
  assert.equal(db.data.tarefas.length, 0);

  const criadas = db.gerarTarefasCompetencia('01/2026', null, {
    empresaIds: ['emp-1'],
    departamentos: ['CONTABIL']
  });
  assert.equal(criadas, 2);
  assert.equal(db.data.tarefas.length, 2);
  assert.ok(db.data.tarefas.every(t => t.empresa_id === 'emp-1' && t.departamento === 'CONTABIL' && t.competencia === '01/2026'));
});

test('gera somente rotinas específicas e filtra por regime tributário quando informado', () => {
  const db = createDbFixture();

  const criadas = db.gerarTarefasCompetencia('01/2026', null, {
    departamentos: ['CONTABIL'],
    modeloIds: ['mod-cont-1'],
    regimes: ['Lucro Presumido']
  });
  assert.equal(criadas, 1);
  assert.equal(db.data.tarefas.length, 1);
  assert.equal(db.data.tarefas[0].empresa_id, 'emp-2');
  assert.equal(db.data.tarefas[0].titulo, 'Conciliação Bancária');
});

test('chamada padrão sem opções continua gerando todas as rotinas ativas elegíveis', () => {
  const db = createDbFixture();
  const criadas = db.gerarTarefasCompetencia('01/2026');
  assert.ok(criadas >= 6);
  assert.equal(db.data.tarefas.length, criadas);
  assert.ok(db.data.tarefas.some(t => t.empresa_id === 'emp-1' && t.departamento === 'CONTABIL'));
  assert.ok(db.data.tarefas.some(t => t.empresa_id === 'emp-1' && t.departamento === 'FISCAL'));
  assert.ok(db.data.tarefas.some(t => t.empresa_id === 'emp-2' && t.departamento === 'CONTABIL'));
  assert.ok(db.data.tarefas.some(t => t.empresa_id === 'emp-2' && t.departamento === 'FISCAL'));
});

test('excluirTarefasEmLote remove apenas as tarefas selecionadas e registra exclusao na nuvem', () => {
  const db = createDbFixture();
  db.gerarTarefasCompetencia('11/2026', null, { empresaIds: ['emp-1'], departamentos: ['CONTABIL', 'FISCAL'] });
  const contabilIds = db.data.tarefas.filter(t => t.departamento === 'CONTABIL').map(t => t.id);
  const fiscalAntes = db.data.tarefas.filter(t => t.departamento === 'FISCAL').length;

  const res = db.excluirTarefasEmLote(contabilIds);
  assert.equal(res.excluidas, contabilIds.length);
  assert.equal(db.data.tarefas.filter(t => t.departamento === 'CONTABIL').length, 0);
  assert.equal(db.data.tarefas.filter(t => t.departamento === 'FISCAL').length, fiscalAntes);
});

test('obterCompetenciaPadraoAtual retorna sempre o mes anterior (inclusive virada de ano)', () => {
  const appSrc = script('src/app.js');
  const match = appSrc.match(/function obterCompetenciaPadraoAtual[\s\S]*?\n\}/);
  assert.ok(match, 'obterCompetenciaPadraoAtual deve existir em src/app.js');
  const fn = vm.runInNewContext(`(${match[0]})`);
  assert.equal(fn(new Date(2026, 11, 1)), '11/2026'); // Dezembro 2026 -> 11/2026
  assert.equal(fn(new Date(2027, 0, 15)), '12/2026'); // Janeiro 2027 -> 12/2026
});

test('excluirGuiaParcelamento e excluirGuiasParcelamentoEmLote removem guias sem apagar o acordo', () => {
  const db = createDbFixture();
  db.data.parcelamentos = [
    { id: 'parc-1', empresa_id: 'emp-1', orgao: 'RFB', modalidade: 'Simples Nacional', status: 'ATIVO' }
  ];
  db.data.parcelamento_guias = [
    { id: 'pg-1', parcelamento_id: 'parc-1', empresa_id: 'emp-1', competencia: '11/2026', valor_guia: 500 },
    { id: 'pg-2', parcelamento_id: 'parc-1', empresa_id: 'emp-1', competencia: '11/2026', valor_guia: 600 },
    { id: 'pg-3', parcelamento_id: 'parc-1', empresa_id: 'emp-1', competencia: '12/2026', valor_guia: 700 }
  ];
  db.data.guias_impostos = [
    { id: 'gi-1', parcelamento_guia_id: 'pg-1', status_envio: 'PENDENTE' },
    { id: 'gi-2', parcelamento_guia_id: 'pg-2', status_envio: 'ENVIADA_WHATSAPP' }
  ];

  assert.equal(db.excluirGuiaParcelamento('pg-1'), true);
  assert.equal(db.data.parcelamento_guias.length, 2);
  assert.equal(db.data.guias_impostos.some(gi => gi.id === 'gi-1'), false);

  const resLote = db.excluirGuiasParcelamentoEmLote(['pg-2', 'pg-3']);
  assert.equal(resLote.excluidas, 2);
  assert.equal(db.data.parcelamento_guias.length, 0);
  // Guia já enviada ao cliente no protocolo é preservada e o acordo também
  assert.equal(db.data.guias_impostos.some(gi => gi.id === 'gi-2'), true);
  assert.equal(db.data.parcelamentos.length, 1);
});

test('gerarHonorariosCompetencia seletivo gera apenas para as empresas selecionadas', () => {
  const db = createDbFixture();
  db.data.empresas[0].valor_honorario_padrao = 450;
  db.data.empresas[1].valor_honorario_padrao = 900;
  db.data.honorarios = [];

  const previa = db.gerarHonorariosCompetencia('11/2026', { empresaIds: ['emp-1'], apenasPreview: true });
  assert.equal(previa, 1);
  assert.equal(db.data.honorarios.length, 0);

  const gerados = db.gerarHonorariosCompetencia('11/2026', { empresaIds: ['emp-1'] });
  assert.equal(gerados, 1);
  assert.equal(db.data.honorarios.length, 1);
  assert.equal(db.data.honorarios[0].empresa_id, 'emp-1');
  assert.equal(db.data.honorarios[0].valor_mensal, 450);
});

test('carteira opcional por setor atribui responsavel na geracao e permite alterar/visualizar', () => {
  const db = createDbFixture();
  db.data.profiles.push({
    id: 'colab-cibele', nome: 'Cibele', email: 'cibele@example.test',
    senha: 'Teste-47!', cargo: 'COLABORADOR', departamento: 'CONTABIL', ativo: true
  });

  const res = db.definirCarteiraSetorEmLote(['emp-1'], 'CONTABIL', 'colab-cibele');
  assert.equal(res.atualizadas, 1);
  assert.equal(db.obterResponsavelCarteiraEmpresa('emp-1', 'CONTABIL').nome, 'Cibele');
  assert.equal(db.obterResponsavelCarteiraEmpresa('emp-2', 'CONTABIL'), null);

  db.gerarTarefasCompetencia('11/2026', null, { departamentos: ['CONTABIL'] });
  const tEmp1 = db.data.tarefas.find(t => t.empresa_id === 'emp-1' && t.departamento === 'CONTABIL');
  assert.equal(tEmp1.responsavel_nome, 'Cibele');
  assert.equal(tEmp1.responsavel_id, 'colab-cibele');
});

test('alteracao de status registra quem alterou e a data, permitindo data personalizada', () => {
  const db = createDbFixture();
  db.gerarTarefasCompetencia('11/2026', null, { empresaIds: ['emp-1'], departamentos: ['CONTABIL'] });
  const tarefa = db.data.tarefas[0];

  db.marcarEtapaTarefa(tarefa.id, 'ENTREGUE_NORMAL', 'Fechado ok', { dataEvento: '2026-12-01' });
  assert.equal(tarefa.status_alterado_por, 'Teste');
  assert.equal(tarefa.status_alterado_em, '2026-12-01');
  assert.equal(tarefa.data_entrega, '2026-12-01');
  assert.equal(tarefa.historico_status.length, 1);

  db.atualizarStatusObservacaoTarefa(tarefa.id, 'PENDENTE', 'Falta extrato', '2026-12-02');
  assert.equal(tarefa.status_alterado_por, 'Teste');
  assert.equal(tarefa.status_alterado_em, '2026-12-02');
  assert.equal(tarefa.historico_status.length, 2);
});

test('gerarHonorariosDecimoTerceiro usa valor do mensal da competencia quando cadastro estiver zerado', () => {
  const db = createDbFixture();
  db.data.empresas[0].valor_honorario_padrao = 0;
  db.data.honorarios = [{
    id: 'hon-mensal-emp-1-11-2026',
    empresa_id: 'emp-1',
    competencia: '11/2026',
    tipo_lancamento: 'MENSAL',
    descricao_cobranca: 'HONORÁRIO MENSAL',
    data_vencimento: '2026-12-10',
    valor_mensal: 600,
    saldo_anterior: 0,
    servicos_extras: 0,
    desconto: 0,
    valor_pago: 0,
    saldo_aberto: 600,
    status: 'ABERTO'
  }];

  const res = db.gerarHonorariosDecimoTerceiro({
    ano: 2026,
    empresaIds: ['emp-1'],
    modoParcelas: 'UNICA_DEZ'
  });
  assert.equal(res.criadas1, 1);
  assert.equal(db.data.honorarios[0].parcela_decimo.valor, 600);
});

test('DAS Simples Nacional com dia 20 em domingo prorroga para o proximo dia util', () => {
  const db = createDbFixture();
  db.data.guias_impostos = [];
  const tarefaPgdas = {
    id: 'tar-pgdas-nov-2026',
    empresa_id: 'emp-1',
    competencia: '11/2026',
    departamento: 'FISCAL',
    titulo: '2. Apuração e Transmissão PGDAS-D / Guia DAS (Simples Nacional)'
  };
  const guia = db._garantirGuiaPorConclusaoTarefa(tarefaPgdas, 'DAS - Simples Nacional', 20, false);
  // 20/12/2026 e domingo -> prorroga para segunda-feira 21/12/2026
  assert.equal(guia.data_vencimento, '2026-12-21');
});

test('concluir PGDAS pelo Side Peek ou edicao gera guia DAS no Controle de Guias', () => {
  const db = createDbFixture();
  db.data.guias_impostos = [];
  db.data.tarefas = [{
    id: 'tar-pgdas-sp',
    empresa_id: 'emp-1',
    competencia: '11/2026',
    departamento: 'FISCAL',
    titulo: 'Transmissão PGDAS-D / Guia DAS (Simples Nacional)',
    prazo_entrega: '2026-12-21',
    status: 'NAO_INICIADA'
  }];

  db.atualizarStatusObservacaoTarefa('tar-pgdas-sp', 'ENTREGUE', 'INTEGRACAO FEITA', '2026-12-09');
  const guias = db.getGuiasParaEntregaNaCompetencia('11/2026');
  assert.equal(guias.length, 1);
  assert.equal(guias[0].tipo_guia, 'DAS - Simples Nacional');
  assert.equal(guias[0].data_vencimento, '2026-12-21');
});

test('concluir ICMS Simples com guia especifica existente nao gera DAE/DARE generica duplicada', () => {
  const db = createDbFixture();
  db.data.guias_impostos = [{
    id: 'gimp-icms-esp-1',
    empresa_id: 'emp-1',
    competencia: '10/2026',
    tipo_guia: 'ICMS AntecipaÃ§Ã£o',
    departamento: 'FISCAL',
    data_vencimento: '2026-12-18',
    segundo_mes_subsequente: true,
    status_envio: 'IMPRESSA_OFFICE_BOY'
  }];
  db.data.tarefas = [{
    id: 'tar-icms-sn-1',
    empresa_id: 'emp-1',
    competencia: '10/2026',
    departamento: 'FISCAL',
    titulo: 'ApuraÃ§Ã£o de ICMS (DIFAL / ST / AntecipaÃ§Ã£o) - Simples Nacional',
    prazo_entrega: '2026-12-18',
    status: 'EM_ANDAMENTO',
    icms_apuracao_definida: true,
    icms_apuracao_tipos: ['ICMS AntecipaÃ§Ã£o']
  }];

  db.atualizarStatusObservacaoTarefa('tar-icms-sn-1', 'ENTREGUE', 'Concluido', '2026-12-09');
  const guiasIcms = db.data.guias_impostos.filter(g => g.empresa_id === 'emp-1' && g.competencia === '10/2026');
  assert.equal(guiasIcms.length, 1);
  assert.equal(guiasIcms[0].tipo_guia, 'ICMS AntecipaÃ§Ã£o');
});

test('guia de parcelamento so aparece no Controle de Guias quando marcada como EMITIDA', () => {
  const db = createDbFixture();
  db.data.guias_impostos = [];
  db.data.parcelamentos = [{
    id: 'parc-1',
    empresa_id: 'emp-1',
    orgao: 'PGFN',
    modalidade: 'Simples Nacional',
    status: 'ATIVO',
    valor_parcela: 350
  }];
  db.data.parcelamento_guias = [{
    id: 'pg-1',
    parcelamento_id: 'parc-1',
    empresa_id: 'emp-1',
    competencia: '11/2026',
    numero_parcela: 5,
    data_vencimento: '2026-12-30',
    valor_guia: 350,
    status_guia: 'PENDENTE_EMISSAO'
  }];

  db.sincronizarGuiasParcelamentoNoProtocolo('11/2026');
  assert.equal(db.data.guias_impostos.length, 0);

  db.atualizarStatusGuiaParcelamento('pg-1', 'EMITIDA');
  assert.equal(db.data.guias_impostos.length, 1);
  assert.equal(db.data.guias_impostos[0].parcelamento_guia_id, 'pg-1');
  assert.equal(db.data.guias_impostos[0].status_envio, 'PENDENTE');

  db.atualizarStatusGuiaParcelamento('pg-1', 'PENDENTE_EMISSAO');
  assert.equal(db.data.guias_impostos.length, 0);
});

test('empresa baixada ou contrato encerrado nao gera tarefas nem honorarios a partir da data da baixa', () => {
  const db = createDbFixture();
  db.data.empresas.push({
    id: 'emp-baixa',
    codigo_interno: '999',
    razao_social: 'EMPRESA ENCERRADA LTDA',
    nome_fantasia: 'EMPRESA ENCERRADA',
    cnpj: '99.999.999/0001-99',
    regime_tributario: 'Simples Nacional',
    status: 'BAIXADA',
    data_baixa: '2026-11-10',
    motivo_baixa: 'Baixa na Receita Federal',
    valor_honorario_padrao: 800
  });

  // Antes da data/mes da baixa (10/2026) ainda permite
  assert.equal(db.empresaSuspensa('emp-baixa', '10/2026'), false);
  // A partir do mes da baixa (11/2026 e 12/2026) fica inativa e nao gera nada
  assert.equal(db.empresaSuspensa('emp-baixa', '11/2026'), true);
  assert.equal(db.empresaSuspensa('emp-baixa', '12/2026'), true);

  const criadasNov = db.gerarTarefasCompetencia('11/2026', 'emp-baixa');
  assert.equal(criadasNov, 0);
  const honNov = db.gerarHonorariosCompetencia('11/2026', { empresaIds: ['emp-baixa'] });
  assert.equal(honNov, 0);
});

test('excluir somente 13o mantem mensal; 2a parcela exige 1a parcela e parcela unica bloqueia novas geracoes', () => {
  const db = createDbFixture();
  const emp1 = db.data.empresas.find(e => e.id === 'emp-1');
  if (emp1) emp1.valor_honorario_padrao = 600;
  const emp2 = db.data.empresas.find(e => e.id === 'emp-2');
  if (emp2) emp2.valor_honorario_padrao = 500;
  db.data.empresas.push({
    id: 'emp-unica',
    codigo_interno: '500',
    razao_social: 'EMPRESA UNICA LTDA',
    nome_fantasia: 'EMPRESA UNICA',
    cnpj: '55.555.555/0001-55',
    regime_tributario: 'Simples Nacional',
    status: 'ATIVA',
    valor_honorario_padrao: 1000
  });

  // 1) Gera 1a parcela para emp-1 e parcela unica para emp-unica
  db.gerarHonorariosDecimoTerceiro({ ano: 2026, empresaIds: ['emp-1'], modoParcelas: 'SOMENTE_1_DEZ' });
  db.gerarHonorariosDecimoTerceiro({ ano: 2026, empresaIds: ['emp-unica'], modoParcelas: 'UNICA_DEZ' });

  // 2) Tentar gerar 2a parcela para emp-1 (tem 1a), emp-2 (nao tem 1a) e emp-unica (tem unica)
  const res2 = db.gerarHonorariosDecimoTerceiro({
    ano: 2026,
    empresaIds: ['emp-1', 'emp-2', 'emp-unica'],
    modoParcelas: 'SOMENTE_2_JAN'
  });
  assert.equal(res2.criadas2, 1); // Somente emp-1!

  // 3) Tentar gerar parcela unica novamente para emp-unica e bloqueado
  const resUnicaDup = db.gerarHonorariosDecimoTerceiro({
    ano: 2026,
    empresaIds: ['emp-unica'],
    modoParcelas: 'UNICA_DEZ'
  });
  assert.equal(resUnicaDup.criadas1, 0);

  // 4) Excluir somente o 13o do mensal da emp-1 mantem o mensal
  const honEmp1Nov = db.data.honorarios.find(h => h.empresa_id === 'emp-1' && h.competencia === '11/2026');
  assert.ok(honEmp1Nov && honEmp1Nov.parcela_decimo);
  const okDel = db.excluirParcelaDecimoHonorario(honEmp1Nov.id);
  assert.equal(okDel, true);
  assert.equal(honEmp1Nov.parcela_decimo, undefined);
  assert.equal(honEmp1Nov.valor_mensal, 600);
  assert.equal(honEmp1Nov.saldo_aberto, 600);
});
