import React from 'react';
import { Plus, ArrowLeft, Upload, Download } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';

interface QaTemplatesManagerHeaderProps {
  templatesDir: string;
  editing: boolean;
  showExportAll: boolean;
  onBack: () => void;
  onExportAll: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCreate: () => void;
}

export const QaTemplatesManagerHeader: React.FC<QaTemplatesManagerHeaderProps> = ({
  templatesDir,
  editing,
  showExportAll,
  onBack,
  onExportAll,
  onImport,
  onCreate
}) => (
  <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-3 shrink-0">
    <div className="flex items-center gap-3 min-w-0">
      <IconButton label="Voltar para a execução" icon={<ArrowLeft className="w-4 h-4" />} onClick={onBack} />
      <div className="min-w-0">
        <h2 className={SECTION_TITLE_CLASS}>{editing ? 'Editar template' : 'Templates'}</h2>
        {templatesDir && (
          <p className="text-2xs text-muted-foreground font-mono truncate" title={templatesDir}>
            {templatesDir}
          </p>
        )}
      </div>
    </div>

    {!editing && (
      <div className="flex items-center gap-2">
        {showExportAll && (
          <button type="button" onClick={onExportAll} className={UI_BUTTON_CLASS} title="Um arquivo só, com todos os templates">
            <Download className="w-3.5 h-3.5" />
            Exportar todos
          </button>
        )}
        <label className={`${UI_BUTTON_CLASS} focus-within:ring-2 focus-within:ring-ring`}>
          <Upload className="w-3.5 h-3.5" />
          Importar
          <input type="file" accept=".json" onChange={onImport} className="sr-only" />
        </label>
        <button type="button" onClick={onCreate} className={UI_PRIMARY_BUTTON_CLASS}>
          <Plus className="w-3.5 h-3.5" />
          Novo template
        </button>
      </div>
    )}
  </div>
);
