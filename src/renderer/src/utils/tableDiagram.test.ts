import { describe, expect, it } from 'vitest';
import type { DbForeignKey, TableColumnInfo } from '../../../shared/types';
import { isReadOnlySql } from '../../../shared/sqlSplitUtils';
import { indexRelations } from './tableRelations';
import { diagramBounds, diagramEdges, edgePath, initialTables, layoutDiagram, neighborsOf, searchableKey } from './tableDiagram';
import { diagramJoinSql, diagramMermaid } from './tableDiagramText';

const fk = (table: string, columns: string, refTable: string, refColumns = columns): DbForeignKey => ({
  name: `${table}_${refTable}`, table, columns: columns.split(','), refTable, refColumns: refColumns.split(',')
});
const cols = (names: string, pk = ''): TableColumnInfo[] => names.split(',').map((name) => ({ name, type: 'NUMBER(10,2)', isPrimaryKey: name === pk }));

const index = indexRelations({
  success: true,
  schema: 'LOCAL',
  keys: [{ table: 'PCPEDC', column: 'NUMPED' }, { table: 'PCCLIENT', column: 'CODCLI' }, { table: 'PCCLIENTFV', column: 'CODCLI' }, { table: 'PCVAZIA', column: 'CODVAZIA' }],
  foreignKeys: [
    fk('PCCLIENT', 'CODPRACA', 'PCPRACA'), fk('PCLIBERADO', 'CODCLI', 'PCCLIENT'), fk('PCITEM', 'NUMPED,SEQ', 'PCPEDSEQ', 'PEDIDO,SEQ'),
    fk('PCCLIENT', 'CODCLIPRINC', 'PCCLIENT', 'CODCLI')
  ],
  rowEstimates: { PCPEDC: 1000, PCPEDI: 9000, PCNFSAID: 500, PCCLIENT: 50, PCCLIENTFV: 5, PCPRACA: 10, PCLIBERADO: 3, PCITEM: 1, PCPEDSEQ: 1, PCVAZIA: 0 }
});
const columns = {
  PCPEDC: cols('NUMPED,CODCLI,CODVAZIA,OBS', 'NUMPED'), PCPEDI: cols('NUMPED,CODPROD'),
  PCCLIENT: cols('CODCLI,CODPRACA,CODCLIPRINC', 'CODCLI'), PCNFSAID: cols('NUMPED,CODCLI')
};
const names = (table: keyof typeof columns) => columns[table].map((c) => c.name);

describe('vizinhas', () => {
  it('pela chave do banco e pelo nome, a declarada primeiro', () => {
    const n = neighborsOf(index, 'PCCLIENT', names('PCCLIENT'), ['PCPEDC', 'PCNFSAID', 'PCCLIENTFV', 'PCLIBERADO', 'VW_CLIENTE']);
    expect(n.parents.map((l) => l.table)).toEqual(['PCPRACA']);
    // PCCLIENTFV tem a mesma chave, então não é filha; a view não é tabela; PCLIBERADO não aparece duas vezes
    expect(n.children.map((l) => [l.table, l.origin])).toEqual([['PCLIBERADO', 'declared'], ['PCPEDC', 'guessed'], ['PCNFSAID', 'guessed']]);
  });

  it('chave do banco vale mesmo sem as colunas lidas', () => {
    expect(neighborsOf(index, 'PCITEM', [], []).parents.map((l) => l.table)).toEqual(['PCPEDSEQ']);
  });

  it('só procura filhas pelo nome quando a chave é mesmo dela', () => {
    expect(searchableKey(index, 'PCCLIENT')).toBe('CODCLI');
    expect(searchableKey(index, 'PCCLIENTFV')).toBeNull();
    expect(searchableKey(index, 'PCPEDI')).toBeNull();
  });

  it('a primeira tela deixa as vazias de fora e não repete tabela', () => {
    const n = neighborsOf(index, 'PCPEDC', names('PCPEDC'), ['PCPEDI', 'PCNFSAID']);
    expect(n.parents.map((l) => l.table)).toContain('PCVAZIA');
    expect(initialTables('PCPEDC', n)).toEqual([
      { table: 'PCPEDC', level: 0 }, { table: 'PCCLIENT', level: 1 }, { table: 'PCPEDI', level: -1 }, { table: 'PCNFSAID', level: -1 }
    ]);
    expect(initialTables('PCCLIENT', neighborsOf(index, 'PCCLIENT', names('PCCLIENT'), [])).filter((p) => p.table === 'PCCLIENT')).toHaveLength(1);
  });
});

