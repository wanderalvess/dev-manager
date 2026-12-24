import { describe, expect, it } from 'vitest';
import { buildFkLookupSql, fkLookupColumns } from './fkLookup';

const col = (name: string, type: string) => ({ name, type });

describe('busca na tabela pai', () => {
  it('mostra a chave e as primeiras colunas que descrevem o registro', () => {
    const columns = [col('ID', 'NUMBER(4)'), col('NOME', 'VARCHAR2(34)'), col('PORFILIAL', 'CHAR(1)'), col('TITULO', 'VARCHAR2(300)'), col('OBS', 'CLOB'), col('ASSUNTOS', 'VARCHAR2(50)')];
    expect(fkLookupColumns('ID', columns)).toEqual(['ID', 'NOME', 'TITULO']);
    expect(fkLookupColumns('NOME', columns)).toEqual(['NOME', 'TITULO', 'ASSUNTOS']);
  });

  it('procura em todas as colunas mostradas, com o limite do banco', () => {
    expect(buildFkLookupSql('PAI', ['ID', 'NOME'], " d'av ", 'oracle')).toBe(
      "SELECT ID, NOME FROM PAI WHERE (UPPER(ID) LIKE UPPER('%d''av%') OR UPPER(NOME) LIKE UPPER('%d''av%')) AND ROWNUM <= 50"
    );
    expect(buildFkLookupSql('public.pai', ['id'], 'x', 'postgres')).toBe("SELECT id FROM public.pai WHERE CAST(id AS TEXT) ILIKE '%x%' ORDER BY id LIMIT 50");
  });

  it('sem termo traz os primeiros', () => {
    expect(buildFkLookupSql('PAI', ['ID'], '', 'oracle')).toBe('SELECT ID FROM PAI WHERE ROWNUM <= 50');
    expect(buildFkLookupSql('pai', ['id'], '', 'mysql')).toBe('SELECT id FROM pai ORDER BY id LIMIT 50');
  });
});
