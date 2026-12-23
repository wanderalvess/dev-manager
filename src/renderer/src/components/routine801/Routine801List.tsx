import React from 'react';
import { channelLabel, isReleased, type Routine801Service } from '../../../../shared/routine801Services';
import type { Routine801ServicesState } from '../../hooks/routine801/useRoutine801Services';
import { EmptyState, LIST_HEAD_CLASS, rowClass, SECONDARY_CLASS } from '../routines/areaUi';

const GRID = 'grid grid-cols-[18px_minmax(0,1fr)_6.5rem_7.5rem] @3xl:grid-cols-[18px_minmax(0,1fr)_7.5rem_13rem_6rem]';

/** "1296 - Contas a receber" → "Contas a receber": o número já aparece antes. */
export const serviceTitle = (s: Routine801Service) => s.descricao.replace(/^\d+\s*-\s*/, '') || s.nome;

export const Routine801ListView: React.FC<{ services: Routine801ServicesState; disabled: boolean }> = ({ services: st, disabled }) => {
  const { list, visible, catalog } = st;
  const loading = list === 'current' ? st.loadingInstalled : catalog.isLoading;

  const empty = () => {
    if (loading) return <EmptyState>{list === 'current' ? 'Perguntando ao Karaf o que está instalado…' : 'Consultando o WTA…'}</EmptyState>;
    if (list === 'current' && st.installed && !st.installed.installed) {
      return (
        <EmptyState>
          <p className="text-foreground font-semibold">Sem a lista de instalados</p>
          <p>{st.installed.reason}</p>
          <button type="button" onClick={() => void st.refresh()} className={SECONDARY_CLASS}>Tentar de novo</button>
        </EmptyState>
      );
    }
    // Mesmo com o aviso dispensado: sem resposta do WTA, a lista vazia não quer dizer "tudo em dia"
    if (!catalog.connectionHealth?.ok || (list !== 'current' && catalog.missing[list])) return <EmptyState>Sem dados do WTA.</EmptyState>;
    if (st.search || st.onlyReleased) {
      const { elsewhere } = st;
      return (
        <EmptyState>
          <p>Nenhum serviço com estes filtros.</p>
          {elsewhere && (
            <button type="button" onClick={() => st.setList(elsewhere)} className={SECONDARY_CLASS}>
              Ver em {elsewhere === 'updates' ? 'Para atualizar' : 'Disponíveis'}
            </button>
          )}
        </EmptyState>
      );
    }
    return <EmptyState>{list === 'updates' ? 'O WTA não tem versão nova para os serviços instalados.' : 'Nada nesta lista.'}</EmptyState>;
  };

  return (
    <div className="@container flex-1 min-h-0 overflow-y-auto">
      <div className={`${GRID} ${LIST_HEAD_CLASS} items-center gap-3 px-3.5`}>
        <span />
        <span>Serviço</span>
        <span>Instalada</span>
        <span>{list === 'current' ? 'Estado' : 'Vai para'}</span>
        <span className="hidden @3xl:block">Módulo</span>
      </div>
      {visible.length === 0 && empty()}
      <ul>
        {visible.map((s) => {
          const version = st.versionOf(s);
          return (
            <li key={s.nome} className={`${GRID} ${rowClass(st.selected?.nome === s.nome)}`}>
              <input
                type="checkbox"
                checked={st.marked.has(s.nome)}
                disabled={disabled || !version}
                onChange={() => st.toggle(s.nome)}
                aria-label={`Marcar ${s.nome}`}
                className="h-4 w-4 rounded border-border disabled:opacity-30"
              />
              <button type="button" onClick={() => st.select(s.nome)} aria-current={st.selected?.nome === s.nome} className="min-w-0 text-left cursor-pointer">
                <span className="block truncate text-foreground" title={s.descricao}>
                  {s.codigoRotina > 0 && <strong>{s.codigoRotina} </strong>}
                  {serviceTitle(s)}
                </span>
                {serviceTitle(s) !== s.nome && <span className="block truncate font-mono text-xs text-muted-foreground">{s.nome}</span>}
              </button>
              <span className="font-mono text-xs text-foreground truncate">{s.instalada ?? <span className="font-sans text-muted-foreground">não instalado</span>}</span>
              {version ? (
                <span className="min-w-0 @3xl:flex @3xl:items-baseline @3xl:gap-2">
                  <span className="block font-mono text-xs text-foreground truncate">{version.versao}</span>
                  <span className={`block text-xs ${isReleased(version) ? 'text-success' : 'text-warning'}`}>{channelLabel(version.status)}</span>
                </span>
              ) : (
                <span className="text-xs text-success">{list === 'current' ? 'em dia' : <span className="text-danger">só bloqueadas</span>}</span>
              )}
              <span className="hidden @3xl:block text-xs text-muted-foreground">{s.codigoModulo > 0 ? `Módulo ${s.codigoModulo}` : list === 'current' ? '' : 'Geral'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
