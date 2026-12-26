import fs from 'fs';
import path from 'path';
import type { ContainerEnvironment, ContainerEnvironmentSlot } from '../../../shared/types';
import { describeWriteError, writeFileAtomicSync } from '../../utils/atomicWrite';

export interface ContainerManagerConfig {
  environments: ContainerEnvironment[];
  snapshotsDir?: string;
}

function readSlots(env: any): ContainerEnvironmentSlot[] {
  if (!Array.isArray(env.containers)) return [];
  const slots: ContainerEnvironmentSlot[] = [];
  for (const item of env.containers) {
    if (typeof item === 'string') {
      const delay = env.delays?.[item];
      slots.push({ id: item, name: item, ...(delay ? { delay } : {}) });
    } else if (item && typeof item === 'object') {
      slots.push({ id: item.id || item.name, name: item.name, ...(item.delay ? { delay: item.delay } : {}) });
    }
  }
  return slots;
}

const HOW_TO_FIX = 'Corrija o arquivo ou, para começar uma lista nova, mude o nome dele.';

/** Lança quando o conteúdo não é o esperado: tratá-lo como vazio faria a próxima gravação apagar os grupos. */
function parseConfig(text: string): ContainerManagerConfig {
  const clean = text.replace(/^\uFEFF/, '');
  if (!clean.trim()) return { environments: [] };
  let raw: any;
  try {
    raw = JSON.parse(clean);
  } catch (err) {
    throw new Error(`O conteúdo não é um JSON válido. ${HOW_TO_FIX}`, { cause: err });
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`O conteúdo não é um objeto JSON. ${HOW_TO_FIX}`);
  const list = raw.environments ?? [];
  if (!Array.isArray(list) || list.some((env) => !env || typeof env !== 'object')) throw new Error(`A lista de grupos está em um formato inesperado. ${HOW_TO_FIX}`);
  return {
    environments: list.map((env, i) => ({
      id: env.id || `${Date.now()}-${i}`,
      name: env.name || 'Sem nome',
      color: env.color || '#0066cc',
      wslDistro: env.wslDistro,
      containers: readSlots(env)
    })),
    snapshotsDir: typeof raw.snapshotsDir === 'string' ? raw.snapshotsDir : undefined
  };
}

/** Grupos de containers e pasta de snapshots, no arquivo que o Hub divide com o container-manager. */
export class ContainerManagerStore {
  constructor(private readonly file: () => string) {}

  /** Arquivo ausente é lista vazia; arquivo que existe e não abre é erro. */
  load(): ContainerManagerConfig {
    const file = this.file();
    if (!fs.existsSync(file)) return { environments: [] };
    try {
      return parseConfig(fs.readFileSync(file, 'utf-8'));
    } catch (err) {
      throw new Error(`O arquivo ${file} não pôde ser lido. Nada foi alterado. ${describeWriteError(err)}`, { cause: err });
    }
  }

  /** Lê, altera e grava. Se a leitura falhar, não grava. `change` devolve `false` quando não há o que mudar. */
  update(change: (config: ContainerManagerConfig) => boolean | void): void {
    const config = this.load();
    if (change(config) === false) return;
    const file = this.file();
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      writeFileAtomicSync(file, JSON.stringify(config, null, 2));
    } catch (err) {
      throw new Error(`Não foi possível gravar os grupos de containers em ${file}. ${describeWriteError(err)}`, { cause: err });
    }
  }
}
