import { describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { connectionForTest, connectionToSave, upsertConnection } from './dbConnectionDraft';

const base: DatabaseConnectionConfig = { id: 'a', name: 'A', type: 'postgres', host: 'h', port: 5432, database: 'd', user: 'u', password: '' };

describe('connectionToSave', () => {
  it('exige nome, host e usuário', () => {
    expect(connectionToSave({ name: 'x', host: 'h' })).toBeNull();
    expect(connectionToSave({ name: 'x', host: 'h', user: 'u' })).not.toBeNull();
  });
  it('apara os textos, usa a porta padrão do tipo e marca a senha como salva', () => {
    const c = connectionToSave({ id: 'a', name: ' X ', host: ' h ', user: ' u ', type: 'mysql', password: 'p' })!;
    expect(c).toMatchObject({ name: 'X', host: 'h', user: 'u', port: 3306, hasPassword: true });
  });
  it('senha em branco mantém hasPassword', () => {
    expect(connectionToSave({ ...base, password: '', hasPassword: true })!.hasPassword).toBe(true);
  });
});

describe('connectionForTest', () => {
  it('completa o que falta sem validar', () => {
    expect(connectionForTest({})).toMatchObject({ id: 'temp', type: 'oracle', host: 'localhost', port: 1521 });
  });
});

describe('upsertConnection', () => {
  it('troca a de mesmo id e acrescenta a nova', () => {
    expect(upsertConnection([base], { ...base, name: 'B' })).toEqual([{ ...base, name: 'B' }]);
    expect(upsertConnection([base], { ...base, id: 'z' })).toHaveLength(2);
  });
  it('só uma conexão fica como padrão', () => {
    const out = upsertConnection([{ ...base, isDefault: true }], { ...base, id: 'z', isDefault: true });
    expect(out.filter((c) => c.isDefault).map((c) => c.id)).toEqual(['z']);
  });
});
