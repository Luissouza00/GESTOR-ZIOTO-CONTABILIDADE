const test = require('node:test');
const assert = require('node:assert/strict');
const empresas = [{id:'a', cnpj:'12.345.678/0001-90',razao_social:'Empresa Fictícia Alfa'},{id:'b',cnpj:'22.222.222/0001-22',razao_social:'Empresa Fictícia Beta'}];
test('CNDT identifica titular, resultado e datas rotuladas',async()=>{
  const {identificar}=await import('../src/lib/importarDocumento.mjs');
  const dados=identificar('CERTIDÃO NEGATIVA DE DÉBITOS TRABALHISTAS 12.345.678/0001-90 Expedição: 10/02/2026 Validade: 09/08/2026',empresas,true);
  assert.deepEqual(dados,{tipo:'CNDT_TRABALHISTA',empresa:'a',situacao:'NEGATIVA',emissao:'2026-02-10',validade:'2026-08-09'});
});
test('CRF usa a última data da faixa sem presumir emissão',async()=>{
  const {identificar}=await import('../src/lib/importarDocumento.mjs');
  const dados=identificar('Certificado de Regularidade do FGTS Validade: 05/02/2026 a 06/03/2026',empresas,true);
  assert.equal(dados.tipo,'CRF_FGTS'); assert.equal(dados.validade,'2026-03-06'); assert.equal(dados.emissao,'');
});
test('alvará reconhece razão social e data por extenso, deixa ambiguidade em branco',async()=>{
  const {identificar}=await import('../src/lib/importarDocumento.mjs');
  const texto='ALVARÁ DE FUNCIONAMENTO Empresa Fictícia Alfa Emitido em 2 de março de 2026 Válido até 31/02/2026';
  const dados=identificar(texto,empresas,false);
  assert.equal(dados.empresa,'a'); assert.equal(dados.tipo,'FUNCIONAMENTO');
  assert.equal(dados.emissao,'2026-03-02'); assert.equal(dados.validade,'');
  assert.equal(identificar(texto+' 12.345.678/0001-90 22.222.222/0001-22',empresas,false).empresa,'');
});
