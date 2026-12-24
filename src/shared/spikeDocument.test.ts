import { describe, expect, it } from 'vitest';
import {
  SPIKE_SECTIONS,
  applySpikeInput,
  emptySpikeDocument,
  isValidSpikeAttachment,
  sanitizeSpikeInput,
  type SpikeDocument
} from './spikeDocument';
import { spikePublishProblems, spikeSectionStatus } from './spikeChecks';

const ids = (): (() => string) => {
  let n = 0;
  return () => `id-${++n}`;
};

const base = (): SpikeDocument => emptySpikeDocument('TAREFA-1__20261223-100000', 'Estudo', '2026-12-23T10:00:00.000Z');

/** Documento sem nada pendente, para cada teste estragar só um ponto. */
const complete = (): SpikeDocument =>
  applySpikeInput(base(), {
    verdict: 'unproven',
    headline: 'As APIs aceitaram, mas o estado final não foi conferido.',
    sections: { context: 'A dúvida.', done: 'Três envios.', limitations: 'Um cenário só.' },
    findings: [{ id: 'f1', title: 'Venda só entra na fila', found: 'O pedido é gerado depois.', proof: 'previous_test', stepIds: [] }],
    nextSteps: [{ id: 'n1', text: 'Consultar o banco.', kind: 'conclude' }]
  });

describe('sanitizeSpikeInput', () => {
  it('devolve só as chaves enviadas', () => {
    expect(sanitizeSpikeInput({ headline: '  Conclusão  ' }, ids())).toEqual({ headline: 'Conclusão' });
    expect(sanitizeSpikeInput(null, ids())).toEqual({});
  });

  it('descarta valores fora das listas e usa o padrão seguro', () => {
    const out = sanitizeSpikeInput(
      {
        verdict: 'talvez',
        questions: [{ text: 'É atômico?', status: 'sim' }, { text: '   ' }, 'solta'],
        findings: [{ title: 'Achado', found: 'Algo', proof: 'certeza', stepIds: ['s1', 's1', 7, ''] }],
        nextSteps: [{ text: 'Abrir issue', kind: 'outro' }]
      },
      ids()
    );
    expect(out.verdict).toBeUndefined();
    expect(out.questions).toEqual([{ id: 'id-1', text: 'É atômico?' }]);
    expect(out.findings?.[0]).toMatchObject({ proof: 'unverified', stepIds: ['s1'] });
    expect(out.nextSteps?.[0].kind).toBe('conclude');
  });

  it('mantém os ids recebidos e corta textos longos', () => {
    const out = sanitizeSpikeInput({ decisions: [{ id: 'd9', who: 'PO', text: 'x'.repeat(5000) }], hoursSpent: 11.004, hoursPlanned: -1 }, ids());
    expect(out.decisions?.[0].id).toBe('d9');
    expect(out.decisions?.[0].text).toHaveLength(4000);
    expect(out.hoursSpent).toBe(11);
    expect(out.hoursPlanned).toBeUndefined();
  });

  it('só aceita anexo que é nome de arquivo', () => {
    const out = sanitizeSpikeInput({ attachments: ['auditoria.md', '../segredo.txt', 'pasta/arquivo.md', 'sem-extensao'] }, ids());
    expect(out.attachments).toEqual(['auditoria.md']);
    expect(isValidSpikeAttachment('C01-DISPONIVEL (1).json')).toBe(true);
  });

  it('ignora seção de texto desconhecida', () => {
    expect(sanitizeSpikeInput({ sections: { context: 'ok', inventada: 'x', glossary: '  ' } }, ids()).sections).toEqual({ context: 'ok', glossary: '' });
  });
});

