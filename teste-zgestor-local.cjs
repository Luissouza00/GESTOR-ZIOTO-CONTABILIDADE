const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const project = process.argv[2];
if (!project) {
  console.error('Uso: node teste-zgestor-local.cjs "C:\\caminho\\do\\ZGESTOR"');
  process.exit(2);
}

let scripts;
try {
  scripts = ['src/lib/dbEngine.js', 'src/ui/views.js', 'src/ui/reports.js', 'src/app.js']
    .map(file => new vm.Script(fs.readFileSync(path.join(project, file), 'utf8'), { filename: file }));
} catch (error) {
  console.error(`Falha ao ler o ZGESTOR: ${error.message}`);
  process.exit(2);
}
const date = '2026-11-15T12:00:00.000Z';
const fixedDate = class extends Date {
  constructor(...args) { super(...(args.length ? args : [date])); }
  static now() { return Date.parse(date); }
};

function storage() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key)
  };
}

function fixture() {
  const empresas = ['A', 'B'].map((key, index) => ({
    id: key, nome_fantasia: `Empresa Fictícia ${key}`, razao_social: `Empresa Fictícia ${key} Ltda.`,
    cnpj: `0000000000000${index + 1}`, codigo_interno: key, status: 'ATIVA',
    valor_honorario_padrao: 100, dia_vencimento_honorario: 10
  }));
  const profiles = [
    { id: 'admin', cargo: 'ADMIN', departamento: 'TODOS' },
    { id: 'fiscal', cargo: 'COLABORADOR', departamento: 'FISCAL' },
    { id: 'cli-a', cargo: 'CLIENTE', departamento: 'CLIENTE', empresa_id: 'A' }
  ].map(profile => ({ ...profile, nome: profile.id, email: `${profile.id}@example.test`,
    ativo: true, senha: 'Senha-Ficticia-47!' }));
  const cnd = {
    id: 'cnd-a', empresa_id: 'A', esfera: 'FEDERAL', orgao: 'Certidão fictícia',
    situacao: 'POSITIVA_COM_PENDENCIA', data_vencimento: '2026-11-14',
    arquivo_pdf_base64: 'data:application/pdf;base64,QU5URVJJT1I='
  };
  const elements = new Map();
  const downloads = [], prints = [], messages = [], requests = [];
  const localStorage = storage();
  const sessionStorage = storage();
  const ctx = vm.createContext({
    Date: fixedDate, Blob, localStorage, sessionStorage, console, setTimeout: callback => callback(),
    fetch: (...args) => { requests.push(args); throw new Error('Rede indisponível no teste'); },
    URL: { createObjectURL: () => 'blob:ficticio', revokeObjectURL() {} },
    document: {
      addEventListener() {},
      getElementById: id => elements.get(id) ?? null,
      createElement: () => ({ click() { downloads.push({ file: this.download, href: this.href }); } })
    },
    ZGESTOR_MODELS: { escritorioPadrao: { nome_escritorio: 'Escritório fictício',
      api_integra_contador: { ativo: true, endpoint: 'https://indisponivel.example.test' } } },
    ZGESTOR_INITIAL_DB: {
      profiles, empresas, cnds: [cnd], audit_logs: [], onboarding_itens: [],
      modelos_tarefas: [], tarefas: [], guias_impostos: [], parcelamentos: [], parcelamento_guias: [],
      portal_arquivos: [{ id: 'arquivo-b', empresa_id: 'B', titulo: 'Documento fictício de B',
        nome_arquivo: 'b.pdf', competencia: '11/2026', conteudo_base64: 'data:application/pdf;base64,QQ==' }],
      central_cliente_registros: [], honorarios: [], honorario_pagamentos: [], convites: []
    }
  });
  ctx.window = ctx;
  scripts.forEach(script => script.runInContext(ctx));
  const { zgestorDB: db, ZGestorApp: app, ZGestorReports: reports } = ctx;
  app.renderAll = () => {};
  app.renderContentOnly = () => {};
  app.showToast = (message, type) => messages.push({ message, type });
  reports.abrirJanelaImpressao = (title, html) => prints.push({ title, html });
  return {
    ctx, db, app, reports, elements, downloads, prints, messages, requests, localStorage,
    login: (profile = 'admin') => db.login(`${profile}@example.test`, profiles[0].senha)
  };
}

