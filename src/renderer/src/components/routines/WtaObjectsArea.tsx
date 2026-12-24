import React, { useEffect, useState } from 'react';
import { DatabaseZap, Loader2, Play, RefreshCw, Search } from 'lucide-react';
import type { RoutineItem, WtaMigration } from '../../../../shared/types';
import { isMigrationMissing, isMigrationPending } from '../../../../shared/routineDependencies';
import { canUpdateMigration, useWtaMigrations } from '../../hooks/useWtaMigrations';
import { requestConfirm } from '../ui/confirmService';
import { AREA_GRID, DETAIL_CLASS, EmptyState, FIELD_CLASS, FOOTER_CLASS, LIST_HEAD_CLASS, Note, PANEL_CLASS, PRIMARY_CLASS, SECONDARY_CLASS, Segmented, TOOLBAR_CLASS, VersionJump } from './areaUi';
import { WTA_OBJECT_GRID, WtaMigrationRow } from './WtaMigrationRow';

interface WtaObjectsAreaProps {
  /** Só consulta o WTA quando a área é aberta pela primeira vez. */
  open: boolean;
  /** Rotina 814 no catálogo, se houver, para abrir daqui */
  routine?: RoutineItem;
  onLaunch: (routine: RoutineItem) => void;
  onCountChange?: (label: string | undefined) => void;
}

const ObjectDetail: React.FC<{ item?: WtaMigration; busy: boolean; onUpdate: (m: WtaMigration) => void }> = ({ item, busy, onUpdate }) => {
  if (!item) return <EmptyState>Escolha um objeto da lista para ver o que será feito.</EmptyState>;
  const pending = isMigrationPending(item);
  const installed = isMigrationMissing(item) ? 'nenhuma' : item.versaoAtual;
  return (
    <>
      <div className={DETAIL_CLASS}>
        <div>
          <h2 className="font-mono text-base font-semibold break-words select-text">{item.nome}</h2>
          <p className="text-xs text-muted-foreground">{item.tipo}</p>
        </div>
        {item.descricao && item.descricao !== item.nome && <p>{item.descricao}</p>}
        {pending ? <VersionJump from={installed} to={item.versao} /> : <Note tone="success">Em dia na {item.versaoAtual}.</Note>}
        {pending && !item.updatable && <Note tone="warning">O WTA não permite atualizar este objeto.</Note>}
        {canUpdateMigration(item) && (
          <Note tone="warning">Atualizar altera o banco do WTA, o mesmo que a rotina 814 faz, e o Hub não desfaz. Tabela grande pode levar vários minutos.</Note>
        )}
      </div>
      <div className={FOOTER_CLASS}>
        <button type="button" onClick={() => onUpdate(item)} disabled={busy || !canUpdateMigration(item)} className={`${PRIMARY_CLASS} ml-auto`}>
          Atualizar este objeto
        </button>
      </div>
    </>
  );
};

