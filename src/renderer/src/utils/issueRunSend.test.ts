import { describe, expect, it } from 'vitest';
import type { IssueRunSendPreviewCase } from '../../../shared/issueRun';
import { allProblems, caseSendText, destinationState, formatSendTime, overallVerdict, sendAllLabel, sendErrorText, sendTotals } from './issueRunSend';

const mk = (verdict: 'passed' | 'failed' | 'blocked' | 'pending', passed: number, failed: number, blocked: number, prints: number): IssueRunSendPreviewCase => ({
  caseKey: 'P-T1',
  name: 'Caso',
  sessionId: 's',
  summary: { total: passed + failed + blocked, passed, failed, blocked, pending: 0, verdict },
  prints,
  problems: []
});

describe('issueRunSend', () => {
  it('o botão principal só promete os dois envios antes da primeira tentativa', () => {
    expect(sendAllLabel('idle', 'idle')).toBe('Enviar para o Zephyr e o Jira');
    expect(sendAllLabel('sent', 'partial')).toBe('Enviar o que falta');
    expect(sendAllLabel('idle', 'failed')).toBe('Enviar o que falta');
  });

  it('soma aprovados, reprovados, bloqueados e prints', () => {
    expect(sendTotals([mk('passed', 3, 0, 0, 2), mk('failed', 1, 1, 1, 4)])).toEqual({ passed: 4, failed: 1, blocked: 1, pending: 0, prints: 6 });
  });

  it('resultado geral é o pior caso', () => {
    expect(overallVerdict([])).toBe('pending');
    expect(overallVerdict([mk('passed', 1, 0, 0, 0)])).toBe('passed');
    expect(overallVerdict([mk('passed', 1, 0, 0, 0), mk('blocked', 0, 0, 1, 0)])).toBe('blocked');
    expect(overallVerdict([mk('blocked', 0, 0, 1, 0), mk('failed', 0, 1, 0, 0)])).toBe('failed');
    expect(overallVerdict([mk('passed', 1, 0, 0, 0), mk('pending', 0, 0, 0, 0)])).toBe('pending');
  });

  it('tira o prefixo do IPC do erro', () => {
    expect(sendErrorText(new Error("Error invoking remote method 'issue-run:send': Error: Sem ciclo"))).toBe('Sem ciclo');
    expect(sendErrorText('falha')).toBe('falha');
  });

  it('descreve o estado do destino com texto', () => {
    expect(destinationState('idle').label).toBe('Pronto para enviar');
    expect(destinationState('partial').label).toBe('Enviado em parte');
    expect(destinationState('failed').tone).toBe('danger');
    expect(destinationState('sent', 'invalid').label).toBe('Enviado');
    expect(destinationState('sent', new Date(2026, 0, 5, 9, 7).toISOString()).label).toBe('Enviado às 09:07');
    expect(formatSendTime(undefined)).toBe('');
  });

  it('com pendência não diz que está pronto, mas não esconde o que já foi enviado', () => {
    expect(destinationState('idle', undefined, true)).toEqual({ label: 'Com pendências', tone: 'warning' });
    expect(destinationState('sent', undefined, true).label).toBe('Enviado');
  });

  it('junta os problemas do fluxo e os de cada caso', () => {
    expect(allProblems({ problems: ['Sem ciclo.'], cases: [{ ...mk('pending', 0, 0, 0, 0), problems: ['1 passo pendente.'] }] })).toEqual(['Sem ciclo.', 'P-T1: 1 passo pendente.']);
  });

  it('resume o envio de um caso', () => {
    expect(caseSendText(undefined)).toBe('');
    expect(caseSendText({ caseKey: 'a', status: 'sent', attached: 1, attachFailed: 0 })).toBe('1 print anexado');
    expect(caseSendText({ caseKey: 'a', status: 'sent', attached: 2, attachFailed: 1 })).toBe('2 prints anexados, 1 falhou');
    expect(caseSendText({ caseKey: 'a', status: 'failed', attached: 0, attachFailed: 0, error: 'x' })).toBe('Falhou: x');
  });
});
