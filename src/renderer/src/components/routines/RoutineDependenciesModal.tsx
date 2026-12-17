import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Play, RefreshCw, DatabaseZap } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { requestConfirm } from '../ui/confirmService';
import type { RoutineDependenciesResult, RoutineItem } from '../../../../shared/types';
import { isMigrationPending } from '../../../../shared/routineDependencies';

interface RoutineDependenciesModalProps {
  open: boolean;
  onClose: () => void;
  /** Código da rotina (ex.: "814") */
  routineCode: string;
  /** Executável da rotina no catálogo, se houver, para abrir daqui */
  routine?: RoutineItem;
  onLaunch: (routine: RoutineItem) => void;
}

const BUTTON_CLASS =
  'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all';

export const RoutineDependenciesModal: React.FC<RoutineDependenciesModalProps> = ({
  open,
  onClose,
  routineCode,
  routine,
  onLaunch
}) => {
  const [deps, setDeps] = useState<RoutineDependenciesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDeps(await window.electronAPI.getRoutineDependencies(routineCode));
    } catch (err) {
      setDeps({
        success: false,
        routine: routineCode,
        items: [],
        notFound: [],
        message: `Não foi possível consultar as dependências: ${(err as Error)?.message || 'erro desconhecido'}.`
      });
    } finally {
      setLoading(false);
    }
  }, [routineCode]);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      void load();
    }
  }, [open, load]);

  const pendingCount = deps?.items.filter((m) => isMigrationPending(m) && m.updatable).length ?? 0;

  const handleUpdate = async () => {
    const pending = deps?.items.filter((m) => isMigrationPending(m) && m.updatable) ?? [];
    const confirmed = await requestConfirm({
      title: `Atualizar ${pending.length} objeto(s) do banco do WTA?`,
      message:
        'Isso altera o banco do WTA, o mesmo que o botão "Atualizar dependências" do PCINF000 faz. Use em homologação ou na sua máquina de desenvolvimento, e só se o aviso da rotina pedir.',
      details: (
        <ul className="font-mono text-xs space-y-0.5">
          {pending.map((m) => (
            <li key={m.nome}>
              {m.nome}: {m.versaoAtual} → {m.versao}
            </li>
          ))}
        </ul>
      ),
      confirmLabel: 'Atualizar',
      tone: 'warning'
    });
    if (!confirmed) return;
    setUpdating(true);
    setFeedback(null);
    try {
      const res = await window.electronAPI.updateRoutineDependencies(routineCode);
      setFeedback({ ok: res.success, text: res.failed.length ? `${res.message} ${res.failed.map((f) => `${f.nome}: ${f.error}`).join('; ')}` : res.message });
      await load();
    } finally {
      setUpdating(false);
    }
  };

  const footer = (
    <div className="flex items-center justify-between gap-2 w-full">
      <button type="button" onClick={load} disabled={loading || updating} className={`${BUTTON_CLASS} bg-card hover:bg-muted border border-border/80 text-foreground`}>
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Reconsultar
      </button>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => routine && onLaunch(routine)}
          disabled={!routine || updating}
          title={routine ? `Abrir ${routine.name}` : `Rotina ${routineCode} não encontrada na pasta das rotinas`}
          className={`${BUTTON_CLASS} bg-card hover:bg-muted border border-border/80 text-foreground`}
        >
          <Play className="w-3.5 h-3.5 text-primary" /> Abrir rotina {routineCode}
        </button>
        <button
          type="button"
          onClick={handleUpdate}
          disabled={updating || loading || pendingCount === 0}
          className={`${BUTTON_CLASS} bg-primary/10 hover:bg-primary/20 text-primary`}
        >
          <DatabaseZap className="w-3.5 h-3.5" /> {updating ? 'Atualizando…' : 'Atualizar dependências'}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Rotina ${routineCode}: dependências`}
      description="Objetos de banco que impedem a rotina de abrir (aviso “É necessário atualizar as rotinas abaixo”)."
      icon={<DatabaseZap className="w-4 h-4 text-primary" />}
      footer={footer}
      dismissible={!updating}
    >
      <div className="space-y-3 text-sm">
        {deps && !deps.success && (
          <div className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">{deps.message}</div>
        )}
        {deps?.items.map((m) => {
          const pending = isMigrationPending(m);
          return (
            <div key={m.nome} className="flex items-center gap-3 rounded-lg border border-border/80 px-3 py-2">
              {pending ? <AlertTriangle className="w-4 h-4 text-warning shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
              <div className="min-w-0 flex-1">
                <div className="font-mono text-xs text-foreground">{m.nome}</div>
                <div className="text-xs text-muted-foreground truncate">{m.descricao}</div>
              </div>
              <div className="text-xs text-muted-foreground text-right font-mono">
                <div>instalada {m.versaoAtual}</div>
                <div>disponível {m.versao}</div>
              </div>
            </div>
          );
        })}
        {deps?.notFound.length ? (
          <div className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            O WTA não retornou: {deps.notFound.join(', ')}.
          </div>
        ) : null}
        {loading && !deps && <div className="text-xs text-muted-foreground">Consultando o WTA…</div>}
        {feedback && (
          <div className={`rounded-lg px-3 py-2 text-xs ${feedback.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
            {feedback.text}
          </div>
        )}
      </div>
    </Modal>
  );
};
