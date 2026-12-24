import React, { useState } from 'react';
import type { DbObjectRef } from '../../../../../shared/databaseCodeTypes';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { Modal } from '../../ui/Modal';
import { CodeSearchTab } from './CodeSearchTab';
import { InvalidObjectsTab } from './InvalidObjectsTab';

export type CodeTab = 'search' | 'invalid';

/** O que a janela mostra ao abrir: com `text`, já procura por ele. */
export interface CodeTarget {
  tab: CodeTab;
  text?: string;
}

interface CodeModalProps extends CodeTarget {
  connection: DatabaseConnectionConfig;
  onOpenCode: (ref: DbObjectRef) => void;
  onClose: () => void;
}

const TABS: Array<{ id: CodeTab; label: string }> = [
  { id: 'search', label: 'Buscar no código' },
  { id: 'invalid', label: 'Objetos inválidos' }
];

/** Código guardado no banco: onde um texto aparece e o que parou de compilar. */
export const CodeModal: React.FC<CodeModalProps> = ({ connection, tab: initialTab, text, onOpenCode, onClose }) => {
  const [tab, setTab] = useState<CodeTab>(initialTab);
  // A aba só carrega quando é aberta, e depois fica montada: trocar de aba não perde o resultado nem a recompilação
  const [opened, setOpened] = useState<ReadonlySet<CodeTab>>(new Set([initialTab]));

  return (
    <Modal open onClose={onClose} size="full" closeOnBackdrop={false} title="Código do banco" description={connection.name}>
      <div className="flex h-[74vh] flex-col gap-3 pb-3">
        <div role="tablist" aria-label="Código do banco" className="flex gap-1 border-b border-border">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setOpened((prev) => new Set([...prev, t.id]));
              }}
              className={`-mb-px border-b-2 px-3 py-1.5 text-xs font-semibold cursor-pointer ${tab === t.id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {TABS.map(
          (t) =>
            opened.has(t.id) && (
              <div key={t.id} role="tabpanel" aria-label={t.label} className={tab === t.id ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
                {t.id === 'search' ? (
                  <CodeSearchTab connection={connection} initialText={text} onOpenCode={onOpenCode} />
                ) : (
                  <InvalidObjectsTab connection={connection} onOpenCode={onOpenCode} />
                )}
              </div>
            )
        )}
      </div>
    </Modal>
  );
};
