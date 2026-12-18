import type { KbGeneratedDoc } from '../../../shared/knowledgeBaseTypes';

export const DOC_STATUS_LABEL: Record<KbGeneratedDoc['status'], string> = {
  new: 'novo',
  changed: 'altera o arquivo',
  same: 'igual ao publicado',
  unknown: 'pasta do prompt-hub não configurada'
};

/** Resumo dos selos da varredura; sem a pasta do prompt-hub não há com o que comparar. */
export function describeStatusCounts(counts: Record<KbGeneratedDoc['status'], number>): string {
  const compared = counts.new + counts.changed + counts.same;
  if (compared === 0 && counts.unknown > 0) return 'sem comparação (pasta do prompt-hub não configurada)';
  return `${counts.new} novo(s), ${counts.changed} alteram, ${counts.same} iguais`;
}

/** Último nome de um caminho de pasta (Windows ou Unix), para caber no botão; o caminho inteiro vai no title. */
export function folderName(dirPath: string): string {
  return dirPath.split(/[\\/]+/).filter(Boolean).pop() ?? dirPath;
}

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
