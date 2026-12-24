import { describe, expect, it } from 'vitest';
import type { DbForeignKey, DbSchemaRelations } from '../../../shared/types';
import { canFollow, indexRelations, isKeyColumn, linkSql, parentLinks, resolveTable, usageLinks } from './tableRelations';

const fk = (table: string, columns: string, refTable: string, refColumns = columns): DbForeignKey => ({
  name: `${table}_${refTable}`, table, columns: columns.split(','), refTable, refColumns: refColumns.split(',')
});
const make = (over: Partial<DbSchemaRelations>) => indexRelations({ success: true, schema: 'LOCAL', keys: [], foreignKeys: [], rowEstimates: {}, ...over });

// Recorte de um WinThor real: PCPEDC, PCPEDI e PCMOV sem nenhuma chave estrangeira declarada
const winthor = make({
  keys: [
    ...['PCCLIENT', 'PCPHILIPMORRIS', 'PCAUTLICENCA', 'PCSUPPLICLIENTE'].map((table) => ({ table, column: 'CODCLI' })),
    ...['PCPRODUTNESTLE', 'PCPRODUT'].map((table) => ({ table, column: 'CODPROD' })),
    ...['PCBENEFICPAC', 'PCPEDC', 'PCVENDACONSUM'].map((table) => ({ table, column: 'NUMPED' })),
    { table: 'PCSPEDREINF', column: 'CODFILIAL' },
    { table: 'PCFILIAL', column: 'CODIGO' },
    { table: 'PCMETAPARAMFILIAL', column: 'NOME' },
    ...Array.from({ length: 30 }, (_, i) => ({ table: `T${i}`, column: 'ID' }))
  ],
  foreignKeys: [
    fk('A1', 'CODCLI', 'PCCLIENT'), fk('A2', 'CODCLI', 'PCCLIENT'), fk('A3', 'CODCLI', 'PCAUTLICENCA'),
    fk('B1', 'CODPROD', 'PCPRODUT'), fk('B2', 'CODPROD', 'PCPRODUT'),
    fk('C1', 'NUMPED', 'PCBENEFICPAC'), fk('C2', 'NUMPED,CODPROD', 'PCBENEFICMPI'),
    fk('D1', 'CODFILIAL', 'PCFILIAL', 'CODIGO'), fk('D2', 'CODFILIAL', 'PCFILIAL', 'CODIGO'),
    fk('PCPARAMFILIAL', 'NOME', 'PCMETAPARAMFILIAL')
  ],
  rowEstimates: {
    PCCLIENT: 59, PCPHILIPMORRIS: 16, PCAUTLICENCA: 1, PCSUPPLICLIENTE: 0, PCPRODUTNESTLE: 2141, PCPRODUT: 125, PCBENEFICPAC: 0, PCPEDC: 1877,
    PCVENDACONSUM: 601, PCSPEDREINF: 3, PCFILIAL: 9, PCMETAPARAMFILIAL: 900, PCPARAMFILIAL: 5000, PCPEDI: 4000, PCMOV: 43987, PCLOG: null
  }
});
const first = (table: string | null, column: string) => parentLinks(winthor, table, column)[0];

describe('parentLinks', () => {
  it.each([
    ['PCPEDC', 'CODCLI', 'PCCLIENT', 'CODCLI'],
    ['PCPEDI', 'CODPROD', 'PCPRODUT', 'CODPROD'],
    ['PCPEDI', 'NUMPED', 'PCPEDC', 'NUMPED'],
    ['PCPEDC', 'CODFILIAL', 'PCFILIAL', 'CODIGO']
  ])('sem chave declarada, %s.%s leva a %s.%s', (table, column, target, targetColumn) => {
    expect(first(table, column)).toMatchObject({ table: target, match: [{ column: targetColumn, from: column }], origin: 'guessed' });
  });

  it('a chave declarada vem antes e não se repete como dedução', () => {
    expect(parentLinks(winthor, 'PCPARAMFILIAL', 'NOME')).toEqual([
      { table: 'PCMETAPARAMFILIAL', match: [{ column: 'NOME', from: 'NOME' }], origin: 'declared', rows: 900 }
    ]);
  });

  it('chave composta declarada leva todas as colunas', () => {
    expect(parentLinks(winthor, 'C2', 'CODPROD')[0]).toMatchObject({
      table: 'PCBENEFICMPI', origin: 'declared', match: [{ column: 'NUMPED', from: 'NUMPED' }, { column: 'CODPROD', from: 'CODPROD' }]
    });
  });

  it('tabela vazia só aparece quando não há outra', () => {
    expect(parentLinks(winthor, 'PCPEDC', 'CODCLI').map((l) => l.table)).toEqual(['PCCLIENT', 'PCAUTLICENCA', 'PCPHILIPMORRIS']);
    const onlyEmpty = make({ keys: [{ table: 'PCROTA', column: 'CODROTA' }], rowEstimates: { PCROTA: 0, PCMOV: 9 } });
    expect(parentLinks(onlyEmpty, 'PCMOV', 'CODROTA').map((l) => l.table)).toEqual(['PCROTA']);
  });

  it('a chave da própria tabela não aponta para outra', () => {
    expect(parentLinks(winthor, 'PCCLIENT', 'CODCLI')).toEqual([]);
  });

  it('nome genérico (ID em 30 tabelas) e coluna comum não viram ligação', () => {
    expect(parentLinks(winthor, 'PCMOV', 'ID')).toEqual([]);
    expect(parentLinks(winthor, 'PCMOV', 'OBS')).toEqual([]);
  });

  it('funciona em resultado de JOIN, sem saber a tabela', () => {
    expect(first(null, 'CODCLI')?.table).toBe('PCCLIENT');
  });
});

