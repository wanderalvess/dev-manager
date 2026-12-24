/**
 * Documento de Spike: o resultado de um estudo, com a conclusão na frente (docs/specs/303-documento-de-spike.md).
 * Fica ao lado de uma sessão de evidência (`spike.json` na pasta dela) e aponta para os passos, sem mudar a sessão.
 * As seções são dado (`SPIKE_SECTIONS`): quando vier o motor único de documentos, a troca acontece aqui.
 */

export const SPIKE_VERDICTS = ['viable', 'viable_with_caveats', 'not_viable', 'blocked', 'unproven'] as const;
export type SpikeVerdict = (typeof SPIKE_VERDICTS)[number];
export const SPIKE_VERDICT_LABEL: Record<SpikeVerdict, string> = {
  viable: 'Viável',
  viable_with_caveats: 'Viável com ressalvas',
  not_viable: 'Inviável',
  blocked: 'Bloqueado',
  unproven: 'Ainda não comprovado'
};

export const SPIKE_ANSWER_STATUSES = ['answered', 'partial', 'unverified'] as const;
export type SpikeAnswerStatus = (typeof SPIKE_ANSWER_STATUSES)[number];
export const SPIKE_ANSWER_STATUS_LABEL: Record<SpikeAnswerStatus, string> = {
  answered: 'Respondida',
  partial: 'Parcial',
  unverified: 'Não verificada'
};

/** O quanto um achado está provado. `proven` exige evidência ligada. */
export const SPIKE_PROOFS = ['proven', 'api_only', 'code', 'previous_test', 'unverified'] as const;
export type SpikeProof = (typeof SPIKE_PROOFS)[number];
export const SPIKE_PROOF_LABEL: Record<SpikeProof, string> = {
  proven: 'Comprovado (API e banco)',
  api_only: 'Só na API',
  code: 'Leitura de código',
  previous_test: 'Teste anterior',
  unverified: 'Não verificado'
};

export const SPIKE_NEXT_STEP_KINDS = ['conclude', 'issue'] as const;
export type SpikeNextStepKind = (typeof SPIKE_NEXT_STEP_KINDS)[number];

/** Dúvida que a issue pediu para responder. Opcional: nem todo Spike tem. */
export interface SpikeQuestion {
  id: string;
  text: string;
  status?: SpikeAnswerStatus;
  /** Resposta curta, para o resumo. O detalhe fica no achado ligado. */
  answer?: string;
}

export interface SpikeDecision {
  id: string;
  /** Quem decide: PO, SME, outro time. */
  who: string;
  text: string;
}

export interface SpikeFinding {
  id: string;
  title: string;
  found: string;
  impact?: string;
  recommendation?: string;
  decider?: string;
  proof: SpikeProof;
  /** Dúvida da issue que este achado responde. */
  questionId?: string;
  /** Passos da sessão de evidência que sustentam o achado. */
  stepIds: string[];
}

export interface SpikeRisk {
  id: string;
  risk: string;
  effect?: string;
  mitigation?: string;
}

export interface SpikeNextStep {
  id: string;
  text: string;
  /** `conclude`: fecha o Spike. `issue`: deve virar issue própria. */
  kind: SpikeNextStepKind;
}

export const SPIKE_TEXT_SECTION_IDS = ['context', 'done', 'limitations', 'repeat', 'comparison', 'glossary'] as const;
export type SpikeTextSectionId = (typeof SPIKE_TEXT_SECTION_IDS)[number];
export type SpikeSectionId = 'summary' | SpikeTextSectionId | 'evidence' | 'findings' | 'risks' | 'nextSteps';

export interface SpikeSectionDef {
  id: SpikeSectionId;
  /** Número no documento; as sem número vêm no fim, sem numeração. */
  number?: number;
  title: string;
  hint: string;
  required: boolean;
}

