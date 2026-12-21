import { describe, expect, it } from 'vitest';
import { formatBytes, mergeProgress, progressLabel, progressPercent } from './issueRunInstallProgress';

describe('formatBytes', () => {
  it('escolhe a unidade e usa vírgula decimal', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5,0 MB');
  });

  it('valores inválidos viram 0 B', () => {
    expect(formatBytes(-1)).toBe('0 B');
    expect(formatBytes(NaN)).toBe('0 B');
  });
});

describe('progressPercent', () => {
  it('calcula a porcentagem do download e limita em 100', () => {
    expect(progressPercent({ phase: 'downloading', received: 25, total: 100 })).toBe(25);
    expect(progressPercent({ phase: 'downloading', received: 300, total: 100 })).toBe(100);
  });

  it('sem total conhecido é indeterminada', () => {
    expect(progressPercent({ phase: 'downloading', received: 25 })).toBeNull();
    expect(progressPercent(null)).toBeNull();
  });

  it('depois do download a barra está cheia', () => {
    expect(progressPercent({ phase: 'extracting', received: 10, total: 10 })).toBe(100);
  });
});

describe('progressLabel', () => {
  it('mostra bytes com e sem total', () => {
    expect(progressLabel({ phase: 'downloading', received: 1024, total: 2048 })).toBe('Baixando do Azure: 1,0 KB de 2,0 KB');
    expect(progressLabel({ phase: 'downloading', received: 1024 })).toBe('Baixando do Azure: 1,0 KB');
  });

  it('nomeia as outras fases', () => {
    expect(progressLabel(null)).toBe('Preparando a instalação');
    expect(progressLabel({ phase: 'extracting', received: 1 })).toBe('Extraindo o pacote');
    expect(progressLabel({ phase: 'installing', received: 1 })).toBe('Instalando (com backup)');
  });
});

describe('mergeProgress', () => {
  it('não volta de fase', () => {
    const installing = { phase: 'installing' as const, received: 5 };
    expect(mergeProgress(installing, { phase: 'downloading', received: 1 })).toBe(installing);
  });

  it('avança e atualiza bytes na mesma fase', () => {
    const next = { phase: 'downloading' as const, received: 9, total: 10 };
    expect(mergeProgress({ phase: 'downloading', received: 1, total: 10 }, next)).toBe(next);
    expect(mergeProgress(null, next)).toBe(next);
  });
});
