import { describe, expect, it } from 'vitest';
import { showUnknowns } from '../../../../shared/testCompleteUnknown';
import { describeActions, readFakeScript } from '../testing/readFakeScript';

const scenario = (body: string, vars = 'x') => `procedure Cenario;\nvar ${vars};\nbegin\n${body}\nend;\n`;
/** Um passo só, com o corpo do procedimento `Tela.Fazer`. */
const oneStep = (body: string, sheets?: Record<string, string[][]>, call = 'Tela.Fazer(1);', params = '(n)') =>
  readFakeScript({ Cenarios: scenario(call), Tela: `procedure Fazer${params};\nbegin\n${body}\nend;` }, sheets).steps[0];
const actions = (body: string, sheets?: Record<string, string[][]>) => describeActions(oneStep(body, sheets)?.actions ?? []);
const query = (body: string) =>
  readFakeScript({ Cenarios: scenario('LibDb.Mudar;'), LibDb: `procedure Mudar;\nvar q, s;\nbegin\nq := ConexaoBanco('servidor');\n${body}\nend;` }).steps[0];

describe('condições que só se resolvem na hora', () => {
  it('mostra os dois caminhos, cada um com a sua condição', () => {
    expect(actions(`if Aliases.App.dlg.Exists then Aliases.App.a.Keys('1') else Aliases.App.b.Keys('2');`)).toEqual([
      'tecla 1 em a [Aliases.App.dlg.Exists]',
      'tecla 2 em b [não (Aliases.App.dlg.Exists)]'
    ]);
  });

  it('não perde o que vem depois de um Exit que pode não acontecer', () => {
    expect(actions(`if not Aliases.App.dlg.Exists then Exit;\nAliases.App.a.Keys('1');`)).toEqual(['tecla 1 em a [Aliases.App.dlg.Exists]']);
  });

  it('para no Exit quando os dois caminhos saem', () => {
    expect(actions(`if Aliases.App.dlg.Exists then Exit else Exit;\nAliases.App.a.Keys('1');`)).toEqual([]);
  });

  it('segue só um caminho quando a condição é conhecida', () => {
    expect(actions(`if n = 1 then Aliases.App.a.Keys('1') else Aliases.App.b.Keys('2');`)).toEqual(['tecla 1 em a']);
  });

  it('leva a condição para dentro dos procedimentos chamados', () => {
    const units = {
      Cenarios: scenario('Tela.Fazer;'),
      Tela: `procedure Tocar;\nbegin\nAliases.App.a.Click;\nend;\nprocedure Fazer;\nbegin\nif Aliases.App.b.Exists then Tocar;\nend;`
    };
    expect(describeActions(readFakeScript(units).steps[0].actions)).toEqual(['clique em a [Aliases.App.b.Exists]']);
  });

  it('usa o primeiro resultado da função e avisa que o valor foi suposto', () => {
    const { steps } = readFakeScript({
      Cenarios: scenario('Tela.Fazer;'),
      Tela: `function Valor;\nbegin\nif Aliases.App.b.Exists then Result := '1' else Result := '2';\nend;
        procedure Fazer;\nbegin\nAliases.App.a.Keys(Valor);\nend;`
    });
    expect(describeActions(steps[0].actions)).toEqual(['tecla 1 em a']);
    expect(steps[0].notices).toMatchObject([{ kind: 'assumed', text: 'Aliases.App.b.Exists', line: 3 }]);
  });

  it('no case desconhecido, mostra cada opção com o valor dela', () => {
    expect(actions(`case Aliases.App.tipo.Valor of\n1: Aliases.App.a.Click;\n2, 3: Aliases.App.b.Click;\nelse Aliases.App.c.Click;\nend;`)).toEqual([
      'clique em a [Aliases.App.tipo.Valor = 1]',
      'clique em b [Aliases.App.tipo.Valor = 2 ou 3]',
      'clique em c [nenhuma das opções de Aliases.App.tipo.Valor]'
    ]);
  });

  it('no case conhecido, segue só a opção certa', () => {
    expect(actions(`case n of\n5: Aliases.App.a.Click;\n0..2: Aliases.App.b.Click;\nelse Aliases.App.c.Click;\nend;`)).toEqual(['clique em b']);
  });
});

