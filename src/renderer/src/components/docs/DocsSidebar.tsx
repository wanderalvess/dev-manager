import React from 'react';
import { BarChart3, BookOpen, Code2, Database, FileText, GitCompare, Link2, MessageSquare, type LucideIcon } from 'lucide-react';
import type { DocsIndexStatus, LlmProviderConfig } from '../../../../shared/types';

export type DocsSection = 'library' | 'ask' | 'links' | 'coverage' | 'generate' | 'tdn' | 'divergences' | 'sources';

const ITEMS: Array<{ id: DocsSection; label: string; hint: string; icon: LucideIcon }> = [
  { id: 'library', label: 'Biblioteca', hint: 'Ver e ler seus documentos', icon: BookOpen },
  { id: 'ask', label: 'Perguntar', hint: 'Chat com a base compartilhada', icon: MessageSquare },
  { id: 'links', label: 'Vínculos', hint: 'Qual página do TDN documenta cada código', icon: Link2 },
  { id: 'coverage', label: 'Cobertura', hint: 'Quanto do código tem TDN e onde diverge', icon: BarChart3 },
  { id: 'generate', label: 'Gerar do código', hint: 'Usar o OpenWiki do repositório ou mapear o projeto, e revisar antes de publicar', icon: Code2 },
  { id: 'tdn', label: 'Gerar para o TDN', hint: 'Escrever a documentação de uma issue do Jira para colar no TDN', icon: FileText },
  { id: 'divergences', label: 'Divergências', hint: 'Código × TDN', icon: GitCompare },
  { id: 'sources', label: 'Fontes & índice', hint: 'Pastas, Confluence, Jira, vetorização', icon: Database }
];

interface DocsSidebarProps {
  section: DocsSection;
  onChange: (section: DocsSection) => void;
  status: DocsIndexStatus | null;
  isIndexing: boolean;
  activeLlmProvider: LlmProviderConfig | undefined;
}

/** Menu lateral do módulo de Documentação: uma área por tarefa (ler, perguntar, conferir, configurar). */
export const DocsSidebar: React.FC<DocsSidebarProps> = ({ section, onChange, status, isIndexing, activeLlmProvider }) => {
  const hasIndex = !!status && status.totalChunks > 0;
  return (
    <nav
      data-tour="docs-mode-switch"
      aria-label="Áreas da documentação"
      className="shrink-0 md:w-56 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible md:border-r md:border-border md:pr-3"
    >
      <div className="hidden md:block px-3 pb-2 text-2xs font-bold uppercase tracking-wider text-muted-foreground">Documentação</div>
      {ITEMS.map(({ id, label, hint, icon: Icon }) => {
        const active = section === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            title={hint}
            onClick={() => onChange(id)}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] border text-xs whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? 'bg-card border-border text-foreground font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40 font-medium'
            }`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : ''}`} />
            {label}
          </button>
        );
      })}

      <div className="hidden md:block mt-auto rounded-[10px] border border-border bg-card p-3 text-2xs text-muted-foreground space-y-1">
        <div className="flex items-center gap-1.5 text-foreground font-semibold">
          <span className={`w-2 h-2 rounded-full ${isIndexing ? 'bg-warning animate-pulse' : hasIndex ? 'bg-success' : 'bg-muted-foreground'}`} />
          {isIndexing ? 'Indexando…' : hasIndex ? (status?.isTextOnly ? 'Índice textual pronto' : 'Índice semântico pronto') : 'Sem índice'}
        </div>
        {hasIndex && status && (
          <div>
            {status.totalChunks} trechos · {status.totalFiles} arquivos
          </div>
        )}
        {activeLlmProvider?.enabled && <div>IA ativa: {activeLlmProvider.name}</div>}
      </div>
    </nav>
  );
};
