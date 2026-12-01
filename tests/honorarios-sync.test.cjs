const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const copy = value => JSON.parse(JSON.stringify(value));
const script = file => fs.readFileSync(path.join(root, file), 'utf8');
const storage = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) };
};
const mensal = (id = 'mensal-a', empresa = 'A', valor = 100) => ({
  id, empresa_id: empresa, competencia: '11/2026', tipo_lancamento: 'MENSAL',
  descricao_cobranca: 'HONORÁRIO MENSAL', data_vencimento: '2026-12-10',
  valor_mensal: valor, saldo_anterior: 0, servicos_extras: 0, desconto: 0, valor_pago: 0,
  saldo_aberto: valor, status: 'ABERTO'
});

function fixture(localStorage = storage()) {
  let timer = 0;
  const initial = {
    profiles: [{ id: 'admin', nome: 'Teste', email: 'admin@example.test', senha: 'Teste-47!', cargo: 'ADMIN', departamento: 'TODOS', ativo: true }],
    empresas: ['A', 'B'].map(id => ({ id, razao_social: `Empresa fictícia ${id}`, nome_fantasia: id,
      cnpj: '', status: 'ATIVA', valor_honorario_padrao: 100, dia_vencimento_honorario: 10 })),
    honorarios: [mensal()], honorario_pagamentos: [], escritorio: {}, modelos_tarefas: [],
    tarefas: [], audit_logs: [], onboarding_itens: [], guias_impostos: [], protocolos_guias: [],
    parcelamentos: [], parcelamento_guias: [], cnds: [], alvaras: [], portal_arquivos: [], central_cliente_registros: [], convites: []
  };
  const sessionStorage = storage();
  const prints = [];
  const ctx = vm.createContext({ console, localStorage, sessionStorage,
    setTimeout: () => ++timer, clearTimeout() {}, Uint8Array,
    crypto: require('node:crypto').webcrypto, document: { getElementById: () => null },
    location: { hostname: 'localhost', protocol: 'http:' }, ZGESTOR_INITIAL_DB: initial,
    ZGESTOR_MODELS: { escritorioPadrao: {} } });
  ctx.window = ctx;
  for (const file of ['src/lib/dbEngine.js', 'src/ui/views.js', 'src/ui/reports.js']) vm.runInContext(script(file), ctx, { filename: file });
  const db = ctx.zgestorDB;
  db.login('admin@example.test', 'Teste-47!');
  ctx.ZGestorReports.abrirJanelaImpressao = (title, html) => prints.push({ title, html });
  ctx.ZGestorApp = { state: { competencia: '11/2026' }, showToast() {} };
  return { ctx, db, localStorage, prints, reports: ctx.ZGestorReports };
}

