import React, { useId } from 'react';
import { FolderOpen, X } from 'lucide-react';
import type { TestRunnerConfig, TestRunnerType } from '../../../../../shared/types';
import type { QualityValidationItem } from '../../../utils/qualityPageUtils';
import { DEFAULT_RUNNER_TIMEOUT_SECONDS, getDefaultCommandArgs, toggleLinkedId } from '../../../utils/testRunnersUtils';
import { errorText } from '../../../utils/issueRunView';
import { showToast } from '../../ToastHost';
import { IconButton } from '../../ui/IconButton';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';

interface RunnerEditorModalProps {
  runner: Partial<TestRunnerConfig>;
  validationItems: QualityValidationItem[];
  onChange: (runner: Partial<TestRunnerConfig>) => void;
  onClose: () => void;
  onSave: () => void;
}

const LABEL = 'block text-xs font-semibold text-foreground mb-1';
const FIELD =
  'w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-foreground text-sm focus:outline-hidden focus:ring-2 focus:ring-ring';

export const RunnerEditorModal: React.FC<RunnerEditorModalProps> = ({
  runner,
  validationItems,
  onChange,
  onClose,
  onSave
}) => {
  const id = useId();
  const heading = runner.id ? 'Editar runner' : 'Novo runner';

  const chooseDir = async () => {
    try {
      // Caminho com {PROJECTS_PATH} não existe para o seletor do Windows: aí ele abre na pasta padrão
      const current = runner.workingDir?.trim();
      const dir = await window.electronAPI.selectDirectory(current && !current.includes('{') ? current : undefined);
      if (dir) onChange({ ...runner, workingDir: dir });
    } catch (err) {
      showToast(`Não foi possível abrir o seletor de pasta: ${errorText(err)}`, 'error');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      bare
      ariaLabel={heading}
      panelClassName="bg-card border border-border rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-md"
      closeOnBackdrop={false}
      closeOnEscape={false}
    >
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h3 className="text-sm font-semibold text-foreground">{heading}</h3>
        <IconButton size="sm" label="Fechar" icon={<X className="w-4 h-4" />} onClick={onClose} />
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <label htmlFor={`${id}-name`} className={LABEL}>Nome</label>
          <input
            id={`${id}-name`}
            type="text"
            data-autofocus
            value={runner.name || ''}
            onChange={(e) => onChange({ ...runner, name: e.target.value })}
            placeholder="Ex.: Testes unitários do financeiro"
            className={FIELD}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-type`} className={LABEL}>Tipo</label>
            <select
              id={`${id}-type`}
              value={runner.type || 'maven'}
              onChange={(e) => {
                const type = e.target.value as TestRunnerType;
                onChange({ ...runner, type, commandArgs: getDefaultCommandArgs(type) });
              }}
              className={`${FIELD} cursor-pointer`}
            >
              <option value="maven">Maven (JUnit / Karaf)</option>
              <option value="playwright">Playwright</option>
              <option value="cypress">Cypress</option>
              <option value="newman">Newman (Postman)</option>
              <option value="custom">Outro comando</option>
            </select>
          </div>

          <div>
            <label htmlFor={`${id}-args`} className={LABEL}>Argumentos</label>
            <input
              id={`${id}-args`}
              type="text"
              value={runner.commandArgs || ''}
              onChange={(e) => onChange({ ...runner, commandArgs: e.target.value })}
              placeholder={runner.type === 'custom' ? 'Ex.: run test' : `Ex.: ${getDefaultCommandArgs(runner.type ?? 'maven')}`}
              className={`${FIELD} font-mono`}
            />
          </div>
        </div>

        {runner.type === 'custom' && (
          <div>
            <label htmlFor={`${id}-command`} className={LABEL}>Comando</label>
            <input
              id={`${id}-command`}
              type="text"
              value={runner.customCommand || ''}
              onChange={(e) => onChange({ ...runner, customCommand: e.target.value })}
              placeholder="Ex.: pytest ou npm run test"
              className={`${FIELD} font-mono`}
            />
          </div>
        )}

        <div>
          <label htmlFor={`${id}-dir`} className={LABEL}>Pasta do projeto</label>
          <div className="flex items-center gap-2">
            <input
              id={`${id}-dir`}
              type="text"
              value={runner.workingDir || ''}
              onChange={(e) => onChange({ ...runner, workingDir: e.target.value })}
              placeholder="Ex.: {PROJECTS_PATH}/meu-projeto"
              className={`${FIELD} font-mono`}
            />
            <button type="button" onClick={() => void chooseDir()} className={`${UI_BUTTON_CLASS} shrink-0`}>
              <FolderOpen className="w-3.5 h-3.5" />
              Procurar
            </button>
          </div>
          <p className="text-2xs text-muted-foreground mt-1">
            Aceita <code>{'{PROJECTS_PATH}'}</code> e <code>{'{KARAF_PATH}'}</code>.
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_11rem] gap-3">
          <div>
            <label htmlFor={`${id}-description`} className={LABEL}>Descrição (opcional)</label>
            <input
              id={`${id}-description`}
              type="text"
              value={runner.description || ''}
              onChange={(e) => onChange({ ...runner, description: e.target.value })}
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor={`${id}-timeout`} className={LABEL}>Tempo limite (segundos)</label>
            <input
              id={`${id}-timeout`}
              type="number"
              min={1}
              value={runner.timeoutSeconds ?? ''}
              onChange={(e) => onChange({ ...runner, timeoutSeconds: e.target.value ? Number(e.target.value) : undefined })}
              placeholder={String(DEFAULT_RUNNER_TIMEOUT_SECONDS)}
              className={FIELD}
            />
          </div>
        </div>

        <fieldset>
          <legend className={LABEL}>Cenários da Homologação que este runner cobre</legend>
          <div className="max-h-28 overflow-y-auto border border-border rounded-lg p-2 bg-background space-y-1">
            {validationItems.length === 0 ? (
              <span className="text-muted-foreground">Nenhum cenário cadastrado na Homologação.</span>
            ) : (
              validationItems.map((valItem) => (
                <label key={valItem.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/60 p-1 rounded">
                  <input
                    type="checkbox"
                    checked={(runner.linkedValidationItemIds || []).includes(valItem.id)}
                    onChange={(e) =>
                      onChange({
                        ...runner,
                        linkedValidationItemIds: toggleLinkedId(runner.linkedValidationItemIds, valItem.id, e.target.checked)
                      })
                    }
                    className="rounded border-border text-primary focus:ring-0"
                  />
                  <span className="font-semibold text-foreground shrink-0">{valItem.targetName}</span>
                  <span className="text-muted-foreground truncate">{valItem.title}</span>
                </label>
              ))
            )}
          </div>
        </fieldset>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
        <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>Cancelar</button>
        <button type="button" onClick={onSave} className={UI_PRIMARY_BUTTON_CLASS}>Salvar</button>
      </div>
    </Modal>
  );
};
