import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  AzureArtifactDownloadResult,
  AzureListArtifactsResult,
  AzureListBuildsOptions,
  AzureListBuildsResult,
  AzurePipelineTarget,
  AzureReleaseInfo
} from '../../shared/types';
import { ConfigService } from './ConfigService';
import { httpRequest, SimpleHttpResponse } from '../utils/httpRequest';
import { isSafeLocalPath, isSafePath } from '../utils/security';
import {
  buildArtifactFileName,
  buildArtifactZipUrl,
  buildFindDefinitionsUrl,
  buildFindReleaseDefinitionsUrl,
  buildListArtifactsUrl,
  buildListBuildsUrl,
  buildListReleasesUrl,
  buildPipelineBuildsUrl,
  isValidAzureTarget,
  parseArtifactsResponse,
  parseBuildsResponse,
  parseDefinitionsResponse,
  parseReleasesResponse,
  resolveArtifactsDir,
  shouldSendAuthTo,
  unwrapGzip
} from '../utils/azurePipelineUtils';

const LIST_TIMEOUT_MS = 15_000;
/** Timeout de ociosidade (sem receber bytes), não do download inteiro. */
const DOWNLOAD_IDLE_TIMEOUT_MS = 120_000;
const MAX_REDIRECTS = 3;

const INVALID_TARGET = 'Organização/projeto do Azure DevOps inválidos.';
const NO_TOKEN = 'Configure o Personal Access Token do Azure DevOps em Configurações › Git & Azure DevOps (escopo Build: Read; para as releases, também Release: Read).';
const NO_RELEASE_PERMISSION = 'O PAT não tem permissão de leitura de releases (escopo Release: Read).';

/** Lista builds do Azure Pipelines (Build API) e baixa os artefatos publicados como .zip. */
export class AzurePipelineService {
  constructor(private configService: ConfigService) {}

  private getToken(): string | null {
    return this.configService.getSettings().azureDevOpsToken || null;
  }

  private authHeaders(token: string): Record<string, string> {
    return {
      Accept: 'application/json',
      Authorization: `Basic ${Buffer.from(`:${token}`).toString('base64')}`
    };
  }

  private describeHttpError(res: SimpleHttpResponse, url = ''): string {
    if (res.status === 401 || res.status === 203) return 'PAT do Azure DevOps inválido ou expirado.';
    if (res.status === 403) {
      return url.startsWith('https://vsrm.dev.azure.com/')
        ? NO_RELEASE_PERMISSION
        : 'O PAT não tem permissão de leitura de builds (escopo Build: Read).';
    }
    if (res.status === 404) return 'Projeto, build ou artefato não encontrado no Azure DevOps.';
    return `Azure DevOps respondeu ${res.status} ${res.statusText}.`;
  }

  private async getJson(url: string, token: string): Promise<{ ok: true; body: any } | { ok: false; error: string }> {
    const res = await httpRequest(url, { method: 'GET', headers: this.authHeaders(token), timeout: LIST_TIMEOUT_MS });
    // Sem autenticação válida o Azure devolve 203 com a página HTML de login em vez de 401.
    if (!res.ok || res.status === 203) return { ok: false, error: this.describeHttpError(res, url) };
    try {
      return { ok: true, body: JSON.parse(await res.text()) };
    } catch {
      // Página HTML (login, proxy, organização errada) com status 200
      return { ok: false, error: 'O Azure DevOps respondeu algo que não é JSON. Confira a organização, o projeto e o PAT em Configurações › Git & Azure DevOps.' };
    }
  }

  public async listBuilds(target: AzurePipelineTarget, options: AzureListBuildsOptions = {}): Promise<AzureListBuildsResult> {
    if (!isValidAzureTarget(target)) return { success: false, builds: [], error: INVALID_TARGET };
    const token = this.getToken();
    if (!token) return { success: false, builds: [], error: NO_TOKEN };
    try {
      const result = await this.getJson(buildListBuildsUrl(target, options.branch, options.top), token);
      if (!result.ok) return { success: false, builds: [], error: result.error };
      return { success: true, builds: parseBuildsResponse(result.body) };
    } catch (err: any) {
      return { success: false, builds: [], error: err?.message || 'Falha ao listar builds.' };
    }
  }