// O servidor em memória é compartilhado por navegadores isolados; nenhuma chamada
// de rede ou dado do escritório participa destes testes.
function cloud(data) {
  const rows = new Map();
  for (const [col, list] of Object.entries(data)) if (Array.isArray(list) && col !== 'modelos_tarefas') {
    list.forEach(item => { if (item.id) rows.set(`${col}:${item.id}`, { colecao: col, id: String(item.id), dados: copy(item) }); });
  }
  const configs = new Map([['escritorio', copy(data.escritorio)], ['modelos_tarefas', copy(data.modelos_tarefas)]]);
  let officeVersion = '2026-01-01T00:00:00.000Z';
  const service = { rows, configs, writes: [], failRead: false, failWrite: false, failDelete: false, beforeWrite: null, afterRead: null,
    from(table) {
      let action = 'select', payload, col, ids, range, chave, version;
      const query = {
        insert() { return Promise.resolve({ error: null }); },
        update(value) { action = 'update'; payload = copy(value); return query; },
        select() { return query; }, neq() { return query; }, order() { return query; },
        range(a, b) { range = [a, b]; return query; },
        eq(field, value) { if (field === 'colecao') col = value; if (field === 'chave') chave = value; if (field === 'updated_at') version = value; return query; },
        in(field, value) { ids = value; return query; },
        upsert(value) { action = 'upsert'; payload = copy(value); return query; },
        delete() { action = 'delete'; return query; },
        then(resolve, reject) {
          return (async () => {
            if (action === 'select') {
              if (service.failRead) return { error: { message: 'Sem rede' } };
              let data = table === 'zgestor_registros' ? Array.from(rows.values()).filter(row => !col || row.colecao === col)
                : Array.from(configs, ([chave, dados]) => ({ chave, dados, updated_at:officeVersion })).filter(r => !chave || chave === r.chave);
              if (range) data = data.slice(range[0], range[1] + 1);
              const result = copy(data);
              if (service.afterRead && table === 'zgestor_registros') await service.afterRead();
              return { data: result, error: null };
            }
            if (action === 'delete') {
              if (service.failDelete) return { error: { message: 'Exclusão recusada' } };
              ids.forEach(id => rows.delete(`${col}:${id}`));
              return { error: null };
            }
            if (service.beforeWrite) await service.beforeWrite();
            if (service.failWrite) return { error: { message: 'Sem rede' } };
            if (action === 'update') {
              if (officeVersion !== version) return {data:[], error:null};
              officeVersion = payload.updated_at;
              configs.set(chave,payload.dados);
              service.writes.push({table,payload:[{chave,...payload}]});
              return {data:[{chave}],error:null};
            }
            service.writes.push({ table, payload });
            payload.forEach(row => table === 'zgestor_registros' ? rows.set(`${row.colecao}:${row.id}`, row) : configs.set(row.chave, row.dados));
            return { error: null };
          })().then(resolve, reject);
        }
      };
      return query;
    }
  };
  return service;
}
const connect = (f, server) => { f.db.supabase = server; f.db.supabaseConnected = true; f.db._initialCloudSyncDone = false; };

test('modo local continua sem acesso ao Supabase oficial', () => {
  const f = fixture();
  assert.equal(f.db.modoHomologacaoLocal, true);
  let called = false;
  f.ctx.supabase = { createClient() { called = true; return {}; } };
  assert.equal(f.db.supabaseConnected, false);
  assert.equal(f.db.initSupabaseClient(), false);
  assert.equal(called, false);
});

test('ajuste de valor e desconto aparece em outro navegador', async () => {
  const a = fixture(), b = fixture(), server = cloud(a.db.data);
  connect(a, server); connect(b, server);
  await a.db.syncFromSupabase(); await b.db.syncFromSupabase();
  a.db.salvarHonorario({ ...a.db.data.honorarios[0], valor_mensal: 250, desconto: 20 });
  assert.equal((await a.db.pushToSupabase()).ok, true);
  await b.db.syncFromSupabase();
  assert.equal(b.db.data.honorarios[0].valor_mensal, 250);
  assert.equal(b.db.data.honorarios[0].saldo_aberto, 230);
  assert.equal(a.db.hasPendingCloudChanges(), false);
});

test('download não descarta edição feita antes da primeira sincronização', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  f.db.salvarHonorario({ ...f.db.data.honorarios[0], valor_mensal: 375 });
  await f.db.syncFromSupabase();
  assert.equal(f.db.data.honorarios[0].valor_mensal, 375);
  assert.equal(f.db.hasPendingCloudChanges(), true);
  await f.db.pushToSupabase();
  assert.equal(server.rows.get('honorarios:mensal-a').dados.valor_mensal, 375);
});

test('ajuste feito durante o download fica pendente e preservado', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  server.afterRead = () => { f.db.data.honorarios[0].valor_mensal = 450; f.db.saveLocalData(); };
  await f.db.syncFromSupabase();
  assert.equal(f.db.data.honorarios[0].valor_mensal, 450);
  assert.equal(f.db.hasPendingCloudChanges(), true);
});

