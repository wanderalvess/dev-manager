import React from 'react';
import { X } from 'lucide-react';
import { LAYER } from '../../ui/layers';
import { Modal } from '../../ui/Modal';

interface UsageReportPreviewModalProps {
  /** JSON do relatório, exatamente o que seria enviado; `null` fecha. */
  content: string | null;
  onClose: () => void;
}

/** "Ver o que será enviado": o JSON do relatório, o mesmo da API do Portal e do arquivo. */
export const UsageReportPreviewModal: React.FC<UsageReportPreviewModalProps> = ({ content, onClose }) => (
  <Modal
    open={content !== null}
    onClose={onClose}
    bare
    zIndexClass={LAYER.overHome}
    ariaLabel="O que será enviado"
    panelClassName="bg-card text-card-foreground border border-border/80 rounded-xl shadow-lg w-full max-w-2xl max-h-[85vh] p-5 space-y-3 flex flex-col"
  >
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-bold text-foreground">O que será enviado</h2>
        <p className="text-2xs text-muted-foreground">
          É este o conteúdo, e só ele, tanto na API do Portal quanto no arquivo JSON: contadores e durações dos últimos 30 dias, os minutos
          economizados e a identificação aleatória desta instalação.
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Fechar" className="p-1 rounded text-muted-foreground hover:text-foreground cursor-pointer">
        <X className="w-4 h-4" />
      </button>
    </div>
    <pre className="flex-1 min-h-0 overflow-auto rounded-lg border border-border bg-background p-3 text-2xs font-mono text-foreground select-text">{content}</pre>
  </Modal>
);
