import fs from 'fs';
import path from 'path';
import type {
  AzureBuildInfo,
  AzureReleaseInfo,
  AzureRoutineBuild,
  AzureRoutineKind,
  AzureRoutineRelease
} from '../../shared/types';
import { normalizeRoutineTarget } from '../../shared/ccwRoutineCommon';
import { createBackupFilePath } from './ccwRoutineUtils';

/** Rotina do PDV: o pacote .zip é extraído na pasta dos compilados do WinVarejo. */
export const PDV_ROUTINE_CODE = '2030';
/** Rotina entregue como pacote .zip, extraído em Prod\MOD-020. */
export const WINTHOR_PACKAGE_ROUTINE_CODE = '2075';
export const DEFAULT_PDV_COMPILADOS_DIR = 'C:\\Winvarejo\\Compilados';
export const DEFAULT_AZURE_ROUTINES_PROJECT = 'Linha-Winthor';
/** Organização do Azure DevOps da linha Winthor (a do utilitário de download do time); dá para trocar em Configurações. */
export const DEFAULT_AZURE_ROUTINES_ORG = 'totvstfs';
/**
 * Pipelines do PDV (2030), em ordem de preferência. O utilitário do time não é consistente: o MCP em
 * TypeScript usa PCINF2030MG e o script Python usa PCINF2030. Vale o primeiro que existir no projeto.
 */
export const PDV_PIPELINE_NAMES = ['PCINF2030MG', 'PCINF2030'] as const;

/** Limite da soma dos arquivos extraídos de um pacote (igual ao utilitário Python do time). */
export const MAX_EXTRACTED_BYTES = 2 * 1024 * 1024 * 1024;

export interface AzureRoutineCode {
  code: string;
  /** Nome do pipeline no Azure: PCSIS<código> (o PDV tem o seu, ver `pipelineNames`). */
  pipelineName: string;
  /** Nomes de pipeline possíveis, em ordem de preferência; só o PDV tem mais de um. */
  pipelineNames: string[];
}

function routineCodeFor(code: string): AzureRoutineCode {
  const names = code === PDV_ROUTINE_CODE ? [...PDV_PIPELINE_NAMES] : [`PCSIS${code}`];
  return { code, pipelineName: names[0], pipelineNames: names };
}

/**
 * Aceita "132" ou "PCSIS132" (código de 1 a 99999, como no utilitário do time). O PDV também vale pelo
 * nome do pipeline (PCINF2030, PCINF2030MG). Outros nomes (PCINFTAB, PC1406) não têm pipeline no Azure.
 */
export function parseAzureRoutineCode(input: string): AzureRoutineCode | null {
  if (/^PCINF2030(MG)?(\.[A-Za-z0-9]+)?$/i.test((input || '').trim())) return routineCodeFor(PDV_ROUTINE_CODE);
  const normalized = normalizeRoutineTarget(input);
  const raw = normalized.code;
  if (!raw || !/^\d{1,5}$/.test(raw)) return null;
  if (normalized.baseName !== `PCSIS${raw}`) return null;
  const value = parseInt(raw, 10);
  if (value < 1) return null;
  return routineCodeFor(String(value));
}

/** O número da build entra na consulta do Azure; só caracteres de versão, sem curinga (`*`) nem separador. */
export function isValidAzureVersion(version: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/.test((version || '').trim());
}

