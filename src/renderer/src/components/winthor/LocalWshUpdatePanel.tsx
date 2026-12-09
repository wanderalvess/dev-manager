import React from 'react';
import { Download, FolderOpen, RotateCcw } from 'lucide-react';
import { LOCAL_WSH_INSTALL_STEPS } from '../../../../shared/localWshUpdate';
import { isValidWshVersion } from '../../../../shared/wshUpdate';
import type { LocalWshUpdateState } from '../../hooks/containers/useLocalWshUpdate';

const BTN = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-default';
const PRIMARY = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default';
const VERDICT = { newer: 'mais nova que a instalada', same: 'a mesma que já está instalada', older: 'MAIS ANTIGA que a instalada', unknown: 'não sei a versão instalada para comparar' } as const;

/**
 * WSH do ambiente local no assistente: instalar (o Hub baixa e abre o instalador) ou atualizar (o Hub troca o jar com
 * o serviço parado e backup, sem rodar instalador).
 */
export const LocalWshUpdatePanel: React.FC<{ wsh: LocalWshUpdateState }> = ({ wsh }) => {
  const { info, installers, prepared, result, installer, progress, busy } = wsh;
  const working = busy !== 'idle';
  const installed = Boolean(info?.jarPath);
  const versions = installers?.installers ?? [];
  const validVersion = isValidWshVersion(wsh.version);

  return (
    <section aria-label="Instalar ou atualizar o WSH" className="rounded-xl border border-border p-3.5 space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-foreground">{installed ? 'Atualizar o WSH pelo Hub' : 'Instalar o WSH'}</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {installed
            ? `Instalado: ${info?.version ?? 'versão não identificada'}. O Hub baixa o instalador oficial, tira o jar de dentro, para o serviço, guarda o jar atual e grava o novo. A configuração (dbConfig.properties) não é tocada.`
            : 'O Hub baixa o instalador oficial da versão escolhida e abre para você; a instalação em si segue pelas telas dele.'}
        </p>
        {info?.error && <p className="text-xs text-danger mt-1">{info.error}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-foreground">
          Versão
          <input
            list="local-wsh-versions"
            value={wsh.version}
            onChange={(e) => wsh.setVersion(e.target.value)}
            placeholder="1.39.22.31"
            disabled={working}
            className="h-8 w-36 px-2 rounded-lg border border-border bg-card text-xs font-mono text-foreground"
          />
          <datalist id="local-wsh-versions">
            {versions.slice(0, 40).map((v) => (
              <option key={v.version} value={v.version} />
            ))}
          </datalist>
        </label>
        {installed ? (
          <>
            <button type="button" onClick={() => void wsh.pickFile()} disabled={working} className={BTN} title="Usar um instalador (.exe) ou jar que você já baixou">
              <FolderOpen className="w-3.5 h-3.5" /> {wsh.localFile ? 'Trocar arquivo' : 'Usar arquivo'}
            </button>
            <button type="button" onClick={() => void wsh.prepare()} disabled={working || (!wsh.localFile && !validVersion)} className={BTN}>
              <Download className="w-3.5 h-3.5" /> Baixar e conferir
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void wsh.openInstaller()} disabled={working || !validVersion} className={PRIMARY}>
            <Download className="w-3.5 h-3.5" /> Baixar e abrir o instalador
          </button>
        )}
      </div>
      {wsh.localFile && <p className="text-xs text-muted-foreground break-all">Arquivo: {wsh.localFile}</p>}
      {installers && !installers.success && <p className="text-xs text-muted-foreground">Não consegui listar as versões publicadas ({installers.error}). Digite a versão.</p>}

      {progress && working && (
        <p className="text-xs text-foreground" role="status">
          {progress.message}
          {typeof progress.percent === 'number' ? ` (${Math.round(progress.percent)}%)` : ''}
        </p>
      )}

      {prepared && !prepared.success && <p className="text-xs text-danger" role="alert">{prepared.error}</p>}
      {prepared?.success && (
        <div className="rounded-lg bg-muted/50 p-3 space-y-2">
          <p className="text-xs text-foreground">
            Pronto para trocar: <strong className="font-mono">{prepared.version}</strong> ({VERDICT[prepared.verdict ?? 'unknown']}).
          </p>
          {!!prepared.requires?.length && (
            <p className="text-xs text-muted-foreground leading-relaxed">
              Esta versão exige no WTA (confira na rotina 801; o WSH encerra ao subir se faltar): {prepared.requires.map((r) => `${r.service} ${r.version}`).join(', ')}.
            </p>
          )}
          <button type="button" onClick={() => void wsh.apply()} disabled={working || prepared.verdict === 'same'} className={PRIMARY}>
            Atualizar agora
          </button>
        </div>
      )}

      {result && (
        <div className={`rounded-lg p-3 space-y-1.5 ${result.success && result.started ? 'bg-success/10' : 'bg-warning/10'}`} role="status">
          <p className="text-xs text-foreground">
            {!result.success ? result.error : result.started ? `Feito: o WSH subiu.${result.backup ? ` Backup: ${result.backup}.` : ''}` : `O jar foi trocado, mas o WSH não confirmou que subiu.${result.backup ? ` Você pode voltar ao backup ${result.backup}.` : ''}`}
          </p>
          {result.logTail && !result.started && <pre className="text-2xs text-muted-foreground whitespace-pre-wrap break-words max-h-40 overflow-y-auto select-text">{result.logTail}</pre>}
        </div>
      )}

      {installer && (
        <div className="rounded-lg bg-muted/50 p-3 space-y-1.5" role="status">
          <p className="text-xs text-foreground break-all">
            {!installer.success ? installer.error : installer.opened ? `Instalador aberto: ${installer.file}` : `Baixei, mas o Windows não abriu o arquivo. Abra você: ${installer.file}`}
          </p>
          {installer.success && (
            <ol className="list-decimal pl-5 space-y-1 text-xs text-muted-foreground leading-relaxed">
              {LOCAL_WSH_INSTALL_STEPS.slice(1).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
        </div>
      )}

      {installed && !!info?.backups?.length && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Backup mais recente: <span className="font-mono">{info.backups[0]}</span></span>
          <button type="button" onClick={() => void wsh.rollback(info.backups?.[0])} disabled={working} className={BTN}>
            <RotateCcw className="w-3.5 h-3.5" /> Voltar a ele
          </button>
        </div>
      )}

      {installed && (
        <p className="text-xs text-muted-foreground leading-relaxed">
          Se a versão nova pedir layouts (rotina 2650 → Assistente de atualização), pare o WSH antes pelo cartão: layout não se atualiza com o serviço no ar e não tem volta.
        </p>
      )}
    </section>
  );
};
