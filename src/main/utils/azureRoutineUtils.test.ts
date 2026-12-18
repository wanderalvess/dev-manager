import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  parseAzureRoutineCode,
  isValidAzureVersion,
  normalizeAzureVersion,
  findLinkedPath,
  isReleasedStage,
  isSafePdvDir,
  toRoutineReleases,
  pickReleaseDefinition,
  PDV_PIPELINE_NAMES,
  resolveAzureRoutinePlan,
  toRoutineBuilds,
  selectBuildByVersion,
  orderArtifactsByPriority,
  pickRoutineFile,
  countZipFileEntries,
  planPackageExtraction,
  writePlannedFiles,
  PartialWriteError
} from './azureRoutineUtils';
import { makeZip } from './zipTestHelper';

const build = (over: Record<string, unknown>) =>
  ({ id: 1, buildNumber: '30.1.0', pipelineName: 'PCSIS132', pipelineId: 7, status: 'completed', result: 'succeeded', sourceBranch: 'main', ...over }) as any;

describe('parseAzureRoutineCode', () => {
  it('aceita código puro e PCSIS<código>', () => {
    expect(parseAzureRoutineCode('132')).toEqual({ code: '132', pipelineName: 'PCSIS132', pipelineNames: ['PCSIS132'] });
    expect(parseAzureRoutineCode('PCSIS132.EXE')).toEqual({ code: '132', pipelineName: 'PCSIS132', pipelineNames: ['PCSIS132'] });
    expect(parseAzureRoutineCode('0132')).toMatchObject({ code: '132', pipelineName: 'PCSIS132' });
  });
  it('o PDV (2030) tem pipeline próprio: PCINF2030MG, com PCINF2030 de reserva', () => {
    const expected = { code: '2030', pipelineName: 'PCINF2030MG', pipelineNames: ['PCINF2030MG', 'PCINF2030'] };
    expect(parseAzureRoutineCode('2030')).toEqual(expected);
    expect(parseAzureRoutineCode(' pcsis2030 ')).toEqual(expected);
    expect(parseAzureRoutineCode('PCINF2030')).toEqual(expected);
    expect(parseAzureRoutineCode('pcinf2030mg')).toEqual(expected);
    expect(parseAzureRoutineCode('PCINF2030.EXE')).toEqual(expected);
    expect(parseAzureRoutineCode('PCINF2030MG.PC')).toEqual(expected);
    expect([...PDV_PIPELINE_NAMES]).toEqual(['PCINF2030MG', 'PCINF2030']);
  });
  it('recusa nomes sem pipeline e códigos fora de 1 a 99999', () => {
    expect(parseAzureRoutineCode('PCINFTAB')).toBeNull();
    expect(parseAzureRoutineCode('PC1406')).toBeNull();
    expect(parseAzureRoutineCode('')).toBeNull();
    expect(parseAzureRoutineCode('abc')).toBeNull();
    expect(parseAzureRoutineCode('0')).toBeNull();
    expect(parseAzureRoutineCode('100000')).toBeNull();
    expect(parseAzureRoutineCode('99999')).toMatchObject({ code: '99999' });
  });
});

describe('normalizeAzureVersion', () => {
  it('tira o # com que a issue costuma citar a versão', () => {
    expect(normalizeAzureVersion('#38.0.0.172')).toBe('38.0.0.172');
    expect(normalizeAzureVersion('  38.0.0.172 ')).toBe('38.0.0.172');
    expect(normalizeAzureVersion(undefined as unknown as string)).toBe('');
  });
});

