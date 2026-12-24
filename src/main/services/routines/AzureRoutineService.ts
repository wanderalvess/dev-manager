import fs from 'fs';
import path from 'path';
import type {
  AzureBuildArtifact,
  AzurePipelineTarget,
  AzureRoutineBuild,
  AzureRoutineBuildsResult,
  AzureRoutineInstallRequest,
  AzureRoutineRelease,
  RoutineDownloadResult
} from '../../../shared/types';
import type { AzureInstallProgressListener } from '../../../shared/azureInstallProgress';
import type { ConfigService } from '../ConfigService';
import type { AzurePipelineService } from '../AzurePipelineService';
import { extractZipBuffer } from '../../utils/ccwRoutineUtils';
import { isSafeLocalPath, isSafePath } from '../../utils/security';
import { isValidAzureTarget } from '../../utils/azurePipelineUtils';
import {
  DEFAULT_AZURE_ROUTINES_ORG,
  DEFAULT_AZURE_ROUTINES_PROJECT,
  DEFAULT_PDV_COMPILADOS_DIR,
  PDV_ROUTINE_CODE,
  PartialWriteError,
  countZipFileEntries,
  findLinkedPath,
  isPackageArtifact,
  isSafePdvDir,
  isValidAzureVersion,
  normalizeAzureVersion,
  orderArtifactsByPriority,
  parseAzureRoutineCode,
  pickReleaseDefinition,
  pickRoutineFile,
  planPackageExtraction,
  resolveAzureRoutinePlan,
  selectBuildByVersion,
  toRoutineBuilds,
  toRoutineReleases,
  writePlannedFiles,
  type AzureRoutinePlan
} from '../../utils/azureRoutineUtils';

const INVALID_ROUTINE = 'Informe o código da rotina (ex.: 132 ou PCSIS132).';

type Resolved =
  | { ok: true; code: string; pipelineNames: string[]; target: AzurePipelineTarget; plan: AzureRoutinePlan; basePath?: string }
  | { ok: false; error: string; message: string };

/**
 * Baixa rotinas direto do Azure DevOps, no lugar da CCW: cada rotina tem um pipeline PCSIS<código> (o PDV,
 * PCINF2030MG) e a versão liberada é o número da build. Reaproveita o PAT e o download de artefatos do
 * AzurePipelineService.
 */
export class AzureRoutineService {
  constructor(
    private readonly configService: ConfigService,
    private readonly pipelines: AzurePipelineService
  ) {}

  private resolve(routineCodeOrName: string): Resolved {
    const parsed = parseAzureRoutineCode(routineCodeOrName);
    if (!parsed) return { ok: false, error: 'INVALID_ROUTINE', message: INVALID_ROUTINE };

    const settings = this.configService.getSettings();
    const target: AzurePipelineTarget = {
      org: (settings.azureRoutinesOrg || '').trim() || DEFAULT_AZURE_ROUTINES_ORG,
      project: (settings.azureRoutinesProject || '').trim() || DEFAULT_AZURE_ROUTINES_PROJECT
    };
    if (!isValidAzureTarget(target)) {
      return { ok: false, error: 'AZURE_NOT_CONFIGURED', message: 'Organização/projeto do Azure DevOps inválidos em Configurações › Git & Azure DevOps.' };
    }

    const appPath = settings.appPath;
    const pdvDir = (settings.pdvCompiladosPath || '').trim() || DEFAULT_PDV_COMPILADOS_DIR;
    const prodDir = appPath ? (fs.existsSync(path.join(appPath, 'Prod')) ? path.join(appPath, 'Prod') : appPath) : '';
    const plan = resolveAzureRoutinePlan(parsed.code, { prodDir: prodDir || '.', pdvDir });

    if (plan.kind === 'winthor' && !appPath) {
      return {
        ok: false,
        error: 'APP_PATH_NOT_CONFIGURED',
        message: 'Diretório base do WinThor (appPath) não configurado nas Configurações do sistema.'
      };
    }
    return { ok: true, code: parsed.code, pipelineNames: parsed.pipelineNames, target, plan, basePath: appPath || undefined };
  }