test('falha de rede e recarregamento preservam a fila até a confirmação', async () => {
  const a = fixture(), server = cloud(a.db.data); connect(a, server);
  await a.db.syncFromSupabase();
  a.db.salvarHonorario({ ...a.db.data.honorarios[0], valor_mensal: 560 });
  server.failWrite = true;
  assert.equal((await a.db.pushToSupabase()).ok, false);
  assert.match(a.db.getCloudSyncLabel(), /Falha/);
  const reloaded = fixture(a.localStorage); connect(reloaded, server);
  await reloaded.db.syncFromSupabase();
  assert.equal(reloaded.db.data.honorarios[0].valor_mensal, 560);
  server.failWrite = false;
  await reloaded.db.pushToSupabase();
  assert.equal(server.rows.get('honorarios:mensal-a').dados.valor_mensal, 560);
  assert.equal(reloaded.db.hasPendingCloudChanges(), false);
});

test('edição durante o envio exige nova confirmação; envios concorrentes são serializados', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  await f.db.syncFromSupabase();
  f.db.data.honorarios[0].valor_mensal = 600; f.db.saveLocalData();
  server.beforeWrite = () => {
    server.beforeWrite = null;
    f.db.data.honorarios[0].valor_mensal = 700; f.db.saveLocalData();
  };
  const first = f.db.pushToSupabase();
  assert.equal(f.db.pushToSupabase(), first);
  await first;
  assert.equal(server.rows.get('honorarios:mensal-a').dados.valor_mensal, 600);
  assert.equal(f.db.hasPendingCloudChanges(), true);
  await f.db.pushToSupabase();
  assert.equal(server.rows.get('honorarios:mensal-a').dados.valor_mensal, 700);
  assert.equal(f.db.hasPendingCloudChanges(), false);
});

test('exclusão recusada continua pendente após recarregar e não ressuscita no download', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  await f.db.syncFromSupabase();
  f.db.excluirHonorarioLancamento('mensal-a');
  server.failDelete = true;
  assert.equal((await f.db.pushToSupabase()).ok, false);
  const reloaded = fixture(f.localStorage); connect(reloaded, server);
  await reloaded.db.syncFromSupabase();
  assert.equal(reloaded.db.data.honorarios.length, 0);
  server.failDelete = false;
  await reloaded.db.pushToSupabase();
  assert.equal(server.rows.has('honorarios:mensal-a'), false);
});

test('aparelho antigo não reenvia cache sem alterações nem restaura pagamentos excluídos', async () => {
  const a = fixture(), b = fixture(), server = cloud(a.db.data); connect(a, server); connect(b, server);
  await a.db.syncFromSupabase(); await b.db.syncFromSupabase();
  a.db.salvarHonorario({ ...a.db.data.honorarios[0], valor_mensal: 200 }); await a.db.pushToSupabase();
  const invoiceWrites = () => server.writes.flatMap(w => w.payload).filter(row => row.colecao === 'honorarios').length;
  const before = invoiceWrites();
  await b.db.pushToSupabase();
  assert.equal(invoiceWrites(), before);
  await b.db.syncFromSupabase();
  assert.equal(b.db.data.honorarios[0].valor_mensal, 200);
  a.db.excluirHonorarioLancamento('mensal-a'); await a.db.pushToSupabase();
  await b.db.syncFromSupabase();
  assert.equal(b.db.data.honorarios.length, 0);
});

test('falha no primeiro download bloqueia envio, e coleção vazia não apaga outra coleção', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  f.db.data.honorarios[0].valor_mensal = 321; f.db.saveLocalData();
  server.failRead = true;
  assert.equal((await f.db.pushToSupabase()).ok, false);
  assert.equal(server.writes.length, 0);
  assert.equal(f.db._cloudBaselineReady, undefined);
  server.failRead = false;
  await f.db.pushToSupabase();
  assert.equal(server.rows.get('honorarios:mensal-a').dados.valor_mensal, 321);
  f.db.data.honorarios = []; f.db.saveLocalData(); await f.db.pushToSupabase();
  assert.equal(server.rows.has('honorarios:mensal-a'), true);
});

