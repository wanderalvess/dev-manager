import React from 'react';
import { AlertTriangle, Check, Circle, Copy, Download, FileArchive, FolderOpen, Play, X } from 'lucide-react';
import { activationTicketText, desktopInstalled, desktopPending, WINTHOR_DESKTOP_DIR } from '../../../../shared/localWinthorDesktop';
import type { LocalDesktopInstallState } from '../../hooks/containers/useLocalDesktopInstall';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { winthorStartInstallerUrl } from '../../utils/launchTrail';

const BTN = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-default';
const PRIMARY = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default';

const size = (bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`);

const Step: React.FC<{ title: string; done: boolean; children?: React.ReactNode }> = ({ title, done, children }) => (
  <li className="flex items-start gap-2.5">
    {done ? <Check className="w-4 h-4 mt-0.5 shrink-0 text-success" aria-label="Certo" /> : <Circle className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" aria-label="Pendente" />}
    <div className="min-w-0 flex-1 space-y-1.5">
      <h5 className="text-xs font-semibold text-foreground">{title}</h5>
      {children}
    </div>
  </li>
);

const Text: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-xs text-muted-foreground leading-relaxed break-words">{children}</p>;

/**
 * Instalar o WinThor desktop: copia a pasta que o time compartilha, confere o que ele exige do Windows e deixa pronto o
 * texto do chamado. Quem ativa é a infraestrutura.
 */
export const LocalDesktopInstallPanel: React.FC<{ desktop: LocalDesktopInstallState; wtaUrl: string; wtaReady: boolean }> = ({ desktop, wtaUrl, wtaReady }) => {
  const { info, plan, busy, progress, result, error } = desktop;
  const { copy, copiedKey } = useCopyToClipboard(2000);
  const status = info?.status;
  if (!info || !status) return null;
  const { source } = info;
  const working = busy !== 'idle';
  const installed = desktopInstalled(status);
  const pending = desktopPending(status);
  const changes = plan?.success ? plan.add + plan.replace.length : 0;
  const hasIni = status.ini || Boolean(info.iniFile) || Boolean(source?.hasIni);
  const canInstall = Boolean(source && hasIni && plan?.success && (changes > 0 || info.iniFile));

  return (
    <section aria-label="Instalar o WinThor" className="rounded-xl border border-border p-3.5 space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-foreground">Instalar o WinThor</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {pending.length ? `Copia a pasta que o time compartilha para ${WINTHOR_DESKTOP_DIR}. Falta: ${pending.join(', ')}.` : `Pronto em ${WINTHOR_DESKTOP_DIR}.`}
        </p>
      </div>

      <ol className="space-y-3">
        <Step title="Pacote do WinThor" done={installed || Boolean(source)}>
          <Text>
            {source
              ? `${source.name} · menu e ${source.libFiles} bibliotecas (${size(source.coreBytes)})${source.routineFiles ? ` · ${source.routineFiles} arquivos de rotinas (${size(source.routineBytes)})` : ''}`
              : installed
                ? 'Já instalado. Escolha um pacote só se quiser atualizar o menu ou as bibliotecas.'
                : 'Escolha a pasta Winthor compartilhada (pode ser da rede) ou um zip dela.'}
          </Text>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void desktop.pickSource('folder')} disabled={working} className={BTN}><FolderOpen className="w-3.5 h-3.5" /> Escolher pasta</button>
            <button type="button" onClick={() => void desktop.pickSource('zip')} disabled={working} className={BTN}><FileArchive className="w-3.5 h-3.5" /> Escolher zip</button>
          </div>
          {source && source.routineFiles > 0 && (
            <fieldset disabled={working} className="flex flex-col gap-1 text-xs text-foreground">
              <legend className="sr-only">O que copiar</legend>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="desktop-scope" checked={!desktop.includeRoutines} onChange={() => void desktop.chooseRoutines(false)} /> Só o menu e as bibliotecas; as rotinas são baixadas depois, em Rotinas
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="desktop-scope" checked={desktop.includeRoutines} onChange={() => void desktop.chooseRoutines(true)} /> Também as rotinas do pacote ({size(source.routineBytes)}
                {info.freeBytes !== undefined ? `; livre no disco: ${size(info.freeBytes)}` : ''})
              </label>
            </fieldset>
          )}
        </Step>

        <Step title="Conexão com o banco (Winthor.ini)" done={hasIni}>
          <Text>
            {info.iniFile
              ? `Vai usar ${info.iniFile}.${status.ini ? ' O atual ganha uma cópia .bak.' : ''}`
              : status.ini
                ? 'O Winthor.ini desta máquina é mantido.'
                : source?.hasIni
                  ? 'Vai usar o que veio no pacote. Confira com o time se ele aponta para o seu banco.'
                  : 'O arquivo é codificado e o Hub não consegue criá-lo. Escolha o de um colega ou o que a infraestrutura enviou.'}
          </Text>
          <button type="button" onClick={() => void desktop.pickIni()} disabled={working} className={BTN}><FolderOpen className="w-3.5 h-3.5" /> {hasIni ? 'Escolher outro Winthor.ini' : 'Escolher o Winthor.ini'}</button>
        </Step>

        {(source || result) && (
          <Step title="Copiar os arquivos" done={installed && changes === 0 && !info.iniFile}>
            {plan && !plan.success && <p className="text-xs text-danger" role="alert">{plan.error}</p>}
            {plan?.success && source && (
              <Text>{changes ? `Novos: ${plan.add} · Trocados, com cópia .bak: ${plan.replace.length} · Mantidos: ${plan.same} · ${size(plan.bytes)}` : `Os ${plan.same} arquivos já estão iguais aos do pacote.`}</Text>
            )}
            {!!plan?.replace.length && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer text-foreground">Ver o que será trocado</summary>
                <ul className="mt-1 max-h-32 overflow-y-auto font-mono text-2xs break-all">{plan.replace.map((f) => <li key={f}>{f}</li>)}</ul>
              </details>
            )}
            {busy === 'installing' ? (
              <div className="space-y-1.5">
                <div className="h-1.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label="Cópia do WinThor" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress?.percent ?? 0}>
                  <div className="h-full bg-primary" style={{ width: `${progress?.percent ?? 0}%` }} />
                </div>
                <Text>{progress ? `${progress.done + 1} de ${progress.total} · ${progress.file}` : 'Conferindo o que muda…'}</Text>
                <button type="button" onClick={desktop.cancel} className={BTN}><X className="w-3.5 h-3.5" /> Cancelar</button>
              </div>
            ) : (
              <button type="button" onClick={() => void desktop.install()} disabled={working || !canInstall} className={PRIMARY}><Play className="w-3.5 h-3.5" /> Copiar para {WINTHOR_DESKTOP_DIR}</button>
            )}
            {result && (
              <p className={`rounded-lg p-3 text-xs text-foreground break-words ${result.success ? 'bg-success/10' : 'bg-warning/10'}`} role="status">
                {result.success
                  ? `Feito: ${result.added} ${result.added === 1 ? 'arquivo novo' : 'arquivos novos'} e ${result.replaced} ${result.replaced === 1 ? 'trocado' : 'trocados'}.${result.appPathSet ? ' A pasta das rotinas foi preenchida nas Configurações.' : ''}`
                  : result.error}
              </p>
            )}
          </Step>
        )}

        <Step title="Oracle Client de 32 bits" done={status.oracleClient === 'found'}>
          {status.oracleClient !== 'found' && (
            <Text>
              {status.oracleClient === 'only64' ? 'Só achei o Oracle Client de 64 bits, que não serve para o menu.' : 'Não achei a oci.dll no PATH nem no registro.'} O menu do WinThor é um programa de 32 bits. Peça o client no mesmo chamado.
            </Text>
          )}
        </Step>

        <Step title="WinThor Start" done={status.startRunning}>
          {!status.startRunning && (
            <>
              <Text>É ele que abre as rotinas pelo Hub e pelo WTA. {wtaReady ? 'O instalador vem do seu WTA e abre no navegador.' : 'O instalador vem do seu WTA: ligue-o e espere o login responder.'}</Text>
              <button type="button" onClick={() => void window.electronAPI?.openExternal?.(winthorStartInstallerUrl(wtaUrl))} disabled={!wtaReady} className={BTN}><Download className="w-3.5 h-3.5" /> Baixar do WTA</button>
            </>
          )}
        </Step>

        <Step title="Ativação pela infraestrutura" done={Boolean(status.activatedAt)}>
          <Text>
            {status.activatedAt ? `Marcada como ativada em ${new Date(status.activatedAt).toLocaleDateString('pt-BR')}.` : 'Abra o chamado com o texto pronto. O Hub não tem como conferir a ativação: marque aqui quando avisarem.'}
          </Text>
          <div className="flex flex-wrap items-center gap-2">
            {!status.activatedAt && (
              <button type="button" onClick={() => void copy(activationTicketText(status, info.machine))} className={BTN}>
                {copiedKey ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />} <span role="status">{copiedKey ? 'Copiado' : 'Copiar texto do chamado'}</span>
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
              <input type="checkbox" checked={Boolean(status.activatedAt)} onChange={(e) => void desktop.setActivated(e.target.checked)} /> Já foi ativado
            </label>
          </div>
        </Step>
      </ol>

      {error && <p className="flex items-start gap-1.5 text-xs text-danger" role="alert"><AlertTriangle className="w-3.5 h-3.5 mt-px shrink-0" /> {error}</p>}
      {busy === 'reading' && <p className="text-xs text-muted-foreground" role="status">Lendo o pacote…</p>}

      {installed && (
        <div className="border-t border-border pt-3">
          <button type="button" onClick={() => void desktop.openMenu()} disabled={working} className={BTN}><Play className="w-3.5 h-3.5" /> Abrir o menu do WinThor</button>
        </div>
      )}
    </section>
  );
};
