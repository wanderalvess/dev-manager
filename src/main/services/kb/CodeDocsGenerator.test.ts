import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CODE_DOCS_DIR, CodeDocsGenerator, defaultModuleName } from './CodeDocsGenerator';

let tmp: string;
let project: string;
let hub: string;

const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf-8');
};

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codedocs-'));
  project = path.join(tmp, 'Api Preco');
  hub = path.join(tmp, 'prompt-hub');
  const pkg = path.join(project, 'src', 'main', 'java', 'br', 'app');
  write(
    path.join(pkg, 'PrecoController.java'),
    `@RestController @RequestMapping("/preco")
public class PrecoController {
  private final PrecoService svc;
  @PostMapping("/salvar") public void salvar(@Valid @RequestBody PrecoDto dto) { svc.salvar(dto); }
  @GetMapping("/{id}") public PrecoDto buscar(@PathVariable Long id) { throw new NaoEncontrado("x"); }
}`
  );
  write(path.join(pkg, 'PrecoDto.java'), 'public class PrecoDto extends BaseDto { @NotNull private Long codcli; }');
  write(path.join(pkg, 'BaseDto.java'), 'public class BaseDto { @NotBlank private String usuario; }');
  write(
    path.join(pkg, 'PrecoService.java'),
    'public interface PrecoService { void salvar(PrecoDto dto); }'
  );
  write(
    path.join(pkg, 'PrecoServiceImpl.java'),
    `public class PrecoServiceImpl implements PrecoService {
  private final ValidadorPreco validador;
  public void salvar(PrecoDto dto) {
    if (dto.getCodcli() == null) { throw new RegraException("Cliente obrigatório"); }
    validador.validar(dto);
  }
}`
  );
  write(
    path.join(pkg, 'ValidadorPreco.java'),
    'public class ValidadorPreco { public void validar(PrecoDto d) { if (d.bloqueado()) throw new RegraException("Cliente bloqueado"); } }'
  );
  write(path.join(project, 'src', 'test', 'java', 'FakeController.java'), '@RestController class Fake { @GetMapping("/t") void t() {} }');
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('defaultModuleName', () => {
  it('usa o nome da pasta, em minúsculas e sem espaços', () => {
    expect(defaultModuleName('/x/Api Preco')).toBe('api-preco');
  });
});

