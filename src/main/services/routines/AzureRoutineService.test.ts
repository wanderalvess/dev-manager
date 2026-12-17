import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { AzureRoutineService } from './AzureRoutineService';
import { makeZip } from '../../utils/zipTestHelper';

const build = (over: Record<string, unknown> = {}) =>
  ({ id: 10, buildNumber: '30.1.2', pipelineName: 'PCSIS132', pipelineId: 7, status: 'completed', result: 'succeeded', sourceBranch: 'main', ...over }) as any;

interface FakePipelines {
  findPipeline: ReturnType<typeof vi.fn>;
  listPipelineBuilds: ReturnType<typeof vi.fn>;
  listArtifacts: ReturnType<typeof vi.fn>;
  fetchArtifactZip: ReturnType<typeof vi.fn>;
  findReleaseDefinitions: ReturnType<typeof vi.fn>;
  listReleases: ReturnType<typeof vi.fn>;
}

function makeFakePipelines(zips: Record<string, Buffer>, builds = [build()]): FakePipelines {
  return {
    findPipeline: vi.fn(async () => ({ success: true, id: 7 })),
    listPipelineBuilds: vi.fn(async () => ({ success: true, builds })),
    listArtifacts: vi.fn(async () => ({
      success: true,
      artifacts: Object.keys(zips).map((name, i) => ({ id: i + 1, name, type: 'PipelineArtifact' }))
    })),
    fetchArtifactZip: vi.fn(async (_t: unknown, _b: number, name: string) => ({ success: true, data: zips[name] })),
    // Por padrão não há release: os testes de build seguem como antes
    findReleaseDefinitions: vi.fn(async () => ({ success: true, definitions: [] })),
    listReleases: vi.fn(async () => ({ success: true, releases: [] }))
  };
}

const releaseInfo = (over: Record<string, unknown> = {}) =>
  ({
    id: 1,
    name: 'Release-2',
    createdOn: '2026-12-11T17:27:43Z',
    createdBy: 'RC',
    stages: [
      { name: 'CCW Suporte', status: 'succeeded' },
      { name: 'CCW - Corrente', status: 'notStarted' }
    ],
    artifacts: [{ type: 'Build', version: '30.1.2', buildId: 10, branch: 'support/38.0' }],
    ...over
  }) as any;

/** Com release da rotina 132 cadastrada no Azure. */
function withReleases(fake: FakePipelines, releases: unknown[]): FakePipelines {
  fake.findReleaseDefinitions.mockResolvedValue({
    success: true,
    definitions: [{ id: 5, name: 'PCSIS132' }, { id: 6, name: 'PCSIS1320' }]
  });
  fake.listReleases.mockResolvedValue({ success: true, releases });
  return fake;
}

