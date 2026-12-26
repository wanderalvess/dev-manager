import { describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { formatErrorMessage } from './databaseErrors';

const config = { id: 'c', name: 'C', type: 'postgres', host: 'h', port: 5432, database: 'd', user: 'u' } as DatabaseConnectionConfig;

describe('conexão sem senha', () => {
  it.each(['SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string', 'NJS-101: no credentials specified', "Access denied for user 'u'@'h' (using password: NO)"])('explica %s', async (text) => {
    expect(await formatErrorMessage(new Error(text), config)).toContain('Falta a senha do banco');
  });
});
