import { describe, expect, it } from 'vitest';
import { extraInnerPattern, extraInstallCommand, extraNeedsExtract, hasDotnet6, isExtraFile, LOCAL_EXTRAS, nodeMajor, pdvSyncBlockers } from './localExtras';

describe('complementos do ambiente local', () => {
  it('reconhece o arquivo de cada complemento', () => {
    expect(isExtraFile('sitef', 'C:\\d\\SitDemo(.zip')).toBe(true);
    expect(isExtraFile('sitef', 'C:\\d\\SiTef_S.v8.0.0.6.x86.msi')).toBe(true);
    expect(isExtraFile('sitef', 'x.exe')).toBe(false);
    expect(isExtraFile('pdvsync', 'PdvSync.7z')).toBe(true);
    expect(isExtraFile('faturamento', 'INSTALADOR.ZIP')).toBe(true);
    expect(LOCAL_EXTRAS.map((e) => e.id)).toEqual(['faturamento', 'sitef', 'pdvsync']);
  });

  it('sabe quando abrir o arquivo e o que procurar dentro', () => {
    expect(extraNeedsExtract('sitef', 'a.msi')).toBe(false);
    expect(extraNeedsExtract('sitef', 'a.zip')).toBe(true);
    expect(extraNeedsExtract('pdvsync', 'a.7z')).toBe(true);
    expect(extraInnerPattern('sitef')).toBe('*.msi');
    expect(extraInnerPattern('faturamento')).toBe('*.exe');
  });

  it('monta a instalação sem telas de cada tipo de instalador', () => {
    expect(extraInstallCommand('sitef', 'C:\\t\\s.msi', 'C:\\t\\l.log')).toEqual({ file: 'msiexec.exe', args: ['/i', 'C:\\t\\s.msi', '/qn', '/norestart', '/l*v', 'C:\\t\\l.log'], okCodes: [0, 3010] });
    const fat = extraInstallCommand('faturamento', 'C:\\t\\i.exe', 'C:\\t\\l.log');
    expect(fat.file).toBe('C:\\t\\i.exe');
    expect(fat.args).toContain('/VERYSILENT');
    expect(fat.args).toContain('/LOG=C:\\t\\l.log');
  });

  it('lê as versões do Node e do .NET', () => {
    expect(nodeMajor('v16.9.1\n')).toBe(16);
    expect(nodeMajor('')).toBeUndefined();
    expect(hasDotnet6('Microsoft.AspNetCore.App 6.0.25 [C:\\x]\nMicrosoft.NETCore.App 8.0.1 [C:\\y]')).toBe(true);
    expect(hasDotnet6('Microsoft.NETCore.App 8.0.1 [C:\\y]')).toBe(false);
  });

  it('diz o que impede instalar o PDVSync', () => {
    expect(pdvSyncBlockers({ node: 18, dotnet6: true, rootExists: false, missingEnv: [] })).toEqual([]);
    expect(pdvSyncBlockers({ node: 14, dotnet6: false, rootExists: true, missingEnv: [] })).toHaveLength(3);
    expect(pdvSyncBlockers({ dotnet6: true, rootExists: false, missingEnv: [] })[0]).toContain('Node.js');
  });
});
