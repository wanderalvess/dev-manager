import React from 'react';
import { Loader2 } from 'lucide-react';
import { channelLabel, isReleased } from '../../../../shared/routine801Services';
import { catalogRepoFor } from '../../../../shared/infrVersionManifest';
import type { Routine801CatalogResponse } from '../../../../shared/types';
import type { Routine801InstallState, Routine801Via } from '../../hooks/routine801/useRoutine801Install';
import type { Routine801ServicesState } from '../../hooks/routine801/useRoutine801Services';
import { buildKarafInstallCommandsUi } from '../../utils/routine801UiUtils';
import { CopyButton } from '../quality/scenarios/CopyButton';
import { DETAIL_CLASS, EmptyState, FOOTER_CLASS, Note, PRIMARY_CLASS, SECONDARY_CLASS, VersionJump } from '../routines/areaUi';
import { Routine801PlanChecks } from './Routine801PlanChecks';
import { serviceTitle } from './Routine801List';

interface Routine801DetailProps {
  services: Routine801ServicesState;
  install: Routine801InstallState;
  catalog: Routine801CatalogResponse;
  /** WTA fixado por outra tela: o console do Karaf configurado pode ser de outro ambiente. */
  apiOnly: boolean;
  onRegister: () => void;
}

export const Routine801Detail: React.FC<Routine801DetailProps> = ({ services, install, catalog, apiOnly, onRegister }) => {
  const s = services.selected;
  if (!s) return <EmptyState>Escolha um serviço da lista para ver as versões e o que será feito.</EmptyState>;
  const version = services.versionOf(s);

  if (!version) {
    return (
      <div className={DETAIL_CLASS}>
        <div>
          <h2 className="text-base font-semibold break-words">{serviceTitle(s)}</h2>
          <p className="font-mono text-xs text-muted-foreground break-words">{s.nome}</p>
        </div>
        {s.versoes.length === 0 ? (
          <Note tone="success">Em dia na {s.instalada}: o WTA não tem versão nova para este serviço.</Note>
        ) : (
          <Note tone="warning">Todas as versões deste serviço estão bloqueadas na 801.</Note>
        )}
      </div>
    );
  }

  const repoUrl = catalogRepoFor(version.nome, version.versao, catalog) ?? version.featureMavenUrl;
  const commandText = buildKarafInstallCommandsUi({ ...version, featureMavenUrl: repoUrl }).fullSnippet;
  const check = install.checkOf(version);
  const checking = install.isChecking(version);
  const verb = s.instalada ? 'Atualizar' : 'Instalar';

  return (
    <>
      <div className={DETAIL_CLASS}>
        <div>
          <h2 className="text-base font-semibold break-words">
            {s.codigoRotina > 0 && `${s.codigoRotina} `}
            {serviceTitle(s)}
          </h2>
          <p className="font-mono text-xs text-muted-foreground break-words select-text">{s.nome}</p>
        </div>
        <VersionJump from={s.instalada ?? 'nenhuma'} to={version.versao} />
        {!isReleased(version) && (
          <Note tone="warning">
            A {version.versao} está como {channelLabel(version.status)}
            {s.versoes.some(isReleased) ? '.' : ', e não há versão liberada deste serviço.'}
          </Note>
        )}

        <section aria-label="Versões" className="space-y-1.5">
          <h3 className="font-semibold">Versões <span className="font-normal text-xs text-muted-foreground">{s.versoes.length} no catálogo</span></h3>
          <div className="max-h-56 overflow-y-auto rounded-[10px] border border-border divide-y divide-border/60">
            {s.versoes.map((v) => {
              const label = channelLabel(v.status);
              return (
                <label key={v.versao} className={`flex items-center gap-2.5 px-3 py-1.5 ${label === 'bloqueada' ? 'opacity-60' : 'cursor-pointer hover:bg-muted/50'}`}>
                  <input type="radio" name="routine801-version" checked={v.versao === version.versao} disabled={label === 'bloqueada' || install.busy} onChange={() => services.pickVersion(s.nome, v.versao)} />
                  <span className="flex-1 font-mono text-xs">{v.versao}</span>
                  <span className={`text-xs ${isReleased(v) ? 'text-success' : label === 'bloqueada' ? 'text-danger' : 'text-warning'}`}>{label}</span>
                </label>
              );
            })}
          </div>
        </section>

        <section aria-label="Dependências" className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">Dependências</h3>
            <button type="button" onClick={() => void install.check(version)} disabled={install.checkingKey !== null || install.busy} className={SECONDARY_CLASS}>
              {checking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {checking ? 'Conferindo…' : check ? 'Conferir de novo' : 'Conferir agora'}
            </button>
          </div>
          {!check ? (
            <p className="text-muted-foreground">O Hub também confere antes de instalar e mostra o que vai junto e o que impede.</p>
          ) : 'error' in check ? (
            <Note tone="danger" role="alert">{check.error}</Note>
          ) : (
            <Routine801PlanChecks plan={check} />
          )}
        </section>

        <details>
          <summary className="cursor-pointer font-semibold">Repositório Maven e comandos do Karaf</summary>
          <div className="mt-2 space-y-2.5">
            <div className="flex items-start gap-2 rounded-[10px] bg-muted px-3 py-2">
              <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-xs select-text">{commandText}</code>
              <CopyButton iconOnly label="Copiar os comandos" getText={() => commandText} done="Comandos copiados." />
            </div>
            {!apiOnly && (
              <button type="button" onClick={onRegister} disabled={install.busy} className={SECONDARY_CLASS} title="Executa só o feature:repo-add, pelo console do Karaf">
                Só registrar o repositório
              </button>
            )}
          </div>
        </details>
      </div>
      <div className={FOOTER_CLASS}>
        {apiOnly ? (
          <span className="text-xs text-muted-foreground">Pela API do WTA</span>
        ) : (
          <select
            aria-label="Como instalar"
            value={install.via}
            disabled={install.busy}
            onChange={(e) => install.setVia(e.target.value as Routine801Via)}
            className="h-9 rounded-[10px] border border-input bg-card px-2 text-xs text-foreground"
          >
            <option value="api">Pela API do WTA</option>
            <option value="karaf_cli">Pelo console do Karaf</option>
          </select>
        )}
        <button type="button" onClick={() => void install.start([version])} disabled={install.busy} className={`${PRIMARY_CLASS} ml-auto`}>
          {verb} este serviço
        </button>
      </div>
    </>
  );
};