  /** O primeiro pipeline que existir entre os nomes possíveis (só o PDV tem mais de um). */
  private async findPipelineByNames(
    target: AzurePipelineTarget,
    names: string[]
  ): Promise<{ success: true; name: string; id?: number } | { success: false; error: string }> {
    for (const name of names) {
      const res = await this.pipelines.findPipeline(target, name);
      if (!res.success) return { success: false, error: res.error || 'Falha ao consultar o Azure DevOps.' };
      if (res.id) return { success: true, name, id: res.id };
    }
    return { success: true, name: names[0] };
  }

  private pipelineNotFoundMessage(names: string[], project: string): string {
    return `Não existe o pipeline ${names.join(' nem ')} no projeto ${project} do Azure DevOps.`;
  }

  /** O que impede de gravar no destino, ou null se está liberado (a pasta precisa já existir, como no utilitário do time). */
  private checkDestination(plan: AzureRoutinePlan, basePath?: string): string | null {
    const allowed = plan.kind === 'pdv' ? isSafeLocalPath(plan.destDir) && isSafePdvDir(plan.destDir) : isSafePath(plan.destDir, basePath);
    if (!allowed) return 'Pasta de destino bloqueada por segurança.';
    if (!fs.existsSync(plan.destDir) || !fs.statSync(plan.destDir).isDirectory()) {
      return `A pasta de destino não existe: ${plan.destDir}. Crie-a ou ajuste os diretórios em Configurações.`;
    }
    const linked = findLinkedPath(plan.destDir, []);
    if (linked) return `A pasta de destino é um link ou junction (${linked}); por segurança o Hub não grava por ele.`;
    return null;
  }

  /** Builds concluídas com sucesso do pipeline da rotina, da mais recente para a mais antiga. */
  private async loadBuilds(
    target: AzurePipelineTarget,
    pipelineNames: string[],
    top: number
  ): Promise<
    | { ok: true; name: string; builds: AzureRoutineBuild[] }
    | { ok: false; name: string; error: string; message: string }
  > {
    const pipeline = await this.findPipelineByNames(target, pipelineNames);
    if (!pipeline.success) return { ok: false, name: pipelineNames[0], error: 'AZURE_ERROR', message: pipeline.error };
    if (!pipeline.id) {
      return { ok: false, name: pipeline.name, error: 'PIPELINE_NOT_FOUND', message: this.pipelineNotFoundMessage(pipelineNames, target.project) };
    }
    const res = await this.pipelines.listPipelineBuilds(target, pipeline.id, { top });
    if (!res.success) return { ok: false, name: pipeline.name, error: 'AZURE_ERROR', message: res.error || 'Falha ao consultar as builds.' };
    return { ok: true, name: pipeline.name, builds: toRoutineBuilds(res.builds) };
  }

  /** Releases liberadas da rotina (definição de release de mesmo nome). Falha aqui não derruba a lista de builds. */
  private async loadReleases(
    target: AzurePipelineTarget,
    code: string,
    pipelineNames: string[],
    top: number
  ): Promise<{ ok: boolean; definitionName?: string; releases: AzureRoutineRelease[]; message?: string }> {
    const search = code === PDV_ROUTINE_CODE ? code : pipelineNames[0];
    const defs = await this.pipelines.findReleaseDefinitions(target, search);
    if (!defs.success) return { ok: false, releases: [], message: defs.error || 'Falha ao consultar as releases.' };
    const pick = pickReleaseDefinition(defs.definitions, pipelineNames, code);
    if (pick.status === 'none') {
      return { ok: false, releases: [], message: `Não há release ${pipelineNames.join(' nem ')} no projeto ${target.project}.` };
    }
    if (pick.status === 'ambiguous') {
      return { ok: false, releases: [], message: `Há ${pick.count} definições de release possíveis para a rotina ${code}; nenhuma foi usada.` };
    }
    const list = await this.pipelines.listReleases(target, pick.definition.id, 50);
    if (!list.success) {
      return { ok: false, definitionName: pick.definition.name, releases: [], message: list.error || 'Falha ao listar as releases.' };
    }
    return { ok: true, definitionName: pick.definition.name, releases: toRoutineReleases(list.releases).slice(0, top) };
  }