/** A issue costuma citar a versão como "#38.0.0.172"; o número da build não leva o `#`. */
export function normalizeAzureVersion(version: string): string {
  return String(version ?? '').trim().replace(/^#/, '').trim();
}

/**
 * Primeiro componente do caminho (a partir da própria pasta de destino) que seja link simbólico ou
 * junction, ou null. Gravar por um link poderia escrever fora da pasta da rotina; o utilitário do time recusa.
 */
export function findLinkedPath(root: string, segments: string[]): string | null {
  let current = path.resolve(root);
  const candidates = [current];
  for (const segment of segments) {
    current = path.join(current, segment);
    candidates.push(current);
  }
  for (const candidate of candidates) {
    try {
      if (fs.lstatSync(candidate).isSymbolicLink()) return candidate;
    } catch {
      // Não existe ainda: nada abaixo dele pode ser um link
      return null;
    }
  }
  return null;
}

export interface AzureRoutinePlan {
  kind: AzureRoutineKind;
  /** `file`: um PCSIS<código>.PC avulso. `package`: um .zip extraído na pasta de destino. */
  delivery: 'file' | 'package';
  destDir: string;
  /** Nome do arquivo gravado (só em `file`). */
  fileName?: string;
}

function moduleFolderName(code: string): string {
  return `MOD-${String(Math.floor(parseInt(code, 10) / 100)).padStart(3, '0')}`;
}

/**
 * Onde cada rotina vai parar (regras do utilitário de download do time):
 *  - 2030 (PDV): extrai o .zip na pasta dos compilados do WinVarejo;
 *  - 2075: extrai o .zip em Prod\MOD-020;
 *  - demais: grava PCSIS<código>.PC em Prod\MOD-<código ÷ 100, 3 dígitos>.
 */
export function resolveAzureRoutinePlan(code: string, dirs: { prodDir: string; pdvDir: string }): AzureRoutinePlan {
  if (code === PDV_ROUTINE_CODE) {
    return { kind: 'pdv', delivery: 'package', destDir: path.resolve(dirs.pdvDir) };
  }
  if (code === WINTHOR_PACKAGE_ROUTINE_CODE) {
    return { kind: 'winthor', delivery: 'package', destDir: path.join(path.resolve(dirs.prodDir), 'MOD-020') };
  }
  return {
    kind: 'winthor',
    delivery: 'file',
    destDir: path.join(path.resolve(dirs.prodDir), moduleFolderName(code)),
    fileName: `PCSIS${code}.PC`
  };
}

const SUCCESS_RESULTS = new Set(['succeeded', 'partiallySucceeded']);

export function isSuccessfulBuild(build: Pick<AzureBuildInfo, 'result'>): boolean {
  return SUCCESS_RESULTS.has(String(build.result || ''));
}

/** Só build concluída com sucesso tem artefato publicado; a versão liberada é o número dela. */
export function toRoutineBuilds(builds: AzureBuildInfo[]): AzureRoutineBuild[] {
  return builds
    .filter(isSuccessfulBuild)
    .map((b) => ({
      buildId: b.id,
      version: b.buildNumber,
      finishTime: b.finishTime,
      requestedFor: b.requestedFor,
      sourceBranch: b.sourceBranch || undefined,
      webUrl: b.webUrl
    }));
}

const RELEASED_STAGE_STATUSES = new Set(['succeeded', 'partiallySucceeded']);

/** Estágio de release concluído (a versão chegou àquele canal da CCW). */
export function isReleasedStage(status: string): boolean {
  return RELEASED_STAGE_STATUSES.has(String(status || ''));
}

/**
 * Releases liberadas: as que têm ao menos um estágio concluído com sucesso. A versão é a da build que a
 * release publicou; release sem artefato de build com versão não dá para baixar e fica de fora.
 */
export function toRoutineReleases(releases: AzureReleaseInfo[]): AzureRoutineRelease[] {
  const result: AzureRoutineRelease[] = [];
  for (const release of releases) {
    if (!release.stages.some((s) => isReleasedStage(s.status))) continue;
    const artifact =
      release.artifacts.find((a) => a.type.toLowerCase() === 'build' && a.version) ?? release.artifacts.find((a) => a.version);
    if (!artifact?.version) continue;
    result.push({
      releaseId: release.id,
      name: release.name,
      version: artifact.version,
      buildId: artifact.buildId,
      branch: artifact.branch,
      createdOn: release.createdOn,
      createdBy: release.createdBy,
      stages: release.stages
    });
  }
  return result;
}

export type ReleaseDefinitionPick =
  | { status: 'found'; definition: { id: number; name: string } }
  | { status: 'none' }
  | { status: 'ambiguous'; count: number };

/**
 * Definição de release da rotina: o nome exato (PCSIS<código>, sem distinguir maiúsculas). Só no PDV, sem nome
 * exato, vale a única definição que traga o código no nome, já que o nome do pipeline dele não é certo.
 */
export function pickReleaseDefinition(
  definitions: { id: number; name: string }[],
  names: string[],
  code: string
): ReleaseDefinitionPick {
  const wanted = names.map((n) => n.toLowerCase());
  const exact = definitions.filter((d) => wanted.includes(d.name.toLowerCase()));
  if (exact.length === 1) return { status: 'found', definition: exact[0] };
  if (exact.length > 1) return { status: 'ambiguous', count: exact.length };
  if (code === PDV_ROUTINE_CODE) {
    const partial = definitions.filter((d) => d.name.includes(code));
    if (partial.length === 1) return { status: 'found', definition: partial[0] };
    if (partial.length > 1) return { status: 'ambiguous', count: partial.length };
  }
  return { status: 'none' };
}

export type BuildSelection =
  | { status: 'found'; build: AzureBuildInfo }
  | { status: 'not-found' }
  /** Existe a build com essa versão, mas não terminou com sucesso (sem artefato confiável). */
  | { status: 'not-succeeded'; result?: string };

/** Versão exata; havendo mais de uma build com o mesmo número, vale a concluída com sucesso mais recente. */
export function selectBuildByVersion(builds: AzureBuildInfo[], version: string): BuildSelection {
  const wanted = version.trim();
  const sameVersion = builds.filter((b) => b.buildNumber === wanted);
  if (sameVersion.length === 0) return { status: 'not-found' };
  const succeeded = sameVersion
    .filter(isSuccessfulBuild)
    .sort((a, b) => Date.parse(b.finishTime || '') - Date.parse(a.finishTime || ''));
  if (succeeded.length > 0) return { status: 'found', build: succeeded[0] };
  return { status: 'not-succeeded', result: sameVersion[0].result };
}

export function isPackageArtifact(artifact: { name: string }): boolean {
  return artifact.name.trim().toLowerCase() === 'package';
}

/** O artefato `Package` tem prioridade sobre os demais. */
export function orderArtifactsByPriority<T extends { name: string }>(artifacts: T[]): T[] {
  return [...artifacts.filter(isPackageArtifact), ...artifacts.filter((a) => !isPackageArtifact(a))];
}

export type FilePick<T> = { status: 'found'; entry: T } | { status: 'none' } | { status: 'ambiguous'; count: number };

function baseNameOf(entryName: string): string {
  return entryName.split(/[\\/]/).pop() || entryName;
}

/**
 * Escolhe o arquivo da rotina dentro de um artefato: o PCSIS<código>.PC (entrega em arquivo) ou o
 * único .zip (entrega em pacote). Mais de um candidato é ambíguo: melhor parar do que instalar o errado.
 */
export function pickRoutineFile<T extends { fileName: string }>(entries: T[], plan: AzureRoutinePlan): FilePick<T> {
  const wanted = plan.fileName?.toUpperCase();
  const candidates = entries.filter((e) => {
    const name = baseNameOf(e.fileName).toUpperCase();
    return plan.delivery === 'package' ? name.endsWith('.ZIP') : name === wanted;
  });
  if (candidates.length === 0) return { status: 'none' };
  if (candidates.length > 1) return { status: 'ambiguous', count: candidates.length };
  return { status: 'found', entry: candidates[0] };
}

/**
 * Conta as entradas de arquivo (não pasta) do diretório central do .zip. O extrator do Hub descarta
 * em silêncio o que não consegue ler; comparar com esta contagem evita instalar um pacote pela metade.
 */
export function countZipFileEntries(buffer: Buffer): number {
  if (!buffer || buffer.length < 22) return 0;
  let eocd = -1;
  const lowest = Math.max(0, buffer.length - 22 - 65535);
  for (let i = buffer.length - 22; i >= lowest; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) return 0;
  const total = buffer.readUInt16LE(eocd + 10);
  let cursor = buffer.readUInt32LE(eocd + 16);
  let count = 0;
  for (let i = 0; i < total && cursor + 46 <= buffer.length; i++) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) break;
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLen);
    if (!name.endsWith('/') && !name.endsWith('\\')) count++;
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  return count;
}

