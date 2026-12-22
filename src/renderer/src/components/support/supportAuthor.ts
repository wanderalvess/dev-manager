import type { SupportAuthor } from '../../../../shared/supportTicket';

const AUTHOR_KEY = 'hub-support-ticket-author';

/** O que a pessoa usou no último envio vale mais que a sugestão tirada do Git. */
export function readAuthor(suggested?: SupportAuthor): SupportAuthor {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTHOR_KEY) || '{}');
    if (saved?.name) return { name: String(saved.name), contact: String(saved.contact ?? '') };
  } catch {
    // Sem dado salvo: cai na sugestão
  }
  return suggested ?? { name: '', contact: '' };
}

export function saveAuthor(author: SupportAuthor): void {
  try {
    localStorage.setItem(AUTHOR_KEY, JSON.stringify(author));
  } catch {
    // Só evita digitar de novo na próxima vez
  }
}
