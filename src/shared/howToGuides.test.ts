import { describe, it, expect } from 'vitest';
import { buildHowTo, type HowToFacts } from './howToGuides';

const facts = (patch: Partial<HowToFacts> = {}): HowToFacts => ({
  karafRunning: true,
  karafSshPort: 8101,
  jdkPath: 'C:\\jdk8',
  jdkExists: true,
  jiraConfigured: true,
  dbConnections: ['Oracle local'],
  deployProfiles: ['matcon'],
  apiScenarios: 2,
  evidenceDir: 'C:\\dados\\evidencias',
  ...patch
});

describe('howToGuides', () => {
  it('com tudo configurado, evidência está pronta', () => {
    const r = buildHowTo('gerar_evidencia', facts());
    expect(r.pronto).toBe(true);
    expect(r.prerequisitos.every((c) => c.status === 'ok')).toBe(true);
    expect(r.passos.join(' ')).toContain('C:\\dados\\evidencias');
  });

  it('sem Karaf e sem banco não está pronto e diz como resolver', () => {
    const r = buildHowTo('gerar_evidencia', facts({ karafRunning: false, dbConnections: [] }));
    expect(r.pronto).toBe(false);
    const falta = r.prerequisitos.filter((c) => c.status === 'falta');
    expect(falta.map((c) => c.item)).toEqual(['Karaf rodando', 'Conexão de banco']);
    expect(falta.every((c) => c.comoResolver)).toBe(true);
  });

  it('JDK, Jira e perfil ausentes são opcionais', () => {
    const r = buildHowTo('gerar_evidencia', facts({ jdkExists: false, jdkPath: undefined, jiraConfigured: false, deployProfiles: [], apiScenarios: 0 }));
    expect(r.pronto).toBe(true);
    expect(r.prerequisitos.filter((c) => c.status === 'opcional')).toHaveLength(4);
  });

  it('planejar teste só depende do banco e mostra o Jira como opcional', () => {
    const r = buildHowTo('planejar_teste', facts({ karafRunning: false, jiraConfigured: false }));
    expect(r.pronto).toBe(true);
    expect(r.prerequisitos.map((c) => c.item)).toEqual(['Token do Jira', 'Conexão de banco']);
  });
});