export interface PlannedFile {
  /** Caminho relativo dentro da pasta de destino, com `/`. */
  relPath: string;
  dest: string;
  data: Buffer;
}

/** Pasta do PDV: caminho absoluto e fora das pastas do sistema (a 2030 extrai um pacote inteiro nela). */
export function isSafePdvDir(dir: string): boolean {
  if (!path.isAbsolute(dir)) return false;
  const resolved = path.resolve(dir).toLowerCase();
  const blocked = [process.env.SystemRoot, process.env.windir, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Windows']
    .filter((p): p is string => !!p)
    .map((p) => path.resolve(p).toLowerCase());
  return !blocked.some((b) => resolved === b || resolved.startsWith(b + path.sep));
}

export type ExtractionPlan = { ok: true; files: PlannedFile[]; totalBytes: number } | { ok: false; error: string };

const INVALID_SEGMENT_CHARS = /[<>:"|?*\x00-\x1f]/; // eslint-disable-line no-control-regex -- inválidos em nome de arquivo do Windows
/** Nomes de dispositivo do Windows (CON, NUL, COM1...), também com extensão: abrem o dispositivo, não um arquivo. */
const RESERVED_DEVICE_NAME = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/** O Win32 tira o ponto e o espaço do fim do nome (`x.` vira `x`), então o nome gravado não seria o validado. */
function isUnsafeSegment(s: string): boolean {
  return (
    s === '' ||
    s === '.' ||
    s === '..' ||
    INVALID_SEGMENT_CHARS.test(s) ||
    /[. ]$/.test(s) ||
    RESERVED_DEVICE_NAME.test(s)
  );
}

/**
 * Valida os caminhos de um pacote antes de gravar qualquer coisa: caminho absoluto, `..`, letra de
 * unidade, nomes duplicados (sem distinguir maiúsculas, como no NTFS) e soma acima do limite são recusados.
 */
export function planPackageExtraction(
  entries: { fileName: string; data: Buffer }[],
  destDir: string,
  maxBytes = MAX_EXTRACTED_BYTES
): ExtractionPlan {
  const root = path.resolve(destDir);
  const seen = new Set<string>();
  const files: PlannedFile[] = [];
  let totalBytes = 0;

  for (const entry of entries) {
    const normalized = entry.fileName.replace(/\\/g, '/').replace(/^(\.\/)+/, '');
    const segments = normalized.split('/');
    const unsafe =
      !normalized ||
      normalized.startsWith('/') ||
      /^[A-Za-z]:/.test(normalized) ||
      segments.some(isUnsafeSegment);
    if (unsafe) return { ok: false, error: `Caminho inseguro no pacote: "${entry.fileName}".` };

    const key = segments.join('/').toLowerCase();
    if (seen.has(key)) return { ok: false, error: `Arquivo repetido no pacote: "${entry.fileName}".` };
    seen.add(key);

    const dest = path.join(root, ...segments);
    const rel = path.relative(root, dest);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      return { ok: false, error: `Caminho fora da pasta de destino no pacote: "${entry.fileName}".` };
    }

    totalBytes += entry.data.length;
    if (totalBytes > maxBytes) {
      return { ok: false, error: `O pacote extraído passa de ${Math.round(maxBytes / (1024 * 1024 * 1024))} GiB.` };
    }
    files.push({ relPath: segments.join('/'), dest, data: entry.data });
  }
  return { ok: true, files, totalBytes };
}

export class PartialWriteError extends Error {
  constructor(message: string, public readonly written: string[]) {
    super(message);
    this.name = 'PartialWriteError';
  }
}

function describeFsError(err: any): string {
  const code = err?.code;
  if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') {
    return 'o arquivo está em uso ou sem permissão de escrita (feche a rotina e tente de novo)';
  }
  if (code === 'ENOSPC') return 'sem espaço em disco';
  return err?.message || String(err);
}

