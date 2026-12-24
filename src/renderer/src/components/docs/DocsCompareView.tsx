import React from 'react';
import { Database, RefreshCw } from 'lucide-react';
import { useKbLinks } from '../../hooks/docs/useKbLinks';
import type { CompareSection, DocsSection } from '../../utils/docsAreas';
import { settingsPath } from '../../utils/settingsPath';
import { SECTION_TITLE_CLASS } from '../ui/PageHeader';
import { DocsCoveragePanel } from './DocsCoveragePanel';
import { DocsLinksPanel } from './DocsLinksPanel';
import { KbDivergencePanel } from './KbDivergencePanel';

const HEADINGS: Record<CompareSection, { title: string; text: string }> = {
  coverage: {
    title: 'O que falta no TDN',
    text: 'Quanto da documentação do código já tem página no TDN e o que fazer em seguida.'
  },
  links: {
    title: 'Ligar código a páginas do TDN',
    text: 'Diga qual página do TDN documenta cada documento de código. Só o que está ligado aqui é comparado.'
  },
  divergences: {
    title: 'Onde o código e o TDN discordam',
    text: 'Compara os nomes de rotas, campos e tabelas, e não o sentido do texto. Confira cada item antes de concluir que há erro.'
  }
};

interface DocsCompareViewProps {
  section: CompareSection;
  onGo: (section: DocsSection) => void;
  onNavigateToSettings?: () => void;
}

/** Código × TDN: as três abas usam os mesmos dados, então carregam uma vez só e mudam juntas. */
export const DocsCompareView: React.FC<DocsCompareViewProps> = ({ section, onGo, onNavigateToSettings }) => {
  const links = useKbLinks();
  const heading = HEADINGS[section];

  if (links.isConnected === false) {
    return (
      <div className="rounded-[14px] border border-border bg-card p-12 flex flex-col items-center gap-3 text-center">
        <Database className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
        <div>
          <h2 className="text-base font-semibold text-foreground">Conecte a base compartilhada</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Esta área compara a documentação das APIs Java com as páginas do TDN. As duas ficam na base compartilhada do time, que ainda não está conectada neste computador.
          </p>
          <p className="mt-2 max-w-xl text-xs text-muted-foreground">
            Em {settingsPath('ai')}, preencha a URL e a chave, marque <strong>Usar a Base de Conhecimento</strong> e salve.
          </p>
        </div>
        {onNavigateToSettings && (
          <button type="button" onClick={onNavigateToSettings} className="h-10 px-4 rounded-[10px] bg-primary text-primary-foreground text-sm font-medium cursor-pointer hover:bg-primary/90">
            Conectar
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-[260px] flex-1">
          <h2 className={SECTION_TITLE_CLASS}>{heading.title}</h2>
          <p className="text-xs text-muted-foreground">{heading.text}</p>
        </div>
        <button
          type="button"
          onClick={() => void links.reload()}
          disabled={links.isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${links.isLoading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>
      {links.reportError && (
        <div role="alert" className="shrink-0 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">{links.reportError}</div>
      )}
      {section === 'coverage' && <DocsCoveragePanel links={links} onGo={onGo} />}
      {section === 'links' && <DocsLinksPanel links={links} onNavigateToSettings={onNavigateToSettings} />}
      {section === 'divergences' && <KbDivergencePanel links={links} onGo={onGo} />}
    </div>
  );
};
