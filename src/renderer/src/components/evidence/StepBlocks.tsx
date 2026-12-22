import React, { useEffect, useState } from 'react';
import { BLOCK_KIND_LABEL, groupBlocks, parseHttpRequestText, type EvidenceBlock, type EvidenceBlockKind } from '../../../../shared/evidenceTypes';
import { BlockCard } from './BlockCard';
import { BlockComposer } from './BlockComposer';
import { BTN, KIND_ICON, errorText, type ApiSuggestion, type BlockResult, type ComposeRequest, type StepBlocksApi } from './stepBlocksShared';

export const StepBlocks: React.FC<{ blocks: EvidenceBlock[] | undefined; api: StepBlocksApi; openRequest?: ComposeRequest | null; suggestion?: ApiSuggestion }> = ({
  blocks,
  api,
  openRequest,
  suggestion
}) => {
  const [composing, setComposing] = useState(false);
  const [composeKind, setComposeKind] = useState<EvidenceBlockKind>('api');
  const [composeKey, setComposeKey] = useState(0);
  // Provas que ainda abrem depois da atual (modo "API e banco"): cada anexo abre a próxima, cancelar descarta o resto.
  const [queue, setQueue] = useState<EvidenceBlockKind[]>([]);

  useEffect(() => {
    if (!openRequest) return;
    setComposeKind(openRequest.kind);
    setComposeKey(openRequest.n);
    setQueue(openRequest.then ?? []);
    setComposing(true);
  }, [openRequest]);

  const closeComposer = (added?: boolean) => {
    const [next, ...rest] = queue;
    setQueue(added ? rest : []);
    if (added && next) {
      setComposeKind(next);
      setComposeKey((n) => n + 1);
      return;
    }
    setComposing(false);
  };

  const [rerunId, setRerunId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const rows = groupBlocks(blocks);
  const hasBefore = rows.some((r) => r.before && !r.after);

  /** Executa de novo a requisição/consulta registrada no bloco, com o texto atual dela (editado ou não). */
  const executeAgain = async (block: EvidenceBlock): Promise<BlockResult> => {
    if (block.kind === 'api') {
      const spec = parseHttpRequestText(block.request);
      if (!spec) throw new Error('Não consegui ler a requisição deste bloco (esperado "MÉTODO url" na primeira linha).');
      const envs = block.environment ? await api.listEnvironments() : [];
      const environmentId = envs.find((e) => e.name === block.environment)?.id;
      if (block.environment && !environmentId) throw new Error(`Ambiente "${block.environment}" não existe mais no API Studio.`);
      return api.runHttp({ ...spec, environmentId });
    }
    const connections = await api.listConnections();
    const name = block.meta?.split('·').pop()?.trim();
    const conn = connections.find((c) => c.name === name) ?? connections.find((c) => c.isDefault) ?? connections[0];
    if (!conn) throw new Error('Nenhuma conexão cadastrada em Banco de Dados.');
    return api.runSql(conn.id, block.request ?? '');
  };

  const rerun = async (block: EvidenceBlock, mode: 'after' | 'replace') => {
    setRerunId(block.id);
    setError('');
    try {
      const result = await executeAgain(block);
      if (mode === 'after') await api.addBlock({ kind: block.kind, phase: 'after', title: block.title, checks: block.checks, expected: block.expected, ...result });
      else await api.updateBlock(block.id, result);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setRerunId(null);
    }
  };

  return (
    <div className="space-y-2">
      {rows.map((row, i) => {
        const cells = [row.before, row.after, row.single].filter((b): b is EvidenceBlock => !!b);
        return (
          <div key={cells.map((c) => c.id).join('-') || i} className={`grid gap-2 ${cells.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            {cells.map((b) => (
              <BlockCard
                key={b.id}
                block={b}
                api={api}
                rerun={b.phase === 'before' && !row.after && b.kind !== 'text' ? () => void rerun(b, 'after') : undefined}
                retry={b.kind !== 'text' ? () => void rerun(b, 'replace') : undefined}
                rerunning={rerunId === b.id}
              />
            ))}
          </div>
        );
      })}
      {error && <p className="text-xs text-danger">{error}</p>}
      {composing ? (
        <BlockComposer key={composeKey} api={api} initialPhase={hasBefore ? 'after' : 'single'} initialKind={composeKind} suggestion={suggestion} onClose={closeComposer} />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(BLOCK_KIND_LABEL) as EvidenceBlockKind[]).map((k) => {
            const Icon = KIND_ICON[k];
            return (
              <button
                key={k}
                type="button"
                className={BTN}
                onClick={() => {
                  setComposeKind(k);
                  setComposeKey((n) => n + 1);
                  setComposing(true);
                }}
              >
                <Icon className="w-3.5 h-3.5" /> {k === 'text' ? 'Anotação' : k === 'api' ? 'Prova de API' : 'Prova de SQL'}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
