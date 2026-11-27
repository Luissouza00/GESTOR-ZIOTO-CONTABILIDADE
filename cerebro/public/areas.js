export const areas = [
  ['01_nacional_simples', 'Legislação Nacional & Simples', 'Nacional', 'book', 'CTN, RIR, LC 123/2006 e regras federais gerais.', ['Quais são os critérios de opção pelo Simples Nacional?', 'Como o CTN disciplina a responsabilidade tributária?', 'Onde consultar as regras do RIR sobre retenções?']],
  ['02_icms_mg', 'ICMS — Minas Gerais', 'ICMS-MG', 'map', 'RICMS/MG (Decreto 48.589/2023), ST, isenções, diferimento e consultas SEFAZ/MG.', ['Quando se aplica a substituição tributária em MG?', 'Quais operações têm diferimento no RICMS/MG?', 'Há consultas da SEFAZ/MG sobre isenções?']],
  ['03_cadastro_contribuintes', 'Cadastro de Contribuintes', 'Cadastro', 'id', 'Inscrição Estadual, CNAE, enquadramento e normas SRE/MG.', ['Como solicitar a Inscrição Estadual em MG?', 'Como atualizar o CNAE no cadastro estadual?', 'Onde consultar normas de enquadramento cadastral?']],
  ['04_pis_cofins', 'PIS & COFINS', 'PIS/COFINS', 'percent', 'Regimes cumulativo e não cumulativo, créditos, insumos, monofásicos e alíquota zero.', ['Quais insumos podem gerar créditos de PIS e COFINS?', 'Como identificar produtos monofásicos?', 'Quais regras tratam da aplicação de alíquota zero?']],
  ['05_reforma_tributaria', 'Reforma Tributária', 'Reforma', 'layers', 'EC 132/2023, LC 214/2025, IBS, CBS, Imposto Seletivo e transição.', ['Qual é o cronograma de transição para IBS e CBS?', 'Quais operações estão sujeitas ao Imposto Seletivo?', 'Como a LC 214/2025 disciplina créditos de IBS e CBS?']],
  ['06_terceiro_setor_assistencial', 'Terceiro Setor & Assistencial', 'Terceiro Setor', 'heart', 'Entidades sem fins lucrativos, CEBAS (LC 187/2021), MROSC (Lei 13.019/2014), imunidades e isenções.', ['Quais requisitos a LC 187/2021 prevê para o CEBAS?', 'Onde consultar as imunidades das entidades assistenciais?', 'Quais instrumentos de parceria o MROSC prevê?']],
  ['07_modelos_contratos', 'Contratos Integrados', 'Contratos', 'signature', 'Crie, edite e exporte minutas Word (.docx) puxando dados cadastrais direto das empresas do ZGestor.', []],
].map(([id, name, tag, icon, description, prompts]) => ({ id, name, tag, icon, description, prompts }));

export const contractsFolder = areas.at(-1).id;
export const legislativeAreas = areas.slice(0, -1);
export const fallback = 'Não encontrei essa informação na base local nem nas consultas oficiais da Receita Federal / SEFAZ-MG.';
