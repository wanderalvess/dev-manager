import React, { useEffect, useMemo, useState } from 'react';
import { Link2, Loader2, RefreshCw, Search, Unlink, Upload } from 'lucide-react';
import type { KbSearchResponse } from '../../../../shared/knowledgeBaseTypes';
import { useKbLinks } from '../../hooks/docs/useKbLinks';
import { DIVERGENCE_STATUS_LABEL, formatSimilarity } from '../../utils/kbDivergenceView';
import { buildLinkRows, countLinkRows, filterLinkRows, suggestTdnQuery, tdnName, type LinkRow, type LinksFilter } from '../../utils/kbLinksView';

const TABS: Array<{ id: LinksFilter; label: string }> = [
  { id: 'linked', label: 'Ligados' },
  { id: 'unlinked', label: 'Sem vínculo' },
  { id: 'pending', label: 'A importar' }
];

interface TdnCandidate {
  externalId: string;
  title: string;
  sourceUrl?: string;
}

/** Candidatas do TDN a partir dos trechos achados: uma por página. */
function toCandidates(hits: KbSearchResponse['hits']): TdnCandidate[] {
  const seen = new Map<string, TdnCandidate>();
  for (const h of hits) if (!seen.has(h.externalId)) seen.set(h.externalId, { externalId: h.externalId, title: h.title, sourceUrl: h.sourceUrl });
  return [...seen.values()];
}

const Detail: React.FC<{
  row: LinkRow;
  busy: boolean;
  onSet: (code: string, ids: string[]) => Promise<void>;
}> = ({ row, busy, onSet }) => {
  const [query, setQuery] = useState(suggestTdnQuery(row.code));
  const [candidates, setCandidates] = useState<TdnCandidate[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(suggestTdnQuery(row.code));
    setCandidates(null);
    setSearchError(null);
  }, [row.code]);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await window.electronAPI.kbSearch({ query: query.trim(), source: 'tdn', k: 8 });
      setCandidates(toCandidates(res.hits));
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : String(err));
    } finally {
      setSearching(false);
    }
  };

  const titleOf = (id: string): string => row.pairs.find((p) => p.tdn.externalId === id)?.tdn.title ?? tdnName(id);

  return (
    <article className="rounded-[14px] border border-border bg-card p-4 space-y-4" aria-label={`Vínculos de ${row.title}`}>
      <header>
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Código</div>
        <h2 className="text-sm font-bold text-foreground">{row.title}</h2>
        <div className="text-2xs font-mono text-muted-foreground break-all">{row.code}</div>
      </header>

      <section className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Páginas do TDN ligadas</div>
        {row.tdnLocal.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma. Procure uma página abaixo para ligar.</p>}
        {row.tdnLocal.map((id) => {
          const pair = row.pairs.find((p) => p.tdn.externalId === id);
          return (
            <div key={id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
              <Link2 className="w-4 h-4 text-primary shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-foreground truncate">{titleOf(id)}</div>
                <div className="text-2xs text-muted-foreground">
                  {pair ? `${DIVERGENCE_STATUS_LABEL[pair.status]} · similaridade ${formatSimilarity(pair.similarity)}` : 'Ainda não comparada: importe para o servidor comparar.'}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSet(row.code, row.tdnLocal.filter((x) => x !== id))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-2xs font-semibold text-foreground disabled:opacity-50 cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" /> Desfazer
              </button>
            </div>
          );
        })}
      </section>

      <section className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Ligar a uma página do TDN</div>
        <form onSubmit={search} className="flex items-center gap-2">
          <label className="flex-1 flex items-center gap-2 rounded-lg border border-border bg-card px-3 h-9 text-muted-foreground">
            <Search className="w-3.5 h-3.5" />
            <input
              aria-label="Buscar página do TDN"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nome da rota ou da rotina…"
              className="flex-1 bg-transparent outline-none text-xs text-foreground"
            />
          </label>
          <button type="submit" disabled={searching || !query.trim()} className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer">
            {searching ? 'Buscando…' : 'Buscar no TDN'}
          </button>
        </form>
        {searchError && <p className="text-2xs text-destructive">{searchError}</p>}
        {candidates && candidates.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma página do TDN encontrada. Tente outras palavras.</p>}
        {candidates?.map((c) => {
          const linked = row.tdnLocal.includes(c.externalId);
          return (
            <div key={c.externalId} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-foreground truncate">{c.title}</div>
                <div className="text-2xs font-mono text-muted-foreground truncate">{c.externalId}</div>
              </div>
              <button
                type="button"
                disabled={busy || linked}
                onClick={() => void onSet(row.code, [...row.tdnLocal, c.externalId])}
                className="rounded-lg border border-primary/40 text-primary px-2.5 py-1.5 text-2xs font-bold disabled:opacity-50 cursor-pointer hover:bg-primary/10"
              >
                {linked ? 'Já ligada' : 'Ligar'}
              </button>
            </div>
          );
        })}
      </section>
    </article>
  );
};

