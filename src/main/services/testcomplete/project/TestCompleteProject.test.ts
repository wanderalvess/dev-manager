import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkedColumns, summarizeSteps } from '../../../../shared/testCompleteStepSummary';
import { showUnknowns } from '../../../../shared/testCompleteUnknown';
import { writeFakeProject } from '../testing/fakeTestCompleteProject';
import type { FakeProjectOptions } from '../testing/fakeTestCompleteProject';
import { fakeXls } from '../testing/fakeXls';
import { TestCompleteProject } from './TestCompleteProject';

let root: string;
beforeEach(() => (root = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-projeto-'))));
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

const load = (options?: FakeProjectOptions) => TestCompleteProject.load(writeFakeProject(root, options));
const steps = (project: TestCompleteProject, name: string) => project.readSteps(project.scenarios.find((s) => s.name === name)!.id);

/** Conteúdo de todos os arquivos, para provar que nada mudou. */
const contents = (dir: string): Record<string, string> =>
  Object.fromEntries(
    fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => {
      const file = path.join(e.parentPath, e.name);
      return [file, fs.readFileSync(file).toString('base64')];
    })
  );

describe('TestCompleteProject', () => {
  it('lista os cenários do plano com pasta e habilitado', async () => {
    const project = await load();
    expect(project.problems).toEqual([]);
    expect(project.scenarios).toMatchObject([
      { name: 'Cenário 01', folders: ['Vendas'], enabled: true, unit: 'CenariosVenda', procedure: 'Cenario01', problem: null },
      { name: 'Cenário 02', folders: ['Vendas', 'Consultas'], enabled: false, procedure: 'Cenario02', problem: null }
    ]);
  });

  it('monta o passo a passo nas quatro partes, com SQL e valores esperados preenchidos', async () => {
    const result = steps(await load(), 'Cenário 01');
    expect(result.title).toBe('Cenário 01 - Venda com desconto');
    expect(result.steps.map((s) => `${s.number} ${s.part} ${s.procedure}`)).toEqual([
      '1 before ObterNumCaixa', '2 before MudarParametro', '3 before FazerCarga', '4 before LiberarProduto', '5 screen Abrir',
      '6 screen IncluirItem', '7 screen IncluirItem', '8 screen Pagar', '9 check ValidarNota', '10 check ValidarItens',
      '11 restore MudarParametro', '12 restore FazerCarga'
    ]);
    // A consulta que descobre o caixa aparece porque o cenário chama a função.
    expect(result.steps[0].queries).toMatchObject([{ connection: 'caixa', sql: 'SELECT NUMCAIXA FROM CONFIG_CAIXA', changesData: false }]);
    expect(result.steps[3].queries.map((q) => q.sql)).toEqual([
      "UPDATE PRODUTO SET BLOQUEADO = 'N', DTBLOQUEIO = NULL WHERE CODPROD = 1234",
      "UPDATE PRODUTO SET BLOQUEADO = 'N', DTBLOQUEIO = NULL WHERE CODPROD = 1235"
    ]);
    expect(showUnknowns(result.steps[8].queries[0].sql)).toBe(
      'SELECT VLTOTAL, VLDESCONTO, CODCOB FROM NOTA_SAIDA WHERE CAIXA = <caixa> AND NUMNOTA = (SELECT MAX(NUMNOTA) FROM NOTA_SAIDA WHERE CAIXA = <caixa>)'
    );
    expect(checkedColumns(result.steps[9].expected[0])).toMatchObject({
      file: 'Vendas.xls', sheet: 'DadosItens', columns: ['CODPROD', 'QT', 'PVENDA'], rows: [['1234', '1', '60'], ['1235', '2', '18,25']]
    });
    expect(result.steps[10]).toMatchObject({ file: path.join('Script', 'LibDb.sd'), args: [{ name: 'psnome' }, { value: 'S' }, { name: 'psfilial', value: '1' }] });
  });

  it('resume o cenário para a lista', async () => {
    const project = await load();
    expect(summarizeSteps(steps(project, 'Cenário 01'))).toEqual({
      steps: 12, screenSteps: 6, checkedTables: ['NOTA_SAIDA', 'ITEM_SAIDA'], tables: ['CONFIG_CAIXA', 'PARAMETRO_FILIAL', 'PRODUTO', 'NOTA_SAIDA', 'ITEM_SAIDA'], changesData: true, connections: ['caixa', 'servidor'], workbooks: ['Vendas.xls'], gaps: 0
    });
    expect(summarizeSteps(steps(project, 'Cenário 02'))).toMatchObject({ checkedTables: [], changesData: false, gaps: 0 });
  });

  it('nada do que sai do projeto tem a senha', async () => {
    const project = await load();
    const everything = JSON.stringify([project.connections, project.problems, project.scenarios.map((s) => project.readSteps(s.id))]);
    expect(everything).toContain('BASE_TESTE');
    expect(everything).not.toContain('senha-falsa');
  });

  it('não altera nenhum arquivo do projeto', async () => {
    const dir = writeFakeProject(root);
    const before = contents(dir);
    const project = await TestCompleteProject.load(dir);
    for (const { id } of project.scenarios) project.readSteps(id);
    expect(contents(dir)).toEqual(before);
  });

  it('mostra a versão nova do script ao ler de novo', async () => {
    const dir = writeFakeProject(root);
    expect(steps(await TestCompleteProject.load(dir), 'Cenário 02').steps).toHaveLength(2);
    const file = path.join(dir, 'Script', 'CenariosVenda.sd');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf-8').replace("Venda.ConsultarPreco('0001231');", "Venda.ConsultarPreco('1'); Venda.ConsultarPreco('2');"));
    expect(steps(await TestCompleteProject.load(dir), 'Cenário 02').steps).toHaveLength(3);
  });
});

describe('quando algo dá errado', () => {
  const readsSheet = (workbook: string, sheet: string) => ({
    scripts: { Extra: `procedure CenarioX;\nvar p;\nbegin\np := LibGeral.AbrirPlanilha('${workbook}', '${sheet}');\nAliases.App.edt.Keys(p.Value['A']);\nend;` },
    plan: [{ name: 'X', unit: 'Extra', procedure: 'CenarioX' }]
  });

  it('explica a pasta que não serve', async () => {
    await expect(TestCompleteProject.load(path.join(root, 'nada'))).rejects.toThrow('A pasta não foi encontrada');
    await expect(TestCompleteProject.load(root)).rejects.toThrow('Nenhum script encontrado');
    await expect(TestCompleteProject.load('\\\\servidor\\pasta')).rejects.toThrow('pasta de rede');
  });

  it.each([
    ['falta.xls', 'A', 'arquivo não encontrado'],
    ['Vendas.xls', 'Falta', 'a aba não existe (abas: Produtos, DadosNota, DadosItens)'],
    ['quebrada.xls', 'A', 'arquivo corrompido'],
    ['..\\fora.xls', 'A', 'arquivo não encontrado']
  ])('planilha %s, aba %s: %s', async (workbook, sheet, problem) => {
    const dir = writeFakeProject(root, readsSheet(workbook, sheet));
    fs.writeFileSync(path.join(dir, 'DDT', 'quebrada.xls'), fakeXls([{ name: 'A', rows: [['A'], ['1']] }]).subarray(0, 1200));
    fs.writeFileSync(path.join(root, 'fora.xls'), fakeXls([{ name: 'A', rows: [['A'], ['segredo']] }]));
    const project = await TestCompleteProject.load(dir);
    const { steps: found, tables } = steps(project, 'X');
    expect(tables).toMatchObject([{ problem }]);
    expect(showUnknowns(JSON.stringify(found))).toContain(`<${sheet}.A>`);
    // Só o cenário que usa a planilha é afetado.
    expect(summarizeSteps(steps(project, 'Cenário 01')).gaps).toBe(0);
  });

  it('não lê script fora das pastas escolhidas, e lê quando a pasta dele também foi escolhida', async () => {
    const dir = writeFakeProject(root);
    const shared = path.join(root, 'Comum');
    fs.mkdirSync(shared);
    fs.writeFileSync(path.join(shared, 'Extra.sd'), 'procedure Tocar;\nbegin\nend;');
    const list = path.join(dir, 'Script', 'Script.tcScript');
    fs.writeFileSync(list, fs.readFileSync(list, 'utf-8').replace('</children>', '<child name="Extra" key="{x}"><data path="..\\..\\Comum\\Extra.sd"/></child></children>'));
    const alone = await TestCompleteProject.load(dir);
    expect(alone.problems).toEqual([{ file: path.join('..', 'Comum', 'Extra.sd'), reason: 'fica fora das pastas escolhidas' }]);
    expect(alone.hasUnit('extra')).toBe(false);
    const both = await TestCompleteProject.load(dir, [shared]);
    expect(both.problems).toEqual([]);
    expect(both.hasUnit('extra')).toBe(true);
  });

  it('diz qual script sumiu e qual cenário ficou sem procedimento', async () => {
    const dir = writeFakeProject(root, { plan: [{ name: 'Órfão', unit: 'Venda', procedure: 'NaoExiste' }] });
    fs.rmSync(path.join(dir, 'Script', 'Principal.sd'));
    const project = await TestCompleteProject.load(dir);
    expect(project.problems).toEqual([{ file: path.join('Script', 'Principal.sd'), reason: 'não foi possível ler o arquivo' }]);
    expect(project.scenarios.find((s) => s.name === 'Órfão')?.problem).toBe('o procedimento não está nos scripts lidos');
  });

  it('usa a unidade que o plano cita quando o nome se repete, e não escolhe sozinho sem ela', async () => {
    const copy = `procedure Cenario02;\nbegin\nPrincipal.FazerCarga;\nend;`;
    const project = await load({ scripts: { Copia: copy }, plan: [{ name: 'Cópia', unit: 'Copia', procedure: 'Cenario02' }, { name: 'Dúvida', unit: 'NaoListada', procedure: 'Cenario02' }] });
    expect(steps(project, 'Cópia').steps.map((s) => s.procedure)).toEqual(['FazerCarga']);
    expect(project.scenarios.find((s) => s.name === 'Dúvida')?.problem).toContain('mais de um procedimento');
  });

  it('o mesmo cenário duas vezes no plano são duas linhas', async () => {
    const again = { name: 'Cenário 01', unit: 'CenariosVenda', procedure: 'Cenario01' };
    const project = await load({ plan: [{ ...again, folder: 'Vendas' }, { ...again, folder: 'Regressão' }] });
    const ids = project.scenarios.map((s) => s.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it('avisa quando o projeto não tem plano de testes', async () => {
    const dir = writeFakeProject(root);
    fs.rmSync(path.join(dir, 'ProjetoVendas.mds'));
    const project = await TestCompleteProject.load(dir);
    expect(project.scenarios).toEqual([]);
    expect(project.problems.map((p) => p.reason)).toEqual(['o projeto não tem plano de testes (.mds)']);
  });
});
