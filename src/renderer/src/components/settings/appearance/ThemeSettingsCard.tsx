import React from 'react';
import { useTheme, type ThemeVariant } from '../../../context/ThemeContext';
import { ONBOARDING_THEMES } from '../../onboarding/onboardingContent';
import { AppliesNowTag } from '../AppliesNowTag';
import { SettingsCard } from '../SettingsCard';
import { SettingsSegmented } from '../SettingsControls';

const MODES = [
  { id: 'dark', label: 'Escuro' },
  { id: 'light', label: 'Claro' }
] as const;

const token = (name: string) => `hsl(var(--${name}))`;

/**
 * Miniatura do Hub no tema, no modo escolhido. As cores vêm das variáveis do próprio tema (as classes do `index.css`
 * valem para este bloco); as utilitárias `bg-*` não servem aqui, porque o Tailwind resolve `--color-*` na raiz.
 */
const ThemePreview: React.FC<{ mode: 'dark' | 'light'; variant: ThemeVariant }> = ({ mode, variant }) => (
  <span
    aria-hidden="true"
    className={`${mode} theme-${variant} flex h-20 w-full overflow-hidden rounded-md border`}
    style={{ background: token('background'), borderColor: token('border') }}
  >
    <span className="flex w-1/4 flex-col gap-1.5 border-r p-2" style={{ borderColor: token('border') }}>
      <span className="h-1.5 rounded-sm" style={{ background: token('primary') }} />
      <span className="h-1.5 w-4/5 rounded-sm opacity-40" style={{ background: token('muted-foreground') }} />
      <span className="h-1.5 w-3/5 rounded-sm opacity-40" style={{ background: token('muted-foreground') }} />
    </span>
    <span className="flex flex-1 flex-col gap-1.5 p-2">
      <span className="h-1.5 w-1/2 rounded-sm" style={{ background: token('foreground') }} />
      <span className="flex flex-1 flex-col justify-between rounded-sm border p-1.5" style={{ background: token('card'), borderColor: token('border') }}>
        <span className="h-1 w-4/5 rounded-sm opacity-50" style={{ background: token('muted-foreground') }} />
        <span className="h-2 w-2/5 self-end rounded-sm" style={{ background: token('primary') }} />
      </span>
    </span>
  </span>
);

/** O mesmo seletor do botão de tema no cabeçalho e da etapa Tema do onboarding; grava na hora. */
export const ThemeSettingsCard: React.FC = () => {
  const { mode, setMode, variant, setVariant } = useTheme();
  return (
    <SettingsCard
      id="field-theme"
      title="Tema"
      actions={
        <>
          <AppliesNowTag />
          <SettingsSegmented label="Claro ou escuro" options={MODES} value={mode} onChange={setMode} />
        </>
      }
    >
      <div role="group" aria-label="Variante do tema" className="grid grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-6 gap-3">
        {ONBOARDING_THEMES.map((t) => {
          const on = variant === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => setVariant(t.id)}
              className={`flex flex-col gap-1.5 rounded-lg border p-1.5 text-left text-[13px] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                on ? 'border-primary bg-accent font-semibold text-accent-foreground' : 'border-border font-medium text-foreground hover:bg-muted'
              }`}
            >
              <ThemePreview mode={mode} variant={t.id} />
              <span className="px-1">{t.label}</span>
            </button>
          );
        })}
      </div>
    </SettingsCard>
  );
};
