import React from 'react';
import { Download, FolderOpen, Play } from 'lucide-react';
import { wtaGuidedRows, type LocalWtaAnswers } from '../../../../shared/localWtaInstall';
import type { LocalWtaInstallState } from '../../hooks/containers/useLocalWtaInstall';

const BTN = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-default';
const PRIMARY = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default';
const INPUT = 'h-8 w-full px-2 rounded-lg border border-border bg-card text-xs text-foreground disabled:opacity-60';

type TextKey = Exclude<keyof LocalWtaAnswers, 'useTns' | 'connectionId'>;

/**
 * Instalar o WTA pelo assistente do ambiente local: a pessoa informa só o que o instalador pediria (banco, loja,
 * empresa e portas) e escolhe entre a instalação automática e abrir o instalador com os valores ao lado.
 */
export const LocalWtaInstallPanel: React.FC<{ wta: LocalWtaInstallState }> = ({ wta }) => {
  const { answers, set, aliases, connections, busyPorts, errors, result, guided, progress, busy, info } = wta;
  const working = busy !== 'idle';

  const field = (key: TextKey, label: string, opts: { type?: string; width?: string; list?: string; mono?: boolean } = {}) => (
    <label className={`flex flex-col gap-1 text-xs text-foreground ${opts.width ?? ''}`}>
      {label}
      <input
        type={opts.type ?? 'text'}
        value={answers[key]}
        onChange={(e) => set(key, e.target.value)}
        onBlur={key.endsWith('Port') && key !== 'dbPort' ? () => void wta.checkPorts() : undefined}
        list={opts.list}
        disabled={working}
        autoComplete={opts.type === 'password' ? 'new-password' : 'off'}
        className={`${INPUT} ${opts.mono ? 'font-mono' : ''}`}
      />
    </label>
  );

  return (
    <section aria-label="Instalar o WTA" className="rounded-xl border border-border p-3.5 space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-foreground">Instalar o WTA</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Informe o que o instalador pede. O Hub baixa o instalador oficial e instala sem telas, ou abre o instalador e mostra o que digitar em cada tela. Antes, o banco precisa estar no ar.
        </p>
      </div>

      <fieldset className="space-y-2" disabled={working}>
        <legend className="text-xs font-semibold text-foreground mb-1">Banco de dados</legend>
        {connections.length > 0 && (
          <label className="flex flex-col gap-1 text-xs text-foreground">
            Conexão salva em Banco de Dados
            <select value={answers.connectionId ?? ''} onChange={(e) => wta.pickConnection(e.target.value)} className={INPUT}>
              <option value="">Nenhuma (digitar os dados e a senha)</option>
              {connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.user}{c.hasPassword ? '' : ' (sem senha salva)'}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex flex-wrap gap-4 text-xs text-foreground">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="radio" name="wta-conn" checked={answers.useTns} onChange={() => set('useTns', true)} /> Pelo tnsnames.ora
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="radio" name="wta-conn" checked={!answers.useTns} onChange={() => set('useTns', false)} /> Por endereço, porta e SID
          </label>
        </div>
        {answers.useTns ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
            <div className="sm:col-span-2 flex items-end gap-2">
              {field('tnsnamesPath', 'Arquivo tnsnames.ora', { width: 'flex-1 min-w-0', mono: true })}
              <button type="button" onClick={() => void wta.pickTnsnames()} className={BTN} title="Escolher o arquivo">
                <FolderOpen className="w-3.5 h-3.5" /> Escolher
              </button>
            </div>
            {field('alias', 'Alias', { list: 'wta-tns-aliases', mono: true })}
            <datalist id="wta-tns-aliases">
              {aliases.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {field('dbHost', 'Endereço do banco', { width: 'col-span-2', mono: true })}
            {field('dbPort', 'Porta', { mono: true })}
            {field('dbSid', 'SID / serviço', { mono: true })}
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {field('dbUser', 'Usuário do banco')}
          {field('dbPassword', answers.connectionId ? 'Senha (salva; digite para trocar)' : 'Senha do banco', { type: 'password' })}
          {field('loja', 'Loja')}
          {field('empresa', 'Empresa')}
        </div>
        <p className="text-xs text-muted-foreground">Loja e empresa são as mesmas do login do menu do WinThor. Estes dados ficam lembrados nas Configurações; a senha vem da conexão salva (guardada cifrada) ou é digitada na hora.</p>
      </fieldset>

      <fieldset className="space-y-2" disabled={working}>
        <legend className="text-xs font-semibold text-foreground mb-1">Servidor</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {field('httpPort', 'Porta HTTP', { mono: true })}
          {field('sshPort', 'Porta SSH', { mono: true })}
          {field('rmiPort', 'Porta RMI', { mono: true })}
          {field('brokerPort', 'Porta do mensageiro', { mono: true })}
        </div>
        {field('serverHost', 'IP ou nome do servidor (vazio: localhost; outros PCs precisam do IP)', { mono: true })}
        {field('installPath', 'Pasta de instalação', { mono: true })}
        {!!busyPorts.length && (
          <p className="text-xs text-danger" role="alert">
            Porta em uso neste computador: {busyPorts.join(', ')}. Troque a porta ou pare quem a está usando (um container do WinThor, por exemplo).
          </p>
        )}
      </fieldset>

      {info?.isAdmin === false && <p className="text-xs text-warning">O Hub não está como administrador. A instalação automática precisa; feche e abra com &quot;Executar como administrador&quot;, ou use o instalador.</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void wta.install()} disabled={working || errors.length > 0 || busyPorts.length > 0 || info?.isAdmin === false} className={PRIMARY} title={errors[0]}>
          <Play className="w-3.5 h-3.5" /> Instalar automaticamente
        </button>
        <button type="button" onClick={() => void wta.openInstaller()} disabled={working} className={BTN}>
          <Download className="w-3.5 h-3.5" /> Baixar e abrir o instalador
        </button>
        {errors.length > 0 && <span className="text-xs text-muted-foreground">{errors[0]}</span>}
      </div>

      {progress && working && (
        <p className="text-xs text-foreground" role="status">
          {progress.message}
          {typeof progress.percent === 'number' ? ` (${Math.round(progress.percent)}%)` : ''}
        </p>
      )}

      {result && (
        <div className={`rounded-lg p-3 space-y-1.5 ${result.success ? 'bg-success/10' : 'bg-warning/10'}`} role="status">
          <p className="text-xs text-foreground">
            {result.success
              ? result.apiReady === false && result.dbDown
                ? 'O instalador concluiu e o serviço WinThor foi criado, mas o banco não está respondendo e o WTA depende dele. Ligue o banco (conforme o tnsnames.ora informado) e reinicie o serviço WinThor.'
                : result.apiReady === false && result.hostFixError
                ? `O instalador concluiu e o serviço WinThor foi criado, mas a API do WTA não respondeu. ${result.hostFixError}`
                : result.apiReady === false
                ? 'O instalador concluiu e o serviço WinThor foi criado, mas a API do WTA não respondeu depois de esperar e de reiniciar o serviço duas vezes (o WTA costuma travar na subida). Reinicie o serviço WinThor e confira o karaf.log.'
                : 'Feito: o instalador concluiu e o serviço WinThor foi criado e a API do WTA respondeu.'
              : result.error}
          </p>
          {result.logTail && !result.success && <pre className="text-2xs text-muted-foreground whitespace-pre-wrap break-words max-h-40 overflow-y-auto select-text">{result.logTail}</pre>}
        </div>
      )}

      {guided && (
        <div className="rounded-lg bg-muted/50 p-3 space-y-2" role="status">
          <p className="text-xs text-foreground break-all">
            {!guided.success ? guided.error : guided.opened ? `Instalador aberto: ${guided.file}` : `Baixei, mas o Windows não abriu o arquivo. Abra você: ${guided.file}`}
          </p>
          {guided.success && (
            <table className="w-full text-xs">
              <caption className="text-left text-muted-foreground pb-1">O que digitar em cada tela do instalador:</caption>
              <tbody>
                {wtaGuidedRows(answers).map((row) => (
                  <tr key={`${row.panel}-${row.label}`} className="border-t border-border">
                    <td className="py-1 pr-2 text-muted-foreground whitespace-nowrap">{row.panel}</td>
                    <td className="py-1 pr-2 text-foreground">{row.label}</td>
                    <td className="py-1 font-mono text-foreground break-all select-text">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
};
