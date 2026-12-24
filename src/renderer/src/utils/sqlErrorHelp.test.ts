import { describe, expect, it } from 'vitest';
import type { TableDetails } from '../../../shared/types';
import { buildSqlErrorHelp, tableToInspect } from './sqlErrorHelp';

const INSERT = `INSERT INTO PCPARAMFILIAL ("NOME", "CODFILIAL", "VALOR") VALUES ('ACEITAVENDAPARAMETROEXEMPLO', '1', 'S');`;
const FK_ERROR = 'ORA-02291: integrity constraint (LOCAL.PCPARAMFILIAL_FK1) violated - parent key not found';

const details = (over: Partial<TableDetails> = {}): TableDetails => ({
  success: true,
  name: 'PCPARAMFILIAL',
  owner: 'LOCAL',
  objectType: 'TABLE',
  columns: [],
  constraints: [
    { name: 'PCPARAMFILIAL_PK', kind: 'PRIMARY KEY', columns: ['NOME', 'CODFILIAL'] },
    { name: 'PCPARAMFILIAL_FK1', kind: 'FOREIGN KEY', columns: ['NOME'], refTable: 'LOCAL.PCMETAPARAMFILIAL', refColumns: ['NOME'] },
    { name: 'CK_VALOR', kind: 'CHECK', columns: ['VALOR'], condition: "VALOR IN ('S','N')" }
  ],
  indexes: [{ name: 'IX_UNICO', unique: true, columns: ['CODFILIAL'] }],
  triggers: [],
  ...over
});

describe('chave estrangeira (ORA-02291)', () => {
  it('com o catálogo, diz a tabela pai, o valor e oferece o cadastro lá', () => {
    const help = buildSqlErrorHelp({ error: FK_ERROR, sql: INSERT, dialect: 'oracle', details: details() });
    expect(help?.code).toBe('ORA-02291');
    expect(help?.title).toBe('"ACEITAVENDAPARAMETROEXEMPLO" não está cadastrado em PCMETAPARAMFILIAL');
    expect(help?.snippets.map((s) => s.code)).toEqual([
      "SELECT * FROM PCMETAPARAMFILIAL\n WHERE NOME = 'ACEITAVENDAPARAMETROEXEMPLO'",
      "SELECT * FROM PCMETAPARAMFILIAL\n WHERE NOME LIKE 'ACEITAVEND%'"
    ]);
    expect(help?.insertInto).toEqual({ table: 'PCMETAPARAMFILIAL', values: { NOME: 'ACEITAVENDAPARAMETROEXEMPLO' } });
  });

  it('sem o catálogo, dá a consulta que descobre a tabela pai', () => {
    const help = buildSqlErrorHelp({ error: FK_ERROR, sql: INSERT, dialect: 'oracle' });
    expect(help?.snippets[0].code).toContain("f.CONSTRAINT_NAME = 'PCPARAMFILIAL_FK1'");
    expect(help?.insertInto).toBeUndefined();
  });

  it('servidor em português', () => {
    const error = 'ORA-02291: restrição de integridade (LOCAL.PCPARAMFILIAL_FK1) violada - chave mãe não localizada';
    expect(buildSqlErrorHelp({ error, sql: INSERT, dialect: 'oracle', details: details() })?.insertInto?.table).toBe('PCMETAPARAMFILIAL');
  });

  it('MySQL já cita a tabela pai na mensagem', () => {
    const error =
      'Cannot add or update a child row: a foreign key constraint fails (`loja`.`pedido`, CONSTRAINT `fk_cli` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`))';
    const help = buildSqlErrorHelp({ error, sql: 'INSERT INTO pedido (id, cliente_id) VALUES (1, 99)', dialect: 'mysql' });
    expect(help?.title).toBe('"99" não está cadastrado em cliente');
    expect(help?.snippets[0].code).toBe('SELECT * FROM cliente\n WHERE id = 99');
  });

  it('só consulta o catálogo quando ele muda a resposta', () => {
    expect(tableToInspect(FK_ERROR, INSERT.toLowerCase(), 'oracle')).toBe('PCPARAMFILIAL');
    expect(tableToInspect('ORA-00942: table or view does not exist', 'SELECT * FROM X', 'oracle')).toBeNull();
    expect(tableToInspect('qualquer coisa', INSERT, 'oracle')).toBeNull();
  });
});

describe('outros erros', () => {
  it('registro repetido: mostra a chave e a consulta do que já existe', () => {
    const help = buildSqlErrorHelp({ error: 'ORA-00001: unique constraint (LOCAL.PCPARAMFILIAL_PK) violated', sql: INSERT, dialect: 'oracle', details: details() });
    expect(help?.title).toBe('Já existe um registro com o mesmo NOME + CODFILIAL');
    expect(help?.snippets[0].code).toBe("SELECT * FROM PCPARAMFILIAL\n WHERE NOME = 'ACEITAVENDAPARAMETROEXEMPLO'\n   AND CODFILIAL = '1'");
  });

  it('unicidade só por índice, sem constraint', () => {
    const help = buildSqlErrorHelp({ error: 'ORA-00001: unique constraint (LOCAL.IX_UNICO) violated', sql: INSERT, dialect: 'oracle', details: details() });
    expect(help?.title).toContain('CODFILIAL');
  });

  it('regra CHECK mostra a condição', () => {
    const help = buildSqlErrorHelp({ error: 'ORA-02290: check constraint (LOCAL.CK_VALOR) violated', sql: INSERT, dialect: 'oracle', details: details() });
    expect(help?.steps[0]).toContain("VALOR IN ('S','N')");
  });

  it.each([
    ['ORA-01400: cannot insert NULL into ("LOCAL"."PCMETAPARAMFILIAL"."TITULO")', 'TITULO é obrigatória'],
    ['null value in column "nome" of relation "cliente" violates not-null constraint', 'nome é obrigatória'],
    ["Field 'nome' doesn't have a default value", 'nome é obrigatória'],
    ['ORA-12899: value too large for column "LOCAL"."T"."NOME" (actual: 35, maximum: 34)', 'maior do que cabe em NOME'],
    ['ORA-00904: "VALORX": invalid identifier', 'VALORX não existe'],
    ['relation "clientes" does not exist', 'clientes não foi encontrada'],
    ['ORA-01861: literal does not match format string', 'data não está no formato'],
    ['ORA-00933: SQL command not properly ended', 'erro de escrita'],
    ['ORA-20001: Pedido bloqueado', 'regra própria']
  ])('%s', (error, expected) => {
    expect(buildSqlErrorHelp({ error, sql: 'SELECT 1 FROM T', dialect: 'oracle' })?.title).toContain(expected);
  });

  it('tamanho: cita o limite e o que foi enviado', () => {
    const help = buildSqlErrorHelp({ error: 'ORA-12899: valor muito grande para a coluna "L"."T"."N" (real: 35, máximo: 34)', sql: '', dialect: 'oracle' });
    expect(help?.steps[0]).toBe('A coluna aceita até 34 caracteres e o valor tem 35.');
  });

  it('erro desconhecido não inventa ajuda', () => {
    expect(buildSqlErrorHelp({ error: 'ORA-99999: algo novo', sql: INSERT, dialect: 'oracle' })).toBeNull();
  });
});