test('somente a configuração alterada é enviada; download preserva configuração pendente', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  await f.db.syncFromSupabase();
  f.db.data.escritorio.nome_escritorio = 'Alterado'; f.db.saveLocalData();
  await f.db.syncFromSupabase();
  assert.equal(f.db.data.escritorio.nome_escritorio, 'Alterado');
  await f.db.pushToSupabase();
  const configs = server.writes.filter(w => w.table === 'zgestor_config');
  assert.equal(configs.length, 1);
  assert.equal(configs[0].payload[0].chave, 'escritorio');
});

function with13(f, mode = 'AMBAS', value = 100) {
  f.db.gerarHonorariosDecimoTerceiro({ ano: 2026, modoParcelas: mode, empresaIds: ['A'], valorTotalCustom: value });
  return f.db.data.honorarios.filter(h => h.parcela_decimo);
}
const sheets = html => (html.match(/class="print-sheet"/g) || []).length;

test('mensal e 1ª parcela saem na mesma página e mantêm lançamentos originais', () => {
  const f = fixture(); with13(f);
  const before = copy(f.db.data.honorarios);
  f.reports.imprimirLoteRecibosPixMes('11/2026');
  const html = f.prints[0].html;
  assert.equal(sheets(html), 1);
  assert.match(html, /HONORÁRIO MENSAL/);
  assert.match(html, /1ª PARCELA/);
  assert.match(html, /Total a Pagar: R\$\s*150,00/);
  assert.deepEqual(copy(f.db.data.honorarios), before);
});

test('parcela antiga separada ainda imprime junto ao mensal e não é lançada novamente', () => {
  const f = fixture(), p1 = { ...mensal('antiga', 'A', 50), tipo_lancamento: 'DECIMO_TERCEIRO', ano_13: 2026, parcela_13: 1, total_parcelas_13: 2 };
  f.db.data.honorarios.push(p1);
  with13(f, 'SOMENTE_1_DEZ');
  assert.equal(f.db.data.honorarios.length, 2);
  for (const ids of [['mensal-a'], [p1.id], ['mensal-a', p1.id]]) {
    f.reports.imprimirLoteRecibosPixMes('11/2026', ids);
    const html = f.prints.at(-1).html;
    assert.equal(sheets(html), 1);
    assert.match(html, /Total a Pagar: R\$\s*150,00/);
  }
  f.reports.imprimirReciboHonorarioPix(p1.id);
  assert.match(f.prints.at(-1).html, /HONORÁRIO MENSAL/);
});

test('2ª parcela respeita virada de ano e divisão com centavos', () => {
  const f = fixture();
  f.db.data.honorarios.push({ ...mensal('dez'), competencia: '12/2026', data_vencimento: '2027-01-11' });
  const [p1, p2] = with13(f, 'AMBAS', 100.01);
  assert.equal(Math.round(p1.parcela_decimo.valor * 100) + Math.round(p2.parcela_decimo.valor * 100), 10001);
  assert.equal(p2.competencia, '12/2026');
  assert.match(p2.data_vencimento, /^2027-01-/);
  f.reports.imprimirLoteRecibosPixMes('12/2026');
  assert.equal(sheets(f.prints[0].html), 1);
  assert.match(f.prints[0].html, /2ª PARCELA/);
});

test('pagamentos parciais, extras, desconto e mensal quitado são abatidos do combinado', () => {
  const f = fixture(), [p1] = with13(f);
  f.db.registrarPagamentoHonorario('mensal-a', 100);
  f.db.salvarHonorario({ ...p1, servicos_extras: 20, desconto: 5 });
  f.db.registrarPagamentoHonorario(p1.id, 10);
  f.reports.imprimirReciboHonorarioPix(p1.id);
  assert.match(f.prints[0].html, /Total a Pagar: R\$\s*55,00/);
  assert.match(f.prints[0].html, /Pagamentos Parciais/);
  assert.match(f.prints[0].html, /HONORÁRIO MENSAL/);
});

