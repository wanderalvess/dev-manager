import React from 'react';
import { Trash2, Copy, Edit, Download } from 'lucide-react';
import type { QaRegressionTemplate } from '../../../../../shared/types';
import { countAssertions } from '../../../utils/qaTemplatesManagerUtils';
import { IconButton } from '../../ui/IconButton';

interface QaTemplatesGridProps {
  templates: QaRegressionTemplate[];
  onEdit: (tmpl: QaRegressionTemplate) => void;
  onDuplicate: (tmpl: QaRegressionTemplate) => void;
  onExport: (tmpl: QaRegressionTemplate) => void;
  onDelete: (tmpl: QaRegressionTemplate) => void;
  /** Volta para a execução com este template escolhido. */
  onSelectTemplate: (templateId: string) => void;
}

export const QaTemplatesGrid: React.FC<QaTemplatesGridProps> = ({
  templates,
  onEdit,
  onDuplicate,
  onExport,
  onDelete,
  onSelectTemplate
}) => (
  <div className="flex-1 min-h-0 overflow-y-auto p-4">
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {templates.map((tmpl) => {
        const checks = countAssertions(tmpl);
        return (
          <article key={tmpl.id} className="border border-border rounded-lg bg-background p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-semibold text-sm text-foreground">{tmpl.name}</h3>
              {tmpl.description && <p className="text-xs text-muted-foreground line-clamp-3">{tmpl.description}</p>}
              <p className="text-xs text-muted-foreground">
                {tmpl.category || 'Geral'} · {tmpl.steps.length} {tmpl.steps.length === 1 ? 'passo' : 'passos'} · {checks}{' '}
                {checks === 1 ? 'verificação' : 'verificações'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <IconButton size="sm" label="Editar" icon={<Edit className="w-3.5 h-3.5" />} onClick={() => onEdit(tmpl)} />
                <IconButton size="sm" label="Duplicar" icon={<Copy className="w-3.5 h-3.5" />} onClick={() => onDuplicate(tmpl)} />
                <IconButton size="sm" label="Exportar" icon={<Download className="w-3.5 h-3.5" />} onClick={() => onExport(tmpl)} />
                <IconButton size="sm" tone="danger" label="Excluir" icon={<Trash2 className="w-3.5 h-3.5" />} onClick={() => onDelete(tmpl)} />
              </div>
              <button
                type="button"
                onClick={() => onSelectTemplate(tmpl.id)}
                className="h-7 px-2.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors cursor-pointer"
              >
                Usar este
              </button>
            </div>
          </article>
        );
      })}
    </div>
  </div>
);
