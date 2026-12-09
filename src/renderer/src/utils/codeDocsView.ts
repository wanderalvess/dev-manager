import type { KbGeneratedDoc } from '../../../shared/knowledgeBaseTypes';

export const DOC_STATUS_LABEL: Record<KbGeneratedDoc['status'], string> = {
  new: 'novo',
  changed: 'altera o arquivo',
  same: 'igual ao publicado',
  unknown: 'pasta do prompt-hub não configurada'
};

/** Pré-seleção da revisão: o que é novo ou muda um arquivo existente; o que já está igual fica de fora. */
export function defaultSelection(docs: readonly KbGeneratedDoc[]): string[] {
  return docs.filter((d) => d.status !== 'same').map((d) => d.id);
}

export function countByDocStatus(docs: readonly KbGeneratedDoc[]): Record<KbGeneratedDoc['status'], number> {
  const counts = { new: 0, changed: 0, same: 0, unknown: 0 };
  for (const d of docs) counts[d.status] += 1;
  return counts;
}

/** Tira o frontmatter (`--- ... ---`) para o preview mostrar só o corpo do documento. */
export function stripFrontmatter(markdown: string): string {
  return markdown.replace(/^---\n[\s\S]*?\n---\n?/, '');
}
