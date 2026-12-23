import fs from 'fs';
import path from 'path';
import { fakeXls } from './fakeXls';
import type { FakeSheet } from './fakeXls';

/** Projeto do TestComplete inventado, com o que os scripts reais costumam fazer. Nomes, tabelas e valores são fictícios. */

const SCENARIOS = `
// Cenários de venda
procedure Cenario01;
var planilha, esperado, itens, caixa;
begin
  LibGeral.ExibirCenarioEmExecucao('Cenário 01 - Venda com desconto');
  caixa := LibDb.ObterNumCaixa();
  LibDb.MudarParametro('PRECO_POR_EMBALAGEM', 'N');
  Principal.FazerCarga();
  LibDb.LiberarProduto('Produtos');
  Venda.Abrir();
  planilha := LibGeral.AbrirPlanilha('DDT\\Vendas.xls', 'Produtos');
  while not planilha.EOF do
  begin
    Venda.IncluirItem(planilha.Value['CODBARRA'], planilha.Value['QT'], planilha.Value['PERCDESC']);
    Venda.ConferirTotal(planilha.Value['TOTAL']);
    planilha.Next;
  end;
  LibGeral.FecharPlanilha(planilha);
  Venda.Pagar('D');
  esperado := LibGeral.AbrirPlanilha('Vendas.xls', 'DadosNota');
  itens := LibGeral.AbrirPlanilha('Vendas.xls', 'DadosItens');
  LibDb.ValidarNota(esperado, caixa);
  LibDb.ValidarItens(itens, caixa);
  LibDb.MudarParametro('PRECO_POR_EMBALAGEM', 'S');
  Principal.FazerCarga();
end;

procedure Cenario02;
begin
  LibGeral.ExibirCenarioEmExecucao('Cenário 02 - Consulta de preço');
  Venda.Abrir();
  Venda.ConsultarPreco('0001231');
end;
`;

const DATABASE = `
function conexaoBanco(nome): OleVariant;
begin
  Result := nil;
end;

function ObterNumCaixa: Integer;
var q;
begin
  q := conexaoBanco('caixa');
  q.SQL.Add('SELECT NUMCAIXA FROM CONFIG_CAIXA');
  q.Open;
  Result := q.FieldByName('NUMCAIXA').AsInteger;
end;

procedure MudarParametro(psNome, psValor: string; psFilial: string = '1');
var q;
begin
  Log.Message('Mudar o parâmetro da filial');
  q := conexaoBanco('servidor');
  q.SQL.Clear;
  q.SQL.Add('UPDATE PARAMETRO_FILIAL SET VALOR = ''' + psValor + '''');
  q.SQL.Add('WHERE CODFILIAL = ''' + psFilial + '''');
  q.SQL.Add('AND NOME = ''' + psNome + '''');
  q.ExecSQL;
end;

procedure LiberarProduto(psAba: string);
var planilha, q;
begin
  planilha := LibGeral.AbrirPlanilha('Vendas.xls', psAba);
  while not planilha.EOF do
  begin
    q := conexaoBanco('servidor');
    q.SQL.Text := 'UPDATE PRODUTO SET BLOQUEADO = ''N'', DTBLOQUEIO = NULL WHERE CODPROD = ' + VarToStr(planilha.Value['CODPROD']);
    q.ExecSQL;
    planilha.Next;
  end;
end;

procedure ValidarNota(poEsperado, pnCaixa);
var q;
begin
  q := conexaoBanco('servidor');
  q.SQL.Add('SELECT VLTOTAL, VLDESCONTO, CODCOB FROM NOTA_SAIDA');
  q.SQL.Add('WHERE CAIXA = ' + IntToStr(pnCaixa));
  q.SQL.Add('AND NUMNOTA = (SELECT MAX(NUMNOTA) FROM NOTA_SAIDA WHERE CAIXA = ' + IntToStr(pnCaixa) + ')');
  q.Open;
  LibGeral.Comparar(q, poEsperado);
end;

procedure ValidarItens(poEsperado, pnCaixa);
var q;
begin
  q := conexaoBanco('servidor');
  q.SQL.Add('SELECT CODPROD, QT, PVENDA FROM ITEM_SAIDA WHERE CAIXA = ' + IntToStr(pnCaixa) + ' ORDER BY NUMSEQ');
  q.Open;
end;
`;

