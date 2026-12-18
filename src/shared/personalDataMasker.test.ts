import { describe, expect, it } from 'vitest';
import {
  isPersonalKey,
  isPiiMaskingOn,
  isValidCnpj,
  isValidCpf,
  maskPersonalData,
  maskPersonalText,
  maskTracerResult,
  MASK_FIELD
} from './personalDataMasker';

describe('validação de CPF e CNPJ', () => {
  it('aceita documentos com dígito verificador correto', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
  });

  it('recusa dígito errado e sequência repetida', () => {
    expect(isValidCpf('529.982.247-26')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false);
  });
});

describe('maskPersonalText', () => {
  it('mascara CPF formatado e solto, mas só quando o dígito confere', () => {
    expect(maskPersonalText('cliente 529.982.247-25 e 52998224725')).toBe('cliente [CPF] e [CPF]');
    expect(maskPersonalText('pedido 52998224726')).toBe('pedido 52998224726');
  });

  it('mascara CNPJ e não confunde com CPF', () => {
    expect(maskPersonalText('CNPJ 11.222.333/0001-81')).toBe('CNPJ [CNPJ]');
    expect(maskPersonalText('11222333000181')).toBe('[CNPJ]');
  });

  it('não toca em número de nota, chave NFe, valor ou código', () => {
    const nfe = '35210811222333000181550010000012341000012345';
    expect(maskPersonalText(`chave ${nfe} total 1234567.89 codcli 12345`)).toBe(`chave ${nfe} total 1234567.89 codcli 12345`);
  });

  it('mascara e-mail', () => {
    expect(maskPersonalText('envia para joao.silva+x@empresa.com.br agora')).toBe('envia para [EMAIL] agora');
  });

  it('mascara telefone com marca de telefone, e não número solto', () => {
    expect(maskPersonalText('(11) 98765-4321 / +55 11 98765-4321 / 3333-4444')).toBe('[TELEFONE] / [TELEFONE] / [TELEFONE]');
    expect(maskPersonalText('pedido 1198765432 série 2024')).toBe('pedido 1198765432 série 2024');
  });
});

describe('maskPersonalData', () => {
  it('mascara pelo nome do campo, sem alterar a entrada', () => {
    const input = { CODCLI: 77, CLIENTE: 'Maria da Silva', CGCENT: 52998224725, EMAIL: 'a@b.com', obs: 'ligar (11) 98765-4321' };
    const out = maskPersonalData(input);
    expect(out).toEqual({ CODCLI: 77, CLIENTE: MASK_FIELD, CGCENT: MASK_FIELD, EMAIL: MASK_FIELD, obs: 'ligar [TELEFONE]' });
    expect(input.CLIENTE).toBe('Maria da Silva');
  });

  it('desce em listas e objetos aninhados', () => {
    const out = maskPersonalData({ rows: [{ nome: 'Ana', qtd: 3 }], meta: { cpf: '529.982.247-25' } });
    expect(out).toEqual({ rows: [{ nome: MASK_FIELD, qtd: 3 }], meta: { cpf: MASK_FIELD } });
  });

  it('compara o campo inteiro: clienteId e codcli seguem visíveis', () => {
    expect(isPersonalKey('Nome_Fantasia')).toBe(true);
    expect(isPersonalKey('clienteId')).toBe(false);
    expect(isPersonalKey('codcli')).toBe(false);
  });

  it('preserva null, datas e tipos primitivos', () => {
    const d = new Date(0);
    expect(maskPersonalData({ a: null, b: d, c: 1, nome: null })).toEqual({ a: null, b: d, c: 1, nome: null });
  });
});

describe('maskTracerResult', () => {
  it('mascara valor de bind de texto e literais do SQL, mantendo nome e posição', () => {
    const out = maskTracerResult({
      statements: [
        {
          sqlText: "SELECT * FROM pcclient WHERE cliente = :1 AND ativo = 'S'",
          interpolatedSql: "SELECT * FROM pcclient WHERE cliente = 'Maria da Silva' AND ativo = 'S'",
          binds: [
            { name: ':1', position: 1, datatype: 'VARCHAR2(40)', value: 'Maria da Silva' },
            { name: ':2', position: 2, datatype: 'NUMBER', value: '42' }
          ]
        }
      ]
    });
    const s = out.statements[0];
    expect(s.binds[0]).toMatchObject({ name: ':1', position: 1, value: MASK_FIELD });
    expect(s.binds[1].value).toBe('42');
    expect(s.interpolatedSql).not.toContain('Maria');
    expect(s.interpolatedSql).toContain("ativo = '?'");
  });
});

describe('credencial em URL', () => {
  it('não trata usuário:senha@host como e-mail', () => {
    expect(maskPersonalText('https://user:segredo@api.example.com/x')).toBe('https://user:segredo@api.example.com/x');
    expect(maskPersonalText('fale com user@api.example.com')).toBe('fale com [EMAIL]');
  });
});

describe('isPiiMaskingOn', () => {
  it('liga por padrão e só desliga o destino marcado como false', () => {
    expect(isPiiMaskingOn(undefined, 'ai')).toBe(true);
    expect(isPiiMaskingOn({}, 'mcp')).toBe(true);
    expect(isPiiMaskingOn({ piiMasking: { storage: false } }, 'storage')).toBe(false);
    expect(isPiiMaskingOn({ piiMasking: { storage: false } }, 'ai')).toBe(true);
  });
});
