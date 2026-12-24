import React, { useState, useEffect } from 'react';
import { X, Database, Globe, FileCode } from 'lucide-react';
import { QaCorePayloadItem } from '../../../../../shared/types';
import { isValidJson } from '../../../utils/qaPayloadHeaders';
import { IconButton } from '../../ui/IconButton';
import { EmptyState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';
import { UnderlineTabs } from '../../ui/UnderlineTabs';
import { QaOraclePayloadTab } from './QaOraclePayloadTab';
import { QaApiPayloadTab } from './QaApiPayloadTab';

interface QaFetchPayloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPayload: (rawJson: string) => void;
  connectionId?: string;
  defaultFilial?: string;
  defaultCupom?: string;
}

type PayloadSourceTab = 'oracle' | 'api';

const TABS = [
  { id: 'oracle' as const, label: 'Oracle (PCINTEGRACAOCORE)', icon: Database },
  { id: 'api' as const, label: 'API', icon: Globe }
];

export const QaFetchPayloadModal: React.FC<QaFetchPayloadModalProps> = ({
  isOpen,
  onClose,
  onSelectPayload,
  connectionId,
  defaultFilial = '1',
  defaultCupom = ''
}) => {
  const [activeTab, setActiveTab] = useState<PayloadSourceTab>('oracle');
  const [selectedOracleItem, setSelectedOracleItem] = useState<QaCorePayloadItem | null>(null);
  const [oracleResultsCount, setOracleResultsCount] = useState<number>(0);
  const [apiPayload, setApiPayload] = useState({ json: '', failed: false });

  useEffect(() => {
    if (isOpen) {
      setSelectedOracleItem(null);
      setOracleResultsCount(0);
      setApiPayload({ json: '', failed: false });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const fromApi = activeTab === 'api';
  const preview = fromApi ? apiPayload.json : selectedOracleItem?.rawJson || '';
  const seal =
    fromApi && apiPayload.failed
      ? { text: 'Resposta de erro', className: 'text-danger' }
      : isValidJson(preview)
        ? { text: 'JSON válido', className: 'text-success' }
        : { text: 'Não é um JSON válido', className: 'text-danger' };

  const handleConfirm = () => {
    onSelectPayload(preview);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="flex flex-col w-full max-w-4xl h-[min(620px,90vh)] bg-card border border-border rounded-xl shadow-lg overflow-hidden"
      closeOnBackdrop={false}
      closeOnEscape={false}
      ariaLabel="Buscar payload"
    >
      <div className="flex items-center justify-between gap-4 px-4 border-b border-border shrink-0">
        <div className="flex items-center gap-5">
          <h2 className="text-sm font-semibold text-foreground">Buscar payload</h2>
          <UnderlineTabs tabs={TABS} active={activeTab} onChange={setActiveTab} ariaLabel="De onde buscar" />
        </div>
        <IconButton size="sm" label="Fechar" icon={<X className="w-4 h-4" />} onClick={onClose} />
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="w-[450px] border-r border-border flex flex-col overflow-hidden">
          {/* As duas ficam montadas: o token digitado não é guardado, e trocar de aba não pode apagá-lo */}
          <div className={fromApi ? 'contents' : 'hidden'}>
            <QaApiPayloadTab onPayloadLoaded={(json, failed) => setApiPayload({ json, failed })} />
          </div>
          <div className={fromApi ? 'hidden' : 'contents'}>
            <QaOraclePayloadTab
              connectionId={connectionId}
              defaultFilial={defaultFilial}
              defaultCupom={defaultCupom}
              selectedItem={selectedOracleItem}
              onSelectItem={setSelectedOracleItem}
              onResultsChange={setOracleResultsCount}
            />
          </div>
        </div>

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden p-3">
          {preview ? (
            <>
              <div className="flex items-center justify-between pb-2 text-xs text-muted-foreground">
                <span>{preview.length.toLocaleString('pt-BR')} caracteres</span>
                <span className={`font-semibold ${seal.className}`}>{seal.text}</span>
              </div>
              <pre className="flex-1 overflow-auto p-2 bg-background border border-border rounded-lg font-mono text-2xs text-foreground leading-relaxed select-text">
                {preview}
              </pre>
            </>
          ) : (
            <EmptyState className="flex-1" icon={FileCode} title="Nenhum payload ainda" />
          )}
        </div>
      </div>

      <div className="flex items-center justify-between px-4 py-2.5 border-t border-border shrink-0">
        <span className="text-xs text-muted-foreground">
          {!fromApi && oracleResultsCount > 0 ? `${oracleResultsCount} registro(s) encontrado(s)` : ''}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
            Cancelar
          </button>
          <button type="button" disabled={!preview.trim()} onClick={handleConfirm} className={UI_PRIMARY_BUTTON_CLASS}>
            Usar este payload
          </button>
        </div>
      </div>
    </Modal>
  );
};
