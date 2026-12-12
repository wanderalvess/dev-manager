import React, { useState } from 'react';
import { DEFAULT_REPLAY_OPTIONS, type EvidenceReplayOptions } from '../../../../shared/evidenceReplayOptions';
import { Modal } from '../ui/Modal';
import { loadReplayOptions, saveReplayOptions } from '../../utils/replayOptionsStorage';

type NumKey = { [K in keyof EvidenceReplayOptions]: EvidenceReplayOptions[K] extends number ? K : never }[keyof EvidenceReplayOptions];
type BoolKey = { [K in keyof EvidenceReplayOptions]: EvidenceReplayOptions[K] extends boolean ? K : never }[keyof EvidenceReplayOptions];

const SECONDS: { key: NumKey; label: string; hint: string }[] = [
  { key: 'windowTimeoutMs', label: 'Esperar a janela abrir até (s)', hint: 'Antes de cada clique, aguarda a janela do programa aparecer. Aumente para sistemas lentos para abrir.' },
  { key: 'countdownMs', label: 'Contagem antes de começar (s)', hint: 'Tempo depois de minimizar o Hub.' },
  { key: 'actionDelayMs', label: 'Pausa depois de cada ação (s)', hint: 'Dá tempo para a tela reagir ao clique ou à digitação.' },
  { key: 'preClickDelayMs', label: 'Pausa com o mouse em posição antes de clicar (s)', hint: 'Útil quando o botão só fica ativo ao passar o mouse.' },
  { key: 'settleMs', label: 'Espera antes do print do passo (s)', hint: 'Aguarda a tela terminar de carregar para o print.' },
  { key: 'retryDelayMs', label: 'Intervalo entre tentativas (s)', hint: '' },
  { key: 'maxRecordedDelayMs', label: 'Espera máxima gravada entre cliques (s)', hint: 'Limita o tempo real gravado entre um clique e outro.' }
];

const FLAGS: { key: BoolKey; label: string; hint: string }[] = [
  { key: 'recordDelays', label: 'Gravar o tempo real entre cliques', hint: 'Ao gravar cliques, cada passo ganha uma espera igual ao tempo que você levou; a reexecução respeita o ritmo da gravação.' },
  { key: 'focusWindow', label: 'Trazer a janela para a frente antes de clicar', hint: 'Restaura a janela minimizada e dá foco a ela, evitando cliques em outra janela.' },
  { key: 'continueOnError', label: 'Continuar quando um passo falhar', hint: 'Registra a falha no título do passo e segue para o próximo.' }
];

const FIELD = 'h-8 w-24 px-2 rounded-[8px] border border-border bg-background text-sm text-foreground';

export const ReplaySettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [opts, setOpts] = useState<EvidenceReplayOptions>(loadReplayOptions);
  const set = <K extends keyof EvidenceReplayOptions>(key: K, value: EvidenceReplayOptions[K]) => setOpts((o) => ({ ...o, [key]: value }));
  const save = () => {
    saveReplayOptions(opts);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Ajustes de cliques e reexecução"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="h-8 px-3 rounded-[8px] border border-border text-sm cursor-pointer hover:bg-muted" onClick={() => setOpts(DEFAULT_REPLAY_OPTIONS)}>
            Restaurar padrão
          </button>
          <button type="button" className="h-8 px-3 rounded-[8px] bg-primary text-primary-foreground text-sm cursor-pointer" onClick={save}>
            Salvar
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {FLAGS.map(({ key, label, hint }) => (
          <label key={key} className="flex gap-2 text-sm text-foreground cursor-pointer">
            <input type="checkbox" checked={opts[key]} onChange={(e) => set(key, e.target.checked)} className="mt-1" />
            <span>
              {label}
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
        <div className="grid gap-2">
          {SECONDS.map(({ key, label, hint }) => (
            <label key={key} className="flex items-center gap-2 text-sm text-foreground" title={hint}>
              <span className="mr-auto">{label}</span>
              <input type="number" min={0} step={0.1} className={FIELD} value={opts[key] / 1000} onChange={(e) => set(key, Math.round(Number(e.target.value) * 1000))} />
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm text-foreground" title="Tentativas extras quando um clique não encontra a janela ou falha">
            <span className="mr-auto">Tentativas extras por ação</span>
            <input type="number" min={0} max={10} className={FIELD} value={opts.retries} onChange={(e) => set('retries', Number(e.target.value))} />
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground" title="Multiplica esperas gravadas e pausas: 2 = duas vezes mais lento">
            <span className="mr-auto">Ritmo (1 = normal, 2 = mais lento, 0,5 = mais rápido)</span>
            <input type="number" min={0.25} max={5} step={0.25} className={FIELD} value={opts.speedFactor} onChange={(e) => set('speedFactor', Number(e.target.value))} />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          Dica: no roteiro de um passo você também pode inserir uma ação &quot;Esperar&quot; antes de um clique que depende de uma tela demorada.
        </p>
      </div>
    </Modal>
  );
};
