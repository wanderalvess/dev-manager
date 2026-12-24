import React from 'react';
import { Database, FileCode2, ListChecks } from 'lucide-react';

interface QaRunnerJsonTabProps {
  rawJson: string;
  onChangeJson: (value: string) => void;
  onOpenFetchPayload: () => void;
  onLoadSample: () => void;
  hasSample: boolean;
  onAutoExtract: () => void;
}

const BUTTON =
  'h-7 px-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const QaRunnerJsonTab: React.FC<QaRunnerJsonTabProps> = ({
  rawJson,
  onChangeJson,
  onOpenFetchPayload,
  onLoadSample,
  hasSample,
  onAutoExtract
}) => (
  <div className="flex-1 flex flex-col p-3 overflow-hidden gap-2">
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" onClick={onOpenFetchPayload} className={BUTTON} title="Busca no Oracle (PCINTEGRACAOCORE) ou em uma API">
        <Database className="w-3 h-3" />
        Buscar payload
      </button>
      {hasSample && (
        <button type="button" onClick={onLoadSample} className={BUTTON} title="Preenche com o JSON de exemplo do template">
          <FileCode2 className="w-3 h-3" />
          Exemplo
        </button>
      )}
      <button
        type="button"
        onClick={onAutoExtract}
        disabled={!rawJson.trim()}
        className={BUTTON}
        title={rawJson.trim() ? 'Volta a usar os valores do payload nas variáveis, mesmo nas digitadas' : 'Cole ou busque um payload primeiro'}
      >
        <ListChecks className="w-3 h-3" />
        Preencher variáveis
      </button>
    </div>

    <textarea
      value={rawJson}
      onChange={(e) => onChangeJson(e.target.value)}
      aria-label="Payload JSON da API ou do PDV"
      placeholder={'{\n  "codFilial": "1",\n  "numCupom": 4387,\n  "vlTotal": 768.7\n}'}
      className="flex-1 w-full bg-background border border-border rounded-md p-2.5 font-mono text-2xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary resize-none leading-relaxed"
      spellCheck={false}
    />
  </div>
);
