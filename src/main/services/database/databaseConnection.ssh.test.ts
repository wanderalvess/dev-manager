import { describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { resolveConnectionConfig } from './databaseConnection';
import type { DatabaseContext } from './databaseContext';

const saved: DatabaseConnectionConfig = {
  id: 'c', name: 'C', type: 'postgres', host: '127.0.0.1', port: 5432, database: 'd', user: 'u', password: 'banco',
  ssh: { enabled: true, host: 'ponte', user: 't', auth: 'password', password: 'tunel' }
};
const ctx = { configService: { getSettings: () => ({ databaseConnections: [saved] }) } } as unknown as DatabaseContext;
const resolve = (over: Partial<DatabaseConnectionConfig>) => resolveConnectionConfig(ctx, { ...saved, password: '', ssh: { ...saved.ssh!, password: '' }, ...over });

describe('senhas salvas numa conexão com túnel', () => {
  it('completa a do banco e a do SSH', () => {
    expect(resolve({})).toMatchObject({ password: 'banco', ssh: { password: 'tunel' } });
    // Digitou só a do banco: a do túnel ainda vem da salva
    expect(resolve({ password: 'nova' })).toMatchObject({ password: 'nova', ssh: { password: 'tunel' } });
  });

  it('não manda nenhuma para outro servidor SSH, nem com o mesmo id', () => {
    const other = resolve({ ssh: { ...saved.ssh!, host: 'outro', password: '' } });
    expect(other.password).toBeUndefined();
    expect(other.ssh?.password).toBe('');
    expect(resolve({ ssh: undefined }).password).toBeUndefined();
  });
});
