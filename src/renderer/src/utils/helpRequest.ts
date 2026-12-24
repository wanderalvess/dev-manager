import type { HelpCategory } from '../components/help/helpSections';

/** Pedido para abrir a Ajuda num assunto. O `id` muda a cada clique: repetir o mesmo "?" vale de novo. */
export interface HelpRequest {
  id: number;
  text: string;
  category?: HelpCategory;
}

let lastId = 0;

/** Sem texto nem seção não há pedido: a Ajuda abre onde a pessoa parou. */
export function createHelpRequest(text = '', category?: HelpCategory): HelpRequest | null {
  return text || category ? { id: ++lastId, text, category } : null;
}

/** Seção que o pedido abre: a pedida ou, com um texto, "Resolver problemas" já filtrada. */
export const helpRequestSection = (request: HelpRequest | null | undefined): HelpCategory | null =>
  request ? (request.category ?? 'faq') : null;
