import React from 'react';
import { CheckCircle2, Copy, Download, ExternalLink, FolderOpen, Info, Loader2 } from 'lucide-react';
import type { TestCompleteExportFormat } from '../../../../../shared/testCompleteExport';
import type { TestCompleteRun } from '../../../../../shared/testCompleteTypes';
import { useTestCompleteExport } from '../../../hooks/testcomplete/useTestCompleteExport';
import { Modal } from '../../ui/Modal';
import { BUTTON_CLASS, PRIMARY_BUTTON_CLASS } from '../Section';

const FORMATS: { id: TestCompleteExportFormat; name: string; use: string }[] = [
  { id: 'html', name: 'HTML', use: 'Abrir no navegador sem internet, imprimir ou salvar em PDF' },
  { id: 'markdown', name: 'Markdown', use: 'Colar no Obsidian, no VS Code ou em uma issue' },
  { id: 'json', name: 'JSON', use: 'Usar os dados em outra análise. Mesmo formato da ferramenta em Python' }
];

interface ExportDialogProps {
  runs: TestCompleteRun[];
  areaLevels: number;
  logsFolder: string;
  onClose: () => void;
}

const nameOf = (filePath: string) => filePath.split(/[\\/]/).pop() ?? filePath;

const SavedFiles: React.FC<{ exporter: ReturnType<typeof useTestCompleteExport> }> = ({ exporter }) => (
  <div className="space-y-3" role="status">
    <p className="flex items-center gap-2 text-sm text-foreground">
      <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
      <span className="[overflow-wrap:anywhere]">
        {exporter.savedPaths.length === 1 ? 'Arquivo gravado' : `${exporter.savedPaths.length} arquivos gravados`} em {exporter.directory}
      </span>
    </p>
    <ul className="divide-y divide-border rounded-lg border border-border">
      {exporter.savedPaths.map((filePath) => (
        <li key={filePath} className="flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="mr-auto min-w-0 [overflow-wrap:anywhere] text-xs font-medium text-foreground">{nameOf(filePath)}</span>
          <button type="button" onClick={() => exporter.open(filePath)} className={BUTTON_CLASS}>
            <ExternalLink className="w-3.5 h-3.5" /> Abrir
          </button>
          <button type="button" onClick={() => exporter.showInFolder(filePath)} className={BUTTON_CLASS}>
            <FolderOpen className="w-3.5 h-3.5" /> Abrir pasta
          </button>
          <button type="button" onClick={() => exporter.copyPath(filePath)} className={BUTTON_CLASS}>
            <Copy className="w-3.5 h-3.5" /> Copiar caminho
          </button>
        </li>
      ))}
    </ul>
  </div>
);

const ExportForm: React.FC<{ exporter: ReturnType<typeof useTestCompleteExport>; logsFolder: string }> = ({ exporter, logsFolder }) => (
  <div className="space-y-4">
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-semibold text-foreground mb-1.5">Formatos</legend>
      {FORMATS.map(({ id, name, use }) => (
        <label key={id} className="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2 cursor-pointer hover:bg-muted transition-colors">
          <input type="checkbox" checked={exporter.formats.includes(id)} onChange={() => exporter.toggleFormat(id)} className="mt-0.5 accent-primary" />
          <span>
            <span className="block text-sm font-medium text-foreground">{name}</span>
            <span className="block text-xs text-muted-foreground">{use}</span>
          </span>
        </label>
      ))}
    </fieldset>

    <fieldset className="space-y-2 text-xs text-foreground">
      <legend className="font-semibold mb-1.5">Onde salvar</legend>
      <label className="flex items-start gap-2 cursor-pointer">
        <input type="radio" name="export-folder" checked={!exporter.useOther} onChange={() => exporter.setUseOther(false)} className="mt-0.5 accent-primary" />
        <span className="[overflow-wrap:anywhere]">Na pasta dos logs: <span className="text-muted-foreground">{logsFolder}</span></span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-start gap-2 min-w-0 cursor-pointer">
          <input
            type="radio"
            name="export-folder"
            checked={exporter.useOther}
            onChange={() => (exporter.otherFolder ? exporter.setUseOther(true) : exporter.chooseFolder())}
            className="mt-0.5 accent-primary"
          />
          <span className="[overflow-wrap:anywhere]">Em outra pasta{exporter.otherFolder && <>: <span className="text-muted-foreground">{exporter.otherFolder}</span></>}</span>
        </label>
        <button type="button" onClick={exporter.chooseFolder} className={BUTTON_CLASS}>
          <FolderOpen className="w-3.5 h-3.5" /> Procurar
        </button>
      </div>
    </fieldset>

    <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
      {exporter.fileNames.length > 0 ? `Será gravado: ${exporter.fileNames.join(', ')}. Se já existir, o Hub pergunta antes de substituir.` : 'Escolha ao menos um formato.'}
    </p>
    <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-foreground">
      <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-px" />
      <span>O arquivo leva nome de máquina, de usuário e valores do banco de testes. Confira antes de enviar para fora da empresa.</span>
    </p>
  </div>
);

export const ExportDialog: React.FC<ExportDialogProps> = ({ runs, areaLevels, logsFolder, onClose }) => {
  const exporter = useTestCompleteExport(runs, areaLevels, logsFolder);
  const done = exporter.savedPaths.length > 0;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      dismissible={!exporter.saving}
      title="Exportar"
      description={`${runs[runs.length - 1].suite || 'Suíte sem nome'} · ${runs.length === 1 ? '1 execução' : `${runs.length} execuções`}. Leva todos os blocos da tela e a lista completa de falhas.`}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={exporter.saving} className={BUTTON_CLASS}>{done ? 'Fechar' : 'Cancelar'}</button>
          {!done && (
            <button type="button" onClick={exporter.save} disabled={exporter.saving || exporter.formats.length === 0} className={PRIMARY_BUTTON_CLASS}>
              {exporter.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Exportar
            </button>
          )}
        </>
      }
    >
      {done ? <SavedFiles exporter={exporter} /> : <ExportForm exporter={exporter} logsFolder={logsFolder} />}
    </Modal>
  );
};
