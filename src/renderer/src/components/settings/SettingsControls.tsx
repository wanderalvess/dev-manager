import React, { useState } from 'react';
import { AlertTriangle, Check, Eye, EyeOff, Trash2 } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { SETTINGS_INPUT_CLASS } from './SettingsCard';

type StatusTone = 'success' | 'warning' | 'danger' | 'muted';

const STATUS_TONE: Record<StatusTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  muted: 'text-muted-foreground'
};

/** Estado em uma ou duas palavras, sem selo colorido: ícone pequeno e texto, junto do rótulo ou do título. */
export const SettingsStatus: React.FC<{ tone: StatusTone; title?: string; children: React.ReactNode }> = ({ tone, title, children }) => (
  <span title={title} className={`inline-flex items-center gap-1 text-xs font-normal ${STATUS_TONE[tone]}`}>
    {tone === 'success' && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
    {(tone === 'warning' || tone === 'danger') && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
    {children}
  </span>
);

interface SettingsSecretInputProps {
  id: string;
  value: string | undefined;
  onChange: (value: string) => void;
  /** Já existe um valor gravado: ele nunca volta para a tela, e o campo em branco o mantém. */
  saved?: boolean;
  placeholder?: string;
  /** Quem guarda o "mostrar" por fora passa os dois; sem eles o campo cuida disso sozinho. */
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
}

/** Senha, token ou chave, com o olho para conferir o que foi digitado. */
export const SettingsSecretInput: React.FC<SettingsSecretInputProps> = ({ id, value, onChange, saved, placeholder, visible, onVisibleChange }) => {
  const [localVisible, setLocalVisible] = useState(false);
  const show = visible ?? localVisible;
  const setShow = onVisibleChange ?? setLocalVisible;
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete="off"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className={SETTINGS_INPUT_CLASS}
        placeholder={saved ? 'Deixe em branco para manter' : placeholder}
      />
      <IconButton
        label={show ? 'Ocultar' : 'Mostrar'}
        icon={show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        aria-controls={id}
        onClick={() => setShow(!show)}
      />
    </div>
  );
};

/** Estado de um segredo, para o `badge` do campo. */
export const SavedSecretBadge: React.FC<{ saved?: boolean; children?: React.ReactNode }> = ({ saved, children = 'Salva e protegida' }) =>
  saved ? <SettingsStatus tone="success">{children}</SettingsStatus> : null;

/** Tira uma linha de uma lista. O nome do que sai vai no `label`. */
export const SettingsRemoveButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className="h-9 w-9 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
  >
    <Trash2 className="w-4 h-4" />
  </button>
);

interface SettingsSegmentedProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Poucas opções à vista, uma escolhida (Windows/WSL/Container, Claro/Escuro, período). */
export function SettingsSegmented<T extends string>({ label, options, value, onChange }: SettingsSegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-9 items-center gap-0.5 rounded-lg border border-border bg-background p-0.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`h-full rounded-md px-3 text-[13px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
            value === option.id ? 'bg-accent font-semibold text-accent-foreground' : 'font-medium text-muted-foreground hover:text-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Linha com título, explicação e o controle à direita. Fica dentro de uma lista com divisórias. */
export const SettingsRow: React.FC<{ title: React.ReactNode; detail?: React.ReactNode; children: React.ReactNode }> = ({ title, detail, children }) => (
  <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
    <div className="min-w-0">
      <p className="text-[13px] font-semibold text-foreground">{title}</p>
      {detail && <p className="mt-0.5 max-w-prose text-xs leading-relaxed text-muted-foreground">{detail}</p>}
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

/** Número de um relatório, sem caixa em volta. */
export const SettingsStat: React.FC<{ label: string; value: React.ReactNode; hint?: React.ReactNode }> = ({ label, value, hint }) => (
  <div className="min-w-0">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="text-xl font-bold tabular-nums text-foreground">{value}</div>
    {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
  </div>
);
