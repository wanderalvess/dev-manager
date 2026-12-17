import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { RoutineDownloadResult } from '../../../../shared/types';

interface CcwFeedbackAlertsProps {
  result: RoutineDownloadResult | null;
  errorMsg: string | null;
}

export const CcwFeedbackAlerts: React.FC<CcwFeedbackAlertsProps> = ({ result, errorMsg }) => (
  <>
    {result && (
      <div
        className={`p-3 rounded-xl text-xs space-y-1.5 animate-in fade-in duration-150 ${
          result.withoutDependencies ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'
        }`}
      >
        {/* Sem as dependências a rotina pode não abrir: amarelo, não verde */}
        <div className="flex items-center gap-2 font-bold">
          {result.withoutDependencies ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{result.message}</span>
        </div>
        {result.installedPath && (
          <div className="text-2xs font-mono text-muted-foreground pl-6 break-all">
            Instalado em: <span className="text-foreground font-bold">{result.installedPath}</span>
          </div>
        )}
        {result.backupPath && (
          <div className="text-2xs font-mono text-muted-foreground pl-6 break-all">
            Backup criado: <span className="text-foreground font-semibold">{result.backupPath}</span>
          </div>
        )}
        {result.extractedFiles && result.extractedFiles.length > 0 && (
          <div className="text-2xs text-muted-foreground pl-6">
            Arquivos gravados ({result.extractedFiles.length}): {result.extractedFiles.join(', ')}
          </div>
        )}
      </div>
    )}

    {errorMsg && (
      <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="flex-1">
          <span className="font-bold block">Falha na operação</span>
          <span className="text-2xs mt-0.5 block opacity-90">{errorMsg}</span>
        </div>
      </div>
    )}
  </>
);
