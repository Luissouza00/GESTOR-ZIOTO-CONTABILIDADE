const normalizar = valor => String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const meses = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const padraoData = '(?:\\d{1,2}[./-]\\d{1,2}[./-]\\d{4}|\\d{1,2} de (?:' + meses.join('|') + ') de \\d{4})';
function dataISO(valor) {
  const partes = valor.includes(' de ') ? valor.split(' de ') : valor.split(/[./-]/);
  const [dia, mes, ano] = [Number(partes[0]), Number(partes[1]) || meses.indexOf(partes[1]) + 1, Number(partes[2])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia ? data.toISOString().slice(0,10) : '';
}
function dataRotulada(texto, rotulo) {
  const re = new RegExp('(?:' + rotulo + ')\\s*[:.-]?\\s*(' + padraoData + ')', 'g');
  const datas = new Set(Array.from(texto.matchAll(re), m => dataISO(m[1])).filter(Boolean));
  return datas.size === 1 ? [...datas][0] : '';
}
const tipos = {
  CND_FEDERAL: /divida ativa da uniao|tributos federais|procuradoria.geral da fazenda nacional/,
  CRF_FGTS: /regularidade do fgts|certificado de regularidade.{0,25}fgts/,
  CNDT_TRABALHISTA: /certidao (?:negativa|positiva) de debitos trabalhistas|tribunal superior do trabalho/,
  CND_ESTADUAL: /fazenda estadual|secretaria (?:de estado|estadual) (?:da |de )?fazenda|debitos (?:tributarios )?estaduais/,
  CND_MUNICIPAL: /prefeitura (?:municipal|de)|fazenda municipal|debitos (?:tributarios )?municipais/,
  FUNCIONAMENTO: /alvara (?:de )?(?:licenca (?:para |e |de )?)?(?:localizacao|funcionamento)/,
  SANITARIO: /(?:licenca|alvara) sanitari[oa]|vigilancia sanitaria/,
  AMBIENTAL: /licenca ambiental|licenciamento ambiental/,
  BOMBEIROS: /corpo de bombeiros|\b(?:avcb|clcb)\b/,
  PESCA: /petrecho de pesca/
};
export function identificar(textoOriginal, empresas, cnd) {
  const texto = normalizar(textoOriginal);
  const documentos = new Set(Array.from(texto.matchAll(/\b(?:[a-z0-9]{2}\.[a-z0-9]{3}\.[a-z0-9]{3}\/[a-z0-9]{4}-\d{2}|\d{14}|\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})\b/g), m => m[0].replace(/\W/g,'')));
  const candidatas = empresas.filter(e => documentos.has(normalizar(e.cnpj || e.cpf).replace(/\W/g,'')));
  const porNome = documentos.size ? [] : empresas.filter(e => {
    const nome = normalizar(e.razao_social);
    return nome.length >= 8 && (' ' + texto.replace(/[^a-z0-9]+/g,' ') + ' ').includes(' ' + nome.replace(/[^a-z0-9]+/g,' ').trim() + ' ');
  });
  const opcoes = candidatas.length ? candidatas : porNome;
  const classes = Object.entries(tipos).filter(([id,re]) => (/^(?:CND|CRF)/.test(id) === cnd) && re.test(texto));
  return {
    empresa: opcoes.length === 1 ? opcoes[0].id : '',
    tipo: classes.length === 1 ? classes[0][0] : '',
    emissao: dataRotulada(texto,'(?:data (?:da |de ))?(?:emissao|expedicao)|(?:emitid[ao]|expedid[ao])(?: eletronicamente)?(?: (?:as|a) [0-9:h]+)?(?: (?:do dia|em))?'),
    validade: dataRotulada(texto,'validade\\s*:\\s*' + padraoData + '\\s*(?:a|ate|-)') || dataRotulada(texto,'(?:data (?:de ))?(?:validade|vencimento)(?: ate)?|valid[ao] ate'),
    situacao: /positiva com efeitos? de negativa/.test(texto) ? 'POSITIVA_EFEITO_NEGATIVA' : /certidao negativa de debitos/.test(texto) ? 'NEGATIVA' : ''
  };
}

