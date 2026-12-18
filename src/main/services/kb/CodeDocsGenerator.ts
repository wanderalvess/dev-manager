import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { KbCodeScan, KbGeneratedDoc, KbPublishCodeResult } from '../../../shared/knowledgeBaseTypes';
import {
  dtoTypeName,
  endpointFileName,
  parseJavaController,
  parseJavaDto,
  parseJavaFieldTypes,
  parseJavaMethods,
  type JavaMethodInfo,
  type JavaServiceRules,
  renderEndpointDoc,
  type JavaDto
} from '../../../shared/javaApiMapper';
import { deriveTitle, parseFrontmatter } from '../../../shared/knowledgeBaseDocs';
import { isInsideDir, isSafeLocalPath } from '../../utils/security';
import { isOpenWikiNonDoc, openWikiEntryRank } from '../../../shared/openWiki';
import { isOpenWikiFolder } from './openWikiFolder';

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'target', 'build', 'out', '.idea', '.gradle', 'test']);
const MAX_JAVA_FILES = 4000;
const MAX_FILE_BYTES = 600_000;
const MODULE_RE = /^[A-Za-z0-9._-]{1,60}$/;
/** Pasta do prompt-hub que a Base de Conhecimento reconhece como documentação de código (ver classifyDocPath). */
export const CODE_DOCS_DIR = 'docs/Documentação do Código';
const KEEP_SCANS = 5;
const MAX_FOLDER_DOCS = 2000;
const MAX_EDITED_CHARS = 200_000;

/** Módulo padrão: o nome da pasta do projeto, em minúsculas e sem caracteres estranhos. */
export function defaultModuleName(projectPath: string): string {
  const base = path.basename(path.resolve(projectPath)).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return base || 'projeto';
}

function listJavaFiles(root: string): { files: string[]; truncated: boolean } {
  const files: string[] = [];
  let truncated = false;
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (truncated) return;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) walk(full);
      } else if (entry.name.endsWith('.java')) {
        if (files.length >= MAX_JAVA_FILES) truncated = true;
        else files.push(full);
      }
    }
  };
  walk(root);
  return { files, truncated };
}

const read = (file: string): string | null => {
  try {
    return fs.statSync(file).size > MAX_FILE_BYTES ? null : fs.readFileSync(file, 'utf-8');
  } catch {
    return null;
  }
};

/** Varre um projeto Spring e gera um rascunho de documento por endpoint; guarda as últimas varreduras para publicar por id. */
export class CodeDocsGenerator {
  private readonly scans = new Map<string, { root: string; docs: KbGeneratedDoc[] }>();

