import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { DbStructureResult } from '../../../../../shared/databaseStructureTypes';
import type { DatabaseConnectionConfig, TableDetails } from '../../../../../shared/types';
import type { StructurePair } from '../../../hooks/database/useStructureCompare';
import { filterStructureRows, isMissingTableError, structureRows } from '../../../utils/structureView';
import { StructureTableDiff } from './StructureTableDiff';
import { StructureTableList } from './StructureTableList';

const conn = (name: string): DatabaseConnectionConfig => ({ id: name, name, type: 'oracle', host: 'h', port: 1, database: 'd', user: 'u' });
const details = (type: string): TableDetails => ({ success: true, name: 'PCA', objectType: 'TABLE', columns: [{ position: 1, name: 'NOME', type, nullable: true, isPrimaryKey: false }], constraints: [], indexes: [], triggers: [] });
const show = (pair?: StructurePair) => renderToStaticMarkup(<StructureTableDiff table="PCA" pair={pair} source={conn('Homologação')} target={conn('Cliente')} onRetry={vi.fn()} />);

const RESULT: DbStructureResult = {
  success: true, executionTimeMs: 1, equal: 1200, skipped: [], onlySource: ['PCNOVA'], onlyTarget: ['PCVELHA'],
  different: [{ table: 'PCZ', parts: ['columns', 'defaults'] }, { table: 'PCA', parts: ['indexes'] }]
};

describe('lista de tabelas da comparação de estrutura', () => {
  it('ordena por nome e filtra por situação e texto', () => {
    const rows = structureRows(RESULT);
    expect(rows.map((r) => r.table)).toEqual(['PCA', 'PCNOVA', 'PCVELHA', 'PCZ']);
    expect(filterStructureRows(rows, new Set(['onlySource', 'different']), ' pcn ').map((r) => r.table)).toEqual(['PCNOVA']);
  });

  it('tabela ausente é só quando o banco diz isso, e não quando a conexão falha', () => {
    for (const error of ['Tabela ou view "PCX" não encontrada (ou sem permissão de leitura no catálogo).', 'relation "public.x" does not exist', 'esquema "loja" não existe']) expect(isMissingTableError(error)).toBe(true);
    for (const error of ['Erro ORA-12545: o Oracle não achou o servidor. O nome do host não existe, não foi resolvido.', 'database "x" does not exist', 'Serviço/Banco Oracle não encontrado pelo Listener (ORA-12514).', undefined]) expect(isMissingTableError(error)).toBe(false);
  });

  it('diz o que muda, e a que só o destino tem não pode ser marcada', () => {
    const html = renderToStaticMarkup(<StructureTableList result={RESULT} opened="PCA" onOpen={vi.fn()} marked={new Set(['PCA'])} onMark={vi.fn()} />);
    expect(html).toContain('colunas, valor padrão');
    expect(html).toContain('Marcar todas da lista (3)');
    expect(html).toMatch(/disabled=""[^>]*aria-label="Marcar PCVELHA"|aria-label="Marcar PCVELHA"[^>]*disabled=""/);
  });
});

describe('detalhe de uma tabela', () => {
  it('mostra os dois lados do que mudou', () => {
    const html = show({ source: details('VARCHAR2(40)'), target: details('VARCHAR2(20)') });
    expect(html).toContain('Origem: Homologação');
    expect(html).toContain('VARCHAR2(40)');
    expect(html).toContain('VARCHAR2(20)');
  });

  it('diz quando é igual, quando só um lado tem e enquanto lê', () => {
    expect(show({ source: details('DATE'), target: details('DATE') })).toContain('tem as mesmas colunas');
    expect(show({ target: details('DATE') })).toContain('só existe no destino (Cliente)');
    expect(show()).toContain('Lendo PCA nos dois bancos');
  });

  it('falha de um lado mostra a conexão, o erro original e como tentar de novo', () => {
    const html = show({ error: 'ORA-12170: TNS:Connect timeout occurred', failedOn: conn('Cliente') });
    expect(html).toContain('ORA-12170');
    expect(html).toContain('Tentar de novo');
  });
});
