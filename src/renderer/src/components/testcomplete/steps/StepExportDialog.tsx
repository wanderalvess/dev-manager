import React, { useState } from 'react';
import { Download, FolderOpen, Info, Loader2 } from 'lucide-react';
import { stepFileName, TEST_COMPLETE_STEP_FORMATS } from '../../../../../shared/testCompleteExport';
import type { TestCompleteStepFormat } from '../../../../../shared/testCompleteExport';
import { useExportFiles } from '../../../hooks/testcomplete/useExportFiles';
import { errorText } from '../../../utils/issueRunView';
import { buildStepReport } from '../../../utils/testCompleteStepExport';
import type { StepExportItem, StepExportOptions } from '../../../utils/testCompleteStepExport';
import { showToast } from '../../ToastHost';
import { Modal } from '../../ui/Modal';
import { SavedFiles } from '../export/SavedFiles';
import { BUTTON_CLASS, PRIMARY_BUTTON_CLASS } from '../Section';

const FORMATS: Record<TestCompleteStepFormat, { name: string; use: string }> = {
  html: { name: 'HTML', use: 'Abrir no navegador sem internet, imprimir ou salvar em PDF' },
  markdown: { name: 'Markdown', use: 'Colar no Obsidian, no VS Code ou em uma issue' }
};

/** A última pasta escolhida vale enquanto o aplicativo estiver aberto. */
let lastFolder = '';

interface Props {
  items: StepExportItem[];
  options: StepExportOptions;
  onClose: () => void;
}

export const StepExportDialog: React.FC<Props> = ({ items, options, onClose }) => {
  const [formats, setFormats] = useState<TestCompleteStepFormat[]>(['html']);
  const [directory, setDirectory] = useState(lastFolder);
  const name = items.length > 1 ? `roteiro_${items.length}_cenarios` : (items[0]?.detail?.scenario.name ?? '');
  const files = useExportFiles(directory, (overwrite) =>
    window.electronAPI.testCompleteExportSteps({ report: buildStepReport(items, options, new Date()), name, formats, directory, overwrite })
  );
  const done = files.savedPaths.length > 0;

  const chooseFolder = async () => {
    try {
      const folder = await window.electronAPI.testCompleteChooseExportFolder();
      if (!folder) return;
      lastFolder = folder;
      setDirectory(folder);
    } catch (err) {
      showToast(errorText(err), 'error');
    }
  };
  const toggle = (format: TestCompleteStepFormat) =>
    setFormats((list) => TEST_COMPLETE_STEP_FORMATS.filter((f) => (f === format ? !list.includes(f) : list.includes(f))));

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      dismissible={!files.saving}
      title="Exportar"
      description={items.length > 1 ? `Roteiro de ${items.length} cenários, na ordem da tela.` : name}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={files.saving} className={BUTTON_CLASS}>
            {done ? 'Fechar' : 'Cancelar'}
          </button>
          {!done && (
            <button type="button" onClick={files.save} disabled={files.saving || formats.length === 0 || !directory} className={PRIMARY_BUTTON_CLASS}>
              {files.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Exportar
            </button>
          )}
        </>
      }
    >
      {done ? (
        <SavedFiles files={files} />
      ) : (
        <div className="space-y-4">
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-semibold text-foreground mb-1.5">Formatos</legend>
            {TEST_COMPLETE_STEP_FORMATS.map((id) => (
              <label key={id} className="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2 cursor-pointer hover:bg-muted transition-colors">
                <input type="checkbox" checked={formats.includes(id)} onChange={() => toggle(id)} className="mt-0.5 accent-primary" />
                <span>
                  <span className="block text-sm font-medium text-foreground">{FORMATS[id].name}</span>
                  <span className="block text-xs text-muted-foreground">{FORMATS[id].use}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center gap-2 text-xs text-foreground">
            <button type="button" onClick={chooseFolder} className={BUTTON_CLASS}>
              <FolderOpen className="w-3.5 h-3.5" /> Escolher pasta
            </button>
            <span className="min-w-0 [overflow-wrap:anywhere] text-muted-foreground">{directory || 'Nenhuma pasta escolhida.'}</span>
          </div>
          <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {formats.length > 0 ? `Será gravado: ${formats.map((f) => stepFileName(name, f)).join(', ')}. Se já existir, o Hub pergunta antes de substituir.` : 'Escolha ao menos um formato.'}
          </p>
          <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-foreground">
            <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-px" />
            <span>O arquivo leva endereço e usuário do banco, SQLs e valores de teste, sem a senha. Confira antes de enviar para fora da empresa.</span>
          </p>
        </div>
      )}
    </Modal>
  );
};
