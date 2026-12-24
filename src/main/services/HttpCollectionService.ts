import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getAppDataDir } from './ConfigService';
import {
  HttpCollection,
  HttpEnvironment,
  HttpRequestItem,
  HttpFolder,
  PostmanImportResult
} from '../../shared/httpClientTypes';
import { parsePostmanCollection } from '../utils/postmanParser';

function generateId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11);
}

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export class HttpCollectionService {
  private dataDir: string;
  private collectionsFile: string;
  private environmentsFile: string;

  constructor(customDataDir?: string) {
    this.dataDir = customDataDir || path.join(getAppDataDir(), 'http-client');
    this.collectionsFile = path.join(this.dataDir, 'collections.json');
    this.environmentsFile = path.join(this.dataDir, 'environments.json');
    this.ensureDir();
  }

  private ensureDir(): void {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
    } catch (err) {
      console.error('[HttpCollectionService] Falha ao criar diretório de dados:', err);
    }
  }

  public getCollections(): HttpCollection[] {
    if (!fs.existsSync(this.collectionsFile)) return [];
    try {
      return JSON.parse(fs.readFileSync(this.collectionsFile, 'utf-8')) || [];
    } catch (err) {
      // Devolver [] aqui faria a próxima gravação apagar todas as coleções.
      throw new Error(`Não foi possível ler as coleções em ${this.collectionsFile}: ${errorMessage(err)}`);
    }
  }

  public saveCollections(collections: HttpCollection[]): void {
    try {
      this.ensureDir();
      fs.writeFileSync(this.collectionsFile, JSON.stringify(collections, null, 2), 'utf-8');
    } catch (err) {
      throw new Error(`Não foi possível gravar as coleções em ${this.collectionsFile}: ${errorMessage(err)}`);
    }
  }

  public saveCollection(collection: HttpCollection): HttpCollection {
    const list = this.getCollections();
    const idx = list.findIndex((c) => c.id === collection.id);
    const updated = { ...collection, updatedAt: Date.now() };

    if (idx >= 0) {
      list[idx] = updated;
    } else {
      updated.createdAt = updated.createdAt || Date.now();
      list.push(updated);
    }

    this.saveCollections(list);
    return updated;
  }

  public deleteCollection(id: string): boolean {
    const list = this.getCollections();
    const filtered = list.filter((c) => c.id !== id);
    if (filtered.length !== list.length) {
      this.saveCollections(filtered);
      return true;
    }
    return false;
  }

  public saveRequest(request: HttpRequestItem): HttpRequestItem {
    const collections = this.getCollections();
    const colIdx = collections.findIndex((c) => c.id === request.collectionId);

    if (colIdx >= 0) {
      const col = collections[colIdx];
      const reqIdx = col.requests.findIndex((r) => r.id === request.id);
      const updatedReq = { ...request, updatedAt: Date.now() };

      if (reqIdx >= 0) {
        col.requests[reqIdx] = updatedReq;
      } else {
        updatedReq.createdAt = updatedReq.createdAt || Date.now();
        col.requests.push(updatedReq);
      }

      this.saveCollections(collections);
      return updatedReq;
    }

    throw new Error('A coleção desta requisição não existe mais. Escolha outra coleção e salve de novo.');
  }

  public deleteRequest(collectionId: string, requestId: string): boolean {
    const collections = this.getCollections();
    const col = collections.find((c) => c.id === collectionId);
    if (col) {
      const initialLen = col.requests.length;
      col.requests = col.requests.filter((r) => r.id !== requestId);
      if (col.requests.length !== initialLen) {
        this.saveCollections(collections);
        return true;
      }
    }
    return false;
  }

  public importPostman(jsonContent: string): PostmanImportResult {
    const result = parsePostmanCollection(jsonContent);
    if (!result.success || !result.collection) {
      return result;
    }

    this.saveCollection(result.collection);
    return result;
  }

  public getEnvironments(): HttpEnvironment[] {
    const list = this.readEnvironments();
    if (list.length > 0) return list;
    const defaultEnv = this.createDefaultEnvironment();
    this.saveEnvironments([defaultEnv]);
    return [defaultEnv];
  }

  private readEnvironments(): HttpEnvironment[] {
    if (!fs.existsSync(this.environmentsFile)) return [];
    try {
      return JSON.parse(fs.readFileSync(this.environmentsFile, 'utf-8')) || [];
    } catch (err) {
      // Devolver o ambiente padrão aqui faria a próxima gravação apagar os ambientes da pessoa.
      throw new Error(`Não foi possível ler os ambientes em ${this.environmentsFile}: ${errorMessage(err)}`);
    }
  }

  public saveEnvironments(environments: HttpEnvironment[]): void {
    // Arquivo que não abre não é sobrescrito: ainda dá para consertar à mão.
    this.readEnvironments();
    try {
      this.ensureDir();
      fs.writeFileSync(this.environmentsFile, JSON.stringify(environments, null, 2), 'utf-8');
    } catch (err) {
      throw new Error(`Não foi possível gravar os ambientes em ${this.environmentsFile}: ${errorMessage(err)}`);
    }
  }

  public updateEnvironmentToken(environmentId: string, token: string): boolean {
    const envs = this.getEnvironments();
    const env = envs.find((e) => e.id === environmentId) || envs[0];
    if (!env) return false;

    const tokenVar = env.variables.find((v) => v.key.toUpperCase() === 'TOKEN');
    if (tokenVar) {
      tokenVar.value = token;
      tokenVar.enabled = true;
    } else {
      env.variables.push({
        id: generateId(),
        key: 'TOKEN',
        value: token,
        enabled: true,
        isSecret: true
      });
    }

    this.saveEnvironments(envs);
    return true;
  }

  private createDefaultEnvironment(): HttpEnvironment {
    return {
      id: generateId(),
      name: 'Ambiente Local (Karaf)',
      isDefault: true,
      variables: [
        { id: generateId(), key: 'host', value: 'localhost', enabled: true },
        { id: generateId(), key: 'port', value: '8181', enabled: true },
        { id: generateId(), key: 'LOGIN', value: 'PCADMIN', enabled: true },
        { id: generateId(), key: 'SENHA', value: '', enabled: true, isSecret: true },
        { id: generateId(), key: 'TOKEN', value: '', enabled: true, isSecret: true }
      ]
    };
  }
}
