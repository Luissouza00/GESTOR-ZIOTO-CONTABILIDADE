import { cheerio, fflate, loadPdfJs } from './deps.mjs';
import { decode } from './http.mjs';

const { load } = cheerio;
const { unzipSync, strFromU8, zipSync, strToU8 } = fflate;

export function htmlText($, element) {
  const copy = $(element).clone();
  copy.find('script,style,nav,footer,header,del,strike,s').remove();
  copy.find('br').replaceWith('\n');
  copy.find('p,div,h1,h2,h3,h4,h5,li,tr,section,blockquote').each((_, node) => $(node).append('\n'));
  return copy.text().split('\n').map(line => line.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n');
}

async function pdfText(bytes, maxPages) {
  const { getDocument, cMapUrl, standardFontDataUrl } = await loadPdfJs();
  const task = getDocument({
    data: new Uint8Array(bytes), useSystemFonts: false, isEvalSupported: false, disableFontFace: true, stopAtErrors: true,
    cMapUrl, cMapPacked: true, standardFontDataUrl,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > maxPages) throw new Error(`PDF excede ${maxPages} páginas.`);
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      let previousY;
      let text = '';
      for (const item of items) {
        if (!('str' in item)) continue;
        const y = item.transform[5];
        if (previousY !== undefined && Math.abs(previousY - y) > 2 && !text.endsWith('\n')) text += '\n';
        else if (text && !/\s$/.test(text) && item.str) text += ' ';
        text += item.str + (item.hasEOL ? '\n' : '');
        previousY = y;
      }
      pages.push(text);
      page.cleanup();
    }
    return pages.join('\n').replace(/^\s*(?:página\s+)?\d+\s+(?:de|\/)\s+\d+\s*$/gim, '');
  } finally {
    await task.destroy();
  }
}

export async function extract(bytes, extension, { maxPdfPages = 400 } = {}) {
  if (extension === '.pdf') return pdfText(bytes, maxPdfPages);
  if (extension === '.docx') {
    const entries = unzipSync(bytes, { filter: entry => entry.name === 'word/document.xml' && entry.originalSize <= 16 * 1024 * 1024 });
    if (!entries['word/document.xml']) throw new Error('Documento Word sem texto legível.');
    const $ = load(strFromU8(entries['word/document.xml']), { xml: true });
    return $('w\\:p').map((_, paragraph) => $(paragraph).find('w\\:t,w\\:br,w\\:tab').map((_, part) => ({ 'w:br': '\n', 'w:tab': '\t' })[part.name] ?? $(part).text()).get().join('')).get().join('\n');
  }
  if (extension === '.xml') {
    const $ = load(decode(bytes), { xml: true });
    return $('xProd,NCM,CFOP,CST,CSOSN,natOp,xMotivo').map((_, node) => `${node.name} ${$(node).text()}`).get().join('\n');
  }
  return decode(bytes);
}

const xmlEscape = value => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);

export function makeDocx(text) {
  const paragraphs = text.split(/\r?\n/).map((line, index) => `<w:p><w:r>${index === 0 ? '<w:rPr><w:b/><w:sz w:val="30"/></w:rPr>' : ''}<w:t xml:space="preserve">${xmlEscape(line)}</w:t></w:r></w:p>`).join('');
  const files = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml)])));
}
