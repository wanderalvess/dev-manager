import React, { useRef, useState } from 'react';
import { SpecCodeEditor } from './SpecCodeEditor';
import { SpecIssues } from './SpecIssues';
import { SpecPreview, type SpecEnvironment } from './SpecPreview';
import { SwaggerToolbar } from './SwaggerToolbar';
import { useSpecFileActions } from './useSpecFileActions';
import { useSpecDocument } from '../../../hooks/http/useSpecDocument';

const MIN_PERCENT = 25;
const MAX_PERCENT = 70;

const clamp = (value: number): number => Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, value));

/** Editor no estilo do editor.swagger.io: texto à esquerda, documentação que executa à direita. */
export const SwaggerEditorView: React.FC<{ environment: SpecEnvironment }> = ({ environment }) => {
  const { text, setText, format, issues, model, isStale } = useSpecDocument();
  // Outro documento começa sem o servidor e a autorização digitados: o token da API anterior não pode ir para a nova.
  const [documentNumber, setDocumentNumber] = useState(0);
  const actions = useSpecFileActions({ text, format, setText, environment, onReplaced: () => setDocumentNumber((n) => n + 1) });
  const [reveal, setReveal] = useState<{ line: number; nonce: number }>();
  const [editorPercent, setEditorPercent] = useState(45);
  const containerRef = useRef<HTMLDivElement>(null);

  const drag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !containerRef.current) return;
    const bounds = containerRef.current.getBoundingClientRect();
    setEditorPercent(clamp(((event.clientX - bounds.left) / bounds.width) * 100));
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <SwaggerToolbar
        format={format}
        onOpenFile={actions.openFile}
        onImportUrl={actions.importUrl}
        onDownload={actions.download}
        onConvert={actions.convert}
        onLoadExample={actions.loadExample}
      />
      <div ref={containerRef} className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-col" style={{ width: `${editorPercent}%` }}>
          <div className="min-h-0 flex-1">
            <SpecCodeEditor value={text} format={format} issues={issues} onChange={setText} reveal={reveal} />
          </div>
          <SpecIssues issues={issues} onReveal={(line) => setReveal({ line, nonce: Date.now() })} />
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Largura do editor"
          aria-valuenow={Math.round(editorPercent)}
          aria-valuemin={MIN_PERCENT}
          aria-valuemax={MAX_PERCENT}
          tabIndex={0}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={drag}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setEditorPercent((value) => clamp(value - 2));
            if (e.key === 'ArrowRight') setEditorPercent((value) => clamp(value + 2));
          }}
          className="w-1.5 shrink-0 cursor-col-resize touch-none bg-border transition-colors hover:bg-primary/60 focus-visible:bg-primary"
        />
        <div className="min-w-0 flex-1 overflow-auto">
          {isStale && (
            <p role="status" className="sticky top-0 z-10 border-b border-warning/40 bg-card px-4 py-1.5 text-xs text-warning">
              O texto tem erro: a documentação abaixo é a da última versão que abriu.
            </p>
          )}
          {model ? (
            <SpecPreview key={documentNumber} model={model} environment={environment} />
          ) : (
            <p className="p-4 text-xs text-muted-foreground">
              Cole um documento Swagger 2.0 ou OpenAPI 3 no editor, abra um arquivo ou use o exemplo.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
