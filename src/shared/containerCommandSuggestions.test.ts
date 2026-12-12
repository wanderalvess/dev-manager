import { describe, it, expect } from 'vitest';
import { CONTAINER_COMMAND_SUGGESTIONS, suggestionsFor, readOnlySuggestionById } from './containerCommandSuggestions';

describe('catálogo de comandos', () => {
  it('ids únicos, todo item com título, comando e risco', () => {
    const ids = CONTAINER_COMMAND_SUGGESTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of CONTAINER_COMMAND_SUGGESTIONS) {
      expect(s.title.trim()).not.toBe('');
      expect(s.command.trim()).not.toBe('');
      expect(['read', 'change', 'destructive']).toContain(s.risk);
    }
  });

  it('nenhum comando traz senha, usuário/senha@ ou caminho de usuário', () => {
    for (const s of CONTAINER_COMMAND_SUGGESTIONS) {
      expect(s.command).not.toMatch(/password|senha|\w+\/\w+@|[A-Z]:\\|\/home\/\w+/i);
    }
  });

  it('comando de leitura não usa log:set, rm, kill nem DML', () => {
    for (const s of CONTAINER_COMMAND_SUGGESTIONS.filter((x) => x.risk === 'read')) {
      expect(s.command).not.toMatch(/log:set|\brm\b|\bkill\b|\b(update|delete|insert|drop|alter|truncate)\b/i);
    }
  });

  it('env sai mascarado', () => {
    expect(CONTAINER_COMMAND_SUGGESTIONS.find((s) => s.id === 'env')?.maskOutput).toBe(true);
  });

  it('filtra por papel, gerais primeiro', () => {
    const wta = suggestionsFor({ isOracle: false, isWta: true, isWsh: false });
    expect(wta[0].kind).toBe('all');
    expect(wta.some((s) => s.id === 'wta-failures')).toBe(true);
    expect(wta.some((s) => s.kind === 'oracle')).toBe(false);
  });

  it('servidor/MCP só acham leitura por id', () => {
    expect(readOnlySuggestionById('df')?.command).toBe('df -h');
    expect(readOnlySuggestionById('wta-log-info')).toBeUndefined();
    expect(readOnlySuggestionById('nao-existe')).toBeUndefined();
  });

  it('WSH tem sugestões de leitura e a de configuração do banco sai mascarada', () => {
    const wsh = suggestionsFor({ isOracle: false, isWta: false, isWsh: true });
    expect(wsh.filter((x) => x.kind === 'wsh').length).toBeGreaterThanOrEqual(4);
    expect(wsh.filter((x) => x.kind === 'wsh').every((x) => x.risk === 'read')).toBe(true);
    expect(CONTAINER_COMMAND_SUGGESTIONS.find((x) => x.id === 'wsh-db-config')?.maskOutput).toBe(true);
  });

  it('comandos do Oracle rodam como oracle, com su só quando o container entra como root', () => {
    const ora = CONTAINER_COMMAND_SUGGESTIONS.filter((x) => x.kind === 'oracle');
    expect(ora.length).toBeGreaterThan(0);
    for (const x of ora) {
      expect(x.command).toContain('su -p oracle -c');
      expect(x.command).toContain('[ "$(id -un)" = oracle ]');
      expect(x.command).toContain('ora "$ORACLE_HOME/bin/');
    }
  });
});
