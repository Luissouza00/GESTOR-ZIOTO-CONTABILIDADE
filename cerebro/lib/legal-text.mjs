export const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const stopWords = new Set('onde como quando qual quais quanto quero posso favor sobre para pelo pela pelos pelas aplica citar consulte consultar negocio artigo art norma legislacao disposicoes legais direito respeito existe empresa contribuinte principais podera poderao lei n da dos das por ser pode sao tem foi uma com nos aos aos sem mais forme deve'.split(' '));

export function tokens(value) {
  const words = normalize(value).match(/[a-z]{3,}|\b(?:st|mg|lc|ec|ie|is)\b|\b\d{4,5}\b/g) || [];
  return [...new Set(words.filter(word => !stopWords.has(word)).map(word => word.replace(/coes$/, 'cao').replace(/ais$/, 'al').replace(/([aeiou])s$/, '$1')))];
}

export function articleKey(article = '') {
  return article.match(/(\d+(?:\.\d{3})*)(?:[º°o])?(?:[-–]([A-Z]{1,3})(?=\b|$))?/i)?.slice(1).filter(Boolean).join('-').replace(/\./g, '').toUpperCase() || '';
}

export function splitArticles(text) {
  const heading = /^[ \t]*(?:#{1,6}[ \t]+)?(?:\*\*|__)?(Art(?:igo)?\.?[ \t]*\d+(?:\.\d{3})*(?:[º°o])?(?:[-–][A-Z]{1,3}\b)?)(?=[\s.\-–:*_]|$)/gim;
  const boundary = /^[ \t]*(?:(?:#{1,6}[ \t]+)(?!(?:\*\*|__)?(?:Art(?:igo)?\b|§|Parágrafo\b|[IVXLCDM]+\s*[-–]|[a-z]\)))|(?:\*\*|__)?(?:TÍTULO|CAPÍTULO|SEÇÃO|SUBSEÇÃO|LIVRO|ANEXO|PARTE)\s+(?:[IVXLCDM]+|[0-9]+|GERAL|ESPECIAL|ÚNICO|ÚNICA)\b|(?:\*\*)?Brasília,\s+\d|Este texto não substitui)/im;
  const starts = [...text.matchAll(heading)];
  return starts.flatMap((match, index) => {
    const block = text.slice(match.index, starts[index + 1]?.index);
    const marker = block.indexOf('\n');
    const tail = marker < 0 ? -1 : block.slice(marker + 1).search(boundary);
    const literal = (tail < 0 ? block : block.slice(0, marker + 1 + tail)).trim();
    const content = literal.replace(heading, '').replace(/^[*_.º°:\-\s]+/, '');
    if (content.length < 8 || /^\(?\s*(vetado|revogad[oa]|suprimid[oa])\b/i.test(content) || /\.{8,}|…{3,}/.test(literal)) return [];
    return [{ article: match[1], text: literal }];
  });
}

export function statuteReference(question) {
  const value = normalize(question);
  if (/\b(?:ctn|codigo tributario nacional)\b/.test(value)) return { type: 'lei', number: '5172', year: '1966' };
  if (/\bricms\b/.test(value) && !/\bricms\s*\/?\s*(?:02|2002)\b/.test(value)) return { type: 'decreto', number: '48589', year: '2023' };
  const match = value.match(/\b(lei complementar|lcp?|lei(?: ordinaria)?|decreto|emenda constitucional|ec)\s*(?:n[º°o.]?\s*)?(\d+(?:\.\d{3})*)(?:\s*[/–-]\s*(\d{4}))?/);
  if (!match) return null;
  const type = match[1].startsWith('lc') || match[1] === 'lei complementar' ? 'lc' : match[1].startsWith('lei') ? 'lei' : match[1] === 'decreto' ? 'decreto' : 'ec';
  return { type, number: match[2].replace(/\./g, ''), year: match[3] || '' };
}