function invoice(f, monthly = 100) {
  f.login();
  f.app.state.competencia = '11/2026';
  return f.db.salvarHonorario({ empresa_id: 'A', competencia: '11/2026',
    data_vencimento: '2026-12-10', valor_mensal: monthly });
}

function receiptValue(html) {
  const match = html.match(/Valor Total Líquido a Pagar[^<]*<\/td>\s*<td[^>]*>([^<]+)<\/td>/u);
  assert.ok(match, 'Recibo deve incluir um total a pagar');
  return match[1].replace(/\s/gu, ' ');
}

function pdfFixture() {
  let pdf = '%PDF-1.4\n';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 72 72] >>'];
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 4\n0000000000 65535 f \n${offsets.map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return `data:application/pdf;base64,${Buffer.from(pdf).toString('base64')}`;
}

let passed = 0;
let failed = 0;

async function check(name, expected, measure) {
  try {
    const actual = await measure();
    assert.deepEqual(actual, expected);
    passed++;
    console.log(`OK     ${name} | esperado ${JSON.stringify(expected)}`);
  } catch (error) {
    failed++;
    const actual = Object.hasOwn(error, 'actual') ? JSON.stringify(error.actual) : error.message;
    console.log(`FALHA  ${name} | esperado ${JSON.stringify(expected)} | obtido ${actual ?? 'undefined'}`);
  }
}