describe('laços', () => {
  const rows = { Itens: [['COD'], ['10'], ['20'], ['30']] };
  const open = `p := AbrirPlanilha('x.xls', 'Itens');\n`;

  it('repete uma vez por linha da planilha', () => {
    expect(actions(`${open}while not p.Eof do begin Aliases.App.a.Keys(p.Value['COD']); p.Next; end;`, rows)).toEqual([
      'tecla 10 em a', 'tecla 20 em a', 'tecla 30 em a'
    ]);
  });

  it('um Break que pode não acontecer não esconde as linhas seguintes', () => {
    const body = `${open}while not p.Eof do begin Aliases.App.a.Keys(p.Value['COD']); if Aliases.App.b.Exists then Break; p.Next; end;\nAliases.App.c.Click;`;
    expect(actions(body, rows)).toEqual([
      'tecla 10 em a',
      'tecla 20 em a [não (Aliases.App.b.Exists)]',
      'tecla 30 em a [não (Aliases.App.b.Exists)]',
      'clique em c'
    ]);
  });

  it('conta o for e o while com contador', () => {
    expect(actions(`for i := 1 to 3 do Aliases.App.a.Keys(IntToStr(i));`)).toHaveLength(3);
    expect(actions(`for i := 3 downto 2 do Aliases.App.a.Keys(IntToStr(i));`)).toEqual(['tecla 3 em a', 'tecla 2 em a']);
    expect(actions(`i := 0;\nwhile i < 2 do begin Aliases.App.a.Click; i := i + 1; end;`)).toHaveLength(2);
  });

  it('mostra uma vez só e avisa quando não dá para saber quantas são', () => {
    for (const loop of ['for i := 0 to Aliases.App.g.Linhas do', 'while True do']) {
      const step = oneStep(`${loop} Aliases.App.a.Click;`);
      expect(step.actions).toHaveLength(1);
      expect(step.notices.map((n) => n.kind)).toEqual(['repeated']);
    }
    expect(oneStep(`repeat Aliases.App.a.Click; until Aliases.App.b.Exists;`).notices).toMatchObject([{ kind: 'repeated', text: 'até Aliases.App.b.Exists' }]);
  });

  it('para um laço sem fim e avisa', () => {
    const step = oneStep(`i := 0;\nwhile i >= 0 do begin Aliases.App.a.Click; i := i + 1; end;`);
    expect(step.actions).toHaveLength(300);
    expect(step.notices.map((n) => n.kind)).toEqual(['limit']);
  });

  it('não trava em laços dentro de laços', () => {
    const loop = 'for i := 1 to 299 do '.repeat(4);
    expect(oneStep(`${loop} x := i;\n`).notices.map((n) => n.kind)).toContain('limit');
  });

  it('recursão sem fim vira aviso', () => {
    expect(oneStep('Fazer(n + 1);').notices.map((n) => n.kind)).toEqual(['limit']);
  });
});

