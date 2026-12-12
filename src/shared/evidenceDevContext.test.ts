import { describe, expect, it } from 'vitest';
import { formatCapturedSql, formatDevEnvironment, sanitizeChecklist, sliceKarafLog, sqlInWindow, stepWindow } from './evidenceDevContext';
import type { EvidenceSession } from './evidenceTypes';

const local = (s: string) => new Date(s); // sem fuso: hora local, igual ao log do Karaf

describe('formatDevEnvironment', () => {
  it('uma informação por linha', () => {
    expect(
      formatDevEnvironment({
        project: { name: 'winthor-api', branch: 'feature/DDWMISSI-6147', commit: { hash: 'a1b2c3d', subject: 'Ajusta cálculo', date: '2026-12-10' }, uncommitted: 2 },
        databases: ['Homolog (oracle · WTH)'],
        karafOnline: true
      })
    ).toBe(
      'Projeto: winthor-api · branch feature/DDWMISSI-6147\nÚltimo commit: a1b2c3d Ajusta cálculo (2026-12-10)\nAlterações não commitadas: 2 arquivos\nBanco: Homolog (oracle · WTH)\nKaraf: no ar'
    );
  });

  it('sem projeto mostra só o que tem', () => {
    expect(formatDevEnvironment({ karafOnline: false })).toBe('Karaf: fora do ar');
  });
});

describe('stepWindow', () => {
  const session = {
    steps: [
      { id: 'a', createdAt: '2026-12-11T10:00:00' },
      { id: 'b', createdAt: '2026-12-11T10:04:00' }
    ]
  } as unknown as EvidenceSession;
  const now = local('2026-12-11T10:06:00');

  it('vai do passo anterior até agora', () => {
    expect(stepWindow(session, session.steps[1], now)).toEqual({ since: local('2026-12-11T10:00:00'), until: now });
  });

  it('primeiro passo: 5 minutos antes dele', () => {
    expect(stepWindow(session, session.steps[0], now).since).toEqual(local('2026-12-11T09:55:00'));
  });
});

describe('sliceKarafLog', () => {
  const log = [
    '2026-12-11T09:59:00,001 | INFO  | antes',
    '2026-12-11T10:01:00,123 | ERROR | falhou ao gravar',
    'java.lang.IllegalStateException: x',
    '\tat com.totvs.Foo.bar(Foo.java:10)',
    '2026-12-11 10:02:00,456 | INFO  | depois',
    '2026-12-11T10:09:00,000 | INFO  | fora'
  ].join('\n');

  it('pega só a janela e mantém o stack trace junto da linha', () => {
    const r = sliceKarafLog(log, local('2026-12-11T10:00:00'), local('2026-12-11T10:05:00'));
    expect(r.matched).toBe(true);
    expect(r.text).toBe(['2026-12-11T10:01:00,123 | ERROR | falhou ao gravar', 'java.lang.IllegalStateException: x', '\tat com.totvs.Foo.bar(Foo.java:10)', '2026-12-11 10:02:00,456 | INFO  | depois'].join('\n'));
  });

  it('log sem hora: devolve o fim', () => {
    const r = sliceKarafLog('a\nb\nc', local('2026-12-11T10:00:00'), local('2026-12-11T10:05:00'));
    expect(r).toEqual({ text: 'a\nb\nc', lines: 3, matched: false });
  });
});

describe('SQL capturado', () => {
  const stmts = [
    { sqlId: 'x2', sqlText: 'select 2 from dual', lastActiveTime: '2026-12-11 10:03:00', executions: 1 },
    { sqlId: 'x1', sqlText: 'update pcpedc set x = :1', interpolatedSql: "update pcpedc set x = 'A'", lastActiveTime: '2026-12-11T10:01:00', executions: 3, module: 'pcmov' },
    { sqlId: 'x0', sqlText: 'select 0 from dual', lastActiveTime: '2026-12-11 09:00:00', executions: 1 },
    { sqlId: 'xn', sqlText: 'select n from dual', lastActiveTime: null, executions: null }
  ];

  it('filtra pela janela, do mais antigo ao mais recente, com binds', () => {
    const hits = sqlInWindow(stmts, local('2026-12-11T10:00:00'), local('2026-12-11T10:05:00'));
    expect(hits.map((h) => h.sqlId)).toEqual(['x1', 'x2']);
    expect(formatCapturedSql(hits)).toBe("-- x1 · 3 exec. · pcmov\nupdate pcpedc set x = 'A';\n\n-- x2 · 1 exec.\nselect 2 from dual;");
  });
});

describe('sanitizeChecklist', () => {
  it('descarta itens sem rótulo e gera id quando falta', () => {
    const out = sanitizeChecklist([{ id: 'ok-1', label: ' Testei ', done: true }, { label: '' }, { label: 'Sem id' }, 'lixo'], () => 'novo');
    expect(out).toEqual([
      { id: 'ok-1', label: 'Testei', done: true },
      { id: 'novo', label: 'Sem id', done: false }
    ]);
  });
});
