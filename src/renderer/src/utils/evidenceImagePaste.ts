/** Imagens coladas (Ctrl+V) ou arrastadas viram passo da evidência. O processo principal só aceita PNG. */

/** Arquivos de imagem de um colar/arrastar, na ordem recebida. */
export function imageFilesOf(items: DataTransfer | null | undefined): File[] {
  if (!items) return [];
  const fromFiles = Array.from(items.files ?? []).filter((f) => f.type.startsWith('image/'));
  if (fromFiles.length) return fromFiles;
  return Array.from(items.items ?? [])
    .filter((i) => i.kind === 'file' && i.type.startsWith('image/'))
    .map((i) => i.getAsFile())
    .filter((f): f is File => !!f);
}

/** Converte qualquer imagem que o navegador decodifica (PNG, JPG, BMP, WebP) em data URL PNG. */
export async function toPngDataUrl(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Não consegui ler a imagem.');
    ctx.drawImage(bitmap, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}

/** Colar dentro de um campo de texto com texto na área de transferência é edição, não print. */
export function isTextPasteTarget(target: EventTarget | null, data: DataTransfer | null): boolean {
  const el = target as HTMLElement | null;
  const editable = !!el && (el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
  return editable && !!data?.getData('text/plain');
}
