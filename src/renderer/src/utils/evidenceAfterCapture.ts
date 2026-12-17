import type { EvidenceBlockKind } from '../../../shared/evidenceTypes';

/** O que fazer logo depois de um print/vídeo: convidar, abrir direto a prova de API/banco/ambas, ou não sugerir nada. */
export type AfterCaptureMode = 'ask' | 'api' | 'sql' | 'both' | 'off';

export const AFTER_CAPTURE_OPTIONS: { value: AfterCaptureMode; label: string; hint: string }[] = [
  { value: 'ask', label: 'Oferecer API/SQL após cada print', hint: 'O passo novo abre com um convite: chamar uma API, consultar o banco, colar texto ou seguir só com o print.' },
  { value: 'api', label: 'Provar com API', hint: 'O passo novo abre com a chamada de API pronta para executar, já preenchida com a última requisição da evidência.' },
  { value: 'sql', label: 'Provar com banco (SQL)', hint: 'O passo novo abre com a consulta ao banco pronta para executar.' },
  { value: 'both', label: 'Provar com API e banco', hint: 'O passo novo abre com a prova de API e, ao anexá-la, abre a consulta ao banco em seguida.' },
  { value: 'off', label: 'Só print ou vídeo (sem prova extra)', hint: 'O passo novo só aparece expandido; as provas são adicionadas manualmente.' }
];

/** Provas que abrem sozinhas, em ordem, para o modo escolhido. Vazio quando o modo só convida ou não sugere nada. */
export function autoProofKinds(mode: AfterCaptureMode): EvidenceBlockKind[] {
  if (mode === 'api') return ['api'];
  if (mode === 'sql') return ['sql'];
  if (mode === 'both') return ['api', 'sql'];
  return [];
}