  /**
   * Versões liberadas da rotina: as releases (estágios da CCW concluídos) e as builds do pipeline. Basta uma das
   * duas fontes responder; a outra, se falhar, só aparece como aviso.
   */
  public async listBuilds(routineCodeOrName: string, top = 20): Promise<AzureRoutineBuildsResult> {
    const resolved = this.resolve(routineCodeOrName);
    if (!resolved.ok) return { success: false, builds: [], error: resolved.error, message: resolved.message };
    const { code, pipelineNames, target, plan } = resolved;
    const [builds, releases] = await Promise.all([
      this.loadBuilds(target, pipelineNames, top),
      this.loadReleases(target, code, pipelineNames, top)
    ]);
    const base = {
      routineCode: code,
      pipelineName: builds.name,
      kind: plan.kind,
      destinationDir: plan.destDir,
      deliveredAs: plan.delivery
    } as const;

    if (!builds.ok && !releases.ok) {
      const extra = releases.message && builds.error === 'PIPELINE_NOT_FOUND' ? ` ${releases.message}` : '';
      return { ...base, success: false, builds: [], releases: [], error: builds.error, message: `${builds.message}${extra}` };
    }

    const buildList = builds.ok ? builds.builds : [];
    const empty = buildList.length === 0 && releases.releases.length === 0;
    return {
      ...base,
      success: true,
      builds: buildList,
      releases: releases.releases,
      releaseDefinitionName: releases.definitionName,
      releasesMessage: releases.ok ? undefined : releases.message,
      buildsMessage: builds.ok ? undefined : builds.message,
      message: empty
        ? `Nenhuma versão liberada: o pipeline ${builds.name} não tem build concluída com sucesso${releases.ok ? ' e as releases não têm estágio concluído' : ''}.`
        : undefined
    };
  }

  /** Acha a build da versão no pipeline de build (caminho sem release). */
  private async locateBuild(
    target: AzurePipelineTarget,
    pipelineNames: string[],
    version: string
  ): Promise<{ ok: true; buildId: number; pipelineName: string } | { ok: false; error: string; message: string; pipelineName?: string }> {
    const pipeline = await this.findPipelineByNames(target, pipelineNames);
    if (!pipeline.success) return { ok: false, error: 'AZURE_ERROR', message: pipeline.error };
    if (!pipeline.id) {
      return { ok: false, error: 'PIPELINE_NOT_FOUND', message: this.pipelineNotFoundMessage(pipelineNames, target.project) };
    }
    const pipelineName = pipeline.name;
    const builds = await this.pipelines.listPipelineBuilds(target, pipeline.id, { buildNumber: version, top: 10 });
    if (!builds.success) return { ok: false, error: 'AZURE_ERROR', message: builds.error || 'Falha ao consultar as builds.', pipelineName };
    const selection = selectBuildByVersion(builds.builds, version);
    if (selection.status === 'not-found') {
      return { ok: false, error: 'VERSION_NOT_FOUND', message: `Não há build concluída da versão ${version} no pipeline ${pipelineName}. Confira a versão na lista de versões liberadas.`, pipelineName };
    }
    if (selection.status === 'not-succeeded') {
      return { ok: false, error: 'BUILD_NOT_SUCCEEDED', message: `A build ${version} do pipeline ${pipelineName} não terminou com sucesso (${selection.result || 'sem resultado'}).`, pipelineName };
    }
    return { ok: true, buildId: selection.build.id, pipelineName };
  }

  /** Build da release (liberada) que traz exatamente esta versão; `buildId` confere também o id, quando já se tem. */
  private async findReleaseBuild(
    target: AzurePipelineTarget,
    code: string,
    pipelineNames: string[],
    version: string,
    buildId?: number
  ): Promise<number | undefined> {
    const { releases } = await this.loadReleases(target, code, pipelineNames, 50);
    return releases.find((r) => r.version === version && r.buildId && (!buildId || r.buildId === buildId))?.buildId;
  }