describe('usageLinks', () => {
  it('chaves declaradas primeiro, depois as de mesmo nome, da maior para a menor; view e a própria tabela ficam de fora', () => {
    const links = usageLinks(winthor, 'PCMETAPARAMFILIAL', 'NOME', ['PCMETAPARAMFILIAL', 'PCPARAMFILIAL', 'VW_PARAM', 'PCLOG', 'PCMOV']);
    expect(links.map((l) => [l.table, l.origin])).toEqual([['PCPARAMFILIAL', 'declared'], ['PCMOV', 'guessed'], ['PCLOG', 'guessed']]);
  });

  it('PCFILIAL.CODIGO acha quem usa CODFILIAL pela chave declarada', () => {
    const link = usageLinks(winthor, 'PCFILIAL', 'CODIGO', [])[0];
    expect(link).toMatchObject({ table: 'D1', match: [{ column: 'CODFILIAL', from: 'CODIGO' }] });
  });

  it('só oferece em coluna que é chave de alguma tabela', () => {
    expect(isKeyColumn(winthor, 'PCPEDC', 'CODCLI')).toBe(true);
    expect(isKeyColumn(winthor, 'PCPEDC', 'OBS')).toBe(false);
  });
});

describe('resolveTable', () => {
  it('tira o dono no Oracle e completa o schema no PostgreSQL', () => {
    expect(resolveTable(winthor, 'LOCAL.PCPEDC')).toBe('PCPEDC');
    expect(resolveTable(winthor, 'OUTRO.PCPEDC')).toBe('OUTRO.PCPEDC');
    const pg = make({ schema: undefined, rowEstimates: { 'public.cliente': 1, 'vendas.pedido': 1, 'a.dup': 1, 'b.dup': 1 } });
    expect(['cliente', 'pedido', 'dup'].map((t) => resolveTable(pg, t))).toEqual(['public.cliente', 'vendas.pedido', 'dup']);
  });
});

describe('linkSql', () => {
  const ctx = { dialect: 'oracle' as const, convertIsoDates: true };

  it('usa o valor da linha com o tipo da coluna de origem', () => {
    const link = first('PCPEDC', 'CODFILIAL');
    expect(linkSql(link, { CODFILIAL: '1' }, { CODFILIAL: 'VARCHAR2(2)' }, ctx)).toBe("SELECT * FROM PCFILIAL\n WHERE CODIGO = '1'");
    expect(linkSql(first('PCPEDC', 'CODCLI'), { CODCLI: '7' }, { CODCLI: 'NUMBER(6)' }, ctx)).toBe('SELECT * FROM PCCLIENT\n WHERE CODCLI = 7');
  });

  it('não segue valor vazio nem chave composta incompleta', () => {
    const composite = parentLinks(winthor, 'C2', 'CODPROD')[0];
    expect(canFollow(composite, { NUMPED: 1, CODPROD: 2 })).toBe(true);
    expect(canFollow(composite, { NUMPED: null, CODPROD: 2 })).toBe(false);
    expect(canFollow(composite, { CODPROD: 2 })).toBe(false);
    expect(canFollow(first('PCPEDC', 'CODCLI'), { CODCLI: 0 })).toBe(true);
  });
});