test('avulsos e outras empresas não são misturados no recibo mensal com 13º', () => {
  const f = fixture(); with13(f);
  f.db.data.honorarios.push(mensal('mensal-b', 'B', 999), { ...mensal('avulso-a'), tipo_lancamento: 'AVULSO', descricao_cobranca: 'Avulso separado' });
  f.reports.imprimirLoteRecibosPixMes('11/2026');
  assert.equal(sheets(f.prints[0].html), 3);
  f.reports.imprimirReciboHonorarioPix('mensal-a');
  assert.doesNotMatch(f.prints.at(-1).html, /Empresa fictícia B|Avulso separado|999,00/);
});

test('parcela única e duplicidade preservam valor e quantidade; dados sem mensal são preservados', () => {
  const f = fixture(); with13(f, 'UNICA_DEZ'); with13(f, 'UNICA_DEZ');
  assert.equal(f.db.data.honorarios.length, 1);
  assert.equal(f.db.data.honorarios[0].tipo_lancamento, 'MENSAL');
  f.reports.imprimirLoteRecibosPixMes('11/2026');
  assert.match(f.prints[0].html, /PARCELA ÚNICA/);
  assert.match(f.prints[0].html, /Total a Pagar: R\$\s*200,00/);
  const p1 = f.db.data.honorarios[0];
  const groups = f.reports.agruparRecibosHonorarios([p1]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].saldo_aberto, 200);
});

test('perfil sem acesso financeiro continua impedido de alterar honorários e gerar 13º', () => {
  const f = fixture();
  f.db.data.profiles[0].cargo = 'CLIENTE'; f.db.data.profiles[0].empresa_id = 'B';
  assert.throws(() => f.db.salvarHonorario({ ...mensal(), valor_mensal: 1 }), /Segurança/);
  assert.throws(() => with13(f), /Segurança/);
});

test('pagamento e parcela do 13º são enviados com seus vínculos para outro aparelho', async () => {
  const a = fixture(), b = fixture(), server = cloud(a.db.data); connect(a, server); connect(b, server);
  await a.db.syncFromSupabase(); await b.db.syncFromSupabase();
  with13(a);
  a.db.registrarPagamentoHonorario('mensal-a', 40);
  await a.db.pushToSupabase(); await b.db.syncFromSupabase();
  assert.equal(b.db.data.honorario_pagamentos.length, 1);
  assert.equal(b.db.data.honorario_pagamentos[0].honorario_id, 'mensal-a');
  b.reports.imprimirLoteRecibosPixMes('11/2026');
  assert.match(b.prints[0].html, /Total a Pagar: R\$\s*110,00/);
  a.db.excluirPagamentoHonorario(a.db.data.honorario_pagamentos[0].id);
  await a.db.pushToSupabase(); await b.db.syncFromSupabase();
  assert.equal(b.db.data.honorario_pagamentos.length, 0);
  assert.equal(b.db.data.honorarios.find(h => h.id === 'mensal-a').saldo_aberto, 150);
});

test('resposta totalmente vazia preserva cache e impede envio automático', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server); server.rows.clear();
  f.db.data.honorarios[0].valor_mensal = 800; f.db.saveLocalData();
  assert.equal((await f.db.pushToSupabase()).ok, false);
  assert.equal(f.db.data.honorarios[0].valor_mensal, 800);
  assert.equal(server.writes.length, 0);
});

test('restauração explícita preserva o backup escolhido sem mesclar registros da nuvem', async () => {
  const f = fixture(), server = cloud(f.db.data); connect(f, server);
  server.rows.set('honorarios:excluir-no-restore', { colecao: 'honorarios', id: 'excluir-no-restore', dados: mensal('excluir-no-restore') });
  f.db.data.honorarios[0].valor_mensal = 900; f.db.saveLocalData();
  assert.equal((await f.db.pushToSupabase({ forceEmpty: true })).ok, true);
  assert.equal(server.rows.has('honorarios:excluir-no-restore'), false);
  assert.equal(server.rows.get('honorarios:mensal-a').dados.valor_mensal, 900);
});

