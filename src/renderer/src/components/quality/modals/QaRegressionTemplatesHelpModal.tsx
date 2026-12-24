import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { QA_ASSERTION_TYPES, QA_TEMPLATE_WORKFLOW_STEPS, SAMPLE_TEMPLATE_JSON } from '../qaTemplatesHelpData';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard';
import { UI_BUTTON_CLASS } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';
import { UnderlineTabs } from '../../ui/UnderlineTabs';

interface QaRegressionTemplatesHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type HelpTab = 'workflow' | 'assertions' | 'sample';

const TABS: { id: HelpTab; label: string }[] = [
  { id: 'workflow', label: 'Passo a passo' },
  { id: 'assertions', label: 'Tipos de verificação' },
  { id: 'sample', label: 'Exemplo de arquivo' }
];

export const QaRegressionTemplatesHelpModal: React.FC<QaRegressionTemplatesHelpModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<HelpTab>('workflow');
  const { copy, copiedKey } = useCopyToClipboard(2000);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      title="Como usar os templates"
      description="Um template reúne consultas ao Oracle e o que cada coluna deve conter depois que a rotina ou a API gravou os dados."
      footer={
        <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
          Fechar
        </button>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="border-b border-border">
          <UnderlineTabs tabs={TABS} active={activeTab} onChange={setActiveTab} ariaLabel="Assuntos do guia" />
        </div>

        {activeTab === 'workflow' && (
          <ol className="space-y-3">
            {QA_TEMPLATE_WORKFLOW_STEPS.map((s, i) => (
              <li key={s.title} className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 text-2xs">{i + 1}</span>
                <div>
                  <h3 className="font-semibold text-foreground">{s.title}</h3>
                  <p className="text-muted-foreground mt-0.5 leading-relaxed">{s.description}</p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {activeTab === 'assertions' && (
          <dl className="divide-y divide-border">
            {QA_ASSERTION_TYPES.map((a) => (
              <div key={a.type} className="py-2.5 space-y-0.5">
                <dt className="font-semibold text-foreground">{a.label}</dt>
                <dd className="text-muted-foreground leading-relaxed">
                  {a.description}
                  {a.example && (
                    <>
                      {' '}
                      Ex.: <code className="font-mono text-foreground">{a.example}</code>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {activeTab === 'sample' && (
          <div className="space-y-2">
            <button type="button" onClick={() => void copy(SAMPLE_TEMPLATE_JSON, 'sample-json')} className={UI_BUTTON_CLASS}>
              {copiedKey === 'sample-json' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'sample-json' ? 'Copiado' : 'Copiar JSON'}
            </button>
            <pre className="rounded-lg border border-border bg-background p-3 overflow-x-auto font-mono text-2xs text-foreground leading-relaxed">
              {SAMPLE_TEMPLATE_JSON}
            </pre>
          </div>
        )}
      </div>
    </Modal>
  );
};