describe('ações na tela', () => {
  it('acompanha o objeto guardado em variável, recebido por parâmetro e usado no with', () => {
    expect(actions(`w := Aliases.App.frmVenda;\nw.edtCod.Keys('1');\nw.Keys('[F5]');`)).toEqual(['tecla 1 em edtCod', 'tecla [F5] em frmVenda']);
    expect(describeActions(oneStep(`campo.Keys('9');`, {}, 'Tela.Fazer(Aliases.App.edtNome);', '(campo)').actions)).toEqual(['tecla 9 em edtNome']);
    expect(actions(`with Aliases.App.frmVenda do begin edtCod.Keys('1'); Keys('[F5]'); end;`)).toEqual(['tecla 1 em edtCod', 'tecla [F5] em frmVenda']);
  });

  it('diz em qual mensagem e em qual botão clicar', () => {
    const [named, second] = oneStep(
      `Sys.Process('App').Window('#32770', 'Aviso').Window('Button', '&Sim').ClickButton;\nAliases.App.Window('#32770').Window('Button', '*', 2).Click;`
    ).actions;
    expect(named).toMatchObject({ type: 'click', dialog: 'Aviso', button: 'Sim' });
    expect(second).toMatchObject({ type: 'click', dialog: 'mensagem', button: 'Não (2º botão)' });
  });

  it('distingue duplo clique e botão direito', () => {
    expect(oneStep('Aliases.App.a.DblClick;\nAliases.App.a.ClickR;').actions).toMatchObject([{ gesture: 'double' }, { gesture: 'right' }]);
  });

  it('lê as duas formas de conferir uma propriedade e o texto escrito direto no campo', () => {
    expect(
      actions(`aqObject.CheckProperty(Aliases.App.lbl, 'Text', cmpEqual, '9');\naqObject.CompareProperty(Aliases.App.lbl.Text, cmpEqual, '9');\nAliases.App.edt.Text := 'abc';`)
    ).toEqual(['confira lbl.Text = 9', 'confira lbl.Text = 9', 'tecla abc em edt']);
  });

  it('mantém ações escritas direto no cenário', () => {
    const { steps } = readFakeScript({ Cenarios: scenario(`Aliases.App.a.Click;\nAliases.App.b.Click;`) });
    expect(steps).toMatchObject([{ procedure: 'Cenario', line: 4, kind: 'screen', number: 1 }]);
    expect(steps[0].actions).toHaveLength(2);
  });

  it('avisa o trecho que não entendeu, com arquivo e linha', () => {
    const step = oneStep(`Aliases.App.a.Click;\nasm nop; end;`);
    expect(step.notices).toEqual([{ kind: 'unread', text: 'asm nop; end', file: 'Script/Tela.sd', line: 4 }]);
  });

  it('segue o finally, e o except só roda com erro', () => {
    expect(actions(`try Aliases.App.a.Click; finally Aliases.App.b.Click; end;\ntry Aliases.App.c.Click; except Aliases.App.d.Click; end;`)).toEqual([
      'clique em a', 'clique em b', 'clique em c'
    ]);
  });

  it('tira do log as mensagens que não ajudam', () => {
    const body = ['Abrir venda', 'Abrir venda', '=====', 'SELECT 1', 'C:\\DDT\\x.xls', 'ok'].map((m) => `Log.Message('${m}');`).join('\n');
    expect(actions(`${body}\nLog.Message('Caixa ' + caixa);\nAliases.App.a.Click;`)).toEqual(['Abrir venda', 'clique em a']);
  });
});

describe('consultas', () => {
  it('monta o SQL aos pedaços, com o SELECT para conferir antes', () => {
    const step = query(`q.SQL.Add('UPDATE T SET A = ' + QuotedStr('d''água  1'));\nq.SQL.Add('WHERE ID = ' + IntToStr(StrToInt('5') + 1));\nq.ExecSQL;`);
    expect(step.queries).toMatchObject([
      { connection: 'servidor', changesData: true, sql: "UPDATE T SET A = 'd''água  1' WHERE ID = 6", previewSql: 'SELECT ID, A FROM T WHERE ID = 6' }
    ]);
  });

  it('aceita with, variável de texto e Active', () => {
    expect(query(`with q do begin SQL.Clear; SQL.Add('DELETE FROM T'); ExecSQL; end;`).queries[0].sql).toBe('DELETE FROM T');
    expect(query(`sSql := sSql + 'SELECT 1 ';\nsSql := sSql + 'FROM T';\nq.SQL.Text := sSql;\nq.Active := True;`).queries[0].sql).toBe('SELECT 1 FROM T');
  });

  it('marca o SQL montado com condição incerta', () => {
    const body = `q.SQL.Add('SELECT 1 FROM T');\nif Aliases.App.b.Exists then q.SQL.Add('WHERE A = 1') else q.SQL.Add('WHERE A = 2');\nq.Open;`;
    expect(query(body).queries).toMatchObject([{ sql: 'SELECT 1 FROM T WHERE A = 1', conditions: ['Aliases.App.b.Exists'] }]);
  });

  it('deixa o valor calculado na hora com o nome da variável', () => {
    const [{ sql }] = query(`caixa := aqEnvironment.GetValor('X');\nq.SQL.Text := 'DELETE FROM T WHERE CAIXA = ' + IntToStr(caixa);\nq.ExecSQL;`).queries;
    expect(showUnknowns(sql)).toBe('DELETE FROM T WHERE CAIXA = <caixa>');
  });

  it('não mostra a consulta de uma função auxiliar', () => {
    const { steps } = readFakeScript({
      Cenarios: scenario('LibDb.Mudar;'),
      LibDb: `function Caixa;\nvar q;\nbegin\nq := ConexaoBanco('c');\nq.SQL.Text := 'SELECT 1 FROM C';\nq.Open;\nResult := q.Fields(0);\nend;
        procedure Mudar;\nvar q;\nbegin\nq := ConexaoBanco('s');\nq.SQL.Text := 'DELETE FROM T WHERE C = ' + Caixa;\nq.ExecSQL;\nend;`
    });
    expect(steps[0].queries.map((q) => showUnknowns(q.sql))).toEqual(['DELETE FROM T WHERE C = <Caixa>']);
  });
});

