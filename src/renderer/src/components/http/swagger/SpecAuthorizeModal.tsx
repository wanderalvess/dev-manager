import React, { useState } from 'react';
import { Modal } from '../../ui/Modal';
import type { SpecSecurityScheme } from '../../../utils/swagger/specTypes';

interface SpecAuthorizeModalProps {
  schemes: SpecSecurityScheme[];
  values: Record<string, string>;
  onClose: () => void;
  onApply: (values: Record<string, string>) => void;
}

const LABELS: Record<SpecSecurityScheme['type'], string> = {
  apiKey: 'Chave',
  bearer: 'Token (sem "Bearer")',
  basic: 'usuário:senha',
  oauth2: 'Token de acesso',
  other: 'Token'
};

export const SpecAuthorizeModal: React.FC<SpecAuthorizeModalProps> = ({ schemes, values, onClose, onApply }) => {
  const [draft, setDraft] = useState(values);
  return (
    <Modal
      open
      onClose={onClose}
      title="Autorizar"
      description="Os valores ficam só na memória: somem ao fechar o Hub e não entram no rascunho."
      size="lg"
      closeOnBackdrop={false}
      footer={
        <>
          <button type="button" onClick={() => onApply({})} className="rounded-md border border-border px-3 py-1.5 text-xs cursor-pointer hover:bg-muted">
            Limpar
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground cursor-pointer"
          >
            Autorizar
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {schemes.map((scheme) => (
          <div key={scheme.key} className="space-y-1">
            <p className="text-xs font-semibold text-foreground">
              {scheme.key}{' '}
              <span className="font-mono font-normal text-muted-foreground">
                {scheme.type === 'apiKey' ? `${scheme.name} em ${scheme.in}` : scheme.type}
              </span>
            </p>
            {scheme.description && <p className="text-xs text-muted-foreground">{scheme.description}</p>}
            <input
              type="password"
              aria-label={`${LABELS[scheme.type]} de ${scheme.key}`}
              placeholder={LABELS[scheme.type]}
              value={draft[scheme.key] ?? ''}
              onChange={(e) => setDraft({ ...draft, [scheme.key]: e.target.value })}
              autoComplete="off"
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 font-mono text-xs text-foreground"
            />
          </div>
        ))}
      </div>
    </Modal>
  );
};
