import type { Mermaid } from 'mermaid';

let mermaidPromise: Promise<Mermaid> | null = null;
let configuredDark: boolean | null = null;
let queue: Promise<unknown> = Promise.resolve();

/** Carrega o mermaid só quando um documento tem diagrama (o pacote é pesado). */
function loadMermaid(): Promise<Mermaid> {
  mermaidPromise ??= import('mermaid').then((m) => m.default);
  return mermaidPromise;
}

/** Primeira linha do erro do mermaid, em português quando é o erro de sintaxe comum. */
export function describeMermaidError(message: string): string {
  const first = (message.split('\n')[0] ?? '').trim().replace(/:$/, '');
  const parse = first.match(/^Parse error on line (\d+)$/i);
  if (parse) return `erro de sintaxe na linha ${parse[1]}`;
  return first || 'erro desconhecido';
}

/**
 * Renderiza um diagrama para SVG. As chamadas são enfileiradas porque o mermaid
 * guarda configuração global e não lida bem com renders simultâneos.
 */
export function renderMermaid(id: string, code: string, dark: boolean): Promise<string> {
  const job = queue.then(async () => {
    const mermaid = await loadMermaid();
    if (configuredDark !== dark) {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: dark ? 'dark' : 'default',
        fontFamily: 'inherit'
      });
      configuredDark = dark;
    }
    try {
      const { svg } = await mermaid.render(id, code.trim());
      return svg;
    } finally {
      // Em erro o mermaid pode deixar o rascunho do render solto no <body>.
      document.getElementById(`d${id}`)?.remove();
    }
  });
  queue = job.catch(() => undefined);
  return job;
}