  scan(projectPath: string, module: string | undefined, promptHubRoot: string): KbCodeScan {
    if (!isSafeLocalPath(projectPath)) throw new Error('Caminho do projeto inválido ou remoto não permitido.');
    const root = path.resolve(projectPath);
    if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error('Pasta do projeto não encontrada.');
    const mod = (module ?? '').trim() || defaultModuleName(root);
    if (!MODULE_RE.test(mod)) throw new Error('Nome do módulo inválido: use letras, números, ponto, hífen ou sublinhado.');

    const sourceRoot = fs.existsSync(path.join(root, 'src', 'main', 'java')) ? path.join(root, 'src', 'main', 'java') : root;
    const { files, truncated } = listJavaFiles(sourceRoot);
    const byClass = new Map<string, string>();
    for (const f of files) byClass.set(path.basename(f, '.java'), f);

    const dtoCache = new Map<string, JavaDto | null>();
    const dtos = new Map<string, JavaDto>();
    const dtoOf = (name: string): void => {
      if (dtos.has(name) || dtoCache.has(name)) return;
      const file = byClass.get(name);
      const text = file ? read(file) : null;
      const dto = text ? parseJavaDto(text) : null;
      dtoCache.set(name, dto);
      if (dto) {
        dtos.set(name, dto);
        if (dto.parent) dtoOf(dto.parent);
      }
    };

    // Camada de serviço: lê as classes chamadas pelo controller (e as que elas chamam, até 2 níveis).
    const classCache = new Map<string, { methods: JavaMethodInfo[]; fields: Map<string, string> } | null>();
    const classInfo = (name: string) => {
      if (classCache.has(name)) return classCache.get(name) ?? null;
      const file = byClass.get(name);
      const text = file ? read(file) : null;
      const info = text ? { methods: parseJavaMethods(text), fields: parseJavaFieldTypes(text) } : null;
      classCache.set(name, info);
      return info;
    };
    const traceServices = (calls: string[], fields: Map<string, string>): JavaServiceRules[] => {
      const found: JavaServiceRules[] = [];
      const visited = new Set<string>();
      const visit = (call: string, owner: Map<string, string>, depth: number): void => {
        const [recv, method] = call.split('.');
        const type = owner.get(recv);
        if (!type || depth > 2) return;
        // Interface sem corpo: a implementação costuma ser `<Interface>Impl`.
        const candidates = [type, `${type}Impl`];
        for (const cls of candidates) {
          const key = `${cls}.${method}`;
          const info = classInfo(cls);
          const matches = info?.methods.filter((m) => m.name === method) ?? [];
          if (!info || matches.length === 0 || visited.has(key)) continue;
          visited.add(key);
          const rules = matches.flatMap((m) => m.rules);
          if (rules.length > 0) found.push({ via: key, rules });
          for (const m of matches) for (const next of m.calls) visit(next, info.fields, depth + 1);
          return;
        }
      };
      for (const call of calls) visit(call, fields, 1);
      return found;
    };

    const docs: KbGeneratedDoc[] = [];
    let controllers = 0;
    const seen = new Set<string>();
    for (const file of files) {
      const text = read(file);
      if (!text || !/@(RestController|Controller)\b/.test(text)) continue;
      const endpoints = parseJavaController(text);
      if (endpoints.length === 0) continue;
      controllers += 1;
      const controllerFields = parseJavaFieldTypes(text);
      const rel = path.relative(root, file).split(path.sep).join('/');
      for (const ep of endpoints) {
        ep.serviceRules = traceServices(ep.calls, controllerFields);
        for (const p of ep.params) if (p.kind === 'body') dtoOf(dtoTypeName(p.type));
        let name = endpointFileName(ep);
        for (let n = 2; seen.has(name); n += 1) name = endpointFileName(ep).replace(/\.md$/, `-${n}.md`);
        seen.add(name);
        const relPath = `${CODE_DOCS_DIR}/${mod}/${name}`;
        const content = renderEndpointDoc(ep, mod, { file: rel, dtos });
        docs.push({
          id: relPath,
          relPath,
          title: `${ep.method} ${ep.url}`,
          method: ep.method,
          url: ep.url,
          controller: `${ep.controller}.${ep.handler}`,
          sourceFile: rel,
          content,
          status: promptHubRoot ? this.statusOf(promptHubRoot, relPath, content) : 'unknown'
        });
      }
    }
    docs.sort((a, b) => a.url.localeCompare(b.url) || a.method.localeCompare(b.method));

    const scanId = randomUUID();
    this.scans.set(scanId, { root, docs });
    while (this.scans.size > KEEP_SCANS) this.scans.delete(this.scans.keys().next().value as string);
    return { scanId, kind: 'project', projectPath: root, module: mod, controllers, javaFiles: files.length, truncated, docs };
  }

