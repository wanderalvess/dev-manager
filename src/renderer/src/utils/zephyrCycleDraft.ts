/** Rascunho do ciclo na aba Publicar no Zephyr: a issue para a qual foi carregado, o nome e as chaves dos casos. */
export interface ZephyrCycleDraft {
  issueKey: string;
  name: string;
  keys: string;
}

export const automaticCycleName = (issueKey: string): string => `Ciclo ${issueKey}`;

/**
 * Rascunho do ciclo ao carregar o projeto para uma issue. Ao trocar de issue, as chaves da anterior saem e o nome é
 * recalculado, a menos que a pessoa tenha escrito o dela: sem isso, o ciclo da issue nova nasceria com casos da outra.
 */
export function cycleDraftForIssue(previous: ZephyrCycleDraft, issueKey: string): ZephyrCycleDraft {
  const automatic = !previous.name.trim() || previous.name === automaticCycleName(previous.issueKey);
  return {
    issueKey,
    name: automatic ? automaticCycleName(issueKey) : previous.name,
    keys: previous.issueKey === issueKey ? previous.keys : ''
  };
}
