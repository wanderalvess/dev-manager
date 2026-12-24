import { describe, expect, it } from 'vitest';
import { columnFamily, isoToLocalText, parseDateText, toSqlLiteral, type LiteralContext } from './sqlLiteral';

const oracle: LiteralContext = { dialect: 'oracle', convertIsoDates: true };
const postgres: LiteralContext = { dialect: 'postgres', convertIsoDates: true };
const mysql: LiteralContext = { dialect: 'mysql', convertIsoDates: true };

/** ISO UTC de uma hora LOCAL, como o driver entrega: o teste vale em qualquer fuso. */
const isoOf = (...args: [number, number, number, number?, number?, number?, number?]) =>
  new Date(args[0], args[1] - 1, args[2], args[3] ?? 0, args[4] ?? 0, args[5] ?? 0, args[6] ?? 0).toISOString();

describe('columnFamily', () => {
  it.each([
    ['NUMBER(10,2)', 'number'],
    ['int(11)', 'number'],
    ['double precision', 'number'],
    ['DATE', 'date'],
    ['datetime', 'timestamp'],
    ['TIMESTAMP(6)', 'timestamp'],
    ['timestamp with time zone', 'timestamptz'],
    ['BLOB', 'binary'],
    ['text[]', 'array'],
    ['VARCHAR2(34)', 'text'],
    // "int" dentro do nome não é número
    ['interval', 'text'],
    ['point', 'text'],
    [undefined, 'text']
  ])('%s → %s', (type, family) => {
    expect(columnFamily(type)).toBe(family);
  });
});

describe('toSqlLiteral', () => {
  it('código com zero à esquerda numa coluna de texto continua texto', () => {
    expect(toSqlLiteral('01', 'VARCHAR2(2)', oracle)).toBe("'01'");
    expect(toSqlLiteral(1, 'VARCHAR2(2)', oracle)).toBe("'1'");
  });

  it('número: solto, com vírgula decimal convertida e sem perder dígitos grandes', () => {
    expect(toSqlLiteral('10', 'NUMBER(4)', oracle)).toBe('10');
    expect(toSqlLiteral('12,5', 'NUMBER(10,2)', oracle)).toBe('12.5');
    expect(toSqlLiteral('12345678901234567890', 'NUMBER(20)', oracle)).toBe('12345678901234567890');
  });

  it('texto que não é número numa coluna numérica vai entre aspas, nunca solto no comando', () => {
    expect(toSqlLiteral('1; DROP TABLE X', 'NUMBER', oracle)).toBe("'1; DROP TABLE X'");
  });

  it('aspas são dobradas, e o MySQL também escapa a barra invertida', () => {
    expect(toSqlLiteral("D'AVILA", 'VARCHAR2(40)', oracle)).toBe("'D''AVILA'");
    expect(toSqlLiteral("C:\\x'", 'varchar(20)', mysql)).toBe("'C:\\\\x'''");
  });

  it('nulo e booleano por banco', () => {
    expect(toSqlLiteral(null, 'NUMBER', oracle)).toBe('NULL');
    expect(toSqlLiteral(true, 'boolean', postgres)).toBe('TRUE');
    expect(toSqlLiteral(true, 'tinyint(1)', mysql)).toBe('1');
  });

  it('data da grade volta à hora local, dentro de TO_DATE no Oracle', () => {
    expect(toSqlLiteral(isoOf(2026, 12, 23), 'DATE', oracle)).toBe("TO_DATE('2026-12-23', 'YYYY-MM-DD')");
    expect(toSqlLiteral(isoOf(2026, 12, 23, 14, 5, 9), 'DATE', oracle)).toBe("TO_DATE('2026-12-23 14:05:09', 'YYYY-MM-DD HH24:MI:SS')");
    expect(toSqlLiteral(isoOf(2026, 12, 23, 14, 5, 9, 120), 'TIMESTAMP(6)', oracle)).toBe(
      "TO_TIMESTAMP('2026-12-23 14:05:09.120', 'YYYY-MM-DD HH24:MI:SS.FF3')"
    );
    expect(toSqlLiteral(isoOf(2026, 12, 23), 'date', postgres)).toBe("'2026-12-23'");
    expect(toSqlLiteral(isoOf(2026, 12, 23, 14, 5), 'datetime', mysql)).toBe("'2026-12-23 14:05:00'");
  });

  it('no modo web não converte: o fuso do servidor é desconhecido e a hora sairia errada', () => {
    const iso = isoOf(2026, 12, 23);
    expect(toSqlLiteral(iso, 'DATE', { dialect: 'oracle', convertIsoDates: false })).toBe(`'${iso}'`);
  });

  it('coluna com fuso mantém o instante', () => {
    expect(toSqlLiteral('2026-12-23T13:00:00.000Z', 'timestamp with time zone', postgres)).toBe("'2026-12-23T13:00:00.000Z'");
    expect(toSqlLiteral('2026-12-23T13:00:00.500Z', 'TIMESTAMP(6) WITH TIME ZONE', oracle)).toBe(
      "TO_TIMESTAMP_TZ('2026-12-23 13:00:00.500 +00:00', 'YYYY-MM-DD HH24:MI:SS.FF3 TZH:TZM')"
    );
  });

  it('data digitada em português', () => {
    expect(toSqlLiteral('31/12/2026 14:30', 'DATE', oracle)).toBe("TO_DATE('2026-12-31 14:30:00', 'YYYY-MM-DD HH24:MI:SS')");
    expect(toSqlLiteral('5/1/2026', 'date', postgres)).toBe("'2026-01-05'");
  });

  it('texto parecido com data numa coluna de texto não vira data', () => {
    expect(toSqlLiteral('2026-12-23T13:00:00.000Z', 'VARCHAR2(40)', oracle)).toBe("'2026-12-23T13:00:00.000Z'");
  });

  it('texto acima de 4000 bytes no Oracle é montado com TO_CLOB, sem perder nada', () => {
    const sql = toSqlLiteral(`${'á'.repeat(2500)}'`, 'CLOB', oracle);
    expect(sql.match(/TO_CLOB\(/g)).toHaveLength(3);
    expect(sql.endsWith("''')")).toBe(true);
  });

  it('JSON e array do PostgreSQL', () => {
    expect(toSqlLiteral({ a: "x'y" }, 'jsonb', postgres)).toBe(`'{"a":"x''y"}'`);
    expect(toSqlLiteral(['a', null], 'text[]', postgres)).toBe(`'{"a",NULL}'`);
  });
});

describe('parseDateText', () => {
  it('recusa dia e hora que não existem', () => {
    expect(parseDateText('31/02/2026')).toBeNull();
    expect(parseDateText('01/01/2026 25:00')).toBeNull();
    expect(parseDateText('SYSDATE')).toBeNull();
  });

  it('ida e volta com o texto local', () => {
    const iso = isoOf(2026, 3, 9, 7, 8, 9);
    expect(isoToLocalText(iso)).toBe('2026-03-09 07:08:09');
    expect(parseDateText(isoToLocalText(iso))).toEqual({ day: '2026-03-09', time: '07:08:09', ms: '' });
  });
});