test('falha de armazenamento local informa que a página deve permanecer aberta', () => {
  const f = fixture();
  f.localStorage.setItem = () => { throw new Error('QuotaExceededError fictício'); };
  f.ctx.console = { ...console, error() {} };
  f.db.data.honorarios[0].valor_mensal = 333;
  f.db.saveLocalData();
  assert.match(f.db.getCloudSyncLabel(), /mantenha a página aberta/);
  assert.equal(f.db.hasPendingCloudChanges(), true);
});

test('recibo antigo omite a observação automática e preserva a observação manual', () => {
  const f = fixture();
  f.db.data.honorarios[0].observacoes = 'Inclui saldo remanescente em aberto de R$ 1500.00 da competência 10/2026. Entregar ao responsável.';
  f.reports.imprimirLoteRecibosPixMes('11/2026');
  assert.doesNotMatch(f.prints[0].html, /Inclui saldo remanescente/);
  assert.match(f.prints[0].html, /Entregar ao responsável/);
});

test('exclusão em lote confere o lote inteiro antes de alterar os lançamentos', () => {
  const {db} = fixture();
  db.data.honorarios.push(mensal('b','B'), mensal('preservado','B'));
  db.data.honorario_pagamentos.push({id:'pag',honorario_id:'b',valor:10});
  const ids = ['mensal-a','b'];
  assert.throws(() => db.excluirHonorariosEmLote(ids,'11/2026'), /pagamento/);
  assert.equal(db.data.honorarios.length,3);
  db.data.honorario_pagamentos = [];
  assert.equal(db.excluirHonorariosEmLote(ids,'11/2026'),2);
  assert.equal(db.data.honorarios[0].id,'preservado');
});

test('empresa excluída da carteira mantém o histórico e suspensa não recebe mensal ou 13º selecionado', () => {
  const {db} = fixture();
  db.excluirCadastroEmpresa('A');
  assert.equal(db.data.empresas.find(e => e.id === 'A').cadastro_excluido,true);
  db.gerarHonorariosCompetencia('12/2026');
  db.gerarHonorariosDecimoTerceiro({ano:2026, empresaIds:['A'],modoParcelas:'AMBAS'});
  const itens=db.data.honorarios.filter(h => h.empresa_id === 'A');
  assert.equal(itens.length,1);
  assert.equal(itens[0].id,'mensal-a');
  assert.equal(itens[0].parcela_decimo,undefined);
});

test('dois navegadores preservam o QR e o banco ao salvar campos diferentes', async () => {
  const a=fixture(), b=fixture(), server=cloud(a.db.data);
  connect(a,server); connect(b,server);
  await a.db.syncFromSupabase(); await b.db.syncFromSupabase();
  a.db.salvarEscritorioConfig({pix_principal:{banco:'Banco A',qrcode_img:'data:image/png;base64,AAAA'}});
  b.db.salvarEscritorioConfig({telefone_escritorio:'3333'});
  const envios=await Promise.all([a.db.pushToSupabase(),b.db.pushToSupabase()]);
  assert.ok(envios.every(r=>r.ok));
  await b.db.syncFromSupabase();
  const e=b.db.getEscritorioConfig();
  assert.equal(e.telefone_escritorio,'3333');
  assert.equal(e.pix_principal.banco,'Banco A');
  assert.equal(e.pix_principal.qrcode_img,'data:image/png;base64,AAAA');
  b.db.salvarEscritorioConfig({pix_principal:{qrcode_img:''}});
  assert.ok((await b.db.pushToSupabase()).ok);
  assert.equal(server.configs.get('escritorio').pix_principal.qrcode_img,'');
});
