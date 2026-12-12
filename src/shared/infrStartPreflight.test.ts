import { describe, expect, it } from 'vitest';
import { evaluateStartPreflight, startPreflightScript } from './infrStartPreflight';

const OUT = (vars: string, resolve = 'ok', listener = 'skip') => `@@env\n${vars}\n@@resolve\n${resolve}\n@@listener\n${listener}\n@@fim\n`;
const ALL = 'DB_USER definida\nDB_PASSWORD definida\nDB_HOST definida\nVALUE DB_HOST oracle-39\nVALUE DB_SERVICE XE';

describe('pré-checagem do WTA que vai ligar', () => {
  it('tudo definido: um ponto ok, sem bloqueio nem aviso', () => {
    const items = evaluateStartPreflight(OUT(ALL, 'ok', 'ok'));
    expect(items.map((i) => i.status)).toEqual(['ok']);
  });

  it('DB_USER e DB_PASSWORD vazios bloqueiam, com o nome e sem valor', () => {
    const items = evaluateStartPreflight(OUT('DB_USER vazia\nDB_PASSWORD vazia\nDB_HOST definida\nVALUE DB_HOST oracle-39'));
    expect(items[0]).toMatchObject({ id: 'variaveis', status: 'block' });
    expect(items[0].detail).toContain('DB_USER, DB_PASSWORD');
  });

  it('variável que nem existe no container também bloqueia', () => {
    const items = evaluateStartPreflight(OUT('DB_HOST definida\nVALUE DB_HOST oracle-39'));
    expect(items[0]).toMatchObject({ status: 'block' });
    expect(items[0].detail).toContain('DB_USER');
  });

  it('host que não resolve e serviço fora do listener são avisos', () => {
    const items = evaluateStartPreflight(OUT(ALL, 'fail', 'missing'));
    expect(items.filter((i) => i.status === 'warn').map((i) => i.id)).toEqual(['host', 'servico']);
    expect(items.some((i) => i.status === 'block')).toBe(false);
  });

  it('leitura sem nenhuma variável (container ausente, docker mudo): não conclui nada', () => {
    expect(evaluateStartPreflight('')).toEqual([]);
    expect(evaluateStartPreflight(OUT(''))).toEqual([]);
  });

  it('o que não dá para verificar (skip) não vira aviso', () => {
    expect(evaluateStartPreflight(OUT(ALL, 'skip', 'skip')).map((i) => i.status)).toEqual(['ok']);
  });

  it('valor estranho vindo do container não vira texto na mensagem', () => {
    const items = evaluateStartPreflight(OUT('DB_USER definida\nDB_PASSWORD definida\nDB_HOST definida\nVALUE DB_HOST a;rm', 'fail'));
    expect(items.some((i) => i.id === 'host')).toBe(false);
  });

  it('o roteiro nunca imprime valor de variável secreta e recusa nome inseguro', () => {
    const script = startPreflightScript('wta-39', 'oracle-39');
    expect(script).toContain('docker inspect');
    expect(script).toContain('wta-39');
    expect(script).toContain('docker exec oracle-39 getent ahosts');
    expect(script).not.toMatch(/DB_PASSWORD|DB_USER/);
    expect(startPreflightScript('wta-39;rm', 'oracle-39')).toBe('echo invalid-name');
  });
});