describe('findLinkedPath', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'azure-link-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('pasta comum, arquivo comum e caminho que ainda não existe não são link', () => {
    fs.mkdirSync(path.join(dir, 'sub'));
    fs.writeFileSync(path.join(dir, 'sub', 'a.txt'), 'x');
    expect(findLinkedPath(dir, [])).toBeNull();
    expect(findLinkedPath(dir, ['sub', 'a.txt'])).toBeNull();
    expect(findLinkedPath(dir, ['novo', 'b.txt'])).toBeNull();
  });

  it('acha o link/junction no meio do caminho e na própria pasta', () => {
    const outside = path.join(dir, 'fora');
    fs.mkdirSync(outside);
    const root = path.join(dir, 'raiz');
    fs.mkdirSync(root);
    try {
      fs.symlinkSync(outside, path.join(root, 'lib'), 'junction');
      fs.symlinkSync(outside, path.join(dir, 'atalho'), 'junction');
    } catch {
      return; // sem permissão para criar link neste ambiente
    }
    expect(findLinkedPath(root, ['lib', 'x.ini'])).toBe(path.join(root, 'lib'));
    expect(findLinkedPath(path.join(dir, 'atalho'), [])).toBe(path.join(dir, 'atalho'));
  });
});

describe('isValidAzureVersion', () => {
  it('aceita número de build e recusa curinga, espaço e separador de caminho', () => {
    expect(isValidAzureVersion('30.1.2.45')).toBe(true);
    expect(isValidAzureVersion('20260929.3')).toBe(true);
    expect(isValidAzureVersion('30.*')).toBe(false);
    expect(isValidAzureVersion('30 1')).toBe(false);
    expect(isValidAzureVersion('../x')).toBe(false);
    expect(isValidAzureVersion('')).toBe(false);
  });
});

describe('resolveAzureRoutinePlan', () => {
  const dirs = { prodDir: path.resolve('/winthor/Prod'), pdvDir: path.resolve('/winvarejo/Compilados') };
  it('rotina comum: PCSIS<código>.PC em MOD-<código ÷ 100>', () => {
    const plan = resolveAzureRoutinePlan('132', dirs);
    expect(plan).toMatchObject({ kind: 'winthor', delivery: 'file', fileName: 'PCSIS132.PC' });
    expect(plan.destDir).toBe(path.join(dirs.prodDir, 'MOD-001'));
    expect(resolveAzureRoutinePlan('1203', dirs).destDir).toBe(path.join(dirs.prodDir, 'MOD-012'));
    expect(resolveAzureRoutinePlan('45', dirs).destDir).toBe(path.join(dirs.prodDir, 'MOD-000'));
  });
  it('2075 extrai o pacote em MOD-020', () => {
    expect(resolveAzureRoutinePlan('2075', dirs)).toMatchObject({ kind: 'winthor', delivery: 'package', destDir: path.join(dirs.prodDir, 'MOD-020') });
  });
  it('2030 (PDV) extrai o pacote na pasta dos compilados', () => {
    expect(resolveAzureRoutinePlan('2030', dirs)).toMatchObject({ kind: 'pdv', delivery: 'package', destDir: dirs.pdvDir });
  });
});

describe('builds do pipeline', () => {
  it('toRoutineBuilds mantém só as concluídas com sucesso', () => {
    const list = toRoutineBuilds([
      build({ id: 1, buildNumber: '30.1.2' }),
      build({ id: 2, buildNumber: '30.1.1', result: 'failed' }),
      build({ id: 3, buildNumber: '30.1.0', result: 'partiallySucceeded' }),
      build({ id: 4, buildNumber: '30.0.9', result: 'canceled' })
    ]);
    expect(list.map((b) => b.version)).toEqual(['30.1.2', '30.1.0']);
  });

  it('selectBuildByVersion exige a versão exata', () => {
    const builds = [build({ id: 1, buildNumber: '30.1.2' })];
    expect(selectBuildByVersion(builds, '30.1.2')).toMatchObject({ status: 'found' });
    expect(selectBuildByVersion(builds, '30.1')).toEqual({ status: 'not-found' });
    expect(selectBuildByVersion(builds, ' 30.1.2 ')).toMatchObject({ status: 'found' });
  });

  it('com a mesma versão em mais de uma build, vale a bem-sucedida mais recente', () => {
    const builds = [
      build({ id: 1, buildNumber: '30.1.2', finishTime: '2026-01-01T10:00:00Z' }),
      build({ id: 2, buildNumber: '30.1.2', finishTime: '2026-01-02T10:00:00Z' }),
      build({ id: 3, buildNumber: '30.1.2', finishTime: '2026-01-03T10:00:00Z', result: 'failed' })
    ];
    const sel = selectBuildByVersion(builds, '30.1.2');
    expect(sel.status === 'found' && sel.build.id).toBe(2);
  });

  it('avisa quando a versão existe mas a build falhou', () => {
    expect(selectBuildByVersion([build({ result: 'failed' })], '30.1.0')).toEqual({ status: 'not-succeeded', result: 'failed' });
  });
});