/** Ordem e obrigatoriedade das seções, como saem no documento. */
export const SPIKE_SECTIONS: readonly SpikeSectionDef[] = [
  { id: 'summary', title: 'Resumo da conclusão', hint: 'Veredito, a conclusão em uma frase, as dúvidas da issue e o que precisa de decisão.', required: true },
  { id: 'context', number: 1, title: 'Contextualização', hint: 'A dúvida que originou o Spike e a proposta avaliada.', required: true },
  { id: 'done', number: 2, title: 'O que foi feito', hint: 'Passos executados, ambiente e o que foi alterado para testar (código, parâmetro).', required: true },
  { id: 'evidence', number: 3, title: 'Evidências e testes', hint: 'Os passos da sessão que entram no documento.', required: false },
  { id: 'findings', number: 4, title: 'Respostas e achados', hint: 'Uma resposta por dúvida da issue, quando houver, e os demais achados.', required: true },
  { id: 'risks', number: 5, title: 'Riscos', hint: 'Risco, efeito e o que reduz.', required: false },
  { id: 'nextSteps', number: 6, title: 'Próximos passos', hint: 'O que conclui o Spike e o que deve virar issue.', required: true },
  { id: 'limitations', number: 7, title: 'Limitações', hint: 'O que não foi testado e por quê.', required: true },
  { id: 'repeat', title: 'Como repetir', hint: 'O que outra pessoa precisa para refazer o estudo.', required: false },
  { id: 'comparison', title: 'Tabela comparativa', hint: 'Para Spikes que comparam alternativas.', required: false },
  { id: 'glossary', title: 'Glossário', hint: 'Termos que o PO ou o SME podem não conhecer.', required: false }
];

export interface SpikeDocument {
  version: 1;
  /** Sessão de evidência à qual o documento pertence. */
  sessionId: string;
  issueKey?: string;
  title: string;
  author?: string;
  hoursPlanned?: number;
  hoursSpent?: number;
  verdict?: SpikeVerdict;
  /** A conclusão em uma frase. */
  headline?: string;
  questions: SpikeQuestion[];
  decisions: SpikeDecision[];
  sections: Partial<Record<SpikeTextSectionId, string>>;
  findings: SpikeFinding[];
  risks: SpikeRisk[];
  nextSteps: SpikeNextStep[];
  /** Passos da sessão que ficam fora do documento. Por padrão todos entram. */
  excludedStepIds: string[];
  /** Arquivos da pasta da sessão citados como anexo (auditorias, payloads). */
  attachments: string[];
  /** Última publicação no Jira: a tela avisa antes de publicar de novo. Só o serviço grava. */
  published?: { at: string; issueKey: string };
  createdAt: string;
  updatedAt: string;
}

/** O que a tela e o MCP podem gravar: tudo menos identidade e datas. */
export type SpikeDocumentInput = Partial<Omit<SpikeDocument, 'version' | 'sessionId' | 'published' | 'createdAt' | 'updatedAt'>>;

const LIMITS = { line: 300, paragraph: 4000, section: 40000, list: 200 } as const;
const ATTACHMENT_RE = /^[\w][\w .()-]{0,180}\.[A-Za-z0-9]{1,8}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const clip = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t ? t.slice(0, max) : undefined;
};
const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | undefined => (options.includes(v as T) ? (v as T) : undefined);
const hours = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10000 ? Math.round(v * 100) / 100 : undefined);
const idOf = (v: unknown, makeId: () => string): string => clip(v, 80) ?? makeId();
const listOf = <T>(raw: unknown, map: (item: Record<string, unknown>) => T | null): T[] => {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw.slice(0, LIMITS.list)) {
    const mapped = isRecord(item) ? map(item) : null;
    if (mapped) out.push(mapped);
  }
  return out;
};
const stringList = (raw: unknown, max: number): string[] => (Array.isArray(raw) ? [...new Set(raw.map((v) => clip(v, max)).filter((v): v is string => !!v))].slice(0, LIMITS.list) : []);
/** Tira as chaves sem valor, para o JSON gravado não carregar `undefined`. */
const compact = <T extends object>(obj: T): T => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;

export const isValidSpikeAttachment = (name: unknown): name is string => typeof name === 'string' && ATTACHMENT_RE.test(name) && !name.includes('..');

/**
 * Normaliza o que veio da tela ou do MCP: corta tamanhos, descarta valores fora das listas e
 * desfaz ligações para dúvidas que não existem. Só devolve as chaves presentes em `raw`.
 */
