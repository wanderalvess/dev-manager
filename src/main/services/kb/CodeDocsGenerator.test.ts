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