  /**
   * Lê uma pasta de documentos Markdown já prontos (ex.: a saída das skills de mapeamento) e os prepara para a mesma
   * revisão e publicação do mapeamento: cada arquivo vai para `docs/Documentação do Código/<módulo>/<caminho relativo>`.
   */
  scanFolder(folderPath: string, module: string | undefined, promptHubRoot: string): KbCodeScan {
    if (!isSafeLocalPath(folderPath)) throw new Error('Caminho da pasta inválido ou remoto não permitido.');
    const root = path.resolve(folderPath);
    if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error('Pasta não encontrada.');
    // Na pasta do OpenWiki o módulo é o repositório (a pasta acima), senão todos os repositórios cairiam em "openwiki".
    const openWiki = isOpenWikiFolder(root);
    const mod = (module ?? '').trim() || defaultModuleName(openWiki ? path.dirname(root) : root);
    if (!MODULE_RE.test(mod)) throw new Error('Nome do módulo inválido: use letras, números, ponto, hífen ou sublinhado.');

    const found: string[] = [];
    let truncated = false;
    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (truncated) return;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(full);
        } else if (/\.(md|txt)$/i.test(entry.name)) {
          if (found.length >= MAX_FOLDER_DOCS) truncated = true;
          else found.push(full);
        }
      }
    };
    walk(root);

    const docs: KbGeneratedDoc[] = [];
    // Ordem natural (pagina-2 antes de pagina-10), como no explorador de arquivos; no OpenWiki as páginas de entrada vêm antes.
    const entryRank = (file: string): number => (openWiki ? openWikiEntryRank(path.relative(root, file).split(path.sep).join('/')) : 0);
    const ordered = found.sort((a, b) => entryRank(a) - entryRank(b) || a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' }));
    for (const file of ordered) {
      const content = read(file);
      if (!content || !content.trim()) continue;
      const rel = path.relative(root, file).split(path.sep).join('/');
      if (openWiki && isOpenWikiNonDoc(rel)) continue;
      const relPath = `${CODE_DOCS_DIR}/${mod}/${rel}`;
      const { data, body } = parseFrontmatter(content);
      const title = (typeof data.title === 'string' && data.title) || deriveTitle(body, path.basename(file));
      docs.push({
        id: relPath,
        relPath,
        title,
        method: '',
        url: '',
        controller: '',
        sourceFile: rel,
        content,
        status: promptHubRoot ? this.statusOf(promptHubRoot, relPath, content) : 'unknown'
      });
    }

    const scanId = randomUUID();
    this.scans.set(scanId, { root, docs });
    while (this.scans.size > KEEP_SCANS) this.scans.delete(this.scans.keys().next().value as string);
    return {
      scanId,
      kind: 'folder',
      projectPath: root,
      module: mod,
      controllers: 0,
      javaFiles: found.length,
      truncated,
      docs,
      ...(openWiki ? { source: 'openwiki' as const } : {})
    };
  }

  private statusOf(promptHubRoot: string, relPath: string, content: string): KbGeneratedDoc['status'] {
    const target = path.join(promptHubRoot, relPath);
    if (!fs.existsSync(target)) return 'new';
    return fs.readFileSync(target, 'utf-8').replace(/\r\n/g, '\n') === content ? 'same' : 'changed';
  }

  /** Grava os documentos escolhidos (por id da varredura) na pasta do prompt-hub, sem sair dela. */
  publish(scanId: string, ids: string[], promptHubRoot: string, overrides: Record<string, string> = {}): KbPublishCodeResult {
    const scan = this.scans.get(scanId);
    if (!scan) throw new Error('Varredura expirada. Mapeie o projeto de novo.');
    if (!promptHubRoot) throw new Error('Informe a pasta do prompt-hub nas configurações da Base de Conhecimento.');
    const chosen = scan.docs.filter((d) => ids.includes(d.id));
    const files: string[] = [];
    for (const doc of chosen) {
      // O texto editado na revisão substitui o rascunho; o caminho continua sendo o da varredura, nunca vindo do cliente.
      const edited = overrides[doc.id];
      if (edited !== undefined && (typeof edited !== 'string' || edited.length > MAX_EDITED_CHARS)) throw new Error('Texto editado inválido.');
      const target = path.join(promptHubRoot, doc.relPath);
      if (!isInsideDir(target, path.join(promptHubRoot, CODE_DOCS_DIR))) throw new Error('Caminho de destino inválido.');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, edited ?? doc.content, 'utf-8');
      files.push(doc.relPath);
    }
    return { written: files.length, root: promptHubRoot, files };
  }
}
