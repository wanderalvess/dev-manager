import React, { useId } from 'react';
import { Download, Save } from 'lucide-react';
import type { QaRegressionTemplate } from '../../../../../shared/types';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface QaTemplateEditorBarProps {
  template: QaRegressionTemplate;
  onChange: (template: QaRegressionTemplate) => void;
  onExport: (template: QaRegressionTemplate) => void;
  onCancel: () => void;
  onSave: () => void;
}

const LABEL = 'block text-xs font-semibold text-muted-foreground mb-1';
const FIELD =
  'w-full bg-background border border-input rounded-lg px-2.5 h-9 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

export const QaTemplateEditorBar: React.FC<QaTemplateEditorBarProps> = ({
  template,
  onChange,
  onExport,
  onCancel,
  onSave
}) => {
  const id = useId();
  return (
    <div className="px-4 py-3 border-b border-border space-y-3 shrink-0">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[16rem]">
          <label htmlFor={`${id}-name`} className={LABEL}>Nome</label>
          <input id={`${id}-name`} type="text" value={template.name} onChange={(e) => onChange({ ...template, name: e.target.value })} className={FIELD} />
        </div>
        <div className="w-44">
          <label htmlFor={`${id}-category`} className={LABEL}>Categoria</label>
          <input
            id={`${id}-category`}
            type="text"
            value={template.category || ''}
            onChange={(e) => onChange({ ...template, category: e.target.value })}
            placeholder="Ex.: Vendas PDV"
            className={FIELD}
          />
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button type="button" onClick={() => onExport(template)} className={UI_BUTTON_CLASS}>
            <Download className="w-3.5 h-3.5" />
            Exportar
          </button>
          <button type="button" onClick={onCancel} className={UI_BUTTON_CLASS}>Cancelar</button>
          <button type="button" onClick={onSave} className={UI_PRIMARY_BUTTON_CLASS}>
            <Save className="w-3.5 h-3.5" />
            Salvar
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${id}-description`} className={LABEL}>Descrição</label>
          <textarea
            id={`${id}-description`}
            rows={3}
            value={template.description || ''}
            onChange={(e) => onChange({ ...template, description: e.target.value })}
            placeholder="O que este template confere"
            className={`${FIELD} h-auto py-2 resize-y`}
          />
        </div>
        <div>
          <label htmlFor={`${id}-sample`} className={LABEL}>JSON de exemplo (opcional)</label>
          <textarea
            id={`${id}-sample`}
            rows={3}
            value={template.sampleJson || ''}
            onChange={(e) => onChange({ ...template, sampleJson: e.target.value || undefined })}
            placeholder='{ "codFilial": "1", "numCupom": 4387 }'
            className={`${FIELD} h-auto py-2 resize-y font-mono text-xs`}
            spellCheck={false}
          />
        </div>
      </div>
    </div>
  );
};
