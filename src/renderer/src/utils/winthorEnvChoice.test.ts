import { describe, expect, it } from 'vitest';
import { ENV_VIEW_STORAGE_KEY, LEGACY_ENV_STORAGE_KEY, envSummary, readEnvView, showsEnv } from './winthorEnvChoice';

const storage = (values: Record<string, string>) => ({ getItem: (key: string) => values[key] ?? null });
const node = (exists: boolean, running = false) => ({ container: null, name: 'x', port: '', exists, running });
const topology = { oracle: node(true, true), wta: node(true), wsh: node(false) };

describe('readEnvView', () => {
  it('sem escolha guardada, a tela pergunta', () => {
    expect(readEnvView(storage({}))).toBeNull();
    expect(readEnvView(storage({ [ENV_VIEW_STORAGE_KEY]: 'lixo' }))).toBeNull();
  });

  it('lê a escolha e aproveita o "Local" da versão anterior', () => {
    expect(readEnvView(storage({ [ENV_VIEW_STORAGE_KEY]: 'both' }))).toBe('both');
    expect(readEnvView(storage({ [LEGACY_ENV_STORAGE_KEY]: '__local__' }))).toBe('local');
  });
});

describe('showsEnv', () => {
  it('"os dois" mostra cada um; sem escolha não mostra nenhum', () => {
    expect([showsEnv('both', 'local'), showsEnv('both', 'docker')]).toEqual([true, true]);
    expect([showsEnv('local', 'local'), showsEnv('local', 'docker')]).toEqual([true, false]);
    expect(showsEnv(null, 'docker')).toBe(false);
  });
});

describe('envSummary', () => {
  it('traz o estado de cada peça', () => {
    const s = envSummary('docker', { status: 'partial', tone: 'warning' }, topology);
    expect(s.label).toBe('Parte ligada');
    expect(s.parts.map((p) => p.state)).toEqual(['running', 'stopped', 'absent']);
  });

  it('com o Docker desligado não afirma nada sobre as peças', () => {
    expect(envSummary('docker', { status: 'docker-off', tone: 'danger' }, topology)).toEqual({ label: 'Docker desligado', tone: 'danger', parts: [] });
  });

  it('"não existe" tem nome diferente em cada ambiente', () => {
    expect(envSummary('local', { status: 'not-created', tone: 'info' }, topology).label).toBe('Não instalado');
    expect(envSummary('docker', { status: 'not-created', tone: 'info' }, topology).label).toBe('Não criado');
  });

  it('antes da primeira leitura diz que está lendo', () => {
    expect(envSummary('local', null, topology)).toMatchObject({ label: 'Lendo…', parts: [] });
  });
});
