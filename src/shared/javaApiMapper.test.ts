import { describe, expect, it } from 'vitest';
import { dtoFields, dtoTypeName, parseJavaFieldTypes, parseJavaMethods, endpointFileName, parseJavaController, parseJavaDto, renderEndpointDoc, stripJavaComments } from './javaApiMapper';

const CONTROLLER = `
package br.com.app.preco;

import org.springframework.web.bind.annotation.*;

/** Controller de preço fixo. // não é comentário de linha aqui */
@RestController
@RequestMapping("/preco/fixo")
public class PrecoFixoController {

  private final PrecoFixoService precoFixoService;

  // GET /preco/fixo/{id}
  @GetMapping("/{id}")
  public ResponseEntity<PrecoFixoDto> buscar(@PathVariable("id") Long id,
                                             @RequestParam(required = false) String filtro) {
    return ResponseEntity.ok(precoFixoService.buscar(id));
  }

  @PutMapping(value = "/salvar", consumes = "application/json")
  @ResponseStatus(HttpStatus.OK)
  public ResponseEntity<Void> salvar(@Valid @RequestBody PrecoFixoDto dto) {
    if (dto.getPreco() == null || dto.getPreco().signum() <= 0) {
      throw new RegraException("Preço deve ser maior que zero");
    }
    precoFixoService.salvar(dto);
    return ResponseEntity.ok().build();
  }

  @RequestMapping(value = "/legado", method = RequestMethod.DELETE)
  public void remover() {}
}
`;

const DTO = `
public class PrecoFixoDto {
  @NotNull
  private Long codcli;
  @NotNull @Positive
  private BigDecimal preco;
  @Size(min = 1, max = 30)
  private String observacao;
  private static final long serialVersionUID = 1L;
  public BigDecimal getPreco() { int x; return preco; }
}
`;

describe('stripJavaComments', () => {
  it('troca comentários por espaços mantendo linhas e strings', () => {
    const out = stripJavaComments('a // x\n"http://y" /* b\nc */ d');
    expect(out.split('\n')).toHaveLength(3);
    expect(out).toContain('"http://y"');
    expect(out).not.toContain('x\n');
  });
});

describe('parseJavaController', () => {
  const eps = parseJavaController(CONTROLLER);

  it('acha os três endpoints com verbo e URL (base + caminho)', () => {
    expect(eps.map((e) => `${e.method} ${e.url}`)).toEqual(['GET /preco/fixo/{id}', 'PUT /preco/fixo/salvar', 'DELETE /preco/fixo/legado']);
  });

  it('lê parâmetros com origem, nome e obrigatoriedade', () => {
    expect(eps[0].params).toEqual([
      { kind: 'path', name: 'id', type: 'Long', required: true, valid: false },
      { kind: 'query', name: 'filtro', type: 'String', required: false, valid: false }
    ]);
    expect(eps[1].params[0]).toMatchObject({ kind: 'body', type: 'PrecoFixoDto', valid: true });
  });

  it('pega a exceção com a condição do if e as chamadas a serviço', () => {
    expect(eps[1].rules).toEqual([
      { exception: 'RegraException', message: 'Preço deve ser maior que zero', condition: 'dto.getPreco() == null || dto.getPreco().signum() <= 0' }
    ]);
    expect(eps[1].calls).toEqual(['precoFixoService.salvar']);
    expect(eps[1].returnType).toBe('ResponseEntity<Void>');
  });

  it('arquivo que não é controller devolve vazio', () => {
    expect(parseJavaController('public class Servico { }')).toEqual([]);
  });
});

describe('parseJavaDto', () => {
  it('lê campos e validações, ignorando static e métodos', () => {
    expect(parseJavaDto(DTO)).toEqual({
      name: 'PrecoFixoDto',
      fields: [
        { name: 'codcli', type: 'Long', validations: ['@NotNull'] },
        { name: 'preco', type: 'BigDecimal', validations: ['@NotNull', '@Positive'] },
        { name: 'observacao', type: 'String', validations: ['@Size(min = 1, max = 30)'] }
      ]
    });
  });

  it('lê records', () => {
    expect(parseJavaDto('public record Item(@NotBlank String nome, int qtd) {}')).toEqual({
      name: 'Item',
      fields: [
        { name: 'nome', type: 'String', validations: ['@NotBlank'] },
        { name: 'qtd', type: 'int', validations: [] }
      ]
    });
  });
});

describe('render e nomes', () => {
  it('dtoTypeName desembrulha List/Optional', () => {
    expect(dtoTypeName('List<ItemDto>')).toBe('ItemDto');
    expect(dtoTypeName('br.com.ItemDto')).toBe('ItemDto');
  });

  it('endpointFileName', () => {
    expect(endpointFileName({ method: 'PUT', url: '/preco/fixo/{id}/salvar' })).toBe('mapeamento-api-put-preco-fixo-id-salvar.md');
  });

  it('o documento tem frontmatter, tabela de definição lida pelo importador e as validações do corpo', () => {
    const eps = parseJavaController(CONTROLLER);
    const dto = parseJavaDto(DTO)!;
    const md = renderEndpointDoc(eps[1], 'winthor-preco', { file: 'src/main/java/PrecoFixoController.java', dtos: new Map([[dto.name, dto]]) });
    expect(md).toContain('title: "Mapeamento da API: PUT /preco/fixo/salvar"');
    expect(md).toContain('| Método HTTP | PUT |');
    expect(md).toContain('| preco | BigDecimal | @NotNull @Positive |');
    expect(md).toContain('lança `RegraException` ("Preço deve ser maior que zero")');
  });
});

describe('camada de serviço e herança', () => {
  it('parseJavaMethods lê exceções e chamadas de cada método, inclusive com throws', () => {
    const methods = parseJavaMethods(`
      public class S {
        private final Repo repo;
        public void a(int x) throws Exception {
          if (x < 0) { throw new RegraException("negativo"); }
          repo.gravar(x);
        }
        private int b() { return 1; }
      }`);
    expect(methods.map((m) => m.name)).toEqual(['a', 'b']);
    expect(methods[0].rules).toEqual([{ exception: 'RegraException', message: 'negativo', condition: 'x < 0' }]);
    expect(methods[0].calls).toEqual(['repo.gravar']);
  });

  it('parseJavaFieldTypes mapeia dependência → tipo, ignorando genéricos', () => {
    const types = parseJavaFieldTypes('class C { private final PrecoService svc; private List<Item> itens = new ArrayList<>(); }');
    expect(types.get('svc')).toBe('PrecoService');
    expect(types.get('itens')).toBe('List');
  });

  it('dtoFields junta os campos herdados antes dos próprios e não entra em ciclo', () => {
    const base = { name: 'Base', fields: [{ name: 'id', type: 'Long', validations: [] }] };
    const dto = { name: 'Filho', fields: [{ name: 'nome', type: 'String', validations: [] }], parent: 'Base' };
    const dtos = new Map([['Base', { ...base, parent: 'Filho' }], ['Filho', dto]]);
    expect(dtoFields(dto, dtos).map((f) => f.name)).toEqual(['id', 'nome']);
    expect(parseJavaDto('class A extends B { private int x; }')?.parent).toBe('B');
  });
});