describe('orderArtifactsByPriority', () => {
  it('põe o Package na frente e mantém a ordem dos demais', () => {
    expect(orderArtifactsByPriority([{ name: 'drop' }, { name: 'Package' }, { name: 'logs' }]).map((a) => a.name)).toEqual(['Package', 'drop', 'logs']);
  });
});

describe('pickRoutineFile', () => {
  const filePlan = resolveAzureRoutinePlan('132', { prodDir: 'P', pdvDir: 'D' });
  const pkgPlan = resolveAzureRoutinePlan('2075', { prodDir: 'P', pdvDir: 'D' });

  it('acha o PCSIS<código>.PC ignorando caixa e pasta', () => {
    const pick = pickRoutineFile([{ fileName: 'Package/readme.txt' }, { fileName: 'Package/pcsis132.pc' }], filePlan);
    expect(pick).toEqual({ status: 'found', entry: { fileName: 'Package/pcsis132.pc' } });
  });
  it('não confunde com outra rotina', () => {
    expect(pickRoutineFile([{ fileName: 'Package/PCSIS1320.PC' }], filePlan)).toEqual({ status: 'none' });
  });
  it('mais de um candidato é ambíguo', () => {
    expect(pickRoutineFile([{ fileName: 'a/PCSIS132.PC' }, { fileName: 'b/PCSIS132.PC' }], filePlan)).toEqual({ status: 'ambiguous', count: 2 });
  });
  it('em pacote, procura o .zip', () => {
    expect(pickRoutineFile([{ fileName: 'Package/x.txt' }, { fileName: 'Package/rotina.ZIP' }], pkgPlan)).toMatchObject({ status: 'found' });
    expect(pickRoutineFile([{ fileName: 'a.zip' }, { fileName: 'b.zip' }], pkgPlan)).toMatchObject({ status: 'ambiguous' });
  });
});

describe('countZipFileEntries', () => {
  it('conta só arquivos, não pastas', () => {
    const zip = makeZip([{ name: 'dir/', data: '' }, { name: 'dir/a.txt', data: 'a' }, { name: 'b.txt', data: 'b' }]);
    expect(countZipFileEntries(zip)).toBe(2);
  });
  it('retorna 0 para buffer que não é zip', () => {
    expect(countZipFileEntries(Buffer.from('nada'))).toBe(0);
  });
});

describe('planPackageExtraction', () => {
  const dest = path.resolve('/dest');
  const file = (fileName: string, data = 'x') => ({ fileName, data: Buffer.from(data) });

  it('monta os destinos preservando subpastas', () => {
    const plan = planPackageExtraction([file('a.exe'), file('sub\\b.dll')], dest);
    expect(plan.ok && plan.files.map((f) => f.dest)).toEqual([path.join(dest, 'a.exe'), path.join(dest, 'sub', 'b.dll')]);
  });

  it.each(['../fora.exe', 'a/../../fora.exe', '/abs.exe', 'C:\\Windows\\x.exe', 'a/./b', 'a//b', 'ruim<.exe'])('recusa caminho inseguro %s', (name) => {
    const plan = planPackageExtraction([file(name)], dest);
    expect(plan.ok).toBe(false);
  });

  it('recusa nomes repetidos sem distinguir maiúsculas', () => {
    const plan = planPackageExtraction([file('A.exe'), file('a.EXE')], dest);
    expect(plan).toMatchObject({ ok: false });
  });

  it('recusa pacote acima do limite', () => {
    const plan = planPackageExtraction([file('a.bin', '12345'), file('b.bin', '12345')], dest, 8);
    expect(plan).toMatchObject({ ok: false });
  });
});

