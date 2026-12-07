import { describe, expect, it, vi } from 'vitest';
import { runBatchTrace } from './batchTrace';
import { inputs, makeDeps, stepOf } from './batchTraceTestKit';
import { buildWshBatchQuery, sendStepFromItems } from './wshBatchEvidence';

const item = (status: string, observacao: string | null, tipo = 'PDVSYNC-PRODUTO', externo = `pdvsync-produto-${status}`) => ({
  ID: 1,
  STATUS: status,
  TIPODOCUMENTO: tipo,
  IDEXTERNO: externo,
  OBSERVACAO: observacao
});
const OK_200 = '[200 OK] {"success":true,"errors":null}';

describe('buildWshBatchQuery', () => {
  it('filtra pelo número do lote e pela janela, sem colar valores na consulta', () => {
    const { sql, binds } = buildWshBatchQuery('48213', new Date(2026, 9, 25, 10, 0, 0).getTime(), new Date(2026, 9, 25, 12, 0, 0).getTime());
    expect(sql).toContain(':lote');
    expect(sql).toContain(':inicio');
    expect(sql).toContain(':fim');
    expect(sql).not.toContain('48213');
    expect(sql.toUpperCase()).toContain('FROM PCINTEGRACAOCORE');
    expect(binds).toEqual({ lote: '48213', inicio: '2026-10-25 10:00:00', fim: '2026-10-25 12:00:00' });
  });
});

describe('sendStepFromItems', () => {
  it('integrados (status 2) com 200 do CH: envio ok, com a contagem', () => {
    const step = sendStepFromItems([item('2', OK_200), item('2', '[201 Created] {}')], '48213');
    expect(step).toMatchObject({ id: 'send', status: 'ok', source: 'sql', itemCount: 2 });
    expect(step.message).toContain('2 itens');
  });

  it('aceitos pelo CH mas com status 11 (o WSH não gravou a confirmação): pendente, não ok', () => {
    const step = sendStepFromItems([item('11', OK_200), item('11', OK_200)], '48213');
    expect(step).toMatchObject({ status: 'pending', itemCount: 2 });
    expect(step.message).toContain('ainda não gravou a confirmação');
  });

  it('item recusado pelo CH: falha com a resposta do CH e o tipo do documento', () => {
    const step = sendStepFromItems(
      [item('2', OK_200), item('3', 'Classificação de Produto (13) não existe no PDV', 'PDVSYNC-PRECO-REGIAO')],
      '48213'
    );
    expect(step).toMatchObject({ status: 'failed', itemCount: 1 });
    expect(step.message).toContain('1 de 2 item(ns) recusado(s) pelo CH');
    expect(step.message).toContain('PDVSYNC-PRECO-REGIAO');
    expect(step.evidence).toContain('Classificação de Produto (13)');
  });

  it('linhas do monitor do WSH (consulta de status) não contam como envio', () => {
    const monitor = item('2', '[200 OK] {"data":{"lote":"48213"}}', '', 'wta-get-status-lote-48213');
    const publicacao = item('2', '[200 OK] {"numeroLote":"48213"}', '', 'pdvsync-post-status-11-lote-loja-48213');
    const step = sendStepFromItems([item('2', OK_200), monitor, publicacao], '48213');
    expect(step).toMatchObject({ status: 'ok', itemCount: 1 });
    expect(step.message).toContain('2 consulta(s) de status do monitor do WSH');
  });

  it('só linhas do monitor, sem envio de item: unknown, nunca ok', () => {
    const step = sendStepFromItems([item('2', '[200 OK] {}', '', 'wta-get-status-lote-48213')], '48213');
    expect(step.status).toBe('unknown');
    expect(step.message).toMatch(/^Sem evidência: nenhum item de envio do lote 48213/);
  });

  it('nenhum item do lote no WSH: unknown com o motivo', () => {
    const step = sendStepFromItems([], '48213');
    expect(step.status).toBe('unknown');
    expect(step.message).toContain('nenhum item de envio do lote 48213');
  });

  it('status que o Hub não conhece: unknown, citando o código', () => {
    const step = sendStepFromItems([item('7', null)], '48213');
    expect(step.status).toBe('unknown');
    expect(step.message).toContain('status 7');
  });

  it('item com status 2 mas sem resposta 2xx gravada: não vira ok', () => {
    const step = sendStepFromItems([item('2', null)], '48213');
    expect(step.status).toBe('unknown');
  });
});

describe('runBatchTrace: envio pelo WSH', () => {
  it('lê o Oracle do WSH com o número do lote e põe o envio na linha do tempo', async () => {
    const queryWsh = vi.fn(async (_sql: string, _binds: Record<string, string>) => ({ success: true, rows: [item('2', OK_200)] }));
    const { deps } = makeDeps({ queryWsh });
    const result = await runBatchTrace(inputs(), deps);

    expect(queryWsh).toHaveBeenCalledTimes(1);
    expect(queryWsh.mock.calls[0][1]).toMatchObject({ lote: '48213' });
    expect(stepOf(result, 'send')).toMatchObject({ status: 'ok', itemCount: 1 });
  });

  it('sem conexão Oracle do WSH escolhida: envio unknown com o motivo, e as outras etapas seguem', async () => {
    const { deps } = makeDeps();
    const result = await runBatchTrace(inputs(), deps);
    expect(stepOf(result, 'send').status).toBe('unknown');
    expect(stepOf(result, 'send').message).toContain('conexão Oracle da camada WinThor');
    expect(stepOf(result, 'open-batch').status).toBe('ok');
  });

  it('falha da consulta vira nota e envio unknown, sem derrubar o rastreio', async () => {
    const { deps } = makeDeps({ queryWsh: vi.fn(async () => ({ success: false, rows: [], error: 'ORA-00942: table or view does not exist' })) });
    const result = await runBatchTrace(inputs(), deps);
    expect(stepOf(result, 'send').status).toBe('unknown');
    expect(result.notes?.join(' ')).toContain('ORA-00942');
  });

  it('item recusado pelo CH aparece como envio com falha na linha do tempo', async () => {
    const { deps } = makeDeps({ queryWsh: vi.fn(async () => ({ success: true, rows: [item('3', 'Regra recusada')] })) });
    const result = await runBatchTrace(inputs(), deps);
    expect(stepOf(result, 'send')).toMatchObject({ status: 'failed' });
  });
});
