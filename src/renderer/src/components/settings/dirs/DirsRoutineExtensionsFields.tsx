import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { AppSettings } from '../../../../../shared/types';
import { formatRoutineExtensions, parseRoutineExtensions } from '../../../utils/dirsTabParsers';
import { SETTINGS_BUTTON_CLASS, SETTINGS_INPUT_CLASS, SettingsAdvanced, SettingsField } from '../SettingsCard';
import { SettingsRemoveButton } from '../SettingsControls';

/** O texto digitado fica no campo (vírgula e espaço incluídos) e só vira lista ao sair dele ou com Enter. */
const ExtensionsInput: React.FC<{ list: string[] | undefined; onCommit: (list: string[]) => void }> = ({ list, onCommit }) => {
  const formatted = formatRoutineExtensions(list);
  const [text, setText] = useState(formatted);
  // Descartar ou reler as configurações mudam a lista por fora do campo
  useEffect(() => setText(formatted), [formatted]);

  const commit = () => {
    const next = formatRoutineExtensions(parseRoutineExtensions(text));
    setText(next);
    if (next !== formatted) onCommit(parseRoutineExtensions(next));
  };

  return (
    <input
      id="routine-extensions"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      className={SETTINGS_INPUT_CLASS}
      placeholder=".EXE, .PC"
    />
  );
};

/** Extensões que contam como rotina na tela de Rotinas. */
export const RoutineExtensionsField: React.FC<{ settings: AppSettings; onExtensionsChange: (list: string[]) => void }> = ({
  settings,
  onExtensionsChange
}) => (
  <SettingsField
    label="Extensões"
    htmlFor="routine-extensions"
    hint="Separadas por vírgula. Em branco, vale .EXE e .PC (o pacote da CCW e do Azure, aberto pelo menu do WinThor)."
  >
    <ExtensionsInput list={settings.routineFileExtensions} onCommit={onExtensionsChange} />
  </SettingsField>
);

interface RoutineLaunchersFieldsProps {
  launcherRows: { ext: string; path: string }[];
  handleAddLauncherRow: () => void;
  handleUpdateLauncherRow: (index: number, field: 'ext' | 'path', value: string) => void;
  handleRemoveLauncherRow: (index: number) => void;
  handleBrowseLauncherPath: (index: number) => Promise<void>;
}

/** O programa que abre cada formato que não roda sozinho. */
export const RoutineLaunchersFields: React.FC<RoutineLaunchersFieldsProps> = ({
  launcherRows,
  handleAddLauncherRow,
  handleUpdateLauncherRow,
  handleRemoveLauncherRow,
  handleBrowseLauncherPath
}) => (
  <SettingsAdvanced summary="Avançado: abrir uma extensão com outro programa" defaultOpen={launcherRows.length > 0}>
    <p className="text-xs text-muted-foreground">Para formatos que não rodam sozinhos: a extensão e o executável que a abre.</p>
    {launcherRows.map((row, index) => (
      <div key={index} className="flex flex-wrap items-center gap-2">
        {/* A largura fica em volta: a classe do input já traz w-full, que venceria um w-24 nele */}
        <div className="w-24 shrink-0">
          <input
            aria-label={`Extensão ${index + 1}`}
            value={row.ext}
            onChange={(e) => handleUpdateLauncherRow(index, 'ext', e.target.value)}
            placeholder=".PC"
            className={SETTINGS_INPUT_CLASS}
          />
        </div>
        <div className="min-w-0 flex-1 basis-36">
          <input
            aria-label={`Executável da extensão ${index + 1}`}
            value={row.path}
            onChange={(e) => handleUpdateLauncherRow(index, 'path', e.target.value)}
            placeholder="Caminho do executável"
            className={SETTINGS_INPUT_CLASS}
          />
        </div>
        <button
          type="button"
          onClick={() => void handleBrowseLauncherPath(index)}
          className={SETTINGS_BUTTON_CLASS}
          aria-label={`Procurar: executável da extensão ${index + 1}`}
        >
          <FolderOpen className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" /> Procurar
        </button>
        <SettingsRemoveButton label={`Remover a extensão ${index + 1}`} onClick={() => handleRemoveLauncherRow(index)} />
      </div>
    ))}
    <button type="button" onClick={handleAddLauncherRow} className={SETTINGS_BUTTON_CLASS}>
      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> {launcherRows.length ? 'Outra extensão' : 'Adicionar extensão'}
    </button>
  </SettingsAdvanced>
);
