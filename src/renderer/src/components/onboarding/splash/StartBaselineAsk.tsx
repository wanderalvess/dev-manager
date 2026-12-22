import React, { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import type { UsageImpactRow } from '../../../../../shared/types';
import { sanitizeBaselineOverrides } from '../../../../../shared/usageBaselines';
import { computeImpact } from '../../../../../shared/usageImpact';
import { dayKey } from '../../../../../shared/usageDates';
import { parseMinutesInput, pickBaselineToAsk, setBaselineOverride } from '../../../utils/usageImpactViewUtils';

/** Chaves de linha de base que a pessoa dispensou com "Agora não"; não voltam a ser perguntadas. */
const DISMISSED_KEY = 'usage-baseline-ask-dismissed';

function readDismissed(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

function addDismissed(key: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...new Set([...readDismissed(), key])]));
  } catch {
    /* sem localStorage: a pergunta volta na próxima visita, sem prejuízo */
  }
}

/**
 * Pergunta opcional "quanto tempo você levava à mão?" (issue #13), para registrar o "antes" enquanto a pessoa
 * ainda lembra do processo manual. Como o pedido de feedback, vive só na tela de início, uma automação por visita:
 * a mais usada que ainda conta com o tempo padrão. "Agora não" dispensa aquela automação de vez; o valor
 * continua editável em Configurações → Uso & privacidade → Meu impacto.
 */
export const StartBaselineAsk: React.FC = () => {
  const [row, setRow] = useState<UsageImpactRow | null>(null);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const api = window.electronAPI;
    let alive = true;
    api?.getSettings?.()
      .then(async (s) => {
        if (s.usageMetricsEnabled === false) return;
        const days = await api.getUsageDays();
        const impact = computeImpact(days, sanitizeBaselineOverrides(s.usageBaselines), new Date());
        const pick = pickBaselineToAsk(impact.rows, readDismissed());
        if (alive && pick) {
          setRow(pick);
          setText(String(pick.baselineMinutes));
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!row) return null;

  const minutes = parseMinutesInput(text);

  const save = async () => {
    if (minutes === null) return;
    setSaving(true);
    try {
      const current = await window.electronAPI.getSettings();
      await window.electronAPI.saveSettings({
        usageBaselines: setBaselineOverride(current.usageBaselines, row.key, minutes, dayKey(new Date()))
      });
      setRow(null);
    } catch {
      setSaving(false);
    }
  };

  const dismiss = () => {
    addDismissed(row.key);
    setRow(null);
  };

  return (
    <form
      role="status"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="w-full rounded-xl border border-primary/25 bg-primary/8 p-3 flex flex-col gap-2.5 text-xs"
    >
      <span className="text-foreground leading-relaxed">
        <Timer className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5 text-primary" aria-hidden="true" />
        Você já usou <strong>{row.label}</strong> {row.okRuns === 1 ? '1 vez' : `${row.okRuns} vezes`}. Quanto tempo levava à mão?
      </span>
      <span className="flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Minutos que você levava à mão: ${row.label}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-12 h-7 px-2 rounded-lg bg-card border border-border text-right tabular-nums text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40"
        />
        <span className="text-muted-foreground">min</span>
        <button
          type="submit"
          disabled={minutes === null || saving}
          className="start-primary-button ml-auto h-7 px-3 rounded-lg font-semibold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Salvar
        </button>
        <button type="button" onClick={dismiss} className="h-7 whitespace-nowrap text-muted-foreground hover:text-foreground cursor-pointer">
          Agora não
        </button>
      </span>
    </form>
  );
};
