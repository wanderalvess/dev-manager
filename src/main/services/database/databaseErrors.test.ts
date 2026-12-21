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
  it('erro desconhecido passa como veio', async () => {
    expect(await formatErrorMessage(new Error('outro erro'), config)).toBe('outro erro');
  });
});
