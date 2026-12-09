/**
 * Mapeamento estático de APIs Spring (Java): lê controllers e DTOs como texto e gera um documento por endpoint.
 * Sem compilar nem executar nada: é análise por padrões, então o resultado é um rascunho para revisão humana.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export interface JavaParam {
  /** `body`, `path`, `query`, `header` ou `other` (parâmetro sem anotação conhecida). */
  kind: 'body' | 'path' | 'query' | 'header' | 'other';
  name: string;
  type: string;
  required: boolean;
  valid: boolean;
}

export interface JavaRule {
  /** Condição do `if` imediatamente antes do `throw`, quando há. */
  condition?: string;
  exception: string;
  message?: string;
}

/** Regras achadas num método de outra classe (serviço) chamado pelo endpoint. */
export interface JavaServiceRules {
  /** `Classe.metodo` onde as exceções foram achadas. */
  via: string;
  rules: JavaRule[];
}

export interface JavaEndpoint {
  method: HttpMethod;
  url: string;
  controller: string;
  handler: string;
  returnType: string;
  params: JavaParam[];
  rules: JavaRule[];
  /** Chamadas `campo.metodo(` a serviços/repositórios/facades dentro do método. */
  calls: string[];
  /** Linha (1-based) da assinatura do método. */
  line: number;
  /** Regras lidas nos serviços chamados (preenchido pelo gerador, que enxerga o projeto todo). */
  serviceRules?: JavaServiceRules[];
}

export interface JavaDtoField {
  name: string;
  type: string;
  validations: string[];
}

export interface JavaDto {
  name: string;
  fields: JavaDtoField[];
  /** Superclasse (`extends`), cujos campos também valem para o corpo. */
  parent?: string;
}

/** Troca comentários por espaços (mantendo quebras de linha) sem mexer em strings. */
export function stripJavaComments(src: string): string {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') {
        out += ' ';
        i += 1;
      }
    } else if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? src.length : end + 2;
      out += src.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

