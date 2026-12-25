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
  it('Oracle que não responde ao conectar diz onde e o que conferir', async () => {
    for (const text of ['ORA-12170: TNS:Connect timeout occurred', 'NJS-510: connection to host srv-ora port 1521 timed out. Request exceeded "connectTimeout" of 20 seconds.']) {
      const msg = await formatErrorMessage(new Error(text), config);
      expect(msg).toContain('srv-ora:1521 não respondeu a tempo');
      expect(msg).toContain('Como resolver');
    }
  });
  it('ORA-28547 aponta o servidor do banco, não a senha', async () => {
    const msg = await formatErrorMessage(new Error('ORA-28547: connection to server failed, probable Oracle Net admin error'), config);
    expect(msg).toContain('srv-ora:1521 respondeu');
    expect(msg).toContain('Como resolver');
  });
  it('conexão que caiu diz isso e mantém a mensagem do banco', async () => {
    const msg = await formatErrorMessage(new Error('NJS-500: connection to Oracle Database was closed or broken'), config);
    expect(msg).toContain('A conexão com o banco caiu');
    expect(msg).toContain('NJS-500');
  });
  it('no PostgreSQL e no MySQL a conexão que caiu também é explicada', async () => {
    for (const text of ['Connection terminated unexpectedly', 'Connection lost: The server closed the connection.', "Can't add new command when connection is in closed state", 'terminating connection due to administrator command']) {
      expect(await formatErrorMessage(new Error(text), config)).toContain('A conexão com o banco caiu');
    }
  });
  it('MySQL 8 sem SSL ensina a marcar o SSL, em vez do aviso do driver em inglês', async () => {
    const err = Object.assign(new Error('Server requested authentication using caching_sha2_password'), { code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' });
    const msg = await formatErrorMessage(err, { ...config, type: 'mysql' });
    expect(msg).toContain('Como resolver');
    expect(msg).toContain('Usar SSL/TLS na conexão');
  });
  it('erro desconhecido passa como veio', async () => {
    expect(await formatErrorMessage(new Error('outro erro'), config)).toBe('outro erro');
  });
});
