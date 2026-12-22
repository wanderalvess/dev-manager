import { describe, expect, it } from 'vitest';
import type { EvidenceStep } from './evidenceTypes';
import { buildZephyrAttachmentPlan, describeZephyrPublish, type ZephyrPublishResult } from './evidenceZephyrAttachments';

const step = (over: Partial<EvidenceStep>): EvidenceStep => ({ id: 's', title: 'Passo', result: 'passed', createdAt: '2026-01-01T00:00:00.000Z', ...over });

describe('buildZephyrAttachmentPlan', () => {
  it('cria um anexo por passo com print, numerado pela posição do passo', () => {
    const plan = buildZephyrAttachmentPlan([
      step({ id: 'a', title: 'Abrir a rotina 316', screenshot: 'a.png' }),
      step({ id: 'b', title: 'Sem print' }),
      step({ id: 'c', title: 'Total do pedido: R$ 1.026,00', screenshot: 'c.png' })
    ]);
    expect(plan).toEqual([
      { stepId: 'a', file: 'a.png', name: 'passo-1-abrir-a-rotina-316.png' },
      { stepId: 'c', file: 'c.png', name: 'passo-3-total-do-pedido-r-1-026-00.png' }
    ]);
  });

  it('tira acentos e deixa só letras, números e hífen no nome', () => {
    const [item] = buildZephyrAttachmentPlan([step({ title: 'Conferência / "Situação" <final>', screenshot: 'x.png' })]);
    expect(item.name).toBe('passo-1-conferencia-situacao-final.png');
    expect(item.name).toMatch(/^[a-z0-9.-]+$/);
  });

  it('usa só o número quando o título não tem letras', () => {
    expect(buildZephyrAttachmentPlan([step({ title: '???', screenshot: 'x.png' })])[0].name).toBe('passo-1.png');
    expect(buildZephyrAttachmentPlan([step({ title: '', screenshot: 'x.png' })])[0].name).toBe('passo-1.png');
  });

  it('corta títulos longos sem deixar hífen sobrando', () => {
    const [item] = buildZephyrAttachmentPlan([step({ title: `${'a'.repeat(39)} bbbb`, screenshot: 'x.png' })]);
    expect(item.name).toBe(`passo-1-${'a'.repeat(39)}.png`);
  });

  it('devolve lista vazia sem prints', () => {
    expect(buildZephyrAttachmentPlan([step({}), step({})])).toEqual([]);
  });
});

describe('describeZephyrPublish', () => {
  const base: ZephyrPublishResult = { status: 'Fail', cycleKey: 'WIN-C45', caseKey: 'WIN-T102', resultId: 9, planned: 0, attachments: { attached: [], failed: [] } };

  it('só o resultado quando não havia prints', () => {
    expect(describeZephyrPublish(base)).toEqual({ text: 'Resultado Fail publicado em WIN-C45 para WIN-T102.', ok: true });
  });

  it('conta os prints anexados', () => {
    const r = describeZephyrPublish({ ...base, planned: 2, attachments: { attached: ['a.png', 'b.png'], failed: [] } });
    expect(r.ok).toBe(true);
    expect(r.text).toContain('2 prints anexados');
    expect(describeZephyrPublish({ ...base, planned: 1, attachments: { attached: ['a.png'], failed: [] } }).text).toContain('1 print anexado.');
  });

  it('avisa que o resultado ficou gravado quando algum print falhou', () => {
    const r = describeZephyrPublish({ ...base, planned: 3, attachments: { attached: ['a.png'], failed: [{ name: 'b.png', error: 'HTTP 500.' }, { name: 'c.png', error: 'HTTP 500.' }] } });
    expect(r.ok).toBe(false);
    expect(r.text).toContain('O resultado está no Zephyr');
    expect(r.text).toContain('1 de 3 prints foram anexados');
    expect(r.text).toContain('2 prints não foram anexados');
    expect(r.text).toContain('HTTP 500.');
  });

  it('usa o singular quando só um print falhou', () => {
    const r = describeZephyrPublish({ ...base, planned: 1, attachments: { attached: [], failed: [{ name: 'a.png', error: 'Sem permissão.' }] } });
    expect(r.text).toContain('1 print não foi anexado');
    expect(r.text).toMatch(/Reenvie só o que faltou|Anexe-o à mão/);
    const semId = describeZephyrPublish({ ...base, resultId: undefined, planned: 1, attachments: { attached: [], failed: [{ name: 'a.png', error: 'Sem permissão.' }] } });
    expect(semId.text).toContain('Anexe-o à mão');
  });
});