describe('writePlannedFiles', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'azure-routine-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('grava, cria subpastas e não deixa .parcial', () => {
    const { written } = writePlannedFiles([{ dest: path.join(dir, 'sub', 'a.PC'), data: Buffer.from('novo') }], { backup: true });
    expect(written).toHaveLength(1);
    expect(fs.readFileSync(path.join(dir, 'sub', 'a.PC'), 'utf8')).toBe('novo');
    expect(fs.readdirSync(path.join(dir, 'sub'))).toEqual(['a.PC']);
  });

  it('faz backup .bak do arquivo substituído', () => {
    const dest = path.join(dir, 'PCSIS132.PC');
    fs.writeFileSync(dest, 'antigo');
    const { backups } = writePlannedFiles([{ dest, data: Buffer.from('novo') }], { backup: true });
    expect(backups).toHaveLength(1);
    expect(fs.readFileSync(backups[0], 'utf8')).toBe('antigo');
    expect(path.basename(backups[0])).toMatch(/^PCSIS132_\d{8}_\d{6}\.bak$/);
    expect(fs.readFileSync(dest, 'utf8')).toBe('novo');
  });

  it('sem backup não cria .bak', () => {
    const dest = path.join(dir, 'a.PC');
    fs.writeFileSync(dest, 'antigo');
    const { backups } = writePlannedFiles([{ dest, data: Buffer.from('novo') }], { backup: false });
    expect(backups).toEqual([]);
    expect(fs.readdirSync(dir)).toEqual(['a.PC']);
  });

  it('a.dll e a.pdb no mesmo pacote não sobrescrevem o backup um do outro', () => {
    fs.writeFileSync(path.join(dir, 'a.dll'), 'dll-antiga');
    fs.writeFileSync(path.join(dir, 'a.pdb'), 'pdb-antiga');
    const { backups } = writePlannedFiles(
      [
        { dest: path.join(dir, 'a.dll'), data: Buffer.from('1') },
        { dest: path.join(dir, 'a.pdb'), data: Buffer.from('2') }
      ],
      { backup: true }
    );
    expect(new Set(backups).size).toBe(2);
    expect(backups.map((b) => fs.readFileSync(b, 'utf8')).sort()).toEqual(['dll-antiga', 'pdb-antiga']);
  });

  it('em falha informa o que já foi gravado e remove o .parcial', () => {
    const ok = path.join(dir, 'ok.PC');
    // O destino é uma pasta: renomear um arquivo sobre ela falha
    const blocked = path.join(dir, 'bloqueado.PC');
    fs.mkdirSync(blocked);
    let error: unknown;
    try {
      writePlannedFiles(
        [
          { dest: ok, data: Buffer.from('1') },
          { dest: blocked, data: Buffer.from('2') }
        ],
        { backup: false }
      );
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(PartialWriteError);
    expect((error as PartialWriteError).written).toEqual([ok]);
    expect(fs.existsSync(`${blocked}.parcial`)).toBe(false);
  });
});

