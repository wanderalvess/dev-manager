import React, { useState } from 'react';
import { CheckCircle2, FileCode2, GitCompareArrows, RotateCw } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { MAX_SQL_TABLES, useStructureCompare } from '../../../hooks/database/useStructureCompare';
import { diffStructure, structureItems } from '../../../utils/structureDiff';
import { PART_LABEL } from '../../../utils/structureView';
import { showToast } from '../../ToastHost';
import { Modal } from '../../ui/Modal';
import { ProductionTag } from '../compare/CompareSetup';
import { SqlErrorPanel } from '../SqlErrorPanel';
import { StructureTableDiff } from './StructureTableDiff';
import { StructureTableList } from './StructureTableList';

interface StructureModalProps {
  /** Só esta tabela; vazio compara todas. */
  table?: string;
  source: DatabaseConnectionConfig;
  connections: DatabaseConnectionConfig[];
  /** Abre o SQL numa aba da conexão, sem executar; falso quando não coube outra aba. */
  onOpenSql: (connectionId: string, sql: string) => boolean;
  onClose: () => void;
}

/** Compara a estrutura das tabelas de duas conexões: colunas, chave primária e índices. Só lê o catálogo dos bancos. */
export const StructureModal: React.FC<StructureModalProps> = ({ table, source, connections, onOpenSql, onClose }) => {
  const state = useStructureCompare({ table, source, connections });
  const { candidates, target, result, isRunning, opened, pair, reading, progress } = state;
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());

  if (!target) {
    return (
      <Modal open onClose={onClose} size="md" title="Comparar estrutura">
        <p className="pb-3 text-sm text-foreground">
          Não há outra conexão do mesmo tipo de banco que {source.name}. Cadastre a outra base em <strong>Conexões</strong>, no botão <strong>Nova</strong>, e volte aqui.
        </p>
      </Modal>
    );
  }

  const isWholeBase = !!result?.success;
  const total = result ? result.different.length + result.onlySource.length + result.onlyTarget.length : 0;
  const failedSide = result?.side === 'source' ? source : target;
  // Na lista valem as marcadas; numa tabela só, a que está aberta
  const singleHasChange = !!pair?.source && (!pair.target || structureItems(diffStructure(pair.source, pair.target, source.type)).some((i) => i.source));
  const chosen = isWholeBase ? [...marked].sort() : opened && singleHasChange ? [opened] : [];

  const generate = async () => {
    const { sql, error } = await state.generateSql(chosen);
    if (error) showToast(`Não deu para gerar o SQL. ${error}`, 'error');
    if (!sql || !onOpenSql(target.id, sql)) return;
    showToast(`SQL aberto numa aba de ${target.name}. Nada foi executado.`, 'success');
    onClose();
  };

  const footnote = target.readOnly
    ? 'A conexão de destino é somente leitura: o SQL não rodaria nela.'
    : chosen.length > MAX_SQL_TABLES
      ? `${chosen.length.toLocaleString('pt-BR')} marcadas. Gere o SQL de até ${MAX_SQL_TABLES} tabelas por vez.`
      : `${isWholeBase ? `${chosen.length.toLocaleString('pt-BR')} ${chosen.length === 1 ? 'marcada' : 'marcadas'}. ` : ''}O SQL abre no editor e não é executado. Ele nunca apaga tabela, coluna nem índice.`;

  const details = opened && (
    <div className="min-h-0 overflow-y-auto rounded-md border border-border">
      <StructureTableDiff table={opened} pair={pair} source={source} target={target} onRetry={() => void state.open(opened, { force: true })} />
    </div>
  );

  return (
    <Modal open onClose={onClose} size="full" closeOnBackdrop={false} title={table && !isWholeBase ? `Comparar estrutura de ${table}` : 'Comparar estrutura das tabelas'}>
      <div className="flex h-[76vh] flex-col gap-3 pb-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-foreground">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="text-muted-foreground">Origem</span>
            <strong className="truncate">{source.name}</strong>
            {source.isProduction && <ProductionTag />}
          </span>
          <label className="flex min-w-0 items-center gap-1.5">
            <span className="text-muted-foreground">Destino</span>
            <select
              value={target.id}
              onChange={(e) => {
                setMarked(new Set());
                state.changeTarget(e.target.value);
              }}
              data-autofocus
              className="min-w-0 max-w-72 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:outline-hidden focus:border-primary cursor-pointer"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.isProduction ? ' (produção)' : ''}
                </option>
              ))}
            </select>
            {target.isProduction && <ProductionTag />}
          </label>
          <button
            type="button"
            onClick={() => {
              setMarked(new Set());
              void state.run();
            }}
            disabled={isRunning || !!progress}
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer disabled:cursor-default"
          >
            {isRunning ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <GitCompareArrows className="w-3.5 h-3.5" />}
            {isRunning ? 'Lendo os dois bancos...' : isWholeBase ? 'Comparar de novo' : 'Comparar todas as tabelas'}
          </button>
          {isWholeBase && <span className="text-muted-foreground">{result.equal.toLocaleString('pt-BR')} iguais</span>}
        </div>

        {result && !result.success && <SqlErrorPanel fallbackTitle={`Não deu para ler a estrutura${result.side ? ` em ${failedSide.name}` : ''}`} error={result.error ?? ''} sql="" connection={failedSide} />}
        {result?.skipped.map((s) => (
          <p key={`${s.side}:${s.part}`} role="alert" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground select-text">
            Sem comparar {PART_LABEL[s.part]}: {s.side === 'source' ? source.name : target.name} não respondeu. {s.error}
          </p>
        ))}

        {isWholeBase && total === 0 ? (
          <p role="status" className="flex flex-1 items-start gap-2 text-xs text-foreground">
            <CheckCircle2 className="w-4 h-4 text-success" /> As {result.equal.toLocaleString('pt-BR')} tabelas têm a mesma estrutura nos dois bancos.
          </p>
        ) : isWholeBase ? (
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(20rem,2fr)_minmax(0,5fr)] gap-3">
            <StructureTableList result={result} opened={opened} onOpen={(t) => void state.open(t)} marked={marked} onMark={setMarked} />
            {details}
          </div>
        ) : table && !isRunning && !result ? (
          pair || reading ? (
            <div className="grid min-h-0 flex-1">{details}</div>
          ) : (
            <p className="flex-1 text-xs text-muted-foreground">
              Escolha o destino ou{' '}
              <button type="button" onClick={() => void state.open(table)} className="font-medium text-primary hover:underline cursor-pointer">
                compare {table} com {target.name}
              </button>
              .
            </p>
          )
        ) : (
          <p className="flex-1 text-xs text-muted-foreground">
            {isRunning ? 'O Hub lê o catálogo dos dois bancos. Numa base grande ou rede lenta pode levar alguns minutos.' : !result && 'Mostra as tabelas que só um dos bancos tem e, nas outras, o que muda em colunas, chave primária e índices.'}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{footnote}</p>
          <button
            type="button"
            onClick={() => void generate()}
            disabled={!!target.readOnly || !!progress || isRunning || chosen.length === 0 || chosen.length > MAX_SQL_TABLES}
            className="flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer disabled:opacity-50 disabled:cursor-default"
          >
            {progress ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <FileCode2 className="w-3.5 h-3.5" />}
            {progress ? `Lendo ${Math.min(progress.done + 1, progress.total)} de ${progress.total}...` : 'Gerar SQL para o destino'}
          </button>
        </div>
      </div>
    </Modal>
  );
};
