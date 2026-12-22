import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { DEFAULT_RDP_OPTIONS, normalizeRdpOptions, resolveRdpOptions, type RdpAudioMode, type RdpAuthMode, type RdpKeyboardMode, type TerminalServerOptions } from '../../../../shared/rdpOptions';

const SELECT =
  'w-full bg-card border border-input rounded-[10px] px-3 py-2.5 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

const AUDIO: { value: RdpAudioMode; label: string }[] = [
  { value: 'local', label: 'Tocar neste computador' },
  { value: 'none', label: 'Não tocar' },
  { value: 'remote', label: 'Tocar no servidor' }
];
const KEYBOARD: { value: RdpKeyboardMode; label: string }[] = [
  { value: 'remote', label: 'No servidor' },
  { value: 'fullscreen', label: 'No servidor, só em tela cheia' },
  { value: 'local', label: 'Neste computador' }
];
const AUTH: { value: RdpAuthMode; label: string }[] = [
  { value: 'warn', label: 'Avisar e perguntar' },
  { value: 'connect', label: 'Conectar sem avisar' },
  { value: 'block', label: 'Não conectar' }
];

/** Opções avançadas do servidor: recursos locais, áudio, teclas do Windows e autenticação do servidor. */
export const TerminalServerOptionsFields: React.FC<{ value: TerminalServerOptions; onChange: (value: TerminalServerOptions) => void }> = ({ value, onChange }) => {
  const changed = normalizeRdpOptions(value) !== undefined;
  const [open, setOpen] = useState(changed);
  const o = resolveRdpOptions(value);
  const set = (patch: TerminalServerOptions) => onChange({ ...value, ...patch });

  return (
    <div className="sm:col-span-6 rounded-[10px] border border-border">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full flex items-center gap-1.5 px-3 py-2 text-left font-bold text-foreground cursor-pointer rounded-[10px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        {open ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" aria-hidden /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" aria-hidden />}
        Opções avançadas
        <span className="ml-auto font-normal text-muted-foreground">{changed ? 'Personalizadas' : 'Padrão'}</span>
      </button>
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-3 pb-3">
          <fieldset className="sm:col-span-2 space-y-1.5">
            <legend className="font-bold text-foreground mb-1">Recursos deste computador na sessão</legend>
            <Check label="Área de transferência (copiar e colar)" checked={o.clipboard} onChange={(clipboard) => set({ clipboard })} />
            <Check label="Impressoras" checked={o.printers} onChange={(printers) => set({ printers })} />
            <Check label="Unidades de disco" checked={o.drives} onChange={(drives) => set({ drives })} />
            {o.drives && <p className="text-2xs text-warning leading-relaxed">O servidor passa a enxergar os arquivos das unidades deste computador. Ligue só em servidor de confiança.</p>}
          </fieldset>
          <Choice id="rdp-opt-audio" label="Áudio do servidor" value={o.audio} options={AUDIO} onChange={(audio) => set({ audio })} />
          <Choice id="rdp-opt-keyboard" label="Alt+Tab e tecla Windows" value={o.keyboard} options={KEYBOARD} onChange={(keyboard) => set({ keyboard })} hint={o.keyboard === 'fullscreen' ? 'Na aba do Hub as teclas ficam neste computador; a tela cheia só vale ao abrir pelo Windows.' : undefined} />
          <Choice id="rdp-opt-auth" label="Se a identidade do servidor não for confirmada" value={o.authentication} options={AUTH} onChange={(authentication) => set({ authentication })} className="sm:col-span-2" hint={o.authentication === 'connect' ? 'Sem o aviso, um servidor falso no mesmo endereço receberia o seu login.' : undefined} />
          {changed && (
            <button type="button" onClick={() => onChange({ ...DEFAULT_RDP_OPTIONS })} className="sm:col-span-2 justify-self-start text-primary hover:underline cursor-pointer">
              Voltar ao padrão
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const Check: React.FC<{ label: string; checked: boolean; onChange: (checked: boolean) => void }> = ({ label, checked, onChange }) => (
  <label className="flex items-center gap-2 text-foreground cursor-pointer">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

function Choice<T extends string>({ id, label, value, options, onChange, hint, className }: { id: string; label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; hint?: string; className?: string }) {
  return (
    <div className={`space-y-1 ${className ?? ''}`}>
      <label htmlFor={id} className="font-bold text-foreground">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={SELECT}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint && <p className="text-2xs text-warning leading-relaxed">{hint}</p>}
    </div>
  );
}
