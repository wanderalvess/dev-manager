import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, DatabaseZap, Loader2, Play, XCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import type { RoutineItem } from '../../../../shared/types';
import { compareWtaVersions, isMigrationMissing } from '../../../../shared/routineDependencies';
import type { RequirementsPrompt } from '../../hooks/routines/useRoutineRequirements';

interface RoutineRequirementsModalProps {
  prompt: RequirementsPrompt;
  onClose: () => void;
  onLaunch: (routine: RoutineItem) => void;
}

type RowState = { status: 'running' | 'done' } | { status: 'failed'; error: string };
type Pending = RequirementsPrompt['result']['pending'][number];

const BUTTON_CLASS =
  'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all';
const GRID = 'grid grid-cols-[auto_minmax(0,1fr)_7rem_7rem_7rem] items-center gap-3 px-3 py-2';

/** Por que o Hub não consegue resolver este objeto (ou `null` se consegue). */
function blockedReason({ requirement, migration }: Pending): string | null {
  if (!migration) return 'o WTA não conhece este objeto';
  if (compareWtaVersions(migration.versao, requirement.versao) < 0) return `o WTA só tem a ${migration.versao}: atualize o WTA`;
  return migration.updatable ? null : 'o WTA não permite atualizar este objeto';
}

const RowIcon: React.FC<{ state?: RowState; blocked: boolean }> = ({ state, blocked }) => {
  if (state?.status === 'running') return <Loader2 className="w-4 h-4 animate-spin text-primary" />;
  if (state?.status === 'done') return <CheckCircle2 className="w-4 h-4 text-success" />;
  if (state?.status === 'failed' || blocked) return <XCircle className="w-4 h-4 text-danger" />;
  return <AlertTriangle className="w-4 h-4 text-warning" />;
};

/** O que falta no banco para a rotina abrir (o aviso do PCINF000): atualiza só isso e abre. */
export const RoutineRequirementsModal: React.FC<RoutineRequirementsModalProps> = ({ prompt, onClose, onLaunch }) => {
  const { routine, result, alreadyOpened } = prompt;
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [updating, setUpdating] = useState(false);
  const updatable = result.pending.filter((p) => !blockedReason(p));
  const todo = updatable.filter((p) => rows[p.requirement.alvo]?.status !== 'done');
  const doneCount = updatable.length - todo.length;
  // Com objeto que só se resolve fora do Hub, atualizar não basta: quem decide abrir é o usuário
  const hasBlocked = updatable.length < result.pending.length;
  const title = routine.name.replace(/\.(pc|exe)$/i, '');

  const handleUpdate = async () => {
    setUpdating(true);
    let failures = 0;
    // Um por chamada, na ordem do .DEP: mostra o andamento e uma falha não perde o que já foi feito
    for (const { requirement } of todo) {
      const nome = requirement.alvo;
      setRows((prev) => ({ ...prev, [nome]: { status: 'running' } }));
      let state: RowState;
      try {
        const res = await window.electronAPI.updateWtaMigrations([nome]);
        state = res.success ? { status: 'done' } : { status: 'failed', error: res.failed[0]?.error || res.message };
      } catch (err) {
        state = { status: 'failed', error: (err as Error)?.message || 'erro desconhecido' };
      }
      if (state.status === 'failed') failures++;
      setRows((prev) => ({ ...prev, [nome]: state }));
    }
    setUpdating(false);
    if (failures === 0 && !hasBlocked) onLaunch(routine);
  };

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
      <span className="text-2xs text-muted-foreground" role="status">
        {updating ? `Atualizando ${doneCount + 1} de ${updatable.length}. Não feche o Hub.` : `${result.okCount} objeto(s) já estão na versão exigida.`}
      </span>
      <div className="flex items-center gap-2">
        {/* Foco no que não altera o banco: um Enter repetido ao abrir a rotina não pode atualizar nada */}
        <button type="button" data-autofocus onClick={() => onLaunch(routine)} disabled={updating} className={`${BUTTON_CLASS} bg-card hover:bg-muted border border-border/80 text-foreground`}>
          <Play className="w-3.5 h-3.5 text-primary" /> {doneCount > 0 ? 'Abrir assim mesmo' : 'Abrir sem atualizar'}
        </button>
        <button
          type="button"
          onClick={handleUpdate}
          disabled={updating || todo.length === 0}
          className={`${BUTTON_CLASS} bg-primary text-primary-foreground hover:bg-primary/90`}
        >
          {updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DatabaseZap className="w-3.5 h-3.5" />}
          {updating ? 'Atualizando…' : `Atualizar ${todo.length}${hasBlocked ? '' : ' e abrir'}`}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`${title}: falta atualizar ${result.pending.length} objeto(s) do banco`}
      description="A rotina exige estas versões para abrir. É a mesma lista do aviso “É necessário atualizar as rotinas abaixo” do WinThor."
      icon={<DatabaseZap className="w-4 h-4 text-primary" />}
      footer={footer}
      dismissible={!updating}
    >
      <div className="space-y-3">
        {alreadyOpened && (
          <div className="rounded-lg bg-info/10 px-3 py-2 text-xs text-foreground">Feche o aviso do WinThor antes de atualizar por aqui.</div>
        )}
        <div className="rounded-lg bg-warning/10 px-3 py-2 text-xs text-foreground">
          Atualizar <strong>altera o banco do WTA</strong> e o Hub não desfaz. Use em homologação ou na sua máquina de desenvolvimento.
        </div>

        <div className="rounded-xl border border-border overflow-hidden">
          <div className={`${GRID} bg-muted/40 border-b border-border text-2xs font-bold text-muted-foreground`}>
            <span className="w-4" />
            <span>Objeto</span>
            <span>Instalada</span>
            <span>Exigida</span>
            <span>Vai para</span>
          </div>
          <ul className="max-h-[42vh] overflow-y-auto divide-y divide-border/60">
            {result.pending.map((p) => {
              const { requirement: r, migration: m } = p;
              const state = rows[r.alvo];
              const blocked = blockedReason(p);
              const problem = state?.status === 'failed' ? state.error : blocked;
              return (
                <li key={r.alvo} className={`${GRID} text-xs`}>
                  <RowIcon state={state} blocked={!!blocked} />
                  <span className="min-w-0">
                    <span className="block font-mono font-bold text-foreground truncate" title={r.alvo}>{r.alvo}</span>
                    {problem && <span className="block text-2xs text-danger break-words">{problem}</span>}
                  </span>
                  <span className="font-mono text-muted-foreground">{!m ? '—' : isMigrationMissing(m) ? 'não instalado' : m.versaoAtual}</span>
                  <span className="font-mono text-foreground">{r.versao}</span>
                  <span className="font-mono text-foreground">{m && !blocked ? m.versao : '—'}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {result.legacy.length > 0 && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">
              {result.legacy.length} exigência(s) de rotinas antigas (como a PCINFTAB) não são conferidas pelo Hub. Se faltar alguma, o WinThor avisa ao abrir.
            </summary>
            <ul className="mt-2 max-h-40 overflow-y-auto space-y-0.5 text-2xs">
              {result.legacy.map((r) => (
                <li key={`${r.alvo}|${r.opcao}`}>
                  <span className="font-mono text-foreground">{r.alvo} opção {r.opcao}</span>, versão {r.versao}: {r.descricao}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Modal>
  );
};