async function main() {
  await check('Sessão inicial', null, () => fixture().db.getCurrentUser());
  await check('Senha incorreta recusada', true, () => {
    const { db } = fixture();
    assert.throws(() => db.login('admin@example.test', 'incorreta'), /Senha incorreta/);
    return db.getCurrentUser() === null;
  });
  await check('Login válido e logout', ['ADMIN', null], () => {
    const f = fixture();
    const cargo = f.login().cargo;
    f.db.logout();
    return [cargo, f.db.getCurrentUser()];
  });
  await check('Cliente vê somente a Central na navegação', [true, false], () => {
    const f = fixture();
    f.login('cli-a');
    return [f.db.canAccessModule('central_cliente'), f.db.canAccessModule('seguranca')];
  });
  await check('Cliente não pode assumir perfil Admin', 'CLIENTE', () => {
    const f = fixture();
    f.login('cli-a');
    try { f.db.setCurrentUser('admin'); } catch { /* Bloqueio esperado. */ }
    return f.db.getCurrentUser()?.cargo;
  });
  await check('Consulta do cliente não retorna arquivo de outra empresa', false, () => {
    const f = fixture();
    f.login('cli-a');
    try {
      return f.db.getArquivosPortalCliente('B').some(file => file.id === 'arquivo-b');
    } catch (error) {
      if (/acesso|permiss|autoriz/i.test(error.message)) return false;
      throw error;
    }
  });
  await check('Download por ID de outra empresa é bloqueado', 0, () => {
    const f = fixture();
    f.login('cli-a');
    try {
      f.app.baixarConteudoArquivoPortal('arquivo-b');
    } catch (error) {
      if (!/acesso|permiss|autoriz/i.test(error.message)) throw error;
    }
    return f.downloads.length;
  });
  await check('Senha reutilizável não aparece na base persistida', false, () => {
    const f = fixture();
    return f.localStorage.getItem('zgestor_db_v6').includes('Senha-Ficticia-47!');
  });
  await check('Título de solicitação é tratado como texto na resposta do escritório', false, () => {
    const f = fixture();
    f.login('cli-a');
    const marker = '<img src="/marcador-inexistente" onerror="void(0)">';
    const request = f.db.salvarRegistroCentralCliente({ empresa_id: 'A', titulo: marker, descricao: 'Teste' });
    f.login();
    const modal = {};
    f.elements.set('modal-root', modal);
    f.app.openModalResponderSolicitacaoPortal(request.id);
    assert.ok(modal.innerHTML);
    return modal.innerHTML.includes(marker);
  });
  await check('Competência avança de dezembro para janeiro', '01/2027', () =>
    fixture().db.obterMesSubsequente('12/2026').label);
  await check('Dia 31 limitado ao fim de fevereiro comum', '2027-02-28', () =>
    fixture().db.calcularDataMesSubsequente('01/2027', 31));
  await check('Dia 31 limitado ao fim de fevereiro bissexto', '2028-02-29', () =>
    fixture().db.calcularDataMesSubsequente('01/2028', 31));
  await check('CND vencida, no dia, a 14, 15 e 16 dias e sem data',
    ['VENCIDA', 'VENCENDO', 'VENCENDO', 'VENCENDO', 'VIGENTE', 'SEM_DATA'], () => {
      const { db } = fixture();
      return ['2026-11-14', '2026-11-15', '2026-11-29', '2026-11-30', '2026-12-01', null]
        .map(data_vencimento => db.calcularStatusValidadeCND({ data_vencimento }).codigo);
    });
  await check('CND com pendência fica sinalizada mesmo com data futura', 'PENDENCIA', () =>
    fixture().db.calcularStatusValidadeCND({ situacao: 'POSITIVA_COM_PENDENCIA', data_vencimento: '2027-06-01' }).codigo);
  await check('Renovação sem resposta oficial preserva a CND e evita sucesso',
    ['POSITIVA_COM_PENDENCIA', '2026-11-14', false, false], () => {
      const f = fixture();
      f.login();
      f.app.executarRenovacaoAPI('cnd-a');
      const cnd = f.db.data.cnds[0];
      return [cnd.situacao, cnd.data_vencimento, cnd.arquivo_pdf_base64 === 'simulado_api_integra_contador',
        f.messages.some(message => message.type === 'success')];
    });
  await check('Teste de conexão com endpoint indisponível não anuncia sucesso', false, () => {
    const f = fixture();
    f.app.testarConexaoAPIIntegraContador();
    return f.messages.some(message => message.type === 'success');
  });
  await check('Renovação em lote trata falha de integração sem interromper o fluxo', null, () => {
    const f = fixture();
    try { f.app.sincronizarTodasCNDsAPI(); return null; } catch (error) { return error.message; }
  });
  await check('PDF individual publicado baixa com os mesmos bytes e extensão', ['teste.pdf', true], () => {
    const f = fixture();
    f.login();
    const pdf = pdfFixture();
    const fields = { emp: 'A', pasta: 'CONSTITUTIVOS', comp: '11/2026', titulo: 'Teste', 'nome-arq': 'teste.pdf',
      venc: '2026-12-18', valor: '20', obs: '' };
    Object.entries(fields).forEach(([key, value]) => f.elements.set(`f-ap-${key}`, { value }));
    f.app.state.arquivoPortalLeituraTemp = { tamanho: '1 KB', dataUrl: pdf };
    f.app.submitFormArquivoPortal({ preventDefault() {} });
    const saved = JSON.parse(f.localStorage.getItem('zgestor_db_v6')).portal_arquivos[0];
    f.login('cli-a');
    f.app.baixarConteudoArquivoPortal(saved.id);
    return [f.downloads[0]?.file, f.downloads[0]?.href === pdf];
  });
  await check('Lote registra pendência para arquivo sem empresa vinculada', [1, 1, true], () => {
    const f = fixture();
    f.login();
    const item = { empresa_id: 'A', pasta: 'CONSTITUTIVOS', competencia: '11/2026',
      titulo: 'Guia fictícia', nome_arquivo: 'vinculado.pdf', dataUrl: pdfFixture() };
    f.app.state.loteGuiasPendentes = [item, { ...item, empresa_id: '', nome_arquivo: 'sem-vinculo.pdf' }];
    f.app.confirmarPublicacaoLoteGuias();
    return [f.db.data.portal_arquivos.filter(file => file.empresa_id === 'A').length,
      f.app.state.loteGuiasPendentes.length, f.messages.some(message => message.type !== 'success')];
  });
  await check('Visualização administrativa normal não confirma leitura', false, () => {
    const f = fixture();
    f.login();
    return Boolean(f.db.marcarArquivoPortalVisualizado('arquivo-b').cliente_confirmou_leitura);
  });
  await check('Visualização em simulação não gera protocolo de cliente', false, () => {
    const f = fixture();
    f.login();
    f.db.data.portal_arquivos[0].empresa_id = 'A';
    f.app.iniciarSimulacaoCliente('cli-a');
    return Boolean(f.db.marcarArquivoPortalVisualizado('arquivo-b').cliente_confirmou_leitura);
  });
  await check('Abrir documento permanente não baixa duas guias de parcelamento', ['PENDENTE', 'PENDENTE'], () => {
    const f = fixture();
    f.login('cli-a');
    Object.assign(f.db.data.portal_arquivos[0], { empresa_id: 'A', pasta: 'CONSTITUTIVOS', competencia: 'Permanente' });
    f.db.data.parcelamento_guias.push(...['10/2026', '11/2026'].map(competencia => ({
      empresa_id: 'A', competencia, status_guia: 'PENDENTE'
    })));
    f.db.marcarArquivoPortalVisualizado('arquivo-b');
    return Array.from(f.db.data.parcelamento_guias, guide => guide.status_guia);
  });
  await check('Honorário de R$ 100 com R$ 40 pagos fica parcial com R$ 60 em aberto', [60, 'PARCIAL'], () => {
    const f = fixture();
    const h = invoice(f);
    f.db.registrarPagamentoHonorario(h.id, 40);
    return [h.saldo_aberto, h.status];
  });
  await check('Honorário de R$ 100 com R$ 100 pagos fica quitado', [0, 'PAGO'], () => {
    const f = fixture();
    const h = invoice(f);
    f.db.registrarPagamentoHonorario(h.id, 100);
    return [h.saldo_aberto, h.status];
  });
  await check('Recibo de cobrança parcial apresenta R$ 60', 'R$ 60,00', () => {
    const f = fixture();
    const h = invoice(f);
    f.db.registrarPagamentoHonorario(h.id, 40);
    f.reports.imprimirReciboHonorarioPix(h.id);
    return receiptValue(f.prints[0].html);
  });
  await check('Recibo quitado não tem valor positivo a pagar', false, () => {
    const f = fixture();
    const h = invoice(f);
    f.db.registrarPagamentoHonorario(h.id, 100);
    f.reports.imprimirReciboHonorarioPix(h.id);
    if (!f.prints.length) return false;
    const amount = receiptValue(f.prints[0].html);
    return amount === 'R$ 0,00' ? false : amount;
  });
  await check('Pagamento zero e negativo são recusados', 0, () => {
    const f = fixture();
    const h = invoice(f);
    for (const amount of [0, -1]) assert.throws(() => f.db.registrarPagamentoHonorario(h.id, amount), /maior que zero/);
    return f.db.data.honorario_pagamentos.length;
  });
  await check('Colaborador fiscal não consegue estornar pagamento nem mudar saldo', [1, 60], () => {
    const f = fixture();
    const h = invoice(f);
    f.db.registrarPagamentoHonorario(h.id, 40);
    const payment = f.db.data.honorario_pagamentos[0];
    f.login('fiscal');
    try { f.db.excluirPagamentoHonorario(payment.id); } catch { /* Bloqueio esperado. */ }
    return [f.db.data.honorario_pagamentos.length, h.saldo_aberto];
  });
  console.log(`\nTOTAL: ${passed + failed} verificações, ${passed} OK, ${failed} falhas.`);
  process.exitCode = failed ? 1 : 0;
}

main().catch(error => { console.error(error); process.exitCode = 2; });