describe('releases liberadas', () => {
  const release = (over: Record<string, unknown>) =>
    ({
      id: 1,
      name: 'Release-1',
      stages: [{ name: 'CCW Suporte', status: 'succeeded' }],
      artifacts: [{ type: 'Build', version: '38.0.0.80', buildId: 10, branch: 'support/38.0' }],
      ...over
    }) as any;

  it('só estágio concluído conta como liberado', () => {
    expect(isReleasedStage('succeeded')).toBe(true);
    expect(isReleasedStage('partiallySucceeded')).toBe(true);
    for (const s of ['notStarted', 'inProgress', 'rejected', 'canceled', '']) expect(isReleasedStage(s)).toBe(false);
  });

  it('mantém as releases com algum estágio concluído e traz a versão e a build da release', () => {
    const result = toRoutineReleases([
      release({ id: 3, name: 'Release-3', stages: [{ name: 'CCW Suporte', status: 'inProgress' }] }),
      release({ id: 2, name: 'Release-2', stages: [{ name: 'CCW Suporte', status: 'rejected' }, { name: 'CCW - Corrente', status: 'succeeded' }] }),
      release({ id: 1 })
    ]);
    expect(result.map((r) => r.releaseId)).toEqual([2, 1]);
    expect(result[0]).toMatchObject({ version: '38.0.0.80', buildId: 10, branch: 'support/38.0' });
  });

  it('prefere o artefato de build e descarta release sem versão', () => {
    const result = toRoutineReleases([
      release({ id: 1, artifacts: [{ type: 'Git' , version: 'abc' }, { type: 'Build', version: '1.2.3', buildId: 5 }] }),
      release({ id: 2, artifacts: [] }),
      release({ id: 3, artifacts: [{ type: 'Build' }] })
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ releaseId: 1, version: '1.2.3', buildId: 5 });
  });

  describe('pickReleaseDefinition', () => {
    const defs = [
      { id: 1, name: 'PCSIS2130' },
      { id: 2, name: 'PCSIS21300' },
      { id: 3, name: 'pcsis132' }
    ];
    it('usa o nome exato, sem distinguir maiúsculas, e ignora os que só contêm o código', () => {
      expect(pickReleaseDefinition(defs, ['PCSIS2130'], '2130')).toEqual({ status: 'found', definition: defs[0] });
      expect(pickReleaseDefinition(defs, ['PCSIS132'], '132')).toEqual({ status: 'found', definition: defs[2] });
      expect(pickReleaseDefinition(defs, ['PCSIS999'], '999')).toEqual({ status: 'none' });
    });
    it('duas definições com o mesmo nome são ambíguas', () => {
      expect(pickReleaseDefinition([defs[0], { id: 9, name: 'PCSIS2130' }], ['PCSIS2130'], '2130')).toEqual({ status: 'ambiguous', count: 2 });
    });
    it('PDV sem nome exato aceita a única definição com o código no nome', () => {
      const pdv = ['PCINF2030MG', 'PCINF2030'];
      expect(pickReleaseDefinition([{ id: 5, name: 'Release PDV 2030' }], pdv, '2030')).toMatchObject({ status: 'found' });
      expect(pickReleaseDefinition([{ id: 5, name: 'A 2030' }, { id: 6, name: 'B 2030' }], pdv, '2030')).toEqual({ status: 'ambiguous', count: 2 });
      // fora do PDV, conter o código não basta
      expect(pickReleaseDefinition([{ id: 5, name: 'Release 132' }], ['PCSIS132'], '132')).toEqual({ status: 'none' });
    });
  });
});

