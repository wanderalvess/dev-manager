/**
 * Extração de texto de PDF/DOCX, compartilhada entre `LocalFolderSource` e `ConfluenceSource`
 * (anexos de página). Import dinâmico: essas libs só carregam quando um arquivo desse tipo
 * realmente aparece, evitando custo de startup pras fontes que nunca lidam com binários.
 */

export async function extractPdfText(buffer: Buffer): Promise<string> {
  // O build junta a lib num arquivo só e não leva o pdf.worker.mjs que ela procura ao lado. Este import o embute e o
  // registra em globalThis.pdfjsWorker, onde a lib olha primeiro. Vem do pdfjs-dist do próprio pdf-parse (mesma versão).
  await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
  // A lib instancia DOMMatrix ao carregar, mas só o usa para desenhar páginas; sem o canvas nativo (MCP avulso) ele não existe.
  const globals = globalThis as { DOMMatrix?: unknown };
  globals.DOMMatrix ??= class {};
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: buffer });
  try {
    // pageJoiner vazio evita que o marcador de página ("-- N of M --") vire ruído
    // semântico nos chunks/embeddings.
    const result = await parser.getText({ pageJoiner: '' });
    return result.text;
  } finally {
    await parser.destroy();
  }
}

export async function extractDocxText(buffer: Buffer): Promise<string> {
  const mammoth = await import('mammoth');
  const { value } = await mammoth.extractRawText({ buffer });
  return value;
}