describe('planilhas', () => {
  it('mostra o motivo e os valores como não encontrados quando não dá para ler', () => {
    const step = oneStep(`p := AbrirPlanilha('x.xls', 'Falta');\nwhile not p.Eof do begin Aliases.App.a.Keys(p.Value['COD']); p.Next; end;`);
    expect(describeActions(step.actions)).toEqual(['tecla <Falta.COD> em a [not p.Eof]']);
    expect(step.notices.find((n) => n.kind === 'sheet')?.text).toBe('x.xls / Falta: arquivo não encontrado');
  });

  it('marca a coluna que não existe', () => {
    expect(actions(`p := AbrirPlanilha('x.xls', 'Itens');\nAliases.App.a.Keys(p.Value['OUTRA']);`, { Itens: [['COD'], ['1']] })).toEqual(['tecla <Itens.OUTRA> em a']);
  });
});

describe('partes', () => {
  const db = `procedure Mudar(v);\nvar q;\nbegin\nq := ConexaoBanco('s');\nq.SQL.Text := 'UPDATE T SET A = ' + v;\nq.ExecSQL;\nend;
    procedure ValidarNota;\nvar q;\nbegin\nq := ConexaoBanco('s');\nq.SQL.Text := 'SELECT A FROM T';\nq.Open;\nend;`;
  const tela = `procedure Vender;\nbegin\nAliases.App.a.Click;\nend;\nprocedure Conferir;\nbegin\naqObject.CheckProperty(Aliases.App.b, 'Text', cmpEqual, '1');\nend;`;
  const parts = (body: string) => readFakeScript({ Cenarios: scenario(body), LibDb: db, Tela: tela }).steps.map((s) => `${s.procedure}:${s.part}`);

  it('o comando que desfaz a preparação fica depois da conferência', () => {
    expect(parts('Tela.Vender; LibDb.Mudar(1); Tela.Vender; LibDb.ValidarNota; LibDb.Mudar(2); Tela.Vender;')).toEqual([
      'Vender:before', 'Mudar:before', 'Vender:screen', 'ValidarNota:check', 'Mudar:restore', 'Vender:restore'
    ]);
  });

  it('sem conferência, a sequência não é dividida', () => {
    expect(parts('LibDb.Mudar(1); Tela.Vender;')).toEqual(['Mudar:null', 'Vender:null']);
  });

  it('junta a conferência de tela ao passo anterior e tira o passo vazio', () => {
    const { steps } = readFakeScript({
      Cenarios: scenario('Tela.Vender; Tela.Conferir; Tela.Nada;'), Tela: `${tela}\nprocedure Nada;\nbegin\nDelay(100);\nend;`
    });
    expect(steps.map((s) => s.procedure)).toEqual(['Vender']);
    expect(describeActions(steps[0].actions)).toEqual(['clique em a', 'confira b.Text = 1']);
  });
});
