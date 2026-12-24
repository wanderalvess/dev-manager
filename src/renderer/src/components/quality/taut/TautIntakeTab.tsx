import React from 'react';
import { FileSpreadsheet, Loader2, Check, Copy, XCircle, AlertTriangle, type LucideIcon } from 'lucide-react';
import type { TautCsvIntakeResult } from '../../../../../shared/types';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';

interface TautIntakeTabProps {
  csvFileName: string;
  onCsvFileNameChange: (value: string) => void;
  processingIntake: boolean;
  onProcess: () => void;
  intakeResult: TautCsvIntakeResult | null;
}

const CheckList: React.FC<{ icon: LucideIcon; title: string; items: string[]; tone: string; background: string }> = ({
  icon: Icon,
  title,
  items,
  tone,
  background
}) =>
  items.length === 0 ? null : (
    <div className={`p-3 rounded-lg text-xs space-y-1 text-foreground ${background}`}>
      <p className={`font-semibold flex items-center gap-1.5 ${tone}`}>
        <Icon className="w-4 h-4" />
        {title}
      </p>
      <ul className="list-disc list-inside space-y-0.5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );

const TextBlock: React.FC<{ title: string; text: string }> = ({ title, text }) => {
  const { copy, copiedKey } = useCopyToClipboard(2000);
  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-foreground">{title}</h3>
        <button type="button" onClick={() => void copy(text)} className={UI_BUTTON_CLASS}>
          {copiedKey ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedKey ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="p-3 rounded-lg bg-background text-foreground/90 font-mono text-2xs leading-relaxed overflow-x-auto whitespace-pre-wrap border border-border">
        {text}
      </pre>
    </div>
  );
};

export const TautIntakeTab: React.FC<TautIntakeTabProps> = ({
  csvFileName,
  onCsvFileNameChange,
  processingIntake,
  onProcess,
  intakeResult
}) => (
  <div className="rounded-xl bg-card border border-border p-4 space-y-4">
    <div className="space-y-1">
      <h2 className={SECTION_TITLE_CLASS}>Gerar roteiro a partir do CSV</h2>
      <p className="text-xs text-muted-foreground leading-relaxed">
        Lê um CSV exportado do Zephyr Scale na pasta <code className="font-mono">Insumo</code> do projeto, aponta o que falta e monta o texto para
        automatizar os casos.
      </p>
    </div>

    <form
      onSubmit={(e) => {
        e.preventDefault();
        onProcess();
      }}
      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
    >
      <input
        type="text"
        aria-label="Arquivo CSV"
        value={csvFileName}
        onChange={(e) => onCsvFileNameChange(e.target.value)}
        placeholder="Ex.: pedido.csv"
        className="flex-1 px-3 h-9 rounded-lg bg-background border border-input text-sm text-foreground font-mono focus:outline-hidden focus:ring-2 focus:ring-ring"
      />
      <button type="submit" disabled={processingIntake || !csvFileName.trim()} className={`${UI_PRIMARY_BUTTON_CLASS} justify-center`}>
        {processingIntake ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
        {processingIntake ? 'Lendo o CSV...' : 'Gerar roteiro'}
      </button>
    </form>

    {intakeResult && (
      <div className="space-y-3 pt-3 border-t border-border">
        <CheckList icon={XCircle} title="Falta para poder automatizar" items={intakeResult.checklistBlockers} tone="text-danger" background="bg-danger/10" />
        <CheckList icon={AlertTriangle} title="Vale conferir" items={intakeResult.checklistWarnings} tone="text-warning" background="bg-warning/10" />
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          <TextBlock title="Roteiro" text={intakeResult.intakeBlock} />
          <TextBlock title="Arquivos a criar" text={intakeResult.implementationPlan} />
        </div>
      </div>
    )}
  </div>
);
