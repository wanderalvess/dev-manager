import React, { useState } from 'react';
import { RefreshCw, Repeat, Trash2 } from 'lucide-react';
import { BLOCK_KIND_LABEL, PHASE_LABEL, proofNeedsRetry, type EvidenceBlock, type EvidencePhase } from '../../../../shared/evidenceTypes';
import { requestConfirm } from '../ui/confirmService';
import { ApiJsonDownload } from './ApiJsonDownload';
import { ChecksField, ExpectedField, VerdictBadge } from './BlockChecks';
import { BTN, FIELD, KIND_ICON, MONO, PHASE_TAG, type StepBlocksApi } from './stepBlocksShared';

/** Cada bloco é editável no lugar: dá para colar a resposta do Postman ou o resultado de uma consulta feita fora do app. */
export const BlockCard: React.FC<{
  block: EvidenceBlock;
  api: StepBlocksApi;
  rerun?: () => void;
  /** Executa de novo e sobrescreve esta mesma prova (mantém a fase): para repetir depois de um erro ou ajustar e conferir. */
  retry?: () => void;
  rerunning?: boolean;
}> = ({ block, api, rerun, retry, rerunning }) => {
  const Icon = KIND_ICON[block.kind];
  const [checksText, setChecksText] = useState(block.checks ?? '');
  const [expectedText, setExpectedText] = useState(block.expected ?? '');
  const needsRetry = proofNeedsRetry(block);
  const requestLabel = block.kind === 'sql' ? 'Consulta' : 'Requisição';
  const responseLabel = block.kind === 'sql' ? 'Resultado' : block.kind === 'api' ? 'Resposta' : 'Conteúdo';
  const save = (field: 'request' | 'response' | 'meta' | 'title' | 'checks', current: string | undefined) => (e: React.FocusEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (e.target.value !== (current ?? '')) void api.updateBlock(block.id, { [field]: e.target.value });
  };
  return (
    <div className="border border-border rounded-[10px] bg-muted/30 p-2.5 space-y-2 min-w-0">
      <div className="flex items-center gap-2">
        <span className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${PHASE_TAG[block.phase]}`}>{PHASE_LABEL[block.phase]}</span>
        <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <input className={`${FIELD} h-8`} placeholder={`${BLOCK_KIND_LABEL[block.kind]} - título (opcional)`} defaultValue={block.title ?? ''} onBlur={save('title', block.title)} />
        <select
          className={`${FIELD} h-8 max-w-[110px]`}
          value={block.phase}
          onChange={(e) => void api.updateBlock(block.id, { phase: e.target.value as EvidencePhase })}
        >
          {(Object.keys(PHASE_LABEL) as EvidencePhase[]).map((p) => (
            <option key={p} value={p}>
              {PHASE_LABEL[p]}
            </option>
          ))}
        </select>
        {retry && (
          <button
            type="button"
            className={`${BTN} shrink-0 whitespace-nowrap ${needsRetry ? 'border-danger/50 text-danger' : ''}`}
            disabled={rerunning}
            title={block.kind === 'api' ? 'Chama a API de novo com a requisição abaixo e atualiza esta prova' : 'Roda a consulta de novo e atualiza esta prova'}
            onClick={retry}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rerunning ? 'animate-spin' : ''}`} /> {rerunning ? 'Executando…' : block.kind === 'api' ? 'Repetir chamada' : 'Repetir consulta'}
          </button>
        )}
        {rerun && (
          <button type="button" className={BTN} disabled={rerunning} title="Executa de novo e registra o resultado como Depois" onClick={rerun}>
            <Repeat className="w-3.5 h-3.5" /> {rerunning ? 'Executando…' : 'Rodar como Depois'}
          </button>
        )}
        <button type="button" title="Excluir prova" className="p-1.5 rounded-[8px] text-muted-foreground hover:text-danger hover:bg-muted cursor-pointer" onClick={() => void requestConfirm({ title: 'Excluir esta prova?', message: 'A requisição, a resposta e as regras saem do passo. Não dá para desfazer.', confirmLabel: 'Excluir prova', tone: 'danger' }).then((ok) => ok && api.deleteBlock(block.id))}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {needsRetry && retry && (
        <p className="rounded-[8px] bg-danger/10 px-2 py-1.5 text-xs text-danger">
          {block.meta?.startsWith('Falha') ? 'A chamada não obteve resposta.' : 'Esta prova não passou.'} Ajuste a requisição abaixo, se precisar, e use &quot;{block.kind === 'api' ? 'Repetir chamada' : 'Repetir consulta'}&quot;.
        </p>
      )}
      {block.kind !== 'text' && (
        <input key={`meta-${block.meta ?? ''}`} className={`${FIELD} h-7 text-muted-foreground`} defaultValue={block.meta} placeholder="Resumo (status, tempo, linhas)" onBlur={save('meta', block.meta)} />
      )}
      {block.kind !== 'text' && (
        <textarea key={`request-${block.request ?? ''}`} className={MONO} rows={3} placeholder={requestLabel} defaultValue={block.request ?? ''} onBlur={save('request', block.request)} />
      )}
      {/* A chave leva o valor: ao repetir a chamada, o campo mostra a resposta nova em vez de manter (e regravar) a antiga. */}
      <textarea key={`response-${block.response ?? ''}`} className={MONO} rows={block.kind === 'text' ? 4 : 5} placeholder={responseLabel} defaultValue={block.response ?? ''} onBlur={save('response', block.response)} />
      {block.kind === 'sql' && (
        <ExpectedField
          value={expectedText}
          onChange={setExpectedText}
          onCommit={(v) => v.trim() !== (block.expected ?? '') && void api.updateBlock(block.id, { expected: v })}
        />
      )}
      {block.kind !== 'text' && (
        <ChecksField
          kind={block.kind}
          value={checksText}
          onChange={setChecksText}
          onCommit={(v) => v !== (block.checks ?? '') && void api.updateBlock(block.id, { checks: v })}
        />
      )}
      {block.kind === 'api' && <ApiJsonDownload block={block} />}
      <VerdictBadge verdict={block.verdict} />
    </div>
  );
};
