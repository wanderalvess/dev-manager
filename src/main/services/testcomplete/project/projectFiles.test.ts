import path from 'path';
import { describe, expect, it } from 'vitest';
import { decodeProjectText, readConnections, readScriptUnits, readTestPlan, workbookCandidates } from './projectFiles';
import { scanXmlTags } from './xmlTags';

describe('scanXmlTags', () => {
  it('lê marcas e atributos, e pula comentário, CDATA e declaração', () => {
    const xml = `<?xml version="1.0"?><!DOCTYPE x><!-- <a b="1"> --><r><![CDATA[<c>]]><i n='a &gt; "b"' m="&#225;&amp;&#x20AC;" /></r>`;
    expect([...scanXmlTags(xml)].map((t) => [t.name, t.kind, Object.fromEntries(t.attributes)])).toEqual([
      ['r', 'open', {}],
      ['i', 'empty', { n: 'a > "b"', m: 'á&€' }],
      ['r', 'close', {}]
    ]);
  });

  it('não confunde um > dentro de aspas com o fim da marca, e aceita arquivo cortado', () => {
    expect([...scanXmlTags('<a x="1 > 2"/><b y="')].map((t) => t.attributes.get('x') ?? t.name)).toEqual(['1 > 2', 'b']);
  });
});

describe('decodeProjectText', () => {
  it('aceita UTF-8 com e sem marca, e a codificação antiga do Windows', () => {
    expect(decodeProjectText(Buffer.from('\ufeffação'))).toBe('ação');
    expect(decodeProjectText(Buffer.from('ação', 'latin1'))).toBe('ação');
    expect(decodeProjectText(Buffer.from([0x80]))).toBe('€');
  });
});

describe('readScriptUnits', () => {
  it('liga o identificador ao arquivo, inclusive em pastas dentro de pastas', () => {
    const xml = `<Nodes><child name="Pasta" key="{g}"><children><child name="A" key="{ab-1}"><data path="A.sd"/></child></children></child>
      <child name="B" key="{ab-2}"><data path="..\\Comum\\B.SD"></data></child><child name="C" key="{ab-3}"><data path="C.js"/></child></Nodes>`;
    expect(readScriptUnits(xml)).toEqual([{ key: '{AB-1}', file: 'A.sd' }, { key: '{AB-2}', file: '..\\Comum\\B.SD' }]);
  });
});

describe('readTestPlan', () => {
  const item = (name: string, extra: string, body = '') => `<testItem name="${name}" ${extra}>${body}</testItem>`;

  it('herda o desabilitado da pasta e não conta a primeira pasta', () => {
    const leaf = item('Cen&#225;rio 1', 'enabled="True" group="False" testMoniker="{ab}Cenario1"');
    const xml = `<Root>${item('Plano', 'enabled="True" group="True"', item('Vendas', 'enabled="False" group="True"', leaf) + leaf)}</Root>`;
    expect(readTestPlan(xml)).toEqual([
      { name: 'Cenário 1', enabled: false, folders: ['Vendas'], unitKey: '{AB}', procedure: 'Cenario1' },
      { name: 'Cenário 1', enabled: true, folders: [], unitKey: '{AB}', procedure: 'Cenario1' }
    ]);
  });

  it('ignora item sem procedimento e o que está dentro de um cenário', () => {
    const inner = item('Dentro', 'enabled="True" testMoniker="{ab}Outro"');
    const xml = item('Plano', 'enabled="True" group="True"', item('Sem', 'enabled="True"') + item('Com', 'enabled="True" testMoniker="{ab}X"', inner));
    expect(readTestPlan(xml).map((i) => i.name)).toEqual(['Com']);
  });
});

describe('readConnections', () => {
  it('guarda endereço e usuário, e nunca a senha', () => {
    const secrets = ['s3nha-a', 's3nha-b', 's3nha-c', 's3nha-d', 's3nha-e'];
    const ini = `solto=1
[servidor]
DSN = BASE_TESTE
UID = usuario_teste
PWD = ${secrets[0]}
Password=${secrets[1]}
ConnectionString=Provider=x;User ID=y;Password=${secrets[2]}
[caixa]
DTSRCDB=C:\\Dados\\CAIXA.GDB
USRDB=usuario_caixa
[colada]
DSN=outro/${secrets[3]}@BASE;PWD=${secrets[4]}
UID=outro/${secrets[3]}@BASE
[vazia]`;
    const connections = readConnections(ini);
    expect(connections).toEqual([
      { name: 'servidor', database: 'BASE_TESTE', user: 'usuario_teste' },
      { name: 'caixa', database: 'C:\\Dados\\CAIXA.GDB', user: 'usuario_caixa' },
      { name: 'colada', database: 'BASE', user: 'outro' },
      { name: 'vazia', database: '', user: '' }
    ]);
    for (const secret of secrets) expect(JSON.stringify(connections)).not.toContain(secret);
  });
});

describe('workbookCandidates', () => {
  it('procura na pasta do projeto, em DDT e pelo nome do arquivo em DDT', () => {
    const dir = path.resolve('projeto');
    expect(workbookCandidates(dir, 'Pasta\\x.xls')).toEqual([
      path.join(dir, 'Pasta', 'x.xls'), path.join(dir, 'DDT', 'Pasta', 'x.xls'), path.join(dir, 'DDT', 'x.xls')
    ]);
  });
});