describe('CodeDocsGenerator', () => {
  it('gera um rascunho por endpoint, com DTO e no caminho que a base reconhece; ignora src/test', () => {
    const scan = new CodeDocsGenerator().scan(project, undefined, hub);
    expect(scan).toMatchObject({ module: 'api-preco', controllers: 1 });
    expect(scan.docs.map((d) => d.relPath)).toEqual([
      `${CODE_DOCS_DIR}/api-preco/mapeamento-api-get-preco-id.md`,
      `${CODE_DOCS_DIR}/api-preco/mapeamento-api-post-preco-salvar.md`
    ]);
    expect(scan.docs[1].content).toContain('| codcli | Long | @NotNull |');
    expect(scan.docs[1].content).toContain('| usuario | String | @NotBlank |');
    expect(scan.docs[1].content).toContain('**PrecoServiceImpl.salvar**');
    expect(scan.docs[1].content).toContain('lança `RegraException` ("Cliente obrigatório")');
    expect(scan.docs[1].content).toContain('**ValidadorPreco.validar**');
    expect(scan.docs.every((d) => d.status === 'new')).toBe(true);
  });

  it('publica só os escolhidos, depois marca como iguais e detecta alteração', () => {
    const gen = new CodeDocsGenerator();
    const scan = gen.scan(project, 'meu-modulo', hub);
    const res = gen.publish(scan.scanId, [scan.docs[0].id], hub);
    expect(res.files).toEqual([scan.docs[0].relPath]);
    expect(fs.existsSync(path.join(hub, scan.docs[1].relPath))).toBe(false);

    const again = gen.scan(project, 'meu-modulo', hub);
    expect(again.docs.map((d) => d.status)).toEqual(['same', 'new']);
    fs.appendFileSync(path.join(hub, scan.docs[0].relPath), '\nedição manual');
    expect(gen.scan(project, 'meu-modulo', hub).docs[0].status).toBe('changed');
  });

  it('publica o texto editado no lugar do rascunho e recusa texto gigante', () => {
    const gen = new CodeDocsGenerator();
    const scan = gen.scan(project, 'm', hub);
    const id = scan.docs[0].id;
    gen.publish(scan.scanId, [id], hub, { [id]: '# editado à mão' });
    expect(fs.readFileSync(path.join(hub, scan.docs[0].relPath), 'utf-8')).toBe('# editado à mão');
    expect(() => gen.publish(scan.scanId, [id], hub, { [id]: 'x'.repeat(200_001) })).toThrow(/inválido/);
  });

  it('importa uma pasta de Markdown pronto: título do frontmatter ou do conteúdo, subpastas preservadas, ignora ocultas', () => {
    const skillOut = path.join(tmp, 'saida-skill');
    write(path.join(skillOut, 'a.md'), '---\ntitle: "Doc A"\n---\n# 1. Definição do Endpoint\n');
    write(path.join(skillOut, 'sub', 'b.md'), '# Rotina B\ntexto');
    write(path.join(skillOut, '.git', 'x.md'), 'ignorado');
    write(path.join(skillOut, 'vazio.md'), '   ');
    write(path.join(skillOut, 'imagem.png'), 'x');
    const gen = new CodeDocsGenerator();
    const scan = gen.scanFolder(skillOut, 'meu-mod', hub);
    expect(scan.kind).toBe('folder');
    expect(scan.docs.map((d) => [d.relPath, d.title])).toEqual([
      [`${CODE_DOCS_DIR}/meu-mod/a.md`, 'Doc A'],
      [`${CODE_DOCS_DIR}/meu-mod/sub/b.md`, 'Rotina B']
    ]);
    const res = gen.publish(scan.scanId, scan.docs.map((d) => d.id), hub);
    expect(res.written).toBe(2);
    expect(fs.readFileSync(path.join(hub, `${CODE_DOCS_DIR}/meu-mod/sub/b.md`), 'utf-8')).toBe('# Rotina B\ntexto');
    expect(gen.scanFolder(skillOut, 'meu-mod', hub).docs.every((d) => d.status === 'same')).toBe(true);
  });

  it('lê a pasta openwiki/ da esteira: módulo é o repositório, sem log.md, INSTRUCTIONS.md e metadados', () => {
    const wiki = path.join(tmp, 'Api-Preco', 'openwiki');
    write(path.join(wiki, 'index.md'), '---\nokf_version: "0.3"\n---\n# Api Preço\n');
    write(path.join(wiki, 'quickstart.md'), '# Comece aqui\n');
    write(path.join(wiki, 'dominio', 'preco.md'), '---\ntitle: Regras de preço\n---\ntexto');
    write(path.join(wiki, 'log.md'), '# Log\n- run 1');
    write(path.join(wiki, 'INSTRUCTIONS.md'), '# Instruções do time');
    write(path.join(wiki, '.claims', 'c.md'), 'claim');
    write(path.join(wiki, 'dominio', 'log.md'), '# Log do domínio\n');
    const scan = new CodeDocsGenerator().scanFolder(wiki, undefined, hub);
    expect(scan.source).toBe('openwiki');
    expect(scan.module).toBe('api-preco');
    expect(scan.docs.map((d) => d.sourceFile)).toEqual(['index.md', 'quickstart.md', 'dominio/log.md', 'dominio/preco.md']);
    expect(scan.docs.find((d) => d.sourceFile === 'dominio/preco.md')?.relPath).toBe(`${CODE_DOCS_DIR}/api-preco/dominio/preco.md`);
  });

  it('ordena os documentos da pasta em ordem natural (2 antes de 10)', () => {
    const dir = path.join(tmp, 'docs-numerados');
    for (const n of [10, 2, 1]) write(path.join(dir, `pagina-${n}.md`), `# Página ${n}`);
    expect(new CodeDocsGenerator().scanFolder(dir, 'mod', hub).docs.map((d) => d.sourceFile)).toEqual(['pagina-1.md', 'pagina-2.md', 'pagina-10.md']);
  });

  it('pasta chamada openwiki sem index.md é tratada como pasta comum', () => {
    const dir = path.join(tmp, 'repo', 'openwiki');
    write(path.join(dir, 'log.md'), '# Log');
    const scan = new CodeDocsGenerator().scanFolder(dir, undefined, hub);
    expect(scan.source).toBeUndefined();
    expect(scan.module).toBe('openwiki');
    expect(scan.docs).toHaveLength(1);
  });

  it('recusa pasta inexistente e módulo inválido na importação de pasta', () => {
    const gen = new CodeDocsGenerator();
    expect(() => gen.scanFolder(path.join(tmp, 'nada'), undefined, hub)).toThrow(/não encontrada/);
    expect(() => gen.scanFolder(tmp, '../x', hub)).toThrow(/módulo inválido/);
  });

  it('recusa módulo inválido, pasta inexistente, varredura desconhecida e prompt-hub vazio', () => {
    const gen = new CodeDocsGenerator();
    expect(() => gen.scan(project, '../fuga', hub)).toThrow(/módulo inválido/);
    expect(() => gen.scan(path.join(tmp, 'nao-existe'), undefined, hub)).toThrow(/não encontrada/);
    expect(() => gen.publish('nada', [], hub)).toThrow(/expirada/);
    const scan = gen.scan(project, undefined, '');
    expect(scan.docs[0].status).toBe('unknown');
    expect(() => gen.publish(scan.scanId, [], '')).toThrow(/prompt-hub/);
  });
});
