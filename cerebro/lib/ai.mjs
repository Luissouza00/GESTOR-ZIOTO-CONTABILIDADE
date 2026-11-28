import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const GEMINI_MODELS = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Recomendado — Rápido & Preciso)' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Ultra-rápido & Econômico)' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon (Raciocínio Tributário Profundo)' }
];

export const OPENAI_MODELS = [
  { id: 'gpt-4o-mini', label: 'GPT-4o mini (Rápido & Baixo Custo)' },
  { id: 'gpt-4o', label: 'GPT-4o (Análise Tributária Avançada)' }
];

const DEFAULT_CONFIG = {
  provider: 'local', // 'local' | 'gemini' | 'openai'
  geminiKey: '',
  geminiModel: 'gemini-4-hydrogen',
  openaiKey: '',
  openaiModel: 'gpt-4o-mini'
};

function configPath(base) {
  return join(base, '.ai-config.json');
}

export function readAiConfig(base) {
  try {
    const file = configPath(base);
    if (!existsSync(file)) return { ...DEFAULT_CONFIG };
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    const geminiModel = GEMINI_MODELS.some(m => m.id === raw.geminiModel) ? raw.geminiModel : DEFAULT_CONFIG.geminiModel;
    const openaiModel = OPENAI_MODELS.some(m => m.id === raw.openaiModel) ? raw.openaiModel : DEFAULT_CONFIG.openaiModel;
    return {
      provider: ['local', 'gemini', 'openai'].includes(raw.provider) ? raw.provider : 'local',
      geminiKey: typeof raw.geminiKey === 'string' ? raw.geminiKey.trim() : '',
      geminiModel,
      openaiKey: typeof raw.openaiKey === 'string' ? raw.openaiKey.trim() : '',
      openaiModel
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function publicAiConfig(base) {
  const cfg = readAiConfig(base);
  const mask = key => key ? `${key.slice(0, 5)}••••••••${key.slice(-4)}` : '';
  return {
    provider: cfg.provider,
    geminiModel: cfg.geminiModel,
    hasGeminiKey: Boolean(cfg.geminiKey),
    geminiKeyMasked: mask(cfg.geminiKey),
    openaiModel: cfg.openaiModel,
    hasOpenaiKey: Boolean(cfg.openaiKey),
    openaiKeyMasked: mask(cfg.openaiKey),
    geminiModels: GEMINI_MODELS,
    openaiModels: OPENAI_MODELS
  };
}

export function saveAiConfig(base, input = {}) {
  const current = readAiConfig(base);
  const next = {
    provider: ['local', 'gemini', 'openai'].includes(input.provider) ? input.provider : current.provider,
    geminiModel: GEMINI_MODELS.some(m => m.id === input.geminiModel) ? input.geminiModel : current.geminiModel,
    openaiModel: OPENAI_MODELS.some(m => m.id === input.openaiModel) ? input.openaiModel : current.openaiModel,
    geminiKey: input.clearGeminiKey ? '' : (typeof input.geminiKey === 'string' && input.geminiKey.trim() ? input.geminiKey.trim() : current.geminiKey),
    openaiKey: input.clearOpenaiKey ? '' : (typeof input.openaiKey === 'string' && input.openaiKey.trim() ? input.openaiKey.trim() : current.openaiKey)
  };
  writeFileSync(configPath(base), `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return publicAiConfig(base);
}

function extractGeminiOutputText(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const texts = [];
  for (const step of steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part?.type === 'text' && typeof part.text === 'string') {
          texts.push(part.text);
        }
      }
    }
  }
  return texts.join('\n').trim();
}

export async function callGeminiInteractions({ apiKey, model = 'gemini-4-hydrogen', systemInstruction, prompt, timeoutMs = 22000 }) {
  const safeModel = GEMINI_MODELS.some(m => m.id === model) ? model : 'gemini-4-hydrogen';
  const response = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      model: safeModel,
      system_instruction: systemInstruction,
      input: prompt,
      store: false
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.message || `Gemini HTTP ${response.status}`);
  }
  const text = extractGeminiOutputText(data);
  if (!text) throw new Error('Resposta vazia do Gemini.');
  return { text, provider: 'gemini', model: safeModel };
}

export async function callOpenAiChat({ apiKey, model = 'gpt-4o-mini', systemInstruction, prompt, timeoutMs = 22000 }) {
  const safeModel = OPENAI_MODELS.some(m => m.id === model) ? model : 'gpt-4o-mini';
  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: safeModel,
      messages,
      temperature: 0.15
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.message || `OpenAI HTTP ${response.status}`);
  }
  const text = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) throw new Error('Resposta vazia da OpenAI.');
  return { text, provider: 'openai', model: safeModel };
}

export async function testAiProvider(base, override = {}) {
  const saved = readAiConfig(base);
  const provider = override.provider || saved.provider;
  const sys = 'Você é o Cérebro Tributário da Zioto Contabilidade.';
  const prompt = 'Responda em uma única frase curta: Conexão tributária ativa com sucesso.';

  if (provider === 'gemini') {
    const key = (override.geminiKey && override.geminiKey.trim()) || saved.geminiKey;
    if (!key) throw new Error('Informe a chave da API do Google Gemini.');
    return await callGeminiInteractions({ apiKey: key, model: override.geminiModel || saved.geminiModel, systemInstruction: sys, prompt, timeoutMs: 12000 });
  }
  if (provider === 'openai') {
    const key = (override.openaiKey && override.openaiKey.trim()) || saved.openaiKey;
    if (!key) throw new Error('Informe a chave da API da OpenAI (ChatGPT).');
    return await callOpenAiChat({ apiKey: key, model: override.openaiModel || saved.openaiModel, systemInstruction: sys, prompt, timeoutMs: 12000 });
  }
  return { text: 'Modo 100% Local SQLite FTS5 ativo (sem consumo de API externa).', provider: 'local', model: 'sqlite-fts5' };
}

export async function synthesizeLegalAnswerWithAi({ base, question, clientContext = '', legalBasis = [], formalConsultations = [], attachmentExcerpts = '' }) {
  const cfg = readAiConfig(base);
  if (cfg.provider === 'local') return null;
  if (cfg.provider === 'gemini' && !cfg.geminiKey) return null;
  if (cfg.provider === 'openai' && !cfg.openaiKey) return null;

  const fontesBloco = [
    ...legalBasis.map((b, idx) => `[FONTE LEGAL ${idx + 1}] ${b.file}${b.article ? ' — ' + b.article : ''}\n${b.text}`),
    ...formalConsultations.map((f, idx) => `[JURISPRUDÊNCIA / CONSULTA ${idx + 1}] ${f.file}\n${f.text}`)
  ].join('\n\n---\n\n');

  const systemInstruction = [
    'Você é o Consultor Tributário Sênior do escritório Zioto Contabilidade (Minas Gerais).',
    'REGRAS INEGOCIÁVEIS ANTI-ALUCINAÇÃO:',
    '1. Baseie sua resposta PRIORITARIAMENTE e ESTRITAMENTE nos dispositivos legais, soluções de consulta e precedentes fornecidos no contexto abaixo.',
    '2. NUNCA invente números de artigos, leis, alíquotas ou súmulas que não estejam no contexto ou que você não tenha certeza absoluta de vigência.',
    '3. Se as fontes recuperadas não cobrirem algum detalhe específico (ex: anexo estadual ou lei municipal ausente na base), avise claramente qual norma complementar deve ser conferida.',
    '4. Estruture a resposta de forma objetiva e prática para contadores: (a) Conclusão Direta; (b) Fundamentação Legal Aplicável; (c) Orientação Operacional Prática para o Escritório.'
  ].join('\n');

  const prompt = [
    clientContext ? `EMPRESA DO CLIENTE VINCULADA: ${clientContext}` : '',
    `PERGUNTA DA EQUIPE CONTÁBIL:\n${question}`,
    attachmentExcerpts ? `TRECHOS DOS ANEXOS ENVIADOS:\n${attachmentExcerpts.slice(0, 6000)}` : '',
    fontesBloco
      ? `DISPOSITIVOS E PRECEDENTES RECUPERADOS NA BASE OFICIAL ZIOTO:\n\n${fontesBloco.slice(0, 22000)}`
      : 'OBSERVAÇÃO: Nenhum artigo literal foi localizado no índice local para os termos exatos; oriente com cautela indicando exatamente onde conferir na legislação oficial.'
  ].filter(Boolean).join('\n\n');

  if (cfg.provider === 'gemini') {
    return await callGeminiInteractions({
      apiKey: cfg.geminiKey,
      model: cfg.geminiModel,
      systemInstruction,
      prompt
    });
  }
  if (cfg.provider === 'openai') {
    return await callOpenAiChat({
      apiKey: cfg.openaiKey,
      model: cfg.openaiModel,
      systemInstruction,
      prompt
    });
  }
  return null;
}