/** Vínculos código ↔ TDN: quais páginas do TDN documentam cada documento de código. Grava no `related-map.yml` do prompt-hub. */
export const DocsLinksPanel: React.FC<{ onNavigateToSettings?: () => void }> = ({ onNavigateToSettings }) => {
  const links = useKbLinks();
  const [tab, setTab] = useState<LinksFilter>('linked');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => buildLinkRows(links.report, links.map?.links ?? {}), [links.report, links.map]);
  const counts = useMemo(() => countLinkRows(rows), [rows]);
  const visible = useMemo(
    () => filterLinkRows(rows, tab).filter((r) => !filter.trim() || `${r.title} ${r.code}`.toLowerCase().includes(filter.trim().toLowerCase())),
    [rows, tab, filter]
  );
  const current = rows.find((r) => r.code === selected) ?? null;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-[260px] flex-1">
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Vínculos código ↔ TDN</h1>
          <p className="text-xs text-muted-foreground">
            Diga qual página do TDN documenta cada documento de código. As divergências comparam só o que está ligado aqui.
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

      {links.mapError && (
        <div className="shrink-0 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-foreground">
          {links.mapError}{' '}
          {onNavigateToSettings && (
            <button type="button" onClick={onNavigateToSettings} className="font-semibold underline cursor-pointer">
              Abrir Configurações → IA &amp; LLM
            </button>
          )}
        </div>
      )}
      {links.reportError && <div className="shrink-0 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">{links.reportError}</div>}

      {counts.pending > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3 text-xs text-foreground">
          <span className="flex-1 min-w-[240px]">
            <strong>{counts.pending}</strong> alteração(ões) só no mapa local{links.map?.path ? <> (<code className="font-mono">{links.map.path}</code>)</> : null}. Importe para o
            servidor comparar e atualizar as divergências.
          </span>
          <button
            type="button"
            onClick={() => void links.importNow()}
            disabled={links.isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {links.isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Importar agora
          </button>
        </div>
      )}
      {links.notice && <div role="status" className="shrink-0 rounded-xl border border-border bg-card px-4 py-2 text-xs text-foreground">{links.notice}</div>}

      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4">
        <section aria-label="Documentos de código" className="md:w-96 shrink-0 min-h-0 flex flex-col gap-2">
          <div role="tablist" aria-label="Filtrar vínculos" className="inline-flex self-start rounded-lg border border-border bg-muted/40 p-0.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${tab === t.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {t.label} ({counts[t.id]})
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 h-9 text-muted-foreground">
            <Search className="w-3.5 h-3.5" />
            <input aria-label="Filtrar documentos de código" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar…" className="flex-1 bg-transparent outline-none text-xs text-foreground" />
          </label>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {links.isLoading && !links.report && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando…</div>
            )}
            {!links.isLoading && visible.length === 0 && <p className="text-xs text-muted-foreground px-1">Nada nesta aba.</p>}
            {visible.map((r) => (
              <button
                key={r.code}
                type="button"
                aria-current={selected === r.code ? 'true' : undefined}
                onClick={() => setSelected(r.code)}
                className={`w-full text-left rounded-xl border px-3 py-2 cursor-pointer ${selected === r.code ? 'border-primary/60 bg-muted/40' : 'border-border bg-card hover:border-primary/40'}`}
              >
                <div className="text-xs font-semibold text-foreground truncate">{r.title}</div>
                <div className="text-2xs text-muted-foreground truncate">
                  {r.tdnLocal.length > 0 ? `→ ${r.tdnLocal.map(tdnName).join(', ')}` : 'sem página do TDN'}
                  {r.pending && <span className="ml-1.5 text-primary font-semibold">· a importar</span>}
                </div>
              </button>
            ))}
          </div>
        </section>
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto">
          {current ? (
            <Detail row={current} busy={links.isBusy} onSet={links.setLinks} />
          ) : (
            <div className="rounded-[14px] border border-border bg-card p-6 text-xs text-muted-foreground">Escolha um documento de código para ver ou mudar a página do TDN ligada a ele.</div>
          )}
        </div>
      </div>
    </div>
  );
};
