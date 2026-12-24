import { describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { getPgClient } from './databasePostgres';

const opened = vi.hoisted(() => [] as any[]);
vi.mock('pg', async (original) => {
  const real: any = await original();
  class Client {
    constructor(options: any) {
      opened.push(options);
    }
    on() {}
    async connect() {}
  }
  const mocked = { types: (real.default ?? real).types, Client };
  return { ...mocked, default: mocked };
});

describe('leitura de tipos do PostgreSQL', () => {
  it('interval, point e circle chegam como texto, que dá para regravar; os outros tipos seguem o driver', async () => {
    await getPgClient({ type: 'postgres', host: 'h', port: 1, database: 'd', user: 'u' } as DatabaseConnectionConfig);
    const read = (oid: number, text: string) => opened[0].types.getTypeParser(oid, 'text')(text);
    expect(read(1186, '1 day 02:03:04')).toBe('1 day 02:03:04');
    expect(read(600, '(1,2)')).toBe('(1,2)');
    expect(read(23, '42')).toBe(42);
    expect(read(16, 't')).toBe(true);
  });
});