/** Objetos de banco do WTA (rotina 814): buscar os que o aviso do PCINF000 pede, marcar e atualizar. */
export const WtaObjectsArea: React.FC<WtaObjectsAreaProps> = ({ open, routine, onLaunch, onCountChange }) => {
  const mig = useWtaMigrations(open);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const busy = mig.loading || mig.updating;
  const selectable = mig.visible.filter(canUpdateMigration);
  const allChecked = selectable.length > 0 && selectable.every((m) => mig.selected.has(m.nome));
  const selected = mig.visible.find((m) => m.nome === selectedName) ?? mig.visible[0];

  const pending = mig.items.filter(isMigrationPending).length;
  // A lista vem em páginas: enquanto houver mais, o número é só o que já foi carregado
  const count = mig.items.length > 0 ? `${pending}${mig.hasMore ? '+' : ''} ${pending === 1 && !mig.hasMore ? 'pendente' : 'pendentes'}` : undefined;
  useEffect(() => onCountChange?.(count), [count, onCountChange]);

  const update = async (chosen: WtaMigration[]) => {
    const confirmed = await requestConfirm({
      title: `Atualizar ${chosen.length} objeto(s) do banco do WTA?`,
      message: 'Isso altera o banco do WTA, o mesmo que a rotina 814 faz, e o Hub não desfaz. Use em homologação ou na sua máquina de desenvolvimento.',
      details: (
        <ul className="font-mono text-xs space-y-0.5 max-h-60 overflow-y-auto">
          {chosen.map((m) => (
            <li key={m.nome}>
              {m.nome}: {isMigrationMissing(m) ? 'não instalado' : m.versaoAtual} → {m.versao}
            </li>
          ))}
        </ul>
      ),
      confirmLabel: 'Atualizar',
      tone: 'warning'
    });
    if (confirmed) await mig.update(chosen.map((m) => m.nome));
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {mig.error && <Note tone="danger" role="alert">{mig.error}</Note>}
      {mig.feedback && <Note tone={mig.feedback.ok ? 'success' : 'danger'} role="status">{mig.feedback.text}</Note>}
      <div className={AREA_GRID}>
        <section className={PANEL_CLASS} aria-label="Objetos de banco" data-tour="objetos-814">
          <form
            className={TOOLBAR_CLASS}
            onSubmit={(e) => {
              e.preventDefault();
              void mig.search();
            }}
          >
            <input
              type="text"
              value={mig.query}
              onChange={(e) => mig.setQuery(e.target.value)}
              aria-label="Buscar objetos de banco"
              placeholder="Cole os nomes do aviso: PCMOV, PCNFENT"
              className={`${FIELD_CLASS} flex-1 min-w-48 font-mono`}
            />
            <button type="submit" disabled={busy} className={SECONDARY_CLASS}>
              <Search className="w-3.5 h-3.5" /> Buscar
            </button>
            <Segmented
              label="Quais objetos"
              value={mig.onlyPending ? 'pending' : 'all'}
              options={[{ id: 'pending', label: 'Pendentes' }, { id: 'all', label: 'Todos' }]}
              onChange={(v) => mig.setOnlyPending(v === 'pending')}
            />
            <button type="button" onClick={mig.reload} disabled={busy} className={SECONDARY_CLASS}>
              <RefreshCw className={`w-3.5 h-3.5 ${mig.loading ? 'animate-spin' : ''}`} /> Reconsultar
            </button>
            <button
              type="button"
              onClick={() => routine && onLaunch(routine)}
              disabled={!routine || mig.updating}
              title={routine ? `Abrir ${routine.name}` : 'Rotina 814 não encontrada na pasta das rotinas'}
              className={SECONDARY_CLASS}
            >
              <Play className="w-3.5 h-3.5" /> Abrir a 814
            </button>
          </form>
          <div className="@container flex-1 min-h-0 overflow-y-auto">
            <div className={`${WTA_OBJECT_GRID} ${LIST_HEAD_CLASS} items-center gap-3 px-3.5`}>
              <input
                type="checkbox"
                checked={allChecked}
                disabled={busy || selectable.length === 0}
                onChange={(e) => mig.setAllVisible(e.target.checked)}
                aria-label="Marcar todos os pendentes da lista"
                className="h-4 w-4 rounded border-border"
              />
              <span>Objeto</span>
              <span className="hidden @3xl:block">Tipo</span>
              <span>Instalada</span>
              <span>Vai para</span>
              <span className="hidden @3xl:block">Estado</span>
            </div>
            <ul>
              {mig.visible.map((m) => (
                <WtaMigrationRow key={m.nome} migration={m} active={selected?.nome === m.nome} checked={mig.selected.has(m.nome)} disabled={busy} onToggle={mig.toggle} onSelect={setSelectedName} />
              ))}
            </ul>
            {mig.visible.length === 0 && (
              <EmptyState>
                {mig.loading
                  ? 'Consultando o WTA…'
                  : mig.items.length > 0
                    ? 'Nenhum pendente entre os objetos carregados.'
                    : mig.error
                      ? 'Sem dados do WTA.'
                      : 'Nenhum objeto encontrado.'}
              </EmptyState>
            )}
            {mig.hasMore && (
              <div className="p-2 flex justify-center">
                <button type="button" onClick={mig.loadMore} disabled={busy} className={SECONDARY_CLASS}>
                  {mig.loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Carregar mais
                </button>
              </div>
            )}
          </div>
          <div className={FOOTER_CLASS}>
            {mig.selected.size > 0 ? (
              <>
                <span><strong>{mig.selected.size}</strong> marcado(s)</span>
                <button type="button" onClick={mig.clearSelection} disabled={busy} className="text-xs text-muted-foreground underline cursor-pointer">Limpar</button>
              </>
            ) : (
              <span className="text-muted-foreground">{mig.visible.length} na lista, de {mig.items.length} carregado(s). A marcação fica ao fazer outra busca.</span>
            )}
            <button type="button" onClick={() => void update([...mig.selected.values()])} disabled={busy || mig.selected.size === 0} className={`${PRIMARY_CLASS} ml-auto`}>
              {mig.updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DatabaseZap className="w-3.5 h-3.5" />}
              {mig.updating ? 'Atualizando…' : `Atualizar ${mig.selected.size || ''}`}
            </button>
          </div>
        </section>
        <aside className={PANEL_CLASS} aria-label="Objeto escolhido">
          <ObjectDetail item={selected} busy={busy} onUpdate={(m) => void update([m])} />
        </aside>
      </div>
    </div>
  );
};
