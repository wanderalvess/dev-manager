import React from 'react';
import type { DependencySituation, Routine801DependencyCheck, Routine801Plan } from '../../../../shared/routine801Plan';

const SITUATION: Record<DependencySituation, { label: string; className: string }> = {
  ok: { label: 'já atende', className: 'text-success' },
  along: { label: 'vai junto', className: 'text-primary' },
  bundled: { label: 'vem no mesmo repositório', className: 'text-muted-foreground' },
  conflict: { label: 'impede', className: 'text-danger' },
  unknown: { label: 'não conferida', className: 'text-warning' }
};

const ORDER: DependencySituation[] = ['conflict', 'along', 'unknown', 'ok', 'bundled'];

const CheckRow: React.FC<{ check: Routine801DependencyCheck; showItem: boolean }> = ({ check, showItem }) => {
  const s = SITUATION[check.situation];
  return (
    <li className="flex items-start gap-3 px-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block font-mono text-xs break-words">{check.nome}</span>
        <span className="block text-xs text-muted-foreground">
          {showItem && `${check.item} `}
          exige {check.faixa ? <span className="font-mono">{check.faixa}</span> : 'qualquer versão'}
          {check.detail && `; ${check.detail}`}
        </span>
      </span>
      <span className={`shrink-0 text-right text-xs font-semibold ${s.className}`}>
        {s.label}
        {check.versao && <span className="block font-mono font-normal text-muted-foreground">{check.versao}</span>}
      </span>
    </li>
  );
};

/** O que cada serviço declara precisar e como está hoje: o que impede vem primeiro. */
export const Routine801PlanChecks: React.FC<{ plan: Routine801Plan; showItem?: boolean }> = ({ plan, showItem = false }) => {
  const checks = [...plan.checks].sort((a, b) => ORDER.indexOf(a.situation) - ORDER.indexOf(b.situation));
  return (
    <div className="space-y-2">
      {plan.conflicts.length > 0 && (
        <div role="alert" className="rounded-[10px] bg-danger/10 px-3 py-2 text-[13px]">
          <p className="font-semibold text-danger">Não dá para instalar assim</p>
          <ul className="mt-1 list-disc pl-4 space-y-0.5 break-words">{plan.conflicts.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}
      {plan.unverified.length > 0 && (
        <div className="rounded-[10px] bg-warning/10 px-3 py-2 text-[13px]">
          <p className="font-semibold text-warning">Não conferido</p>
          <ul className="mt-1 list-disc pl-4 space-y-0.5 break-words">{plan.unverified.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}
      {checks.length > 0 ? (
        <ul className="max-h-60 overflow-y-auto rounded-[10px] border border-border divide-y divide-border/60">
          {checks.map((c) => <CheckRow key={`${c.item}>${c.nome}>${c.faixa}`} check={c} showItem={showItem} />)}
        </ul>
      ) : (
        plan.unverified.length === 0 && plan.conflicts.length === 0 && <p className="text-[13px] text-muted-foreground">Nenhuma declarada no features.xml desta versão.</p>
      )}
    </div>
  );
};
