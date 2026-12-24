import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { HttpKeyValueItem } from '../../../../shared/types';

interface HttpKeyValueEditorProps {
  items: HttpKeyValueItem[];
  onChange: (items: HttpKeyValueItem[]) => void;
  keyLabel?: string;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  /** Texto do botão de inclusão e do estado vazio (ex.: "parâmetro", "header"). */
  itemLabel?: string;
}

const GRID = 'grid grid-cols-[32px_minmax(0,2fr)_minmax(0,3fr)_32px] items-center gap-1 px-2';
const CELL_INPUT =
  'w-full h-8 px-2 bg-transparent border border-transparent rounded-md font-mono text-[13px] text-foreground placeholder:text-muted-foreground/60 hover:border-border focus:border-input focus:bg-background focus:outline-none focus:ring-2 focus:ring-ring';

export const HttpKeyValueEditor: React.FC<HttpKeyValueEditorProps> = ({
  items,
  onChange,
  keyLabel = 'Chave',
  keyPlaceholder = 'Chave (ex: Content-Type)',
  valuePlaceholder = 'Valor (ex: application/json)',
  itemLabel = 'item'
}) => {
  const handleUpdate = (id: string, patch: Partial<HttpKeyValueItem>) => {
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const handleAdd = () => {
    onChange([...items, { id: Math.random().toString(36).substring(2, 9), key: '', value: '', enabled: true }]);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className={`${GRID} h-8 shrink-0 bg-muted/40 border-b border-border text-xs font-medium text-muted-foreground`}>
        <span />
        <span className="px-2">{keyLabel}</span>
        <span className="px-2">Valor</span>
        <span />
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="divide-y divide-border/60">
          {items.map((item) => (
            <div key={item.id} className={`${GRID} py-1 ${item.enabled ? '' : 'opacity-50'}`}>
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={(e) => handleUpdate(item.id, { enabled: e.target.checked })}
                className="w-4 h-4 mx-auto accent-primary cursor-pointer"
                title={item.enabled ? 'Não enviar este item' : 'Enviar este item'}
                aria-label={`Enviar ${item.key || itemLabel}`}
              />
              <input
                type="text"
                value={item.key}
                onChange={(e) => handleUpdate(item.id, { key: e.target.value })}
                placeholder={keyPlaceholder}
                spellCheck={false}
                aria-label={keyLabel}
                className={CELL_INPUT}
              />
              <input
                type="text"
                value={item.value}
                onChange={(e) => handleUpdate(item.id, { value: e.target.value })}
                placeholder={valuePlaceholder}
                spellCheck={false}
                aria-label={`Valor de ${item.key || itemLabel}`}
                className={CELL_INPUT}
              />
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                className="p-1.5 text-muted-foreground hover:text-danger hover:bg-muted rounded-md transition-colors"
                title="Remover"
                aria-label={`Remover ${item.key || itemLabel}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="flex items-center gap-1.5 px-4 h-9 w-full text-[13px] font-medium text-primary hover:bg-muted/50 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Adicionar {itemLabel}</span>
        </button>

        <p className="px-4 pt-1 pb-3 text-xs text-muted-foreground">
          Chave e valor aceitam variáveis do ambiente, como <code className="font-mono text-foreground">{'{{TOKEN}}'}</code>.
        </p>
      </div>
    </div>
  );
};
