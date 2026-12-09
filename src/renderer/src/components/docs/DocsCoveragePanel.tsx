import React, { useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useKbLinks } from '../../hooks/docs/useKbLinks';
import { buildCoverage } from '../../utils/kbCoverageView';
import { buildLinkRows, countLinkRows } from '../../utils/kbLinksView';
import { clearUnanswered, loadUnanswered } from '../../utils/unansweredQuestions';
import { SCOPE_LABEL, type ChatScope } from '../../hooks/docs/useKbChat';
import type { DocsSection } from './DocsSidebar';

interface DocsCoveragePanelProps {
  onGo: (section: DocsSection) => void;
}

const Kpi: React.FC<{ label: string; value: string; hint: string; tone?: string }> = ({ label, value, hint, tone = 'text-foreground' }) => (
  <div className="flex-1 min-w-[180px] rounded-xl border border-border bg-card px-4 py-3">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className={`text-2xl font-bold ${tone}`}>{value}</div>
    <div className="text-2xs text-muted-foreground">{hint}</div>
  </div>
);

const th = 'px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border';
const td = 'px-3 py-2.5 text-xs border-b border-border';

/** Cobertura: quanto do código tem página do TDN ligada, onde a documentação diverge e o que falta fazer. */
export const DocsCoveragePanel: React.FC<DocsCoveragePanelProps> = ({ onGo }) => {
  const links = useKbLinks();
  const coverage = useMemo(() => buildCoverage(links.report), [links.report]);
  const pending = useMemo(() => countLinkRows(buildLinkRows(links.report, links.map?.links ?? {})).pending, [links.report, links.map]);
  const worst = coverage.modules.find((m) => m.unlinked > 0);
  const [unanswered, setUnanswered] = useState(() => loadUnanswered());

  return (
    <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-[260px] flex-1">
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Cobertura</h1>
          <p className="text-xs text-muted-foreground">
            Quanto da documentação do código tem página do TDN ligada, e onde as duas discordam. Conta o que o servidor já importou.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void links.reload()}
          disabled={links.isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-foreground cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${links.isLoading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      {links.reportError && <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">{links.reportError}</div>}
      {links.isLoading && !links.report && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Calculando…</div>
      )}

      {links.report && (
        <>
          <div className="flex flex-wrap gap-3">
            <Kpi label="Cobertura" value={`${coverage.percent}%`} hint={`${coverage.linked} de ${coverage.total} documentos de código com TDN`} tone="text-primary" />
            <Kpi label="Divergem" value={String(coverage.diverges)} hint={`${coverage.review} a revisar · ${coverage.aligned} alinhados`} tone={coverage.diverges > 0 ? 'text-warning' : 'text-foreground'} />
            <Kpi label="Sem página do TDN" value={String(coverage.unlinked)} hint="nada a comparar" />
 <Kpi label="Sem resposta no chat" value={String(unanswered.length)} hint="perguntas que a base não soube responder" tone={unanswered.length > 0 ? 'text-warning' : 'text-foreground'} />
            <Kpi label="A importar" value={String(pending)} hint="vínculos só no mapa local" tone={pending > 0 ? 'text-primary' : 'text-foreground'} />
          </div>

          <div className="flex flex-col lg:flex-row gap-4">
            <section className="flex-[2] min-w-0 space-y-2" aria-label="Cobertura por módulo">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Por módulo</h2>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      <th scope="col" className={th}>Módulo</th>
                      <th scope="col" className={`${th} text-right`}>Documentos</th>
                      <th scope="col" className={`${th} w-[30%]`}>Cobertura</th>
                      <th scope="col" className={`${th} text-right`}>Divergem</th>
                      <th scope="col" className={`${th} text-right`}>Revisar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverage.modules.map((m) => (
                      <tr key={m.module}>
                        <th scope="row" className={`${td} font-mono font-semibold text-foreground`}>{m.module}</th>
                        <td className={`${td} text-right`}>{m.total}</td>
                        <td className={td}>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-muted" role="img" aria-label={`${m.percent}% com TDN`}>
                              <div className="h-1.5 rounded-full bg-primary" style={{ width: `${m.percent}%` }} />
                            </div>
                            <span className="w-9 text-right">{m.percent}%</span>
                          </div>
                        </td>
                        <td className={`${td} text-right font-bold ${m.diverges > 0 ? 'text-warning' : 'text-muted-foreground'}`}>{m.diverges}</td>
                        <td className={`${td} text-right ${m.review > 0 ? 'text-foreground font-bold' : 'text-muted-foreground'}`}>{m.review}</td>
                      </tr>
                    ))}
                    {coverage.modules.length === 0 && (
                      <tr><td colSpan={5} className={`${td} text-muted-foreground`}>Nenhum documento de código na base ainda.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {coverage.partialUnlinked && (
                <p className="text-2xs text-muted-foreground">
                  O servidor listou só parte dos documentos sem TDN: os totais acima estão certos, mas a divisão por módulo é parcial.
                </p>
              )}
            </section>

            <aside className="flex-1 min-w-[260px] space-y-2" aria-label="O que fazer agora">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">O que fazer agora</h2>
              {coverage.diverges > 0 && (
                <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
                  <div className="text-2xs font-bold text-warning">Divergência</div>
                  <div className="text-xs text-foreground">{coverage.diverges} documento(s) de código divergem da página do TDN ligada.</div>
                  <button type="button" onClick={() => onGo('divergences')} className="text-xs font-semibold text-primary hover:underline cursor-pointer">Ver divergências →</button>
                </div>
              )}
              {coverage.unlinked > 0 && (
                <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
                  <div className="text-2xs font-bold text-primary">Sem vínculo</div>
                  <div className="text-xs text-foreground">
                    {coverage.unlinked} documento(s) de código sem página do TDN{worst ? `, ${worst.unlinked} deles em ${worst.module}` : ''}.
                  </div>
                  <button type="button" onClick={() => onGo('links')} className="text-xs font-semibold text-primary hover:underline cursor-pointer">Vincular →</button>
                </div>
              )}
              {pending > 0 && (
                <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-1">
                  <div className="text-2xs font-bold text-primary">A importar</div>
                  <div className="text-xs text-foreground">{pending} vínculo(s) novos ainda não chegaram ao servidor.</div>
                  <button type="button" onClick={() => onGo('links')} className="text-xs font-semibold text-primary hover:underline cursor-pointer">Importar →</button>
                </div>
              )}
              {unanswered.length > 0 && (
                <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-2xs font-bold text-warning">Falta documentar</div>
                    <button type="button" onClick={() => { clearUnanswered(); setUnanswered([]); }} className="text-2xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer">Limpar lista</button>
                  </div>
                  <ul className="space-y-1">
                    {unanswered.slice(0, 5).map((q) => (
                      <li key={`${q.scope}|${q.question}`} className="text-xs text-foreground">
                        “{q.question}” <span className="text-muted-foreground">· {SCOPE_LABEL[q.scope as ChatScope] ?? q.scope}{q.count > 1 ? ` · ${q.count}×` : ''}</span>
                      </li>
                    ))}
                  </ul>
                  {unanswered.length > 5 && <div className="text-2xs text-muted-foreground">e mais {unanswered.length - 5}.</div>}
                  <p className="text-2xs text-muted-foreground">Guardado só neste computador, a partir das perguntas feitas no chat.</p>
                </div>
              )}
              {coverage.diverges === 0 && coverage.unlinked === 0 && pending === 0 && unanswered.length === 0 && (
                <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">Nada pendente: tudo o que está na base tem TDN ligado e sem divergência.</div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
};
