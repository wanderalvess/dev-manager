/** Opções de sessão por servidor RDP (as das abas Recursos Locais e Avançado do mstsc). */

/** Áudio do servidor: tocar neste computador, não tocar, ou tocar no próprio servidor. */
export type RdpAudioMode = 'local' | 'none' | 'remote';
/** Combinações de tecla do Windows (Alt+Tab, tecla Windows): onde valem. */
export type RdpKeyboardMode = 'remote' | 'fullscreen' | 'local';
/** O que fazer se a identidade do servidor não puder ser confirmada (certificado). */
export type RdpAuthMode = 'warn' | 'connect' | 'block';

export interface TerminalServerOptions {
  clipboard?: boolean;
  printers?: boolean;
  /** Unidades de disco deste computador visíveis no servidor. */
  drives?: boolean;
  audio?: RdpAudioMode;
  keyboard?: RdpKeyboardMode;
  authentication?: RdpAuthMode;
}

export type ResolvedRdpOptions = Required<TerminalServerOptions>;

/** Unidades desligadas e aviso de certificado ligado: o padrão não expõe arquivos nem aceita servidor não confirmado em silêncio. */
export const DEFAULT_RDP_OPTIONS: ResolvedRdpOptions = {
  clipboard: true,
  printers: false,
  drives: false,
  audio: 'local',
  keyboard: 'remote',
  authentication: 'warn'
};

// Os números são os do Windows, iguais no arquivo .rdp e no controle RDP (audiomode, keyboardhook, authentication level)
const AUDIO_CODE: Record<RdpAudioMode, number> = { local: 0, remote: 1, none: 2 };
const KEYBOARD_CODE: Record<RdpKeyboardMode, number> = { local: 0, remote: 1, fullscreen: 2 };
const AUTH_CODE: Record<RdpAuthMode, number> = { connect: 0, block: 1, warn: 2 };

const keyOf = <K extends string>(codes: Record<K, number>, code: number): K | undefined =>
  (Object.keys(codes) as K[]).find((k) => codes[k] === code);

export function resolveRdpOptions(options: TerminalServerOptions | undefined): ResolvedRdpOptions {
  const o = options ?? {};
  return {
    clipboard: typeof o.clipboard === 'boolean' ? o.clipboard : DEFAULT_RDP_OPTIONS.clipboard,
    printers: typeof o.printers === 'boolean' ? o.printers : DEFAULT_RDP_OPTIONS.printers,
    drives: typeof o.drives === 'boolean' ? o.drives : DEFAULT_RDP_OPTIONS.drives,
    audio: o.audio && o.audio in AUDIO_CODE ? o.audio : DEFAULT_RDP_OPTIONS.audio,
    keyboard: o.keyboard && o.keyboard in KEYBOARD_CODE ? o.keyboard : DEFAULT_RDP_OPTIONS.keyboard,
    authentication: o.authentication && o.authentication in AUTH_CODE ? o.authentication : DEFAULT_RDP_OPTIONS.authentication
  };
}

/** Limpa o que veio da tela, da API ou do disco e guarda só o que difere do padrão (undefined = tudo padrão). */
export function normalizeRdpOptions(raw: unknown): TerminalServerOptions | undefined {
  const resolved = resolveRdpOptions(raw && typeof raw === 'object' ? (raw as TerminalServerOptions) : undefined);
  const changed: Partial<Record<keyof ResolvedRdpOptions, unknown>> = {};
  for (const key of Object.keys(DEFAULT_RDP_OPTIONS) as (keyof ResolvedRdpOptions)[]) {
    if (resolved[key] !== DEFAULT_RDP_OPTIONS[key]) changed[key] = resolved[key];
  }
  return Object.keys(changed).length ? (changed as TerminalServerOptions) : undefined;
}

/** Os mesmos valores como números, para o auxiliar da sessão embutida. */
export function rdpOptionCodes(options: TerminalServerOptions | undefined) {
  const o = resolveRdpOptions(options);
  return { clipboard: o.clipboard ? 1 : 0, printers: o.printers ? 1 : 0, drives: o.drives ? 1 : 0, audio: AUDIO_CODE[o.audio], keyboard: KEYBOARD_CODE[o.keyboard], authentication: AUTH_CODE[o.authentication] };
}

/** Linhas do arquivo .rdp correspondentes às opções. */
export function rdpOptionLines(options: TerminalServerOptions | undefined): string[] {
  const c = rdpOptionCodes(options);
  return [
    `redirectclipboard:i:${c.clipboard}`,
    `redirectprinters:i:${c.printers}`,
    `drivestoredirect:s:${c.drives ? '*' : ''}`,
    `audiomode:i:${c.audio}`,
    `keyboardhook:i:${c.keyboard}`,
    `authentication level:i:${c.authentication}`
  ];
}

/** Lê as opções de um .rdp (chave em minúsculas → valor). Linha ausente fica no padrão do Hub. */
export function rdpOptionsFromFile(values: Map<string, string>): TerminalServerOptions | undefined {
  const flag = (key: string): boolean | undefined => (values.has(key) ? values.get(key) === '1' : undefined);
  const code = (key: string): number => (values.has(key) ? Number(values.get(key)) : NaN);
  return normalizeRdpOptions({
    clipboard: flag('redirectclipboard'),
    printers: flag('redirectprinters'),
    drives: values.has('drivestoredirect') ? (values.get('drivestoredirect') ?? '').trim() !== '' : undefined,
    audio: keyOf(AUDIO_CODE, code('audiomode')),
    keyboard: keyOf(KEYBOARD_CODE, code('keyboardhook')),
    // O nível 3 do mstsc ("avisar se não houver autenticação") é o mais próximo de avisar
    authentication: code('authentication level') === 3 ? 'warn' : keyOf(AUTH_CODE, code('authentication level'))
  });
}