/** Índice do fecho que casa com o de abertura em `open` (ou -1). Ignora strings. */
function matching(src: string, open: number, a: string, b: string): number {
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    const c = src[i];
    if (c === '"' || c === "'") {
      i += 1;
      while (i < src.length && src[i] !== c && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
    } else if (c === a) depth += 1;
    else if (c === b) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Divide por vírgulas fora de `<>`, `()` e `{}`. */
function splitTop(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of text) {
    if ('<({['.includes(c)) depth += 1;
    else if ('>)}]'.includes(c)) depth -= 1;
    if (c === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

const firstString = (args: string): string | undefined => /"((?:[^"\\]|\\.)*)"/.exec(args)?.[1];

/** Caminho de um `@XxxMapping(...)`: valor posicional, `value=` ou `path=`; sem argumento, vazio. */
function mappingPath(args: string | undefined): string {
  if (!args) return '';
  const named = /\b(?:value|path)\s*=\s*(?:\{\s*)?"((?:[^"\\]|\\.)*)"/.exec(args);
  return named?.[1] ?? (/^\s*(?:\{\s*)?"/.test(args) ? (firstString(args) ?? '') : '');
}

function joinUrl(base: string, path: string): string {
  const joined = `/${base}/${path}`.replace(/\/{2,}/g, '/');
  return joined.length > 1 ? joined.replace(/\/$/, '') : joined;
}

const VERB_ANNOTATION: Record<string, HttpMethod> = {
  GetMapping: 'GET',
  PostMapping: 'POST',
  PutMapping: 'PUT',
  DeleteMapping: 'DELETE',
  PatchMapping: 'PATCH'
};

interface Annotation {
  name: string;
  args?: string;
  end: number;
}

/** Lê uma anotação que começa em `pos` (onde há `@`); `end` é o índice logo depois dela. */
function readAnnotation(src: string, pos: number): Annotation | null {
  const m = /^@([A-Za-z_][\w.]*)/.exec(src.slice(pos, pos + 120));
  if (!m) return null;
  let end = pos + m[0].length;
  let args: string | undefined;
  let k = end;
  while (/\s/.test(src[k] ?? '')) k += 1;
  if (src[k] === '(') {
    const close = matching(src, k, '(', ')');
    if (close === -1) return null;
    args = src.slice(k + 1, close);
    end = close + 1;
  }
  return { name: m[1].split('.').pop() ?? m[1], args, end };
}

function parseParam(raw: string): JavaParam | null {
  let rest = raw.trim();
  const annotations: Annotation[] = [];
  while (rest.startsWith('@')) {
    const a = readAnnotation(rest, 0);
    if (!a) return null;
    annotations.push(a);
    rest = rest.slice(a.end).trim();
  }
  rest = rest.replace(/^final\s+/, '');
  const m = /^([\s\S]+?)\s+(\w+)$/.exec(rest);
  if (!m) return null;
  const by = (n: string) => annotations.find((a) => a.name === n);
  const valid = !!by('Valid') || !!by('Validated');
  const body = by('RequestBody');
  const path = by('PathVariable');
  const query = by('RequestParam');
  const header = by('RequestHeader');
  const named = (a?: Annotation) => (a?.args ? (/\b(?:value|name)\s*=\s*"([^"]*)"/.exec(a.args)?.[1] ?? firstString(a.args)) : undefined);
  const optional = (a?: Annotation) => !!a?.args && (/required\s*=\s*false/.test(a.args) || /defaultValue/.test(a.args));
  if (body) return { kind: 'body', name: m[2], type: m[1].trim(), required: !optional(body), valid };
  if (path) return { kind: 'path', name: named(path) ?? m[2], type: m[1].trim(), required: true, valid };
  if (query) return { kind: 'query', name: named(query) ?? m[2], type: m[1].trim(), required: !optional(query), valid };
  if (header) return { kind: 'header', name: named(header) ?? m[2], type: m[1].trim(), required: !optional(header), valid };
  return { kind: 'other', name: m[2], type: m[1].trim(), required: false, valid };
}

function parseRules(body: string): JavaRule[] {
  const rules: JavaRule[] = [];
  const re = /throw\s+new\s+([\w.]+)\s*\(([^;]*?)\)\s*;/g;
  for (let m = re.exec(body); m; m = re.exec(body)) {
    const before = body.slice(0, m.index);
    const cond = /if\s*\(([^{};]*)\)\s*\{?\s*$/.exec(before);
    rules.push({
      exception: m[1].split('.').pop() ?? m[1],
      message: firstString(m[2]),
      condition: cond?.[1].replace(/\s+/g, ' ').trim()
    });
  }
  return rules;
}

const NOT_A_DEPENDENCY = /^(String|Long|Integer|Double|Float|Boolean|BigDecimal|BigInteger|Date|LocalDate|LocalDateTime|List|Set|Map|Collection|Optional|Object|Logger|StringBuilder)$|(Dto|DTO|Request|Response|Form|Exception)$/;

/** Chamadas `campo.metodo(`: por nome típico de dependência ou por o campo ser de um tipo da própria classe (injeção). */
function parseCalls(body: string, fields?: Map<string, string>): string[] {
  const calls = new Set<string>();
  for (const m of body.matchAll(/\b(\w+)\.(\w+)\s*\(/g)) {
    const type = fields?.get(m[1]);
    const byType = !!type && /^[A-Z]/.test(type) && !NOT_A_DEPENDENCY.test(type);
    if (byType || /(Service|Facade|Repository|Repo|Dao|Client|Business|Manager)$/i.test(m[1])) calls.add(`${m[1]}.${m[2]}`);
  }
  return [...calls];
}

/** Endpoints de um arquivo Java que declara um `@RestController`/`@Controller`; vazio se não for controller. */
export function parseJavaController(source: string): JavaEndpoint[] {
  const src = stripJavaComments(source);
  const cls = /@(?:RestController|Controller)\b[\s\S]*?\bclass\s+(\w+)/.exec(src);
  if (!cls) return [];
  const header = src.slice(cls.index, cls.index + cls[0].length);
  const baseAnn = /@RequestMapping\s*\(([^)]*)\)/.exec(header);
  const base = mappingPath(baseAnn?.[1]);
  const classBodyStart = src.indexOf('{', cls.index + cls[0].length);
  if (classBodyStart === -1) return [];
  const fieldTypes = parseJavaFieldTypes(source);

  const endpoints: JavaEndpoint[] = [];
  const re = /@(GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|RequestMapping)\b/g;
  re.lastIndex = classBodyStart;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const ann = readAnnotation(src, m.index);
    if (!ann) continue;
    let method = VERB_ANNOTATION[ann.name];
    if (!method) {
      const verb = /RequestMethod\.(GET|POST|PUT|DELETE|PATCH)/.exec(ann.args ?? '')?.[1] as HttpMethod | undefined;
      if (!verb) continue;
      method = verb;
    }
    // Pula as anotações seguintes (@ResponseStatus, @Operation...) até a assinatura do método.
    let pos = ann.end;
    for (;;) {
      while (/\s/.test(src[pos] ?? '')) pos += 1;
      if (src[pos] !== '@') break;
      const next = readAnnotation(src, pos);
      if (!next) break;
      pos = next.end;
    }
    const open = src.indexOf('(', pos);
    const sig = open === -1 ? null : /^((?:public|protected|private|static|final|\s)*)([\s\S]+?)\s+(\w+)\s*$/.exec(src.slice(pos, open));
    if (!sig || open === -1) continue;
    const close = matching(src, open, '(', ')');
    if (close === -1) continue;
    const braceAt = src.indexOf('{', close);
    const bodyEnd = braceAt === -1 ? -1 : matching(src, braceAt, '{', '}');
    const body = braceAt !== -1 && bodyEnd !== -1 ? src.slice(braceAt + 1, bodyEnd) : '';
    const params = splitTop(src.slice(open + 1, close)).map(parseParam).filter((p): p is JavaParam => p !== null);
    endpoints.push({
      method,
      url: joinUrl(base, mappingPath(ann.args)),
      controller: cls[1],
      handler: sig[3],
      returnType: sig[2].replace(/\s+/g, ' ').trim(),
      params,
      rules: parseRules(body),
      calls: parseCalls(body, fieldTypes),
      line: src.slice(0, pos + (sig[1]?.length ?? 0)).split('\n').length
    });
    re.lastIndex = Math.max(re.lastIndex, bodyEnd === -1 ? close : bodyEnd);
  }
  return endpoints;
}

const VALIDATION_ANNOTATIONS = new Set([
  'NotNull', 'NotBlank', 'NotEmpty', 'Size', 'Min', 'Max', 'Pattern', 'Email', 'Positive', 'PositiveOrZero', 'Negative',
  'NegativeOrZero', 'DecimalMin', 'DecimalMax', 'Digits', 'Past', 'PastOrPresent', 'Future', 'FutureOrPresent', 'Valid'
]);

function describeValidation(a: Annotation): string {
  const args = a.args?.replace(/\s+/g, ' ').trim();
  return args ? `@${a.name}(${args})` : `@${a.name}`;
}

function readAnnotations(text: string): string[] {
  const out: string[] = [];
  let pos = 0;
  while (pos < text.length) {
    const at = text.indexOf('@', pos);
    if (at === -1) break;
    const a = readAnnotation(text, at);
    if (!a) break;
    if (VALIDATION_ANNOTATIONS.has(a.name)) out.push(describeValidation(a));
    pos = a.end;
  }
  return out;
}

/** Campos de uma classe/record Java com as anotações de Bean Validation de cada um. */
export function parseJavaDto(source: string): JavaDto | null {
  const src = stripJavaComments(source);
  const rec = /\brecord\s+(\w+)\s*(?:<[^>]*>)?\s*\(/.exec(src);
  if (rec) {
    const open = src.indexOf('(', rec.index);
    const close = matching(src, open, '(', ')');
    if (close === -1) return null;
    const fields: JavaDtoField[] = [];
    for (const part of splitTop(src.slice(open + 1, close))) {
      const p = part.trim();
      let k = 0;
      while (p[k] === '@') {
        const a = readAnnotation(p, k);
        if (!a) break;
        k = a.end;
        while (/\s/.test(p[k] ?? '')) k += 1;
      }
      const m = /^([\s\S]+?)\s+(\w+)$/.exec(p.slice(k));
      if (m) fields.push({ name: m[2], type: m[1].trim(), validations: readAnnotations(p.slice(0, k)) });
    }
    return { name: rec[1], fields };
  }
  const cls = /\bclass\s+(\w+)[^{]*\{/.exec(src);
  if (!cls) return null;
  const start = cls.index + cls[0].length - 1;
  const end = matching(src, start, '{', '}');
  const inner = src.slice(start + 1, end === -1 ? src.length : end);
  // Só o nível da própria classe: corpos de métodos e classes internas ficam de fora.
  let flat = '';
  let depth = 0;
  for (const c of inner) {
    if (c === '{') depth += 1;
    if (depth === 0) flat += c;
    if (c === '}') depth -= 1;
  }
  const fields: JavaDtoField[] = [];
  const fieldRe = /((?:@[\w.]+(?:\s*\([^)]*\))?\s*)*)(?:private|protected|public)\s+(?:final\s+)?([\w<>[\],.? ]+?)\s+(\w+)\s*(?:=[^;]*)?;/g;
  for (let m = fieldRe.exec(flat); m; m = fieldRe.exec(flat)) {
    if (/\bstatic\b/.test(m[0])) continue;
    fields.push({ name: m[3], type: m[2].trim(), validations: readAnnotations(m[1]) });
  }
  const parent = /\bextends\s+([\w.]+)/.exec(cls[0])?.[1]?.split('.').pop();
  return { name: cls[1], fields, ...(parent ? { parent } : {}) };
}

export interface JavaMethodInfo {
  name: string;
  rules: JavaRule[];
  calls: string[];
}

const METHOD_SIG = /(?:public|protected|private)\s+(?:static\s+|final\s+|synchronized\s+|default\s+)*(?:<[^>]+>\s+)?[\w<>[\],.? ]+?\s+(\w+)\s*\(/g;

/** Métodos de uma classe com as exceções lançadas e as chamadas a outros serviços (usado para ler a camada de serviço). */
export function parseJavaMethods(source: string): JavaMethodInfo[] {
  const src = stripJavaComments(source);
  const fieldTypes = parseJavaFieldTypes(source);
  const out: JavaMethodInfo[] = [];
  METHOD_SIG.lastIndex = 0;
  for (let m = METHOD_SIG.exec(src); m; m = METHOD_SIG.exec(src)) {
    const open = m.index + m[0].length - 1;
    const close = matching(src, open, '(', ')');
    if (close === -1) continue;
    let k = close + 1;
    while (/\s/.test(src[k] ?? '')) k += 1;
    if (src.slice(k, k + 6) === 'throws') {
      while (k < src.length && src[k] !== '{' && src[k] !== ';') k += 1;
    }
    if (src[k] !== '{') continue;
    const end = matching(src, k, '{', '}');
    if (end === -1) continue;
    const body = src.slice(k + 1, end);
    out.push({ name: m[1], rules: parseRules(body), calls: parseCalls(body, fieldTypes) });
    METHOD_SIG.lastIndex = end;
  }
  return out;
}

/** Tipo de cada campo/dependência de uma classe: `private final PrecoService precoService;` → precoService → PrecoService. */
export function parseJavaFieldTypes(source: string): Map<string, string> {
  const src = stripJavaComments(source);
  const types = new Map<string, string>();
  for (const m of src.matchAll(/(?:private|protected|public)\s+(?:final\s+)?([\w.]+)(?:<[^;(){}]*>)?\s+(\w+)\s*(?:=[^;]*)?;/g)) {
    types.set(m[2], m[1].split('.').pop() ?? m[1]);
  }
  return types;
}

/** Nome-base do tipo para achar o DTO: `List<FooDto>` → `FooDto`, `ResponseEntity<Foo>` não conta. */
export function dtoTypeName(type: string): string {
  const inner = /^(?:List|Set|Collection|Optional)<\s*([\w.]+)\s*>$/.exec(type.trim());
  return (inner?.[1] ?? type).split('.').pop() ?? type;
}

/** Campos do DTO incluindo os herdados (a superclasse vem antes; até 4 níveis, sem repetir classe). */
export function dtoFields(dto: JavaDto, dtos: Map<string, JavaDto>): JavaDtoField[] {
  const chain: JavaDto[] = [];
  const seen = new Set<string>();
  for (let cur: JavaDto | undefined = dto; cur && !seen.has(cur.name) && chain.length < 4; cur = cur.parent ? dtos.get(cur.parent) : undefined) {
    seen.add(cur.name);
    chain.unshift(cur);
  }
  return chain.flatMap((d) => d.fields);
}

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const KIND_LABEL: Record<JavaParam['kind'], string> = { body: 'corpo', path: 'caminho', query: 'query', header: 'header', other: 'outro' };

export interface RenderContext {
  /** Caminho do arquivo do controller dentro do projeto (separador `/`). */
  file: string;
  dtos: Map<string, JavaDto>;
}

/** Documento Markdown de um endpoint, no formato que a Base de Conhecimento importa (`mapeamento-api-*.md`). */
export function renderEndpointDoc(ep: JavaEndpoint, module: string, ctx: RenderContext): string {
  const title = `Mapeamento da API: ${ep.method} ${ep.url}`;
  const out: string[] = [
    '---',
    `title: "${title.replace(/"/g, '\\"')}"`,
    'source: code',
    `module: ${module}`,
    '---',
    '',
    '# 1. Definição do Endpoint',
    '',
    '| Campo | Valor |',
    '| --- | --- |',
    `| Método HTTP | ${ep.method} |`,
    `| URL | ${cell(ep.url)} |`,
    `| Controller | ${ep.controller}.${ep.handler} |`,
    `| Retorno | ${cell(ep.returnType)} |`,
    `| Arquivo | ${cell(ctx.file)}:${ep.line} |`,
    '',
    '# 2. Parâmetros',
    ''
  ];
  if (ep.params.length === 0) out.push('Nenhum parâmetro.', '');
  else {
    out.push('| Origem | Nome | Tipo | Obrigatório | Valida (@Valid) |', '| --- | --- | --- | --- | --- |');
    for (const p of ep.params) out.push(`| ${KIND_LABEL[p.kind]} | ${cell(p.name)} | ${cell(p.type)} | ${p.required ? 'sim' : 'não'} | ${p.valid ? 'sim' : 'não'} |`);
    out.push('');
  }
  for (const p of ep.params.filter((x) => x.kind === 'body')) {
    const dto = ctx.dtos.get(dtoTypeName(p.type));
    out.push(`## Corpo: ${dtoTypeName(p.type)}`, '');
    const fields = dto ? dtoFields(dto, ctx.dtos) : [];
    if (!dto || fields.length === 0) out.push('Classe do corpo não encontrada no projeto.', '');
    else {
      out.push('| Campo | Tipo | Validações |', '| --- | --- | --- |');
      for (const f of fields) out.push(`| ${cell(f.name)} | ${cell(f.type)} | ${cell(f.validations.join(' ')) || '—'} |`);
      out.push('');
    }
  }
  out.push('# 3. Regras detectadas no controller', '');
  if (ep.rules.length === 0) out.push('Nenhuma exceção lançada diretamente no método. As regras podem estar no serviço chamado.', '');
  else {
    for (const r of ep.rules) {
      const when = r.condition ? `Se \`${r.condition}\`: ` : '';
      out.push(`- ${when}lança \`${r.exception}\`${r.message ? ` ("${r.message}")` : ''}.`);
    }
    out.push('');
  }
  out.push('# 4. Regras nas camadas de serviço', '');
  const deeper = ep.serviceRules ?? [];
  if (deeper.length === 0) out.push('Nenhuma exceção encontrada nos serviços chamados (ou os serviços não foram achados no projeto).', '');
  else {
    for (const s of deeper) {
      out.push(`**${s.via}**`, '');
      for (const r of s.rules) {
        const when = r.condition ? `Se \`${r.condition}\`: ` : '';
        out.push(`- ${when}lança \`${r.exception}\`${r.message ? ` ("${r.message}")` : ''}.`);
      }
      out.push('');
    }
  }
  out.push('# 5. Chamadas a serviços', '');
  if (ep.calls.length === 0) out.push('Nenhuma chamada a serviço/repositório reconhecida.', '');
  else out.push(...ep.calls.map((c) => `- \`${c}()\``), '');
  out.push('> Gerado por análise estática do código: confira antes de publicar. Só as exceções lançadas diretamente são lidas; regras em bibliotecas, queries ou triggers não aparecem.', '');
  return out.join('\n');
}

/** Nome do arquivo de um endpoint: `mapeamento-api-put-preco-fixo-salvar.md`. */
export function endpointFileName(ep: Pick<JavaEndpoint, 'method' | 'url'>): string {
  const slug = ep.url
    .replace(/[{}]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `mapeamento-api-${ep.method.toLowerCase()}${slug ? `-${slug}` : ''}.md`;
}
