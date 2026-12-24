import { describe, expect, it } from 'vitest';
import { activationTicketText, desktopPending, pickDesktopFiles, summarizeDesktopFiles, type LocalDesktopStatus } from './localWinthorDesktop';

const pick = (...paths: string[]) => pickDesktopFiles(paths.map((path) => ({ path, size: 10 }))).map((f) => `${f.kind}:${f.target}`);
const MENU = 'Winthor/Prod/PCINF000.EXE';

describe('pickDesktopFiles', () => {
  it('separa menu, bibliotecas, rotinas e conexão, e deixa o resto de fora', () => {
    expect(
      pick(MENU, 'Winthor/Prod/PCINFTAB.PC', 'Winthor/Prod/Lib/midas.dll', 'Winthor/Prod/MOD-003/PCSIS316.PC', 'Winthor/Prod/Winthor.ini',
        'Winthor/Prod/PCINF000-backup2.EXE', 'Winthor/Prod/PCINFTAB-back.PC', 'Winthor/Prod/MOD-003/PCSIS316.old', 'Winthor/Prod/MOD-000/WinThorUser.ini',
        'Winthor/Prod/PCSIS335.INI', 'Winthor/Spool/Executaveis/PCINFTAB.exe', 'Winthor/teste.sql')
    ).toEqual(['core:Prod/PCINF000.EXE', 'core:Prod/PCINFTAB.PC', 'core:Prod/Lib/midas.dll', 'routine:Prod/MOD-003/PCSIS316.PC', 'ini:Prod/Winthor.ini']);
  });

  it('aceita o pacote sem a pasta Winthor em volta e com barra invertida', () => {
    expect(pick('Prod\\PCINF000.EXE', 'Prod\\Lib\\midas.dll')).toEqual(['core:Prod/PCINF000.EXE', 'core:Prod/Lib/midas.dll']);
  });

  it.each(['Winthor/Prod/Lib/../../../Windows/x.dll', 'Winthor/Prod/Lib/C:x.dll', 'Winthor/Prod/Lib/a.dll:oculto', 'Winthor/Prod/Lib/con.dll', 'Winthor/Prod/Lib/x.dll. ', '/Winthor/Prod/Lib/x.dll', 'Winthor/Prod/Lib//x.dll'])(
    'recusa o caminho perigoso %s',
    (bad) => expect(pick(MENU, bad)).toEqual(['core:Prod/PCINF000.EXE'])
  );

  it('a cópia do menu no módulo 000 vai junto com ele', () => expect(pick(MENU, 'Winthor/Prod/MOD-000/PCINF000.EXE')).toEqual(['core:Prod/PCINF000.EXE', 'core:Prod/MOD-000/PCINF000.EXE']));

  it('sem o menu, nada serve', () => expect(pick('Winthor/Prod/Lib/midas.dll')).toEqual([]));

  it('resume o pacote', () => {
    const files = pickDesktopFiles([MENU, 'Winthor/Prod/Lib/midas.dll', 'Winthor/Prod/MOD-001/PCSIS132.PC'].map((path) => ({ path, size: 10 })));
    expect(summarizeDesktopFiles('w.zip', files)).toEqual({ name: 'w.zip', coreFiles: 2, coreBytes: 20, libFiles: 1, routineFiles: 1, routineBytes: 10, hasIni: false });
  });
});

describe('ativação', () => {
  const ready: LocalDesktopStatus = { menu: true, lib: true, ini: true, oracleClient: 'found', startRunning: true };
  it('com tudo copiado ainda falta ativar', () => {
    expect(desktopPending(ready)).toEqual(['a ativação pela infraestrutura']);
    expect(desktopPending({ ...ready, activatedAt: '2026-12-24' })).toEqual([]);
  });
  it('Oracle de 64 bits não conta como pronto', () => expect(desktopPending({ ...ready, oracleClient: 'only64' })).toContain('o Oracle Client de 32 bits'));
  it('o texto do chamado leva o computador e o estado', () => expect(activationTicketText(ready, 'PC-01')).toContain('Computador: PC-01'));
});