describe('AzureRoutineService', () => {
  let root: string;
  let prod: string;
  let pdv: string;
  let settings: Record<string, unknown>;

  const service = (pipelines: FakePipelines) =>
    new AzureRoutineService({ getSettings: () => settings } as any, pipelines as any);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'azure-svc-'));
    prod = path.join(root, 'Winthor', 'Prod');
    pdv = path.join(root, 'Winvarejo', 'Compilados');
    fs.mkdirSync(path.join(prod, 'MOD-001'), { recursive: true });
    fs.mkdirSync(path.join(prod, 'MOD-020'), { recursive: true });
    fs.mkdirSync(pdv, { recursive: true });
    settings = {
      appPath: path.join(root, 'Winthor'),
      azureRoutinesOrg: 'minha-org',
      azureRoutinesProject: 'Linha-Winthor',
      pdvCompiladosPath: pdv
    };
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  describe('listBuilds', () => {
    it('lista as versões liberadas e informa o destino', async () => {
      const fake = makeFakePipelines({}, [build({ id: 1, buildNumber: '30.1.2' }), build({ id: 2, buildNumber: '30.1.1', result: 'failed' })]);
      const res = await service(fake).listBuilds('132');
      expect(res).toMatchObject({ success: true, pipelineName: 'PCSIS132', kind: 'winthor', deliveredAs: 'file', destinationDir: path.join(prod, 'MOD-001') });
      expect(res.builds.map((b) => b.version)).toEqual(['30.1.2']);
      expect(fake.findPipeline).toHaveBeenCalledWith({ org: 'minha-org', project: 'Linha-Winthor' }, 'PCSIS132');
    });

    it('a rotina 2030 aponta para a pasta do PDV e usa o pipeline PCINF2030MG', async () => {
      const fake = makeFakePipelines({});
      const res = await service(fake).listBuilds('2030');
      expect(res).toMatchObject({ success: true, kind: 'pdv', deliveredAs: 'package', destinationDir: pdv, pipelineName: 'PCINF2030MG' });
      expect(fake.findPipeline).toHaveBeenCalledTimes(1);
    });

    it('2030 cai para PCINF2030 quando só ele existe no projeto', async () => {
      const fake = makeFakePipelines({});
      fake.findPipeline.mockImplementation(async (_t: unknown, name: string) => ({ success: true, id: name === 'PCINF2030' ? 9 : undefined }));
      const res = await service(fake).listBuilds('2030');
      expect(res).toMatchObject({ success: true, pipelineName: 'PCINF2030' });
      expect(fake.findPipeline.mock.calls.map((c) => c[1])).toEqual(['PCINF2030MG', 'PCINF2030']);
      expect(fake.listPipelineBuilds).toHaveBeenCalledWith(expect.anything(), 9, { top: 20 });
    });

    it('2030 sem nenhum dos pipelines cita os dois nomes no erro', async () => {
      const fake = makeFakePipelines({});
      fake.findPipeline.mockResolvedValue({ success: true, id: undefined });
      const res = await service(fake).listBuilds('2030');
      expect(res).toMatchObject({ success: false, error: 'PIPELINE_NOT_FOUND' });
      expect(res.message).toContain('PCINF2030MG nem PCINF2030');
    });

    it('usa a organização totvstfs quando nenhuma foi configurada', async () => {
      settings.azureRoutinesOrg = '';
      const fake = makeFakePipelines({});
      const res = await service(fake).listBuilds('132');
      expect(res.success).toBe(true);
      expect(fake.findPipeline).toHaveBeenCalledWith({ org: 'totvstfs', project: 'Linha-Winthor' }, 'PCSIS132');
    });

    it('recusa organização com caracteres inválidos', async () => {
      settings.azureRoutinesOrg = 'org/../x';
      const fake = makeFakePipelines({});
      expect(await service(fake).listBuilds('132')).toMatchObject({ success: false, error: 'AZURE_NOT_CONFIGURED' });
      expect(fake.findPipeline).not.toHaveBeenCalled();
    });

    it('usa o projeto padrão Linha-Winthor quando não configurado', async () => {
      settings.azureRoutinesProject = '';
      const fake = makeFakePipelines({});
      await service(fake).listBuilds('132');
      expect(fake.findPipeline).toHaveBeenCalledWith({ org: 'minha-org', project: 'Linha-Winthor' }, 'PCSIS132');
    });

    it('rotina sem pipeline devolve erro claro', async () => {
      const fake = makeFakePipelines({});
      fake.findPipeline.mockResolvedValue({ success: true, id: undefined });
      expect(await service(fake).listBuilds('999')).toMatchObject({ success: false, error: 'PIPELINE_NOT_FOUND' });
    });

    it('recusa nome que não é código de rotina', async () => {
      expect(await service(makeFakePipelines({})).listBuilds('PCINFTAB')).toMatchObject({ success: false, error: 'INVALID_ROUTINE' });
    });
  });

  describe('listBuilds: releases', () => {
    it('traz as releases liberadas, com estágios, versão e build de origem', async () => {
      const fake = withReleases(makeFakePipelines({}), [
        releaseInfo(),
        releaseInfo({ id: 2, name: 'Release-1', stages: [{ name: 'CCW Suporte', status: 'notStarted' }] })
      ]);
      const res = await service(fake).listBuilds('132');
      expect(res.success).toBe(true);
      expect(res.releaseDefinitionName).toBe('PCSIS132');
      expect(res.releases).toHaveLength(1);
      expect(res.releases?.[0]).toMatchObject({ name: 'Release-2', version: '30.1.2', buildId: 10, branch: 'support/38.0' });
      expect(res.releases?.[0].stages.map((s) => s.name)).toEqual(['CCW Suporte', 'CCW - Corrente']);
      expect(res.builds).toHaveLength(1);
      expect(fake.findReleaseDefinitions).toHaveBeenCalledWith({ org: 'minha-org', project: 'Linha-Winthor' }, 'PCSIS132');
      expect(fake.listReleases).toHaveBeenCalledWith(expect.anything(), 5, 50);
    });

    it('builds com erro (sem Build: Read) não somem em silêncio: a tela recebe o motivo', async () => {
      const fake = withReleases(makeFakePipelines({}), [releaseInfo()]);
      fake.listPipelineBuilds.mockResolvedValue({ success: false, builds: [], error: 'O PAT não tem permissão de leitura de builds (escopo Build: Read).' });
      const res = await service(fake).listBuilds('132');
      expect(res.success).toBe(true);
      expect(res.releases).toHaveLength(1);
      expect(res.buildsMessage).toContain('Build: Read');
    });

    it('sem o pipeline de build, as releases bastam', async () => {
      const fake = withReleases(makeFakePipelines({}), [releaseInfo()]);
      fake.findPipeline.mockResolvedValue({ success: true, id: undefined });
      const res = await service(fake).listBuilds('132');
      expect(res).toMatchObject({ success: true, builds: [] });
      expect(res.releases).toHaveLength(1);
    });

    it('PAT sem Release: Read não derruba a lista de builds e avisa o motivo', async () => {
      const fake = withReleases(makeFakePipelines({}), []);
      fake.listReleases.mockResolvedValue({ success: false, releases: [], error: 'O PAT não tem permissão de leitura de releases (escopo Release: Read).' });
      const res = await service(fake).listBuilds('132');
      expect(res.success).toBe(true);
      expect(res.builds).toHaveLength(1);
      expect(res.releases).toEqual([]);
      expect(res.releasesMessage).toContain('Release: Read');
    });

    it('sem definição de release avisa, mas segue com as builds', async () => {
      const res = await service(makeFakePipelines({})).listBuilds('132');
      expect(res).toMatchObject({ success: true });
      expect(res.releasesMessage).toContain('Não há release PCSIS132');
    });

    it('sem build nem release devolve o erro de pipeline e cita a falta da release', async () => {
      const fake = makeFakePipelines({});
      fake.findPipeline.mockResolvedValue({ success: true, id: undefined });
      const res = await service(fake).listBuilds('132');
      expect(res).toMatchObject({ success: false, error: 'PIPELINE_NOT_FOUND' });
      expect(res.message).toContain('Não há release PCSIS132');
    });

    it('PDV procura a definição de release pelo código 2030', async () => {
      const fake = makeFakePipelines({});
      fake.findReleaseDefinitions.mockResolvedValue({ success: true, definitions: [{ id: 8, name: 'Release PDV 2030' }] });
      fake.listReleases.mockResolvedValue({ success: true, releases: [releaseInfo()] });
      const res = await service(fake).listBuilds('2030');
      expect(fake.findReleaseDefinitions).toHaveBeenCalledWith(expect.anything(), '2030');
      expect(res.releaseDefinitionName).toBe('Release PDV 2030');
    });
  });

  describe('install', () => {
    it('instala a partir da build da release sem localizar o pipeline pelo nome', async () => {
      const fake = withReleases(makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'da-release' }]) }), [
        releaseInfo({ artifacts: [{ type: 'Build', version: '30.1.2', buildId: 77 }] })
      ]);
      const res = await service(fake).install({ routineCodeOrName: '132', version: '#30.1.2', buildId: 77 });
      expect(res).toMatchObject({ success: true, buildNumber: '30.1.2' });
      expect(fs.readFileSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'), 'utf8')).toBe('da-release');
      expect(fake.findPipeline).not.toHaveBeenCalled();
      expect(fake.listPipelineBuilds).not.toHaveBeenCalled();
      expect(fake.listArtifacts).toHaveBeenCalledWith(expect.anything(), 77);
      expect(fake.fetchArtifactZip).toHaveBeenCalledWith(expect.anything(), 77, 'Package');
    });

    it('recusa um buildId que não é de release liberada da rotina nessa versão', async () => {
      const fake = withReleases(makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'x' }]) }), [
        releaseInfo({ artifacts: [{ type: 'Build', version: '30.1.2', buildId: 77 }] })
      ]);
      // id de outra build, e id certo com versão de outra release
      for (const req of [{ version: '30.1.2', buildId: 999 }, { version: '30.9.9', buildId: 77 }]) {
        const res = await service(fake).install({ routineCodeOrName: '132', ...req });
        expect(res).toMatchObject({ success: false, error: 'BUILD_NOT_IN_RELEASES' });
      }
      expect(fake.listArtifacts).not.toHaveBeenCalled();
      expect(fs.existsSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'))).toBe(false);
    });

    it('versão digitada à mão, fora do pipeline PCSIS<código>, é achada pela release', async () => {
      const fake = withReleases(makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'pela-release' }]) }), [
        releaseInfo({ artifacts: [{ type: 'Build', version: '30.1.2', buildId: 55 }] })
      ]);
      fake.findPipeline.mockResolvedValue({ success: true, id: undefined });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '#30.1.2' });
      expect(res.success).toBe(true);
      expect(fake.listArtifacts).toHaveBeenCalledWith(expect.anything(), 55);
      expect(fs.readFileSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'), 'utf8')).toBe('pela-release');
    });

    it('sem build nem release da versão mantém o erro original', async () => {
      const fake = withReleases(makeFakePipelines({}), [releaseInfo()]);
      fake.findPipeline.mockResolvedValue({ success: true, id: undefined });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '99.9.9' });
      expect(res).toMatchObject({ success: false, error: 'PIPELINE_NOT_FOUND' });
    });

    it('buildId inválido é ignorado e a build é localizada pela versão', async () => {
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'x' }]) });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '30.1.2', buildId: -3 as number });
      expect(res.success).toBe(true);
      expect(fake.listPipelineBuilds).toHaveBeenCalled();
    });

    it('grava PCSIS<código>.PC em MOD-<módulo>, preferindo o artefato Package', async () => {
      const fake = makeFakePipelines({
        drop: makeZip([{ name: 'drop/PCSIS132.PC', data: 'do-drop' }]),
        Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'do-package' }])
      });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' });
      expect(res).toMatchObject({ success: true, source: 'azure', buildNumber: '30.1.2', routineName: 'PCSIS132' });
      expect(fs.readFileSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'), 'utf8')).toBe('do-package');
      expect(fake.fetchArtifactZip).toHaveBeenCalledTimes(1);
      expect(fake.listPipelineBuilds).toHaveBeenCalledWith(expect.anything(), 7, { buildNumber: '30.1.2', top: 10 });
    });

    it('cai para os outros artefatos quando o Package não tem o arquivo', async () => {
      const fake = makeFakePipelines({
        Package: makeZip([{ name: 'Package/leia-me.txt', data: 'x' }]),
        drop: makeZip([{ name: 'drop/PCSIS132.PC', data: 'do-drop' }])
      });
      const res = await service(fake).install({ routineCodeOrName: 'PCSIS132', version: '30.1.2' });
      expect(res.success).toBe(true);
      expect(fs.readFileSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'), 'utf8')).toBe('do-drop');
    });

    it('faz backup da versão anterior', async () => {
      const dest = path.join(prod, 'MOD-001', 'PCSIS132.PC');
      fs.writeFileSync(dest, 'antiga');
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'nova' }], 8) });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' });
      expect(res.success).toBe(true);
      expect(res.backupPath && fs.readFileSync(res.backupPath, 'utf8')).toBe('antiga');
      expect(fs.readFileSync(dest, 'utf8')).toBe('nova');
    });

    it('2075 extrai o .zip interno em MOD-020 preservando subpastas', async () => {
      const inner = makeZip([{ name: 'PCSIS2075.PC', data: 'rotina' }, { name: 'lib/dado.ini', data: 'cfg' }]);
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/pacote.zip', data: inner }]) }, [build({ buildNumber: '5.0.1' })]);
      const res = await service(fake).install({ routineCodeOrName: '2075', version: '5.0.1' });
      expect(res.success).toBe(true);
      expect(fs.readFileSync(path.join(prod, 'MOD-020', 'PCSIS2075.PC'), 'utf8')).toBe('rotina');
      expect(fs.readFileSync(path.join(prod, 'MOD-020', 'lib', 'dado.ini'), 'utf8')).toBe('cfg');
    });

    it('2030 (PDV) extrai na pasta de compilados do WinVarejo', async () => {
      const inner = makeZip([{ name: 'PDV.exe', data: 'pdv' }]);
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/pdv.zip', data: inner }]) }, [build({ buildNumber: '9.9.9' })]);
      const res = await service(fake).install({ routineCodeOrName: '2030', version: '9.9.9' });
      expect(res.success).toBe(true);
      expect(fs.readFileSync(path.join(pdv, 'PDV.exe'), 'utf8')).toBe('pdv');
    });

    it('pacote com caminho inseguro não grava nada', async () => {
      const inner = makeZip([{ name: 'ok.txt', data: 'a' }, { name: '../fora.txt', data: 'b' }]);
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/pdv.zip', data: inner }]) }, [build({ buildNumber: '9.9.9' })]);
      const res = await service(fake).install({ routineCodeOrName: '2030', version: '9.9.9' });
      expect(res).toMatchObject({ success: false, error: 'INVALID_PACKAGE' });
      expect(fs.readdirSync(pdv)).toEqual([]);
      expect(fs.existsSync(path.join(root, 'Winvarejo', 'fora.txt'))).toBe(false);
    });

    it('mais de um arquivo candidato aborta sem instalar', async () => {
      const fake = makeFakePipelines({
        Package: makeZip([{ name: 'Package/a/PCSIS132.PC', data: '1' }, { name: 'Package/b/PCSIS132.PC', data: '2' }])
      });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' });
      expect(res).toMatchObject({ success: false, error: 'AMBIGUOUS_FILE' });
      expect(fs.existsSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'))).toBe(false);
    });

    it('versão inexistente ou sem sucesso é recusada', async () => {
      const fake = makeFakePipelines({}, []);
      expect(await service(fake).install({ routineCodeOrName: '132', version: '1.0.0' })).toMatchObject({ error: 'VERSION_NOT_FOUND' });
      const failed = makeFakePipelines({}, [build({ result: 'failed' })]);
      expect(await service(failed).install({ routineCodeOrName: '132', version: '30.1.2' })).toMatchObject({ error: 'BUILD_NOT_SUCCEEDED' });
    });

    it('aceita a versão com # na frente, como a issue costuma citar', async () => {
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'nova' }]) });
      const res = await service(fake).install({ routineCodeOrName: '132', version: ' #30.1.2 ' });
      expect(res).toMatchObject({ success: true, buildNumber: '30.1.2' });
      expect(fake.listPipelineBuilds).toHaveBeenCalledWith(expect.anything(), 7, { buildNumber: '30.1.2', top: 10 });
    });

    it('2030 instala pelo pipeline que existir e informa qual foi usado', async () => {
      const inner = makeZip([{ name: 'PDV.exe', data: 'pdv' }]);
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/pdv.zip', data: inner }]) }, [build({ buildNumber: '9.9.9' })]);
      fake.findPipeline.mockImplementation(async (_t: unknown, name: string) => ({ success: true, id: name === 'PCINF2030' ? 9 : undefined }));
      const res = await service(fake).install({ routineCodeOrName: '2030', version: '9.9.9' });
      expect(res).toMatchObject({ success: true, routineName: 'PCINF2030' });
      expect(res.message).toContain('PCINF2030 versão 9.9.9');
    });

    it('sem o arquivo no Package, mais de um outro artefato candidato aborta', async () => {
      const fake = makeFakePipelines({
        Package: makeZip([{ name: 'Package/leia-me.txt', data: 'x' }]),
        drop: makeZip([{ name: 'drop/PCSIS132.PC', data: 'a' }]),
        outro: makeZip([{ name: 'outro/PCSIS132.PC', data: 'b' }])
      });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' });
      expect(res).toMatchObject({ success: false, error: 'AMBIGUOUS_FILE' });
      expect(res.message).toContain('"drop", "outro"');
      expect(fs.existsSync(path.join(prod, 'MOD-001', 'PCSIS132.PC'))).toBe(false);
    });

    it('recusa pasta de destino que seja link/junction', async () => {
      const outside = path.join(root, 'fora');
      fs.mkdirSync(outside);
      fs.rmSync(path.join(prod, 'MOD-001'), { recursive: true });
      try {
        fs.symlinkSync(outside, path.join(prod, 'MOD-001'), 'junction');
      } catch {
        return; // sem permissão para criar link neste ambiente
      }
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'x' }]) });
      const res = await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' });
      expect(res).toMatchObject({ success: false, error: 'DESTINATION_NOT_FOUND' });
      expect(fs.readdirSync(outside)).toEqual([]);
    });

    it('recusa subpasta do pacote que seja link/junction', async () => {
      const outside = path.join(root, 'fora');
      fs.mkdirSync(outside);
      try {
        fs.symlinkSync(outside, path.join(pdv, 'lib'), 'junction');
      } catch {
        return;
      }
      const inner = makeZip([{ name: 'ok.txt', data: 'a' }, { name: 'lib/dado.ini', data: 'b' }]);
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/pdv.zip', data: inner }]) }, [build({ buildNumber: '9.9.9' })]);
      const res = await service(fake).install({ routineCodeOrName: '2030', version: '9.9.9' });
      expect(res).toMatchObject({ success: false, error: 'UNSAFE_DESTINATION' });
      expect(fs.readdirSync(outside)).toEqual([]);
      expect(fs.existsSync(path.join(pdv, 'ok.txt'))).toBe(false);
    });

    it('valida a versão antes de consultar o Azure', async () => {
      const fake = makeFakePipelines({});
      expect(await service(fake).install({ routineCodeOrName: '132', version: '30.*' })).toMatchObject({ success: false, error: 'INVALID_VERSION' });
      expect(fake.findPipeline).not.toHaveBeenCalled();
    });

    it('exige que a pasta de destino já exista', async () => {
      fs.rmSync(path.join(prod, 'MOD-001'), { recursive: true });
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'x' }]) });
      expect(await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' })).toMatchObject({ success: false, error: 'DESTINATION_NOT_FOUND' });
      expect(fake.findPipeline).not.toHaveBeenCalled();
    });

    it('artefato que não é zip legível interrompe', async () => {
      const fake = makeFakePipelines({ Package: makeZip([{ name: 'Package/PCSIS132.PC', data: 'x' }]) });
      fake.fetchArtifactZip.mockResolvedValue({ success: false, message: 'A resposta do Azure DevOps não é um arquivo .zip.' });
      expect(await service(fake).install({ routineCodeOrName: '132', version: '30.1.2' })).toMatchObject({ success: false, error: 'DOWNLOAD_FAILED' });
    });
  });
});
