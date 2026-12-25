import { describe, expect, it } from 'vitest';
import { createRoutineWatch, type RoutineWindow } from './routineWindow';

const win = (className: string, title = '', text = '', width = 400, height = 300): RoutineWindow => ({ className, title, text, width, height });
const APPLICATION = win('TApplication', 'Pcsis4116', '', 0, 0);
const MAIN = win('TFrmPrincipal', '4116 - Digitar pedido', '', 1200, 800);

/** Uma leitura por segundo; `null` é o programa fora do ar */
const watch = (...steps: (RoutineWindow[] | null)[]) => {
  const read = createRoutineWatch();
  return steps.map((windows, i) => read({ at: i * 1000, running: Boolean(windows), windows: windows ?? [], created: windows?.length ?? 0 })?.kind);
};

describe('createRoutineWatch', () => {
  it('aberta só com uma janela de verdade que continua na tela', () => {
    expect(watch(null, [], [APPLICATION], [APPLICATION, MAIN], [MAIN], [MAIN])).toEqual([undefined, undefined, undefined, undefined, undefined, 'opened']);
  });

  it('tela de abertura seguida de aviso não conta como aberta', () => {
    expect(watch([MAIN], [win('TMessageForm', 'Atenção')])).toEqual([undefined, 'notice']);
    expect(watch([MAIN], [], [MAIN], [MAIN])).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('fechar só vale depois de ter iniciado', () => {
    expect(watch(null, null)).toEqual([undefined, undefined]);
    expect(watch([], null)).toEqual([undefined, 'closed']);
  });

  it('erro do Windows diz a DLL que falta', () => {
    const text = 'A execução de código não pode continuar porque DllInscE32.dll não foi encontrado.';
    const systemError = win('#32770', 'PCSIS4116.EXE - Erro do sistema', text);
    const read = createRoutineWatch();
    expect(read({ at: 0, running: true, windows: [], created: 0, systemError })).toBeUndefined();
    expect(read({ at: 3000, running: true, windows: [], created: 0, systemError })).toMatchObject({ kind: 'missing-file', objects: ['DllInscE32.dll'] });
  });

  it('caixa de erro esquecida de outra tentativa não conta quando o programa já criou janela', () => {
    const systemError = win('#32770', 'PCSIS4116.EXE - Erro do sistema', 'a.dll não foi encontrado');
    const read = createRoutineWatch();
    expect(read({ at: 0, running: true, windows: [], created: 0, systemError })).toBeUndefined();
    expect(read({ at: 5000, running: true, windows: [], created: 2, systemError })).toBeUndefined();
    expect(read({ at: 6000, running: true, windows: [win('TMessageForm', 'Atenção', 'Veja a.dll')], created: 3, systemError })).toEqual({ kind: 'notice', detail: 'Atenção: Veja a.dll' });
  });
});