/**
 * Grava cada arquivo em `<nome>.parcial` e só então troca pelo definitivo, para uma falha no meio não
 * deixar um executável truncado. Com `backup`, o que for substituído vira `<nome>_<data>.bak`.
 * Em erro, lança PartialWriteError com o que já tinha sido gravado (não há desfazer automático).
 */
export function writePlannedFiles(
  files: { dest: string; data: Buffer }[],
  options: { backup: boolean }
): { written: string[]; backups: string[] } {
  const written: string[] = [];
  const backups: string[] = [];
  for (const file of files) {
    const partial = `${file.dest}.parcial`;
    try {
      fs.mkdirSync(path.dirname(file.dest), { recursive: true });
      if (options.backup && fs.existsSync(file.dest)) {
        let bak = createBackupFilePath(file.dest);
        // Num pacote, a.dll e a.pdb dão o mesmo nome (o backup tira a extensão): numera em vez de sobrescrever
        for (let n = 2; fs.existsSync(bak); n++) bak = createBackupFilePath(file.dest).replace(/\.bak$/i, `_${n}.bak`);
        fs.copyFileSync(file.dest, bak);
        backups.push(bak);
      }
      fs.writeFileSync(partial, file.data);
      fs.renameSync(partial, file.dest);
      written.push(file.dest);
    } catch (err: any) {
      try {
        if (fs.existsSync(partial)) fs.unlinkSync(partial);
      } catch {
        // Sem o que fazer: o .parcial fica para o usuário apagar
      }
      const done = written.length > 0 ? ` Já gravados: ${written.join(', ')}.` : '';
      throw new PartialWriteError(`Falha ao gravar ${file.dest}: ${describeFsError(err)}.${done}`, written);
    }
  }
  return { written, backups };
}