  public async listArtifacts(target: AzurePipelineTarget, buildId: number): Promise<AzureListArtifactsResult> {
    if (!isValidAzureTarget(target)) return { success: false, artifacts: [], error: INVALID_TARGET };
    if (!Number.isInteger(buildId) || buildId <= 0) return { success: false, artifacts: [], error: 'Build inválido.' };
    const token = this.getToken();
    if (!token) return { success: false, artifacts: [], error: NO_TOKEN };
    try {
      const result = await this.getJson(buildListArtifactsUrl(target, buildId), token);
      if (!result.ok) return { success: false, artifacts: [], error: result.error };
      return { success: true, artifacts: parseArtifactsResponse(result.body) };
    } catch (err: any) {
      return { success: false, artifacts: [], error: err?.message || 'Falha ao listar artefatos.' };
    }
  }

  /** Segue redirects manualmente para nunca enviar o PAT a um host fora de dev.azure.com. */
  private async fetchZip(url: string, token: string, onProgress?: (received: number, total?: number) => void): Promise<SimpleHttpResponse> {
    let current = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const headers: Record<string, string> = shouldSendAuthTo(current)
        ? { ...this.authHeaders(token), Accept: 'application/zip, application/octet-stream' }
        : { Accept: 'application/zip, application/octet-stream' };
      const res = await httpRequest(current, { method: 'GET', headers, timeout: DOWNLOAD_IDLE_TIMEOUT_MS, onProgress });
      const location = res.headers?.location;
      if (res.status >= 300 && res.status < 400 && typeof location === 'string') {
        const next = new URL(location, current);
        if (next.protocol !== 'https:') throw new Error('Redirect para URL não HTTPS recusado.');
        current = next.toString();
        continue;
      }
      return res;
    }
    throw new Error('Redirecionamentos demais ao baixar o artefato.');
  }

  public getArtifactsDir(): string {
    return resolveArtifactsDir(this.configService.getSettings().azureArtifactsDir, os.homedir());
  }

  /** Pipeline pelo nome exato (ex.: PCSIS132). `id` ausente = não existe com esse nome. */
  public async findPipeline(
    target: AzurePipelineTarget,
    name: string
  ): Promise<{ success: boolean; id?: number; error?: string }> {
    if (!isValidAzureTarget(target)) return { success: false, error: INVALID_TARGET };
    const token = this.getToken();
    if (!token) return { success: false, error: NO_TOKEN };
    try {
      const result = await this.getJson(buildFindDefinitionsUrl(target, name), token);
      if (!result.ok) return { success: false, error: result.error };
      const matches = parseDefinitionsResponse(result.body).filter((d) => d.name.toLowerCase() === name.toLowerCase());
      if (matches.length > 1) return { success: false, error: `Há mais de um pipeline chamado ${name} no projeto.` };
      return { success: true, id: matches[0]?.id };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Falha ao buscar o pipeline.' };
    }
  }

  /** Definições de release cujo nome contém o texto. `definitions` vazio = nenhuma. */
  public async findReleaseDefinitions(
    target: AzurePipelineTarget,
    searchText: string
  ): Promise<{ success: boolean; definitions: { id: number; name: string }[]; error?: string }> {
    if (!isValidAzureTarget(target)) return { success: false, definitions: [], error: INVALID_TARGET };
    const token = this.getToken();
    if (!token) return { success: false, definitions: [], error: NO_TOKEN };
    try {
      const result = await this.getJson(buildFindReleaseDefinitionsUrl(target, searchText), token);
      if (!result.ok) return { success: false, definitions: [], error: result.error };
      return { success: true, definitions: parseDefinitionsResponse(result.body) };
    } catch (err: any) {
      return { success: false, definitions: [], error: err?.message || 'Falha ao buscar a definição de release.' };
    }
  }

  /** Releases de uma definição (mais recentes primeiro), com estágios e artefatos. */
  public async listReleases(
    target: AzurePipelineTarget,
    definitionId: number,
    top = 50
  ): Promise<{ success: boolean; releases: AzureReleaseInfo[]; error?: string }> {
    if (!isValidAzureTarget(target)) return { success: false, releases: [], error: INVALID_TARGET };
    if (!Number.isInteger(definitionId) || definitionId <= 0) return { success: false, releases: [], error: 'Definição de release inválida.' };
    const token = this.getToken();
    if (!token) return { success: false, releases: [], error: NO_TOKEN };
    try {
      const result = await this.getJson(buildListReleasesUrl(target, definitionId, top), token);
      if (!result.ok) return { success: false, releases: [], error: result.error };
      return { success: true, releases: parseReleasesResponse(result.body) };
    } catch (err: any) {
      return { success: false, releases: [], error: err?.message || 'Falha ao listar as releases.' };
    }
  }

  /** Builds concluídas de um pipeline; com `buildNumber`, só as dessa versão exata. */
  public async listPipelineBuilds(
    target: AzurePipelineTarget,
    definitionId: number,
    options: { buildNumber?: string; top?: number } = {}
  ): Promise<AzureListBuildsResult> {
    if (!isValidAzureTarget(target)) return { success: false, builds: [], error: INVALID_TARGET };
    if (!Number.isInteger(definitionId) || definitionId <= 0) return { success: false, builds: [], error: 'Pipeline inválido.' };
    const token = this.getToken();
    if (!token) return { success: false, builds: [], error: NO_TOKEN };
    try {
      const result = await this.getJson(buildPipelineBuildsUrl(target, definitionId, options), token);
      if (!result.ok) return { success: false, builds: [], error: result.error };
      return { success: true, builds: parseBuildsResponse(result.body) };
    } catch (err: any) {
      return { success: false, builds: [], error: err?.message || 'Falha ao listar builds do pipeline.' };
    }
  }

  /** Baixa o artefato como .zip em memória (sem gravar em disco). */
  public async fetchArtifactZip(
    target: AzurePipelineTarget,
    buildId: number,
    artifactName: string,
    onProgress?: (received: number, total?: number) => void
  ): Promise<{ success: true; data: Buffer } | { success: false; message: string }> {
    if (!isValidAzureTarget(target)) return { success: false, message: INVALID_TARGET };
    if (!Number.isInteger(buildId) || buildId <= 0) return { success: false, message: 'Build inválido.' };
    if (typeof artifactName !== 'string' || !artifactName.trim()) return { success: false, message: 'Artefato inválido.' };
    const token = this.getToken();
    if (!token) return { success: false, message: NO_TOKEN };
    try {
      const res = await this.fetchZip(buildArtifactZipUrl(target, buildId, artifactName), token, onProgress);
      if (!res.ok || res.status === 203) return { success: false, message: this.describeHttpError(res) };
      const data = unwrapGzip(await res.buffer());
      if (data.length < 4 || data.readUInt32LE(0) !== 0x04034b50) {
        return { success: false, message: 'A resposta do Azure DevOps não é um arquivo .zip.' };
      }
      return { success: true, data };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Falha ao baixar o artefato.' };
    }
  }

  public async downloadArtifact(
    target: AzurePipelineTarget,
    buildId: number,
    buildNumber: string,
    artifactName: string
  ): Promise<AzureArtifactDownloadResult> {
    if (!isValidAzureTarget(target)) return { success: false, message: INVALID_TARGET };
    if (!Number.isInteger(buildId) || buildId <= 0) return { success: false, message: 'Build inválido.' };
    if (typeof artifactName !== 'string' || !artifactName.trim()) return { success: false, message: 'Artefato inválido.' };
    if (!this.getToken()) return { success: false, message: NO_TOKEN };

    const dir = this.getArtifactsDir();
    if (!isSafeLocalPath(dir)) return { success: false, message: `Pasta de destino não permitida: ${dir}` };
    const filePath = path.join(dir, buildArtifactFileName(String(buildNumber || buildId), artifactName));
    if (!isSafePath(filePath, dir)) return { success: false, message: 'Nome de arquivo de destino inválido.' };

    try {
      const zip = await this.fetchArtifactZip(target, buildId, artifactName);
      if (!zip.success) return { success: false, message: zip.message };
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, zip.data);
      return { success: true, message: `Artefato salvo em ${filePath}`, filePath, sizeBytes: zip.data.length };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Falha ao baixar o artefato.' };
    }
  }
}