describe('releases liberadas', () => {
  const release = (over: Record<string, unknown>) =>
    ({
      id: 1,
      name: 'Release-1',
      stages: [{ name: 'CCW Suporte', status: 'succeeded' }],
      artifacts: [{ type: 'Build', version: '38.0.0.80', buildId: 10, branch: 'support/38.0' }],
      ...over
    }) as any;

  it('só estágio concluído conta como liberado', () => {
    expect(isReleasedStage('succeeded')).toBe(true);
    expect(isReleasedStage('partiallySucceeded')).toBe(true);
    for (const s of ['notStarted', 'inProgress', 'rejected', 'canceled', '']) expect(isReleasedStage(s)).toBe(false);
  });

  it('mantém as releases com algum estágio concluído e traz a versão e a build da release', () => {
    const result = toRoutineReleases([
      release({ id: 3, name: 'Release-3', stages: [{ name: 'CCW Suporte', status: 'inProgress' }] }),
      release({ id: 2, name: 'Release-2', stages: [{ name: 'CCW Suporte', status: 'rejected' }, { name: 'CCW - Corrente', status: 'succeeded' }] }),
      release({ id: 1 })
    ]);
    expect(result.map((r) => r.releaseId)).toEqual([2, 1]);
    expect(result[0]).toMatchObject({ version: '38.0.0.80', buildId: 10, branch: 'support/38.0' });
  });

  it('prefere o artefato de build e descarta release sem versão', () => {
    const result = toRoutineReleases([
      release({ id: 1, artifacts: [{ type: 'Git' , version: 'abc' }, { type: 'Build', version: '1.2.3', buildId: 5 }] }),
      release({ id: 2, artifacts: [] }),
      release({ id: 3, artifacts: [{ type: 'Build' }] })
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ releaseId: 1, version: '1.2.3', buildId: 5 });
  });

  describe('pickReleaseDefinition', () => {
    const defs = [
      { id: 1, name: 'PCSIS2130' },
      { id: 2, name: 'PCSIS21300' },
      { id: 3, name: 'pcsis132' }
    ];
    it('usa o nome exato, sem distinguir maiúsculas, e ignora os que só contêm o código', () => {
      expect(pickReleaseDefinition(defs, ['PCSIS2130'], '2130')).toEqual({ status: 'found', definition: defs[0] });
      expect(pickReleaseDefinition(defs, ['PCSIS132'], '132')).toEqual({ status: 'found', definition: defs[2] });
      expect(pickReleaseDefinition(defs, ['PCSIS999'], '999')).toEqual({ status: 'none' });
    });
    it('duas definições com o mesmo nome são ambíguas', () => {
      expect(pickReleaseDefinition([defs[0], { id: 9, name: 'PCSIS2130' }], ['PCSIS2130'], '2130')).toEqual({ status: 'ambiguous', count: 2 });
    });
    it('PDV sem nome exato aceita a única definição com o código no nome', () => {
      const pdv = ['PCINF2030MG', 'PCINF2030'];
      expect(pickReleaseDefinition([{ id: 5, name: 'Release PDV 2030' }], pdv, '2030')).toMatchObject({ status: 'found' });
      expect(pickReleaseDefinition([{ id: 5, name: 'A 2030' }, { id: 6, name: 'B 2030' }], pdv, '2030')).toEqual({ status: 'ambiguous', count: 2 });
      // fora do PDV, conter o código não basta
      expect(pickReleaseDefinition([{ id: 5, name: 'Release 132' }], ['PCSIS132'], '132')).toEqual({ status: 'none' });
    });
  });
});

describe('planPackageExtraction: nomes que o Windows normaliza', () => {
  const entry = (fileName: string) => [{ fileName, data: Buffer.from('x') }];
  it.each(['x.', 'a/b ', 'CON', 'nul.txt', 'lib/COM1.dll', 'LPT9', 'aux.'])('recusa "%s"', (name) => {
    expect(planPackageExtraction(entry(name), path.join(os.tmpdir(), 'dest')).ok).toBe(false);
  });
  it.each(['PCSIS2030.EXE', 'lib/console.dll', 'comercial/ficha.ini', 'auxiliar.txt'])('aceita "%s"', (name) => {
    expect(planPackageExtraction(entry(name), path.join(os.tmpdir(), 'dest')).ok).toBe(true);
  });
});

describe('isSafePdvDir', () => {
  it('aceita pasta absoluta comum e recusa caminho relativo', () => {
    expect(isSafePdvDir(path.join(os.tmpdir(), 'pdv'))).toBe(true);
    expect(isSafePdvDir('Compilados')).toBe(false);
    expect(isSafePdvDir(path.join('..', 'Compilados'))).toBe(false);
  });
  // Caminhos com letra de unidade só são absolutos no Windows (o CI roda em Linux)
  it.runIf(process.platform === 'win32')('no Windows aceita C:\\Winvarejo e recusa as pastas do sistema', () => {
    expect(isSafePdvDir('C:\\Winvarejo\\Compilados')).toBe(true);
    expect(isSafePdvDir('C:\\Windows\\System32')).toBe(false);
    expect(isSafePdvDir('c:\\windows')).toBe(false);
  });
});

