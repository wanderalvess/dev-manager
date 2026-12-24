import React from 'react';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';

interface QaRunnerSqlModalProps {
  title: string;
  sql: string;
  copied: boolean;
  onClose: () => void;
  onCopy: () => void;
}

export const QaRunnerSqlModal: React.FC<QaRunnerSqlModalProps> = ({ title, sql, copied, onClose, onCopy }) => (
  <Modal
    open
    onClose={onClose}
    size="lg"
    title={`SQL: ${title}`}
    footer={
      <>
        <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
          Fechar
        </button>
        <button type="button" onClick={onCopy} className={UI_PRIMARY_BUTTON_CLASS}>
          {copied ? 'Copiado' : 'Copiar SQL'}
        </button>
      </>
    }
  >
    <pre className="p-3 rounded-md bg-background border border-border font-mono text-xs text-foreground leading-relaxed whitespace-pre-wrap break-words">
      {sql}
    </pre>
  </Modal>
);

interface QaRunnerRowsModalProps {
  title: string;
  rows: any[];
  onClose: () => void;
}

export const QaRunnerRowsModal: React.FC<QaRunnerRowsModalProps> = ({ title, rows, onClose }) => (
  <Modal
    open
    onClose={onClose}
    size="xl"
    title={title}
    footer={
      <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
        Fechar
      </button>
    }
  >
    <pre className="p-3 rounded-md bg-background border border-border font-mono text-2xs text-foreground overflow-x-auto leading-relaxed">
      {JSON.stringify(rows, null, 2)}
    </pre>
  </Modal>
);
