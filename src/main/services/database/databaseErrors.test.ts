import { describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { formatErrorMessage } from './databaseErrors';

const config = { id: 'a', name: 'A', type: 'oracle', host: 'srv-ora', port: 1521, database: 'X', user: 'u', password: '' } as DatabaseConnectionConfig;

describe('formatErrorMessage', () => {
  it('ORA-12545 explica e traz os passos com o host da conexão', async () => {
    const msg = await formatErrorMessage(new Error('ORA-12545: Connect failed because target host or object does not exist'), config);
    expect(msg).toContain('ORA-12545');
    expect(msg).toContain('"srv-ora"');
    expect(msg).toContain('ping srv-ora');
    expect(msg).toContain('Como resolver');
  });
  it('limite de tempo da consulta não é confundido com falha ao conectar', async () => {
    for (const text of ['NJS-123: call timeout of 60000 ms exceeded', 'canceling statement due to statement timeout']) {
      const msg = await formatErrorMessage(new Error(text), config);
      expect(msg).toContain('passou do limite de 60 segundos');
      expect(msg).toContain('Como resolver');
    }
    for (const text of ['Query inactivity timeout', 'Query read timeout']) {
      const msg = await formatErrorMessage(new Error(text), { ...config, type: 'mysql', queryTimeoutSeconds: 300 });
      expect(msg).toContain('passou do limite de 5 minutos');
      expect(msg).toContain('aumente o Tempo limite');
    }
    expect(await formatErrorMessage(new Error('connect ETIMEDOUT'), config)).toContain('ao tentar conectar');
  });
  it('conexão que caiu diz isso e mantém a mensagem do banco', async () => {
    const msg = await formatErrorMessage(new Error('NJS-500: connection to Oracle Database was closed or broken'), config);
    expect(msg).toContain('caiu no meio da consulta');
    expect(msg).toContain('NJS-500');
  });
  it('erro desconhecido passa como veio', async () => {
    expect(await formatErrorMessage(new Error('outro erro'), config)).toBe('outro erro');
  });
});