const SALE = `
procedure Abrir;
begin
  Log.Message('Abrir venda');
  Aliases.PDV.frmPrincipal.Keys('A');
  if Aliases.PDV.Window('#32770', 'Pendências', 1).Exists then
    Aliases.PDV.Window('#32770', 'Pendências', 1).Window('Button', '&Não', 2).ClickButton;
end;

procedure IncluirItem(psCodigo, psQuantidade, psDesconto);
begin
  Log.Message('Informar o código de barras');
  Aliases.PDV.frmVenda.edtCodBarra.Keys(psCodigo);
  Aliases.PDV.frmVenda.edtCodBarra.Keys('[Enter]');
  Aliases.PDV.frmItem.edtQt.Keys(psQuantidade);
  if psDesconto <> '0' then
  begin
    Aliases.PDV.frmItem.edtDesconto.Keys('[Home]');
    Aliases.PDV.frmItem.edtDesconto.Keys(psDesconto);
  end;
  Aliases.PDV.frmItem.btnConfirmar.ClickButton;
end;

procedure ConferirTotal(psTotal);
begin
  aqObject.CheckProperty(Aliases.PDV.frmVenda.lblTotal, 'WndCaption', cmpEqual, psTotal);
end;

procedure Pagar(psCobranca);
begin
  Aliases.PDV.frmVenda.Keys('S');
  Aliases.PDV.frmPagamento.cbCobranca.ClickItem(psCobranca);
  Aliases.PDV.frmPagamento.btnFinalizar.Click;
end;

procedure ConsultarPreco(psCodigo);
begin
  Aliases.PDV.frmPrincipal.Keys('[F8]');
  Aliases.PDV.frmPreco.edtCodigo.Keys(psCodigo + '[Enter]');
end;
`;

const MAIN = `
procedure FazerCarga;
begin
  Log.Message('Realizar carga geral');
  Aliases.PDV.frmPrincipal.Keys('[F5]');
end;
`;

const SHEETS: FakeSheet[] = [
  {
    name: 'Produtos',
    rows: [
      ['ID', 'CODPROD', 'CODBARRA', 'QT', 'PERCDESC', 'TOTAL'],
      [1, 1234, '0001234', 1, 0, '60,00'],
      [2, 1235, '0001235', 2, 10.5, '36,50']
    ]
  },
  { name: 'DadosNota', rows: [['ID', 'VLTOTAL', 'VLDESCONTO', 'CODCOB'], [1, 96.5, 10.5, 'D']] },
  { name: 'DadosItens', rows: [['ID', 'DADOSID', 'CODPROD', 'QT', 'PVENDA'], [1, 1, 1234, 1, 60], [2, 1, 1235, 2, 18.25]] }
];

const key = (n: number): string => `{0000000${n}-0000-0000-0000-000000000000}`;

export interface FakeProjectOptions {
  /** Scripts a acrescentar ou trocar, por nome de unidade. */
  scripts?: Record<string, string>;
  sheets?: Record<string, FakeSheet[]>;
  /** Itens a acrescentar ao plano: unidade e procedimento. */
  plan?: { name: string; unit: string; procedure: string; enabled?: boolean; folder?: string }[];
}

const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Cria o projeto dentro de `dir` e devolve a pasta dele. */
export function writeFakeProject(dir: string, options: FakeProjectOptions = {}): string {
  const project = path.join(dir, 'ProjetoVendas');
  for (const folder of ['Script', 'DDT', 'BD']) fs.mkdirSync(path.join(project, folder), { recursive: true });
  const scripts: Record<string, string> = {
    CenariosVenda: SCENARIOS, LibDb: DATABASE, Venda: SALE, Principal: MAIN, LibGeral: 'procedure Comparar(a, b);\nbegin\nend;\n', ...options.scripts
  };
  const names = Object.keys(scripts);
  for (const name of names) fs.writeFileSync(path.join(project, 'Script', `${name}.sd`), scripts[name]);
  const children = names.map((name, i) => `<child name="${name}" key="${key(i + 1)}"><data path="${name}.sd"/></child>`).join('\n');
  fs.writeFileSync(path.join(project, 'Script', 'Script.tcScript'), `<?xml version="1.0"?>\n<Nodes><children>${children}</children></Nodes>`);

  const item = (name: string, unit: string, procedure: string, enabled = true) =>
    `<testItem name="${escapeXml(name)}" enabled="${enabled ? 'True' : 'False'}" group="False" testMoniker="${key(names.indexOf(unit) + 1)}${procedure}"/>`;
  const extra = (options.plan ?? []).map(
    (p) => `<testItem name="${escapeXml(p.folder ?? 'Outros')}" enabled="True" group="True">${item(p.name, p.unit, p.procedure, p.enabled)}</testItem>`
  );
  fs.writeFileSync(
    path.join(project, 'ProjetoVendas.mds'),
    `<?xml version="1.0" encoding="utf-8"?>
<Root><testItems><testItem name="ProjetoVendas" enabled="True" group="True"><testItem name="Vendas" enabled="True" group="True">
${item('Cenário 01', 'CenariosVenda', 'Cenario01')}
<testItem name="Consultas" enabled="False" group="True">${item('Cenário 02', 'CenariosVenda', 'Cenario02')}</testItem>
</testItem>${extra.join('\n')}</testItem></testItems></Root>`
  );
  for (const [file, sheets] of Object.entries({ 'Vendas.xls': SHEETS, ...options.sheets })) {
    fs.writeFileSync(path.join(project, 'DDT', file), fakeXls(sheets));
  }
  fs.writeFileSync(
    path.join(project, 'BD', 'BD.ini'),
    '[servidor]\nDSN=BASE_TESTE\nUID=usuario_teste\nPWD=senha-falsa-1\n\n[caixa]\nDTSRCDB=C:\\Dados\\CAIXA.GDB\nUSRDB=usuario_caixa\nPSWDB=senha-falsa-2\n'
  );
  return project;
}
