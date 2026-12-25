import type { RoutineLaunchOutcome } from './winthorStartLog';

/**
 * O log do WinThor Start só garante que ele iniciou o programa da rotina. Aqui se decide, pelas janelas desse programa, se
 * ela ficou mesmo aberta. Lógica pura sobre as leituras (spec abertura-de-rotina).
 */

export interface RoutineWindow {
  className: string;
  title: string;
  /** Textos legíveis de dentro da janela; os avisos do Delphi desenham o texto e não o entregam */
  text: string;
  width: number;
  height: number;
}

export interface RoutineSnapshot {
  /** Momento da leitura, em ms */
  at: number;
  /** O programa iniciado por este pedido está em execução */
  running: boolean;
  /** Janelas visíveis do programa */
  windows: RoutineWindow[];
  /** Quantas janelas ele criou, contando as ocultas */
  created: number;
  /** Caixa "PCSISnnnn.EXE - Erro do sistema", que é do Windows e não do programa */
  systemError?: RoutineWindow | null;
}

/** Uma janela comum precisa continuar lá por este tempo: a tela de abertura some e o aviso vem depois. */
const STABLE_MS = 1500;
/**
 * Uma caixa de erro esquecida de outra tentativa tem o mesmo título. O programa preso por falta de DLL não chega a criar
 * nenhuma janela, nem oculta; o que está iniciando cria a primeira bem antes disto.
 */
const STUCK_MS = 3000;
const MAX_DETAIL = 400;

const isNotice = (w: RoutineWindow) => /^(#32770|TMessageForm)$/i.test(w.className);
/** O TApplication do Delphi é visível, mas não tem tamanho */
const isScreen = (w: RoutineWindow) => !isNotice(w) && w.width >= 150 && w.height >= 80;
const MISSING_FILE = /([^\s"'\\/]+\.(?:dll|bpl|ocx))/i;

function fromNotice({ title, text }: RoutineWindow, system = false): RoutineLaunchOutcome {
  const detail = [title, text].filter(Boolean).join(': ').replace(/\s+/g, ' ').trim().slice(0, MAX_DETAIL);
  const file = system ? MISSING_FILE.exec(text)?.[1] : undefined;
  return file ? { kind: 'missing-file', detail, objects: [file] } : { kind: 'notice', detail };
}

/** Recebe as leituras em ordem e devolve o desfecho assim que ele é certo. */
export function createRoutineWatch(): (snapshot: RoutineSnapshot) => RoutineLaunchOutcome | undefined {
  let startedAt: number | undefined;
  let screenSince: number | undefined;
  return ({ at, running, windows, created, systemError }) => {
    if (!running) return startedAt !== undefined ? { kind: 'closed', detail: '' } : undefined;
    startedAt ??= at;
    const notice = windows.find(isNotice);
    if (notice) return fromNotice(notice);
    if (systemError && created === 0 && at - startedAt >= STUCK_MS) return fromNotice(systemError, true);
    const screen = windows.find(isScreen);
    if (!screen) {
      screenSince = undefined;
      return undefined;
    }
    screenSince ??= at;
    return at - screenSince >= STABLE_MS ? { kind: 'opened', detail: screen.title } : undefined;
  };
}