describe('applySpikeInput', () => {
  it('desfaz a ligação do achado quando a dúvida some', () => {
    const doc = applySpikeInput(base(), {
      questions: [{ id: 'q1', text: 'É atômico?' }],
      findings: [{ id: 'f1', title: 'A', found: 'B', proof: 'code', questionId: 'q1', stepIds: [] }]
    });
    expect(doc.findings[0].questionId).toBe('q1');
    expect(applySpikeInput(doc, { questions: [] }).findings[0].questionId).toBeUndefined();
  });

  it('mescla as seções de texto: enviar uma não apaga as outras, e texto vazio limpa só aquela', () => {
    const doc = applySpikeInput(complete(), sanitizeSpikeInput({ sections: { repeat: 'Rodar de novo.' } }, ids()));
    expect(doc.sections).toEqual({ context: 'A dúvida.', done: 'Três envios.', limitations: 'Um cenário só.', repeat: 'Rodar de novo.' });
    const cleared = applySpikeInput(doc, sanitizeSpikeInput({ sections: { done: '   ' } }, ids()));
    expect(cleared.sections).toEqual({ context: 'A dúvida.', limitations: 'Um cenário só.', repeat: 'Rodar de novo.' });
  });

  it('limpa o campo enviado sem valor e preserva o resto', () => {
    const doc = applySpikeInput(complete(), sanitizeSpikeInput({ verdict: null }, ids()));
    expect(doc.verdict).toBeUndefined();
    expect(doc.headline).toBeTruthy();
    expect(doc.sections.context).toBe('A dúvida.');
  });
});

describe('spikeSectionStatus', () => {
  it('resumo: vazio, incompleto e pronto', () => {
    expect(spikeSectionStatus(base(), 'summary')).toBe('empty');
    expect(spikeSectionStatus(applySpikeInput(base(), { verdict: 'viable' }), 'summary')).toBe('partial');
    expect(spikeSectionStatus(complete(), 'summary')).toBe('done');
    const pendente = applySpikeInput(complete(), { questions: [{ id: 'q1', text: 'É atômico?' }] });
    expect(spikeSectionStatus(pendente, 'summary')).toBe('partial');
  });

  it('evidências contam os passos que ficaram no documento', () => {
    expect(spikeSectionStatus(base(), 'evidence', 0)).toBe('empty');
    expect(spikeSectionStatus(base(), 'evidence', 3)).toBe('done');
    expect(spikeSectionStatus(applySpikeInput(base(), { excludedStepIds: ['a', 'b'] }), 'evidence', 2)).toBe('empty');
  });

  it('achado comprovado sem evidência deixa a seção incompleta', () => {
    const doc = applySpikeInput(base(), { findings: [{ id: 'f1', title: 'A', found: 'B', proof: 'proven', stepIds: [] }] });
    expect(spikeSectionStatus(doc, 'findings')).toBe('partial');
  });
});

describe('spikePublishProblems', () => {
  it('documento completo não tem pendência, mesmo sem dúvidas da issue', () => {
    expect(complete().questions).toHaveLength(0);
    expect(spikePublishProblems(complete())).toEqual([]);
  });

  it('documento vazio lista o resumo e cada seção obrigatória', () => {
    const sections = spikePublishProblems(base()).map((p) => p.section);
    const required = SPIKE_SECTIONS.filter((s) => s.required).map((s) => s.id);
    expect(new Set(sections)).toEqual(new Set(required));
  });

  it('dúvida cadastrada sem situação barra a publicação', () => {
    const doc = applySpikeInput(complete(), { questions: [{ id: 'q1', text: 'É atômico?' }, { id: 'q2', text: 'Preserva o vendedor?', status: 'unverified' }] });
    expect(spikePublishProblems(doc).map((p) => p.message)).toEqual(['Informe a situação da dúvida 1 da issue.']);
  });

  it('achado comprovado precisa de evidência que exista e esteja no documento', () => {
    const doc = applySpikeInput(complete(), { findings: [{ id: 'f1', title: 'Registro cancelado', found: 'Posição C.', proof: 'proven', stepIds: ['s1', 's2'] }] });
    expect(spikePublishProblems(doc, ['s1'])).toEqual([]);
    expect(spikePublishProblems(doc, ['s9'])).toHaveLength(1);
    expect(spikePublishProblems(applySpikeInput(doc, { excludedStepIds: ['s1'] }), ['s1'])).toHaveLength(1);
  });
});
