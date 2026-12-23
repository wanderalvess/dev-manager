import React from 'react';
import { CheckCircle2, CircleDashed, FolderOpen } from 'lucide-react';
import { LOCAL_EXTRAS, pdvSyncBlockers, type LocalExtraId } from '../../../../shared/localExtras';
import type { LocalExtrasState } from '../../hooks/containers/useLocalExtras';

const BTN = 'shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-default';

/**
 * Complementos para quem trabalha com a integração do PDV: mostra se cada um está instalado e instala, sem telas, a
 * partir do arquivo que a pessoa recebeu do time (não há endereço público para baixar).
 */
/** Seção do guia "Montagem do ambiente WinThor" de cada complemento */
const MANUAL: Record<LocalExtraId, string> = { faturamento: '2099', sitef: 'sitef', pdvsync: '2099' };

export const LocalExtrasPanel: React.FC<{ extras: LocalExtrasState; onOpenManual: (section: string) => void }> = ({ extras, onOpenManual }) => {
  const { status, results, progress, busy } = extras;
  return (
    <section aria-label="Complementos do PDV" className="rounded-xl border border-border p-3.5 space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-foreground">Complementos para a integração do PDV</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">Só para quem precisa do PDV integrado. Escolha o arquivo que você recebeu do time e o Hub instala sem telas. O PDV Omni não entra aqui: ele é instalado pelo BUS.</p>
        {status?.isAdmin === false && <p className="text-xs text-warning mt-1">O Hub não está como administrador; as instalações precisam. Feche e abra com &quot;Executar como administrador&quot;.</p>}
      </div>
      <ul className="space-y-3">
        {LOCAL_EXTRAS.map((extra) => {
          const state = status?.extras?.find((e) => e.id === extra.id);
          const installed = Boolean(state?.services.length);
          const blockers = !installed && state?.prereqs ? pdvSyncBlockers(state.prereqs) : [];
          const result = results[extra.id];
          return (
            <li key={extra.id} className="space-y-1.5">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0">{installed ? <CheckCircle2 className="w-4 h-4 text-success" aria-label="Instalado" /> : <CircleDashed className="w-4 h-4 text-muted-foreground" aria-label="Não encontrado" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 text-sm text-foreground">
                    {extra.name}
                    <button type="button" onClick={() => onOpenManual(MANUAL[extra.id])} aria-label={`Ver no guia: ${extra.name}`} className="text-xs font-medium text-primary hover:underline cursor-pointer">Ver no guia</button>
                  </div>
                  <div className="text-xs text-muted-foreground break-words">
                    {installed ? state?.services.map((s) => `${s.displayName || s.name} (${s.state === 'RUNNING' ? 'em execução' : 'parado'})`).join(' · ') : `Não encontrei o serviço no Windows. Arquivo: ${extra.fileHint}.`}
                  </div>
                </div>
                {!installed && (
                  <button type="button" onClick={() => void extras.install(extra.id)} disabled={busy !== null || status?.isAdmin === false || blockers.length > 0} className={BTN}>
                    <FolderOpen className="w-3.5 h-3.5" /> Escolher arquivo e instalar
                  </button>
                )}
              </div>
              {blockers.map((b) => (
                <p key={b} className="text-xs text-warning pl-6">{b}</p>
              ))}
              {installed && !!state?.prereqs?.missingEnv.length && <p className="text-xs text-warning pl-6">Variáveis de ambiente que faltam no Windows: {state.prereqs.missingEnv.join(', ')}.</p>}
              {busy === extra.id && <p className="text-xs text-foreground pl-6" role="status">{progress?.id === extra.id ? progress.message : 'Preparando…'}</p>}
              {result && (
                <div className={`ml-6 rounded-lg p-3 space-y-1.5 ${result.success ? 'bg-success/10' : 'bg-warning/10'}`} role="status">
                  <p className="text-xs text-foreground">{result.success ? 'Instalação concluída. O que ainda fica com você:' : result.error}</p>
                  {result.success && (
                    <ul className="list-disc pl-5 space-y-1 text-xs text-muted-foreground leading-relaxed">
                      {extra.after.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  )}
                  {result.logTail && !result.success && <pre className="text-2xs text-muted-foreground whitespace-pre-wrap break-words max-h-40 overflow-y-auto select-text">{result.logTail}</pre>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