async function lerTexto(file) {
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  const tarefa = pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false, useSystemFonts:true});
  try {
    const pdf = await tarefa.promise, paginas = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 15); i++) {
      const pagina = await pdf.getPage(i), conteudo = await pagina.getTextContent();
      paginas.push(conteudo.items.map(item => item.str || '').join(' '));
      pagina.cleanup();
    }
    return paginas.join('\n');
  } finally { await tarefa.destroy(); }
}

export function abrirImportacao(modulo) {
  const db = window.zgestorDB, app = window.ZGestorApp, cnd = modulo === 'cnds';
  if (!db.canAccessModule(modulo)) return app.showToast('Acesso ao módulo necessário.', 'error');
  const dialog = document.createElement('dialog');
  dialog.className = 'm-auto rounded-2xl p-5 w-full max-w-lg max-h-[90vh] shadow-xl backdrop:bg-slate-900/60';
  dialog.innerHTML = `<form class="space-y-3 text-sm">
    <h3 class="text-lg font-bold">Importar PDF de ${cnd ? 'CND' : 'alvará'}</h3>
    <input name="pdf" type="file" accept=".pdf,application/pdf" required>
    <p role="status" class="text-slate-600">Escolha um PDF de até 15 MB.</p>
    <fieldset disabled class="space-y-2">
      <label>Empresa<select name="empresa" required></select></label>
      <label>${cnd ? 'Tipo de certidão' : 'Tipo de alvará'}<select name="tipo" required></select></label>
      <label>Vincular ao cadastro<select name="registro" required></select></label>
      <label>Data de emissão<input name="emissao" type="date" ${cnd ? 'required' : ''}></label>
      <label>Validade<input name="validade" type="date" ${cnd ? 'required' : ''}></label>
      ${cnd ? '<label>Resultado da certidão<select name="situacao" required></select></label>' : '<label>Nome do alvará<input name="nome" required></label><label><input type="checkbox" name="indeterminado"> Validade indeterminada</label>'}
    </fieldset>
    <div class="flex gap-2 justify-end"><button type="button" class="px-3 py-2">Cancelar</button><button type="submit" disabled class="px-4 py-2 bg-indigo-700 text-white rounded-lg disabled:opacity-50">Salvar PDF e vínculo</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), f = form.elements, status = dialog.querySelector('[role=status]');
  const salvar = dialog.querySelector('[type=submit]'), campos = dialog.querySelector('fieldset');
  const empresas = db.data.empresas.filter(e => !e.cadastro_excluido);
  const categorias = cnd ? window.ZGESTOR_MODELS.tiposCND.map(t => [t.id,t.nome]) : Object.entries({FUNCIONAMENTO:'Alvará de funcionamento',SANITARIO:'Licença sanitária',AMBIENTAL:'Licença ambiental',BOMBEIROS:'Corpo de Bombeiros',PESCA:'Petrecho de pesca',OUTRO:'Outra licença'});
  const opcoes = (select, lista) => select.replaceChildren(new Option('Selecione…',''), ...lista.map(([id,texto])=>new Option(texto,id)));
  for (const campo of campos.querySelectorAll('select,input:not([type=checkbox])')) campo.className = 'block w-full border rounded-lg p-2 mb-2';
  opcoes(f.empresa, empresas.map(e=>[e.id,[e.razao_social,e.cnpj].filter(Boolean).join(' • ')]));
  opcoes(f.tipo,categorias);
  if (cnd) opcoes(f.situacao,[['NEGATIVA','Negativa'],['POSITIVA_EFEITO_NEGATIVA','Positiva com efeito de negativa'],['POSITIVA_COM_PENDENCIA','Positiva com pendência']]);
  function atualizarVinculos() {
    const orgao = categorias.find(([id])=>id===f.tipo.value)?.[1];
    const registros = (cnd ? db.data.cnds : db.data.alvaras).filter(r => r.empresa_id === f.empresa.value &&
      (cnd ? r.orgao === orgao || r.tipo_cnd === orgao : r.tipo === f.tipo.value));
    opcoes(f.registro,[['novo','Criar novo cadastro'],...registros.map(r=>[r.id,[r.nome || r.orgao || r.tipo_cnd,r.numero_documento || r.numero_controle,r.data_vencimento,r.anexo_nome || r.arquivo_pdf_nome].filter(Boolean).join(' • ')])]);
    f.registro.value = registros.length === 1 ? registros[0].id : registros.length ? '' : 'novo';
    if (!cnd) f.nome.value = registros.find(r=>r.id===f.registro.value)?.nome || orgao || '';
  }
  f.tipo.onchange = f.empresa.onchange = atualizarVinculos;
  if (!cnd) f.registro.onchange = () => {
    f.nome.value = db.data.alvaras.find(r => r.id === f.registro.value)?.nome || f.tipo.selectedOptions[0]?.text || '';
  };
  if (!cnd) f.indeterminado.onchange = () => {f.validade.disabled = f.indeterminado.checked;};
  let leitura = 0;
  f.pdf.onchange = async () => {
    const numero = ++leitura, file = f.pdf.files[0];
    campos.disabled = salvar.disabled = true;
    if (!file || !/\.pdf$/i.test(file.name) || file.size > 15*1024*1024) {status.textContent='Escolha um PDF de até 15 MB.';return;}
    status.textContent = 'Lendo o PDF neste navegador…';
    let texto = '';
    try {
      const cabecalho = await file.slice(0,1024).text();
      if (numero !== leitura || !dialog.open) return;
      if (!cabecalho.includes('%PDF-')) {status.textContent='O arquivo selecionado não tem cabeçalho de PDF.';return;}
      texto = await lerTexto(file);
    } catch { /* Mantém a opção de anexar e preencher manualmente. */ }
    if (numero !== leitura || !dialog.open) return;
    const dados = identificar(texto,empresas,cnd);
    f.empresa.value=dados.empresa; f.tipo.value=dados.tipo; f.emissao.value=dados.emissao; f.validade.value=dados.validade;
    if (cnd) f.situacao.value=dados.situacao;
    else { f.indeterminado.checked=false; f.validade.disabled=false; }
    atualizarVinculos();
    status.textContent = texto.trim() ? 'Confira os campos identificados e complete os que ficaram em branco.' : 'Não foi possível extrair texto. Confira o PDF e preencha os campos para anexá-lo.';
    campos.disabled = salvar.disabled = false;
  };
  dialog.querySelector('[type=button]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  form.onsubmit = async event => {
    event.preventDefault();
    if (salvar.disabled || !form.reportValidity()) return;
    if (!f.indeterminado?.checked && f.validade.value && f.emissao.value > f.validade.value) {status.textContent='A validade deve ser igual ou posterior à emissão.';return;}
    const existente = f.registro.value !== 'novo';
    if (existente && !window.confirm('Atualizar este cadastro com o PDF e as datas conferidas? O anexo anterior será substituído.')) return;
    salvar.disabled = campos.disabled = f.pdf.disabled = true;
    try {
      const file = f.pdf.files[0], reader = new FileReader();
      const anexo = await new Promise((resolve,reject)=>{ reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
      if (!dialog.open) return;
      if (!db.canAccessModule(modulo)) throw Error('Acesso ao módulo necessário.');
      const registros=cnd ? db.data.cnds : db.data.alvaras;
      const registro=existente ? registros.find(r=>r.id===f.registro.value) : null;
      const tipoNome=f.tipo.selectedOptions[0].text;
      if (existente && (!registro || registro.empresa_id!==f.empresa.value || (cnd ? registro.orgao!==tipoNome && registro.tipo_cnd!==tipoNome : registro.tipo!==f.tipo.value))) throw Error('O cadastro mudou. Confira o vínculo antes de salvar.');
      if (cnd && registro) db.anexarPDFCND(registro.id,file.name,anexo,f.emissao.value,f.validade.value,null,f.situacao.value);
      else if (cnd) db.salvarCND({empresa_id:f.empresa.value,orgao:tipoNome,situacao:f.situacao.value,data_emissao:f.emissao.value,data_vencimento:f.validade.value,arquivo_pdf_nome:file.name,arquivo_pdf_base64:anexo});
      else db.salvarAlvara({id:registro?.id,empresa_id:f.empresa.value,tipo:f.tipo.value,nome:f.nome.value,data_emissao:f.emissao.value || null,data_vencimento:f.indeterminado.checked ? null : f.validade.value || null,indeterminado:f.indeterminado.checked,anexo_nome:file.name,anexo_tamanho:file.size,anexo_base64:anexo});
      dialog.close(); app.renderAll(); app.showToast('PDF vinculado ao cadastro.', 'success');
    } catch (err) {status.textContent=err.message || 'Falha ao salvar o documento.';salvar.disabled=campos.disabled=f.pdf.disabled=false;}
  };
  dialog.showModal();
}
