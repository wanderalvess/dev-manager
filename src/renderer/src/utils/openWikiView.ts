import type { KbOpenWikiInfo } from '../../../shared/knowledgeBaseTypes';

/** Data curta (dd/mm/aaaa) de um ISO; vazio se não der para ler. */
export function formatOpenWikiDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Resumo da pasta para o aviso: "12 páginas · arquivos de 18/12/2026". */
export function describeOpenWiki(info: KbOpenWikiInfo): string {
  const pages = info.pages === 1 ? '1 página' : `${info.pages} páginas`;
  const date = formatOpenWikiDate(info.updatedAt);
  return date ? `${pages} · arquivos de ${date}` : pages;
}

/** Aviso ao editar uma página do OpenWiki: a próxima importação traz de novo o texto da esteira. */
export const OPENWIKI_EDIT_WARNING =
  'Esta página vem do OpenWiki da esteira. A edição vale só para esta publicação: quando a esteira atualizar e você importar de novo, o texto dela volta. Para corrigir na origem, peça ao time do repositório (openwiki/INSTRUCTIONS.md).';
