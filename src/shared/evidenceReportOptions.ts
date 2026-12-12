import type { EvidenceResult, EvidenceSession, EvidenceStep } from './evidenceTypes';

/** Personalização de um passo só para a exportação do relatório (sem alterar o session.json). */
export interface EvidenceReportStepOverride {
  id: string;
  /** Quando false, o passo é omitido do relatório. */
  included?: boolean;
  /** Sobrescreve o título do passo no relatório. */
  title?: string;
  /** Sobrescreve o campo "Esperado" no relatório (string vazia oculta). */
  expected?: string;
  /** Sobrescreve o campo "Obtido" no relatório (string vazia oculta). */
  actual?: string;
  /** Quando false, omite o print deste passo. */
  includeScreenshot?: boolean;
  /** IDs das provas (blocks) removidas deste passo no relatório. */
  excludedBlockIds?: string[];
}

/** O que entra, em que ordem e com quais textos no relatório exportado (HTML/PDF/Slides). */
export interface EvidenceReportOptions {
  /** Sobrescreve o título principal do relatório. */
  title?: string;
  /** Bloco de metadados (tarefa, responsável, ambiente, data). Padrão: true. */
  includeMeta?: boolean;
  /** Links opcionais dentro dos metadados. Padrão: true. */
  includeLinks?: boolean;
  /** Tabela/barra de resumo de passos. Padrão: true. */
  includeSummary?: boolean;
  /** Exibe o selo de status (Aprovado/Reprovado/Pendente) ao lado de cada passo. Padrão: true. */
  includeStepStatus?: boolean;
  /** Lista de gravações de vídeo. Padrão: true. */
  includeVideos?: boolean;
  /** Nomes dos vídeos incluídos quando includeVideos !== false (omitido = todos). */
  includedVideos?: string[];
  /** Ordem e personalização dos passos (omitido = passos originais da sessão). */
  steps?: EvidenceReportStepOverride[];
}

export interface ResolvedReportData {
  session: EvidenceSession;
  includeMeta: boolean;
  includeLinks: boolean;
  includeSummary: boolean;
  includeStepStatus: boolean;
  includeVideos: boolean;
}

const cleanOptional = (value: string | undefined): string | undefined => {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
};

/** Monta a configuração padrão (tudo incluído, na ordem atual da sessão) para abrir no editor do relatório. */
export function buildDefaultReportOptions(session: EvidenceSession): EvidenceReportOptions {
  return {
    title: session.title,
    includeMeta: true,
    includeLinks: true,
    includeSummary: true,
    includeStepStatus: true,
    includeVideos: true,
    includedVideos: [...session.videos],
    steps: session.steps.map((step) => ({
      id: step.id,
      included: true,
      title: step.title,
      expected: step.expected ?? '',
      actual: step.actual ?? '',
      includeScreenshot: true,
      excludedBlockIds: []
    }))
  };
}

/**
 * Aplica seleção de seções, reordenação de passos e edições de texto sobre uma cópia da sessão.
 * Nunca muta a sessão original.
 */
export function applyReportOptions(session: EvidenceSession, options?: EvidenceReportOptions): ResolvedReportData {
  if (!options) {
    // Teste sem personalização: a própria sessão. Desenvolvimento passa pelas regras abaixo para tirar resultado e esperado/obtido.
    if (session.kind === 'qa') return { session, includeMeta: true, includeLinks: true, includeSummary: true, includeStepStatus: true, includeVideos: true };
    options = {};
  }

  const includeMeta = options.includeMeta !== false;
  const includeLinks = includeMeta && options.includeLinks !== false;
  const includeSummary = options.includeSummary !== false;
  // Evidência de desenvolvimento não tem resultado de teste: sem selo de status nem Esperado/Obtido.
  const dev = session.kind !== 'qa';
  const includeStepStatus = !dev && options.includeStepStatus !== false;
  const includeVideos = options.includeVideos !== false;

  const stepById = new Map<string, EvidenceStep>(session.steps.map((s) => [s.id, s]));
  const orderedSteps: EvidenceStep[] = [];
  const seen = new Set<string>();

  if (Array.isArray(options.steps)) {
    for (const ov of options.steps) {
      const orig = stepById.get(ov.id);
      if (!orig || seen.has(orig.id)) continue;
      seen.add(orig.id);
      if (ov.included === false) continue;

      const excludedBlocks = new Set(ov.excludedBlockIds ?? []);
      const filteredBlocks = orig.blocks ? orig.blocks.filter((b) => !excludedBlocks.has(b.id)) : undefined;
      const keepShot = ov.includeScreenshot !== false;

      orderedSteps.push({
        ...orig,
        title: ov.title !== undefined ? ov.title.trim() : orig.title,
        testData: dev ? undefined : orig.testData,
        expected: dev ? undefined : ov.expected !== undefined ? cleanOptional(ov.expected) : orig.expected,
        actual: dev ? undefined : ov.actual !== undefined ? cleanOptional(ov.actual) : orig.actual,
        screenshot: keepShot ? orig.screenshot : undefined,
        marker: keepShot ? orig.marker : undefined,
        blocks: filteredBlocks
      });
    }
    // Passos novos não mencionados em options.steps continuam ao final para nada se perder silenciosamente.
    for (const orig of session.steps) {
      if (!seen.has(orig.id)) orderedSteps.push(orig);
    }
  } else {
    orderedSteps.push(...(dev ? session.steps.map((s) => ({ ...s, testData: undefined, expected: undefined, actual: undefined })) : session.steps));
  }

  let videos = session.videos;
  if (!includeVideos) {
    videos = [];
  } else if (Array.isArray(options.includedVideos)) {
    const allowed = new Set(options.includedVideos);
    videos = session.videos.filter((v) => allowed.has(v));
  }

  const customTitle = options.title !== undefined ? options.title.trim() : undefined;

  return {
    session: {
      ...session,
      title: customTitle ? customTitle : session.title,
      links: includeLinks ? session.links : [],
      steps: orderedSteps,
      videos
    },
    includeMeta,
    includeLinks,
    includeSummary,
    includeStepStatus,
    includeVideos
  };
}

/** Marca para o relatório só os passos com um dos resultados indicados; a ordem e os textos ficam como estão. */
export function selectStepsByResult(options: EvidenceReportOptions, session: EvidenceSession, results: readonly EvidenceResult[]): EvidenceReportOptions {
  const resultById = new Map(session.steps.map((s) => [s.id, s.result]));
  return {
    ...options,
    steps: (options.steps ?? []).map((s) => ({ ...s, included: results.includes(resultById.get(s.id) ?? 'pending') }))
  };
}