  /** Baixa a build da versão informada e grava a rotina no destino, com backup (.bak) do que for substituído. */
  public async install(req: AzureRoutineInstallRequest, onProgress?: AzureInstallProgressListener): Promise<RoutineDownloadResult> {
    // Quem observa o progresso nunca pode quebrar a instalação
    const report: AzureInstallProgressListener | undefined = onProgress
      ? (p) => {
          try {
            onProgress(p);
          } catch {
            // ignorado
          }
        }
      : undefined;

    const fail = (error: string, message: string, extra: Partial<RoutineDownloadResult> = {}): RoutineDownloadResult => ({
      success: false,
      error,
      message,
      source: 'azure',
      ...extra
    });

    const resolved = this.resolve(req?.routineCodeOrName ?? '');
    if (!resolved.ok) return fail(resolved.error, resolved.message);
    const { code, pipelineNames, target, plan, basePath } = resolved;
    let pipelineName = pipelineNames[0];
    const version = normalizeAzureVersion(req.version);
    if (!isValidAzureVersion(version)) {
      return fail('INVALID_VERSION', 'Informe a versão liberada (número da build), por exemplo a que consta na issue.', {
        routineName: pipelineName,
        routineCode: code
      });
    }
    const ids = { routineName: pipelineName, routineCode: code, buildNumber: version };

    const blocked = this.checkDestination(plan, basePath);
    if (blocked) return fail('DESTINATION_NOT_FOUND', blocked, ids);

    try {
      // Escolhida numa release, a build de origem já vem identificada: não depende do nome do pipeline de build
      const releaseBuildId = Number.isInteger(req.buildId) && (req.buildId as number) > 0 ? (req.buildId as number) : undefined;
      let buildId: number;
      if (releaseBuildId) {
        // O id vem do cliente (REST/MCP/tela): só vale se for a build de uma release liberada desta rotina e desta versão
        const confirmed = await this.findReleaseBuild(target, code, pipelineNames, version, releaseBuildId);
        if (!confirmed) {
          return fail(
            'BUILD_NOT_IN_RELEASES',
            `A build ${releaseBuildId} não é de uma release liberada da rotina ${pipelineName} na versão ${version}. Busque as versões de novo e escolha na lista.`,
            ids
          );
        }
        buildId = confirmed;
      } else {
        const located = await this.locateBuild(target, pipelineNames, version);
        if (located.ok) {
          buildId = located.buildId;
          pipelineName = located.pipelineName;
          ids.routineName = pipelineName;
        } else {
          // Versão digitada à mão cuja build não está no pipeline PCSIS<código>: a release dela ainda a identifica
          const fromRelease =
            located.error === 'PIPELINE_NOT_FOUND' || located.error === 'VERSION_NOT_FOUND'
              ? await this.findReleaseBuild(target, code, pipelineNames, version)
              : undefined;
          if (!fromRelease) return fail(located.error, located.message, located.pipelineName ? { ...ids, routineName: located.pipelineName } : ids);
          buildId = fromRelease;
        }
      }

      const artifactList = await this.pipelines.listArtifacts(target, buildId);
      if (!artifactList.success) return fail('AZURE_ERROR', artifactList.error || 'Falha ao listar os artefatos.', ids);
      if (artifactList.artifacts.length === 0) {
        return fail('ARTIFACT_NOT_FOUND', `A build ${version} não tem artefatos (podem ter expirado no Azure).`, ids);
      }

      const found = await this.findRoutineInArtifacts(target, buildId, orderArtifactsByPriority(artifactList.artifacts), plan, report);
      if (!found.ok) return fail(found.error, found.message, ids);

      report?.({ phase: 'extracting', received: found.data.length, total: found.data.length });
      const files = this.buildWriteList(found.data, plan);
      if (!files.ok) return fail('INVALID_PACKAGE', files.message, ids);
      for (const file of files.files) {
        const linked = findLinkedPath(plan.destDir, path.relative(plan.destDir, file.dest).split(path.sep));
        if (linked) return fail('UNSAFE_DESTINATION', `Link ou junction no destino não é permitido: ${linked}. Nada foi instalado.`, ids);
      }

      report?.({ phase: 'installing', received: found.data.length, total: found.data.length });
      const { written, backups } = writePlannedFiles(files.files, { backup: req.backupExisting !== false });
      const where = plan.kind === 'pdv' ? plan.destDir : path.relative(basePath || '', plan.destDir) || 'Prod';
      return {
        success: true,
        source: 'azure',
        message: `Rotina ${pipelineName} versão ${version} instalada em ${where}${written.length > 1 ? ` (${written.length} arquivos)` : ''}.`,
        ...ids,
        installedPath: plan.delivery === 'file' ? written[0] : plan.destDir,
        backupPath: backups[0],
        fileSizeBytes: files.files.reduce((sum, f) => sum + f.data.length, 0),
        extractedFiles: written.map((w) => path.relative(plan.destDir, w))
      };
    } catch (err: any) {
      if (err instanceof PartialWriteError) return fail('WRITE_FAILED', err.message, { ...ids, extractedFiles: err.written });
      console.error('[AzureRoutineService] Falha ao instalar rotina do Azure:', err);
      return fail('INSTALL_FAILED', err?.message || 'Falha ao instalar a rotina do Azure.', ids);
    }
  }

