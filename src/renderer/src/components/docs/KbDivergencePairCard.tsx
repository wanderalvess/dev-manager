import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import type { KbDivergencePair } from '../../../../shared/knowledgeBaseTypes';
import {
  DIVERGENCE_STATUS_LABEL,
  formatSimilarity,
  routesFirst,
  shortDocName,
  tdnOnlyInformative
} from '../../utils/kbDivergenceView';

const TONE: Record<KbDivergencePair['status'], string> = {
  diverges: 'bg-destructive/10 text-destructive border-destructive/40',
  review: 'bg-warning/10 text-warning border-warning/40',
  aligned: 'bg-success/10 text-success border-success/40'
};

const Chips: React.FC<{ items: string[]; empty: string }> = ({ items, empty }) =>
  items.length === 0 ? (
    <span className="text-2xs text-muted-foreground">{empty}</span>
  ) : (
    <div className="flex flex-wrap gap-1">
      {routesFirst(items).map((item) => (
        <span
          key={item}
          className={`px-1.5 py-0.5 rounded font-mono text-2xs ${item.startsWith('/') ? 'bg-primary/10 text-primary' : 'bg-muted text-foreground'}`}
        >
          {item}
        </span>
      ))}
    </div>
  );

const Section: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <div className="space-y-1">
    <div className="text-2xs font-bold text-foreground">
      {title} {hint && <span className="font-normal text-muted-foreground">· {hint}</span>}
    </div>
    {children}
  </div>
);

interface KbDivergencePairCardProps {
  pair: KbDivergencePair;
}

/** Um par documento-de-código × página-do-TDN, com o que existe só de cada lado. */
export const KbDivergencePairCard: React.FC<KbDivergencePairCardProps> = ({ pair }) => {
  const [open, setOpen] = useState(pair.status === 'diverges');
  const tdnInfo = tdnOnlyInformative(pair);
  const infoCode = pair.informativeOnlyInCode ?? [];
  const hasInfo = tdnInfo.length > 0 || infoCode.length > 0;

  return (
    <div className="cockpit-panel rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer"
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
        <span className={`px-2 py-0.5 rounded-md border text-2xs font-bold shrink-0 ${TONE[pair.status]}`}>
          {DIVERGENCE_STATUS_LABEL[pair.status]} · {formatSimilarity(pair.similarity)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-foreground truncate">{shortDocName(pair.code.externalId)}</span>
          <span className="block text-2xs text-muted-foreground truncate">
            {pair.code.module ?? 'código'} ↔ {pair.tdn.title}
          </span>
        </span>
        <span className="text-2xs text-muted-foreground shrink-0">{pair.shared} em comum</span>
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border">
          <Section title="Só no código" hint="o TDN não menciona">
            <Chips items={pair.onlyInCode} empty="nada" />
          </Section>
          <Section title="Só no TDN" hint="o código documentado não tem">
            <Chips items={pair.onlyInTdn} empty="nada" />
          </Section>
          {hasInfo && (
            <Section title="Campos padrão de resposta (informativo)" hint="não entram na nota, mas confira">
              {tdnInfo.length > 0 && (
                <div className="space-y-1">
                  <span className="text-2xs text-muted-foreground">O TDN cita e o código não devolve:</span>
                  <Chips items={tdnInfo} empty="" />
                </div>
              )}
              {infoCode.length > 0 && (
                <div className="space-y-1">
                  <span className="text-2xs text-muted-foreground">O código tem e o TDN não cita:</span>
                  <Chips items={infoCode} empty="" />
                </div>
              )}
            </Section>
          )}
          {pair.sharedItems && pair.sharedItems.length > 0 && (
            <details>
              <summary className="text-2xs text-muted-foreground cursor-pointer">Em comum ({pair.shared})</summary>
              <div className="mt-1">
                <Chips items={pair.sharedItems} empty="" />
              </div>
            </details>
          )}
          {pair.tdn.sourceUrl && /^https?:\/\//.test(pair.tdn.sourceUrl) && (
            <button
              type="button"
              onClick={() => window.electronAPI.openExternal(pair.tdn.sourceUrl as string)}
              className="inline-flex items-center gap-1 text-2xs text-primary hover:underline cursor-pointer"
            >
              Abrir a página do TDN <ExternalLink className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
