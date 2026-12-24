import React, { useId } from 'react';
import { X } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { IconButton } from '../../ui/IconButton';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import type { ValidationCategory } from '../../../utils/qualityPageUtils';

interface QualityAddItemModalProps {
  title: string;
  onTitleChange: (value: string) => void;
  target: string;
  onTargetChange: (value: string) => void;
  category: ValidationCategory;
  onCategoryChange: (value: ValidationCategory) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  isEditing?: boolean;
}

const LABEL = 'text-xs font-semibold text-foreground block mb-1';
const FIELD =
  'w-full px-3 py-2.5 text-sm bg-background border border-input rounded-[10px] text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

export const QualityAddItemModal: React.FC<QualityAddItemModalProps> = ({
  title,
  onTitleChange,
  target,
  onTargetChange,
  category,
  onCategoryChange,
  notes,
  onNotesChange,
  onSubmit,
  onClose,
  isEditing = false
}) => {
  const id = useId();
  const heading = isEditing ? 'Editar cenário' : 'Novo cenário';
  return (
    <Modal
      open
      onClose={onClose}
      bare
      closeOnBackdrop={false}
      closeOnEscape={false}
      ariaLabel={heading}
      panelClassName="bg-card w-full max-w-md rounded-lg border border-border shadow-xl p-5 space-y-4"
    >
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">{heading}</h3>
        <IconButton size="sm" label="Fechar" icon={<X className="w-4 h-4" />} onClick={onClose} />
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        <div>
          <label htmlFor={`${id}-title`} className={LABEL}>
            Título
          </label>
          <input
            id={`${id}-title`}
            type="text"
            required
            data-autofocus
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Ex.: Validar emissão de nota com desconto"
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor={`${id}-target`} className={LABEL}>
            Alvo ou componente
          </label>
          <input
            id={`${id}-target`}
            type="text"
            required
            value={target}
            onChange={(e) => onTargetChange(e.target.value)}
            placeholder="Ex.: Rotina 1402, Karaf, API de pagamento"
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor={`${id}-category`} className={LABEL}>
            Categoria
          </label>
          <select
            id={`${id}-category`}
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as ValidationCategory)}
            className={`${FIELD} cursor-pointer`}
          >
            <option value="routine">Rotina Delphi</option>
            <option value="service">Serviço / Karaf</option>
            <option value="api">API REST</option>
            <option value="e2e">Fluxo E2E</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-notes`} className={LABEL}>
            Notas e critérios de aceite (opcional)
          </label>
          <textarea
            id={`${id}-notes`}
            rows={3}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Passos essenciais ou resultado esperado"
            className={`${FIELD} resize-none`}
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-border">
          <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
            Cancelar
          </button>
          <button type="submit" className={UI_PRIMARY_BUTTON_CLASS}>
            {isEditing ? 'Salvar' : 'Adicionar cenário'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