export function sanitizeSpikeInput(raw: unknown, makeId: () => string): SpikeDocumentInput {
  if (!isRecord(raw)) return {};
  const out: SpikeDocumentInput = {};
  if ('issueKey' in raw) out.issueKey = clip(raw.issueKey, 40)?.toUpperCase();
  if ('title' in raw) out.title = clip(raw.title, LIMITS.line) ?? '';
  if ('author' in raw) out.author = clip(raw.author, 120);
  if ('hoursPlanned' in raw) out.hoursPlanned = hours(raw.hoursPlanned);
  if ('hoursSpent' in raw) out.hoursSpent = hours(raw.hoursSpent);
  if ('verdict' in raw) out.verdict = oneOf(raw.verdict, SPIKE_VERDICTS);
  if ('headline' in raw) out.headline = clip(raw.headline, 500);
  if ('questions' in raw) {
    out.questions = listOf(raw.questions, (q) => {
      const text = clip(q.text, LIMITS.paragraph);
      return text ? compact({ id: idOf(q.id, makeId), text, status: oneOf(q.status, SPIKE_ANSWER_STATUSES), answer: clip(q.answer, LIMITS.paragraph) }) : null;
    });
  }
  if ('decisions' in raw) {
    out.decisions = listOf(raw.decisions, (d) => {
      const text = clip(d.text, LIMITS.paragraph);
      return text ? { id: idOf(d.id, makeId), who: clip(d.who, 80) ?? '', text } : null;
    });
  }
  if ('sections' in raw && isRecord(raw.sections)) {
    out.sections = {};
    // Só as seções enviadas entram; texto vazio fica como '' para o `applySpikeInput` saber que é para limpar.
    for (const id of SPIKE_TEXT_SECTION_IDS) {
      if (id in raw.sections) out.sections[id] = clip(raw.sections[id], LIMITS.section) ?? '';
    }
  }
  if ('findings' in raw) {
    out.findings = listOf(raw.findings, (f) => {
      const title = clip(f.title, LIMITS.line);
      const found = clip(f.found, LIMITS.paragraph);
      if (!title && !found) return null;
      return compact({
        id: idOf(f.id, makeId),
        title: title ?? '',
        found: found ?? '',
        impact: clip(f.impact, LIMITS.paragraph),
        recommendation: clip(f.recommendation, LIMITS.paragraph),
        decider: clip(f.decider, 120),
        proof: oneOf(f.proof, SPIKE_PROOFS) ?? 'unverified',
        questionId: clip(f.questionId, 80),
        stepIds: stringList(f.stepIds, 80)
      });
    });
  }
  if ('risks' in raw) {
    out.risks = listOf(raw.risks, (r) => {
      const risk = clip(r.risk, LIMITS.paragraph);
      return risk ? compact({ id: idOf(r.id, makeId), risk, effect: clip(r.effect, LIMITS.paragraph), mitigation: clip(r.mitigation, LIMITS.paragraph) }) : null;
    });
  }
  if ('nextSteps' in raw) {
    out.nextSteps = listOf(raw.nextSteps, (n) => {
      const text = clip(n.text, LIMITS.paragraph);
      return text ? { id: idOf(n.id, makeId), text, kind: oneOf(n.kind, SPIKE_NEXT_STEP_KINDS) ?? 'conclude' } : null;
    });
  }
  if ('excludedStepIds' in raw) out.excludedStepIds = stringList(raw.excludedStepIds, 80);
  if ('attachments' in raw) out.attachments = stringList(raw.attachments, 200).filter(isValidSpikeAttachment);
  return out;
}

/** Aplica a entrada sobre o documento, mescla as seções de texto e desfaz ligações de achado para dúvida removida. */
export function applySpikeInput(doc: SpikeDocument, input: SpikeDocumentInput): SpikeDocument {
  // As seções de texto são mescladas: enviar só uma não apaga as outras (o MCP costuma preencher uma por vez).
  const sections = { ...doc.sections, ...(input.sections ?? {}) };
  for (const id of SPIKE_TEXT_SECTION_IDS) if (!sections[id]) delete sections[id];
  const next: SpikeDocument = { ...doc, ...input, sections };
  const questionIds = new Set(next.questions.map((q) => q.id));
  next.findings = next.findings.map((f) => (f.questionId && !questionIds.has(f.questionId) ? { ...f, questionId: undefined } : f));
  return compact(next);
}

export function emptySpikeDocument(sessionId: string, title: string, nowIso: string): SpikeDocument {
  return { version: 1, sessionId, title, questions: [], decisions: [], sections: {}, findings: [], risks: [], nextSteps: [], excludedStepIds: [], attachments: [], createdAt: nowIso, updatedAt: nowIso };
}

export const SPIKE_FILE = 'spike.json';
