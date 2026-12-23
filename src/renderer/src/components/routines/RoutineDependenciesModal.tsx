import React from 'react';
import { DatabaseZap, Loader2, Play, RefreshCw, Search } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { requestConfirm } from '../ui/confirmService';
import type { RoutineItem } from '../../../../shared/types';
import { canUpdateMigration, useWtaMigrations } from '../../hooks/useWtaMigrations';
import { WtaMigrationRow } from './WtaMigrationRow';

interface RoutineDependenciesModalProps {
  open: boolean;
  onClose: () => void;
  /** Rotina 814 no catálogo, se houver, para abrir daqui */
  routine?: RoutineItem;
  onLaunch: (routine: RoutineItem) => void;
}

const BUTTON_CLASS =
  'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all';
const SECONDARY_CLASS = `${BUTTON_CLASS} bg-card hover:bg-muted border border-border/80 text-foreground`;

/** Objetos de banco do WTA (rotina 814): buscar os que o aviso do PCINF000 pede, marcar e atualizar. */
export const RoutineDependenciesModal: React.FC<RoutineDependenciesModalProps> = ({ open, onClose, routine, onLaunch }) => {
  const mig = useWtaMigrations(open);
  const busy = mig.loading || mig.updating;
  const selectable = mig.visible.filter(canUpdateMigration);
  const allChecked = selectable.length > 0 && selectable.every((m) => mig.selected.has(m.nome));

  const handleUpdate = async () => {
    const chosen = [...mig.selected.values()];
    const confirmed = await requestConfirm({
      title: `Atualizar ${chosen.length} objeto(s) do banco do WTA?`,
      message:
        'Isso altera o banco do WTA, o mesmo que a rotina 814 faz, e o Hub não desfaz. Use em homologação ou na sua máquina de desenvolvimento.',
      details: (
        <ul className="font-mono text-xs space-y-0.5 max-h-60 overflow-y-auto">
          {chosen.map((m) => (
            <li key={m.nome}>
              {m.nome}: {m.versaoAtual} → {m.versao}
            </li>
          ))}
        </ul>
      ),
      confirmLabel: 'Atualizar',
      tone: 'warning'
    });
    if (confirmed) await mig.update(chosen.map((m) => m.nome));
  };

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
      <button type="button" onClick={mig.reload} disabled={busy} className={SECONDARY_CLASS}>
        <RefreshCw className={`w-3.5 h-3.5 ${mig.loading ? 'animate-spin' : ''}`} /> Reconsultar
      </button>
      <div className="flex items-center gap-2">
        {mig.selected.size > 0 && (
          <button type="button" onClick={mig.clearSelection} disabled={busy} className="text-xs text-muted-foreground hover:text-foreground underline cursor-pointer px-2">
            Limpar seleção
          </button>
        )}
        <button
          type="button"
          onClick={() => routine && onLaunch(routine)}
          disabled={!routine || mig.updating}
          title={routine ? `Abrir ${routine.name}` : 'Rotina 814 não encontrada na pasta das rotinas'}
          className={SECONDARY_CLASS}
        >
          <Play className="w-3.5 h-3.5 text-primary" /> Abrir rotina 814
        </button>
        <button
          type="button"
          onClick={handleUpdate}
          disabled={busy || mig.selected.size === 0}
          className={`${BUTTON_CLASS} bg-primary text-primary-foreground hover:bg-primary/90`}
        >
          {mig.updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DatabaseZap className="w-3.5 h-3.5" />}
          {mig.updating ? 'Atualizando…' : `Atualizar selecionados (${mig.selected.size})`}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Rotina 814: objetos de banco"
      description="Se o WinThor avisar “É necessário atualizar as rotinas abaixo”, busque aqui os objetos da lista, marque e atualize."
      icon={<DatabaseZap className="w-4 h-4 text-primary" />}
      footer={footer}
      dismissible={!mig.updating}
    >
      <div className="space-y-3">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void mig.search();
          }}
        >
          <input
            type="text"
            data-autofocus
            value={mig.query}
            onChange={(e) => mig.setQuery(e.target.value)}
            aria-label="Buscar objetos de banco"
            placeholder="Ex: PKG_DADOSBANCARIOS, PCMOV, PCNFENT"
            className="flex-1 min-w-60 bg-card border border-input rounded-[10px] px-3 py-2 text-sm font-mono text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
          <button type="submit" disabled={busy} className={`${SECONDARY_CLASS} py-2.5`}>
            <Search className="w-3.5 h-3.5" /> Buscar
          </button>
          <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer px-1">
            <input type="checkbox" checked={mig.onlyPending} onChange={(e) => mig.setOnlyPending(e.target.checked)} className="h-4 w-4 rounded border-border" />
            Só pendentes
          </label>
        </form>

        {mig.error && <div role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">{mig.error}</div>}
        {mig.feedback && (
          <div role="status" className={`rounded-lg px-3 py-2 text-xs break-words ${mig.feedback.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
            {mig.feedback.text}
          </div>
        )}

        <div className="rounded-xl border border-border overflow-hidden">
          <div className="grid grid-cols-[auto_auto_minmax(0,1fr)_8rem_7rem_7rem] items-center gap-3 px-3 py-2 bg-muted/40 border-b border-border text-2xs font-bold text-muted-foreground">
            <input
              type="checkbox"
              checked={allChecked}
              disabled={busy || selectable.length === 0}
              onChange={(e) => mig.setAllVisible(e.target.checked)}
              aria-label="Marcar todos os pendentes da lista"
              className="h-4 w-4 rounded border-border"
            />
            <span className="w-4" />
            <span>Objeto</span>
            <span>Tipo</span>
            <span>Instalada</span>
            <span>Disponível</span>
          </div>
          <ul className="h-[42vh] overflow-y-auto divide-y divide-border/60">
            {mig.visible.map((m) => (
              <WtaMigrationRow key={m.nome} migration={m} active={false} onSelect={() => mig.toggle(m)} checked={mig.selected.has(m.nome)} disabled={busy} onToggle={mig.toggle} />
            ))}
            {mig.visible.length === 0 && (
              <li className="px-3 py-8 text-center text-xs text-muted-foreground">
                {mig.loading
                  ? 'Consultando o WTA…'
                  : mig.items.length > 0
                    ? 'Nenhum pendente entre os objetos carregados.'
                    : mig.error
                      ? 'Sem dados do WTA.'
                      : 'Nenhum objeto encontrado.'}
              </li>
            )}
            {mig.hasMore && (
              <li className="p-2 flex justify-center">
                <button type="button" onClick={mig.loadMore} disabled={busy} className={SECONDARY_CLASS}>
                  {mig.loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Carregar mais
                </button>
              </li>
            )}
          </ul>
        </div>
        <p className="text-2xs text-muted-foreground">
          {mig.visible.length} na lista, de {mig.items.length} carregado(s). A seleção é mantida ao fazer outra busca.
        </p>
      </div>
    </Modal>
  );
};