  /**
   * Procura o arquivo da rotina nos artefatos. O `Package` tem prioridade: achando nele, os outros nem são
   * baixados. Sem o arquivo no Package, tem de haver exatamente um candidato nos demais (como no utilitário do time).
   */
  private async findRoutineInArtifacts(
    target: AzurePipelineTarget,
    buildId: number,
    artifacts: AzureBuildArtifact[],
    plan: AzureRoutinePlan,
    report?: AzureInstallProgressListener
  ): Promise<{ ok: true; data: Buffer } | { ok: false; error: string; message: string }> {
    const wanted = plan.delivery === 'package' ? 'um único arquivo .zip' : `o arquivo ${plan.fileName}`;
    const candidates: { artifact: string; data: Buffer }[] = [];
    for (const artifact of artifacts) {
      const zip = report
        ? await this.pipelines.fetchArtifactZip(target, buildId, artifact.name, (received, total) =>
            report({ phase: 'downloading', received, total })
          )
        : await this.pipelines.fetchArtifactZip(target, buildId, artifact.name);
      if (!zip.success) return { ok: false, error: 'DOWNLOAD_FAILED', message: zip.message };

      const entries = extractZipBuffer(zip.data).filter((e) => !e.isDirectory);
      if (entries.length !== countZipFileEntries(zip.data)) {
        return { ok: false, error: 'INVALID_PACKAGE', message: `O artefato "${artifact.name}" tem arquivos que o Hub não conseguiu ler (compressão não suportada ou zip corrompido).` };
      }

      const pick = pickRoutineFile(entries, plan);
      if (pick.status === 'ambiguous') {
        return { ok: false, error: 'AMBIGUOUS_FILE', message: `O artefato "${artifact.name}" tem ${pick.count} arquivos candidatos; esperado ${wanted}. Nada foi instalado.` };
      }
      if (pick.status === 'found') {
        if (isPackageArtifact(artifact)) return { ok: true, data: pick.entry.data };
        candidates.push({ artifact: artifact.name, data: pick.entry.data });
      }
    }
    if (candidates.length === 1) return { ok: true, data: candidates[0].data };
    if (candidates.length > 1) {
      const names = candidates.map((c) => `"${c.artifact}"`).join(', ');
      return { ok: false, error: 'AMBIGUOUS_FILE', message: `${candidates.length} artefatos têm ${wanted} (${names}) e nenhum é o Package. Nada foi instalado.` };
    }
    return { ok: false, error: 'ARTIFACT_NOT_FOUND', message: `Nenhum artefato da build contém ${wanted}.` };
  }

  private buildWriteList(
    data: Buffer,
    plan: AzureRoutinePlan
  ): { ok: true; files: { dest: string; data: Buffer }[] } | { ok: false; message: string } {
    if (plan.delivery === 'file') {
      return { ok: true, files: [{ dest: path.join(plan.destDir, plan.fileName as string), data }] };
    }
    const entries = extractZipBuffer(data).filter((e) => !e.isDirectory);
    if (entries.length === 0 || entries.length !== countZipFileEntries(data)) {
      return { ok: false, message: 'O pacote .zip da rotina está vazio, corrompido ou usa compressão não suportada.' };
    }
    const planned = planPackageExtraction(entries, plan.destDir);
    if (!planned.ok) return { ok: false, message: planned.error };
    return { ok: true, files: planned.files };
  }
}
