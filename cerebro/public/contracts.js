export const contractTypes = {
  contabilidade: {
    name: 'Prestação de Serviços Contábeis', parties: ['Contratante', 'Contratado'], amount: 'Valor / honorários',
    extra: [['escopo', 'Entregas, periodicidade e serviços excluídos'], ['documentos', 'Documentos e prazos de entrega pelo cliente'], ['rescisao', 'Aviso, rescisão e transição de responsabilidade']],
    sections: [['Serviços e entregas', 'escopo'], ['Documentação e comunicação', 'documentos'], ['Encerramento e transição', 'rescisao']],
  },
  constituicao: {
    name: 'Contrato Social / Constituição', parties: ['Sócio 1', 'Sócio 2 / representante'], amount: 'Capital social',
    extra: [['sociedade', 'Nome empresarial e endereço da sede'], ['quotas', 'Distribuição e integralização das quotas'], ['administracao', 'Administração, poderes e exercício social'], ['resultado', 'Distribuição de resultados, retirada e sucessão']],
    sections: [['Nome empresarial e sede', 'sociedade'], ['Quotas e integralização', 'quotas'], ['Administração', 'administracao'], ['Resultados e sucessão', 'resultado']],
  },
  alteracao: {
    name: 'Alteração Contratual', parties: ['Sócio 1', 'Sócio 2 / representante'], amount: 'Capital após a alteração',
    extra: [['sociedade', 'Sociedade, CNPJ e NIRE'], ['alteracoes', 'Cláusulas alteradas e nova redação'], ['ratificacao', 'Cláusulas mantidas ou texto da consolidação']],
    sections: [['Identificação da sociedade', 'sociedade'], ['Deliberações e nova redação', 'alteracoes'], ['Ratificação ou consolidação', 'ratificacao']],
  },
  distrato: {
    name: 'Distrato Social', parties: ['Sócio 1', 'Sócio 2 / representante'], amount: 'Valor de liquidação / partilha',
    extra: [['sociedade', 'Sociedade, CNPJ e NIRE'], ['liquidacao', 'Ativos, passivos e partilha do saldo'], ['guarda', 'Responsável pela guarda de livros e obrigações remanescentes']],
    sections: [['Identificação da sociedade', 'sociedade'], ['Liquidação e partilha', 'liquidacao'], ['Guarda dos livros e responsabilidades', 'guarda']],
  },
  comercial: {
    name: 'Contrato Comercial Simples', parties: ['Contratante', 'Contratado'], amount: 'Preço e condições de pagamento',
    extra: [['entrega', 'Entrega, aceite e responsabilidades das partes'], ['inadimplemento', 'Condições de rescisão e inadimplemento']],
    sections: [['Entrega e aceite', 'entrega'], ['Rescisão e inadimplemento', 'inadimplemento']],
  },
  procuracao: {
    name: 'Procuração / Termo de Responsabilidade', parties: ['Outorgante', 'Outorgado / responsável'], amount: null,
    extra: [['poderes', 'Poderes específicos e órgãos perante os quais poderá atuar'], ['limites', 'Limites, deveres, prestação de contas e substabelecimento']],
    sections: [['Poderes e finalidade', 'poderes'], ['Limites e responsabilidades', 'limites']],
  },
};

export function contractFields(type) {
  const [first, second] = type.parties;
  return [
    ['contratante', first], ['documento_contratante', 'CNPJ/CPF · ' + first], ['endereco_contratante', 'Endereço e qualificação · ' + first],
    ['contratado', second], ['documento_contratado', 'CNPJ/CPF · ' + second], ['endereco_contratado', 'Endereço e qualificação · ' + second],
    ['objeto', 'Objeto', true], ...(type.amount ? [['valor', type.amount]] : []), ['prazo', 'Prazo / vigência / data de efeito'],
    ...type.extra.map(([key, label]) => [key, label, true]),
    ['clausulas', 'Cláusulas específicas', true], ['foro', 'Foro / local de resolução de controvérsias'], ['local_data', 'Local e data'],
  ];
}

export function generateContract(type, values, template = '') {
  const fields = Object.fromEntries(contractFields(type).map(([key, label]) => [key, values[key] || '[' + label + ']']));
  fields.tipo = type.name;
  if (template) return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (match, key) => fields[key.toLowerCase()] ?? match);
  const [first, second] = type.parties;
  const party = (label, name, doc, address) => `${label.toUpperCase()}: ${fields[name]}, CNPJ/CPF ${fields[doc]}, ${fields[address]}.`;
  const sections = [['Objeto', 'objeto'], ['Prazo e vigência', 'prazo'], ...(type.amount ? [[type.amount, 'valor']] : []), ...type.sections, ['Cláusulas específicas', 'clausulas'], ['Foro', 'foro']];
  return [
    type.name.toUpperCase(),
    party(first, 'contratante', 'documento_contratante', 'endereco_contratante'),
    party(second, 'contratado', 'documento_contratado', 'endereco_contratado'),
    type.parties[0] === 'Outorgante' ? 'O outorgante formaliza este instrumento com os poderes, os limites e o prazo definidos nas cláusulas a seguir.' : 'As partes acima qualificadas celebram o presente instrumento, regido pelas cláusulas seguintes.',
    ...sections.filter(([, key]) => key !== 'clausulas' || values.clausulas).map(([label, key], index) => `CLÁUSULA ${index + 1} — ${label.toUpperCase()}\n${fields[key]}`),
    fields.local_data, `________________________________\n${fields.contratante} — ${first}`, `________________________________\n${fields.contratado} — ${second}`,
  ].join('\n\n');
}