describe('desenho', () => {
  const tables = ['PCPEDC', 'PCCLIENT', 'PCPEDI', 'PCNFSAID'];
  const edges = diagramEdges(index, tables, columns);
  const placed = [{ table: 'PCPEDC', level: 0 }, { table: 'PCCLIENT', level: 1 }, { table: 'PCPEDI', level: -1 }, { table: 'PCNFSAID', level: -1 }];

  it('liga todas as que estão na tela, inclusive a ela mesma', () => {
    expect(edges.map((e) => `${e.id} ${e.origin}`).sort()).toEqual([
      'PCCLIENT>PCCLIENT:CODCLIPRINC declared', 'PCNFSAID>PCCLIENT:CODCLI guessed', 'PCNFSAID>PCPEDC:NUMPED guessed',
      'PCPEDC>PCCLIENT:CODCLI guessed', 'PCPEDI>PCPEDC:NUMPED guessed'
    ]);
  });

  it('chave do banco aparece antes de as colunas chegarem', () => {
    expect(diagramEdges(index, ['PCCLIENT', 'PCPRACA'], {}).map((e) => e.id)).toContain('PCCLIENT>PCPRACA:CODPRACA');
  });

  it('mostra a chave e as colunas ligadas, sem sobrepor tabelas', () => {
    const boxes = layoutDiagram(placed, columns, edges, false, {});
    expect(boxes.get('PCPEDC')).toMatchObject({ x: 0, hidden: 2 });
    expect(boxes.get('PCPEDC')!.rows.map((c) => c.name)).toEqual(['NUMPED', 'CODCLI']);
    const [a, b] = [boxes.get('PCPEDI')!, boxes.get('PCNFSAID')!];
    expect(a.x).toBe(b.x);
    expect(b.y).toBeGreaterThan(a.y + a.height);
    expect(layoutDiagram(placed, columns, edges, true, {}).get('PCPEDC')).toMatchObject({ hidden: 0 });
  });

  it('arrastar soma ao lugar calculado, e a moldura acompanha', () => {
    const still = layoutDiagram(placed, columns, edges, false, {});
    const moved = layoutDiagram(placed, columns, edges, false, { PCCLIENT: { dx: 100, dy: -20 } });
    expect(moved.get('PCCLIENT')!.x - still.get('PCCLIENT')!.x).toBe(100);
    expect(diagramBounds(moved.values()).width - diagramBounds(still.values()).width).toBe(100);
  });

  it('a linha sai do lado que olha para a outra tabela', () => {
    const boxes = layoutDiagram(placed, columns, edges, false, {});
    const edge = edges.find((e) => e.id.startsWith('PCPEDC>'))!;
    const [child, parent] = [boxes.get('PCPEDC')!, boxes.get('PCCLIENT')!];
    expect(edgePath(edge, child, parent).line).toMatch(new RegExp(`^M${child.x + 230},.* ${parent.x},[\\d.-]+$`));
    expect(edgePath(edge, parent, child).line).toMatch(new RegExp(`^M${parent.x},`));
  });
});

describe('texto do diagrama', () => {
  const tables = ['PCPEDC', 'PCCLIENT', 'PCNFSAID', 'PCSOLTA'];
  const edges = diagramEdges(index, tables, columns);

  it('JOIN a partir da inicial, avisando o que não entrou', () => {
    const sql = diagramJoinSql('PCPEDC', tables, edges, 'oracle');
    expect(sql).toContain('  FROM PCPEDC T1\n  LEFT JOIN PCCLIENT T2 ON T2.CODCLI = T1.CODCLI\n  LEFT JOIN PCNFSAID T3 ON T3.');
    expect(sql).toContain('-- Sem ligação com PCPEDC: PCSOLTA');
    expect(sql).toContain('-- Ligação que ficou de fora: PCCLIENT.CODCLIPRINC -> PCCLIENT');
    expect(sql).toContain('deduzidas pelo nome');
    expect(isReadOnlySql(sql)).toBe(true);
  });

  it('chave composta junta por todas as colunas, com aspas onde o banco exige', () => {
    const composed = diagramEdges(index, ['PCITEM', 'PCPEDSEQ'], {});
    expect(diagramJoinSql('PCPEDSEQ', ['PCITEM', 'PCPEDSEQ'], composed, 'oracle')).toContain('LEFT JOIN PCITEM T2 ON T2.NUMPED = T1.PEDIDO AND T2.SEQ = T1.SEQ');
    const pg = [{ id: 'x', child: 'public.Pedido', parent: 'public.cliente', pairs: [{ child: 'Cliente', parent: 'id' }], origin: 'declared' as const }];
    expect(diagramJoinSql('public.cliente', ['public.Pedido'], pg, 'postgres')).toContain('LEFT JOIN public."Pedido" T2 ON T2."Cliente" = T1.id');
  });

  it('Mermaid com nomes fora do comum', () => {
    const text = diagramMermaid(['public.a$b', 'PCPEDC'], { PCPEDC: cols('NUMPED,1ª COMPRA', 'NUMPED') }, [
      { id: 'x', child: 'PCPEDC', parent: 'public.a$b', pairs: [{ child: 'COD$X', parent: 'ID' }], origin: 'guessed' }
    ]);
    expect(text).toContain('NUMBER NUMPED PK');
    expect(text).toContain('"public.a$b" ||..o{ "PCPEDC" : "COD$X"');
  });
});
