import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, Code2, Workflow } from 'lucide-react';
import { MarkdownCodeBlock } from './MarkdownCodeBlock';
import { describeMermaidError, renderMermaid } from '../../utils/mermaidRenderer';
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme';

interface MarkdownMermaidProps {
  code: string;
  lineCount: number;
  isCopied: boolean;
  onCopy: () => void;
}

type RenderState = { status: 'loading' } | { status: 'ok'; svg: string } | { status: 'error'; message: string };

/** Diagrama Mermaid (usado pelo OpenWiki); se não renderizar, cai para o bloco de código. */
export const MarkdownMermaid: React.FC<MarkdownMermaidProps> = ({ code, lineCount, isCopied, onCopy }) => {
  const id = `mmd-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const dark = useIsDarkTheme();
  const [state, setState] = useState<RenderState>({ status: 'loading' });
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    renderMermaid(id, code, dark)
      .then((svg) => alive && setState({ status: 'ok', svg }))
      .catch((err: unknown) => alive && setState({ status: 'error', message: err instanceof Error ? err.message : String(err) }));
    return () => {
      alive = false;
    };
  }, [id, code, dark]);

  if (state.status === 'error' || showCode) {
    return (
      <div className="my-5">
        {state.status === 'error' && (
          <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400 mb-1.5">
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>Não foi possível desenhar o diagrama; mostrando o código. ({describeMermaidError(state.message)})</span>
          </p>
        )}
        {showCode && (
          <button type="button" onClick={() => setShowCode(false)} className={TOGGLE_CLASS}>
            <Workflow className="w-3 h-3" /> Ver diagrama
          </button>
        )}
        <MarkdownCodeBlock language="mermaid" lineCount={lineCount} code={code} isCopied={isCopied} onCopy={onCopy} />
      </div>
    );
  }

  return (
    <figure className="my-5 rounded-xl border border-border/80 bg-card p-3">
      <div className="flex justify-end mb-1">
        <button type="button" onClick={() => setShowCode(true)} className={TOGGLE_CLASS}>
          <Code2 className="w-3 h-3" /> Ver código
        </button>
      </div>
      {state.status === 'loading' ? (
        <div className="h-24 flex items-center justify-center text-xs text-muted-foreground">Desenhando diagrama…</div>
      ) : (
        <div
          className="overflow-x-auto flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
          role="img"
          aria-label="Diagrama Mermaid"
          // SVG gerado pelo próprio mermaid com securityLevel 'strict' (sanitizado, sem scripts nem cliques).
          dangerouslySetInnerHTML={{ __html: state.svg }}
        />
      )}
    </figure>
  );
};

const TOGGLE_CLASS =
  'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer';
